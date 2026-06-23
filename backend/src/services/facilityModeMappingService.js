const { Op } = require('sequelize');
const {
  FacilityModeInstance,
  FacilityModeCheck,
  FacilityModeClause,
  Facility,
  FacilityScore,
  ControlItemCheck,
  ScoreItem,
  StandardClause,
  sequelize
} = require('../models');

function computeActualScore(clause, selectedOption) {
  const status = selectedOption?.status || 'failed';
  if (status === 'na') return { actual: 0, applicable: false };
  if (clause.score_type === 'boolean') {
    return { actual: status === 'passed' ? parseFloat(clause.max_score) : 0, applicable: true };
  }
  if (clause.score_type === 'single_choice') {
    const opt = clause.score_options?.options?.[selectedOption?.optionIndex];
    return { actual: opt ? parseFloat(opt.score) : 0, applicable: true };
  }
  if (clause.score_type === 'multiple') {
    const selectedSubItems = selectedOption?.subItems || [];
    let total = 0;
    const subItems = clause.score_options?.subItems || [];
    for (const sel of selectedSubItems) {
      const sub = subItems[sel.subIndex];
      const opt = sub?.options?.[sel.optionIndex];
      if (opt) total += parseFloat(opt.score);
    }
    return { actual: total, applicable: true };
  }
  return { actual: 0, applicable: true };
}

async function findTargetClauses(fmClause) {
  const baseNumber = (fmClause.standard_clause_number || '').trim();
  if (!baseNumber) return [];

  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const subRegex = new RegExp(`^${escapeRegex(baseNumber)}[a-z]$`, 'i');

  // 优先查找已拆分的子项：5.3.1.1 -> 5.3.1.1a, 5.3.1.1b, ...
  const candidates = await StandardClause.findAll({
    where: {
      clause_number: { [Op.like]: `${baseNumber}%` }
    }
  });
  const subClauses = candidates
    .filter(c => subRegex.test(c.clause_number))
    .sort((a, b) => a.clause_number.localeCompare(b.clause_number));
  if (subClauses.length > 0) return subClauses;

  // 无拆分子项时，精确匹配父条款
  const clause = await StandardClause.findOne({
    where: { clause_number: baseNumber }
  });
  if (clause) return [clause];

  // 尝试去掉字母后缀匹配（如设施模式存储了 5.2.3.5a 而主表只有 5.2.3.5）
  const parentNumber = baseNumber.replace(/[a-z]$/i, '');
  if (parentNumber !== baseNumber) {
    const parentClause = await StandardClause.findOne({
      where: { clause_number: parentNumber }
    });
    if (parentClause) return [parentClause];
  }

  return [];
}

async function ensureFacilityForInstance(instance) {
  if (instance.mapped_facility_id) {
    const existing = await Facility.findByPk(instance.mapped_facility_id);
    if (existing) return existing;
  }
  const facility = await Facility.create({
    building_id: instance.building_id,
    category_code: instance.category_code,
    facility_name: instance.instance_name,
    location_description: instance.location,
    status: 'active'
  });
  await instance.update({ mapped_facility_id: facility.id });
  return facility;
}

class FacilityModeMappingService {
  async mapToQDimension(buildingId, userId) {
    const instances = await FacilityModeInstance.findAll({
      where: { building_id: buildingId },
      include: [{
        model: FacilityModeCheck,
        as: 'checks',
        include: [{ model: FacilityModeClause, as: 'clause' }]
      }]
    });

    const results = {
      facilities: 0,
      facilityScores: 0,
      controlChecks: 0,
      scoreItems: 0,
      skipped: 0
    };

    for (const instance of instances) {
      const facility = await ensureFacilityForInstance(instance);
      results.facilities++;

      for (const check of instance.checks || []) {
        const fmClause = check.clause;
        if (!fmClause) {
          results.skipped++;
          continue;
        }

        const targetClauses = await findTargetClauses(fmClause);
        if (targetClauses.length === 0) {
          results.skipped++;
          continue;
        }

        const { actual, applicable } = computeActualScore(fmClause, check.selected_option);
        const parentMax = parseFloat(fmClause.max_score) || 0;
        const now = new Date();

        // 设施项写入 facility_score
        if (fmClause.clause_type === 'facility') {
          for (const clause of targetClauses) {
            const clauseMax = parseFloat(clause.max_score) || 0;
            const ratio = parentMax > 0 ? (actual / parentMax) : 0;
            const actualSub = applicable ? (clauseMax * ratio) : 0;
            await FacilityScore.upsert({
              facility_id: facility.id,
              clause_id: clause.id,
              max_score: clauseMax,
              applicable_score: applicable ? clauseMax : 0,
              actual_score: actualSub,
              is_applicable: applicable,
              not_applicable_reason: applicable ? '' : (check.notes || '设施模式不参评'),
              photo_urls: check.photo_urls || [],
              scored_by: userId,
              scored_at: now
            });
            results.facilityScores++;
          }
          continue;
        }

        // 控制项写入 control_item_check
        if (fmClause.clause_type === 'control') {
          for (const clause of targetClauses) {
            await ControlItemCheck.upsert({
              building_id: buildingId,
              clause_id: clause.id,
              is_compliant: check.status === 'passed',
              check_note: check.notes || '',
              photo_urls: check.photo_urls || [],
              checked_by: userId,
              checked_at: now
            });
            results.controlChecks++;
          }
          continue;
        }

        // 系统项写入 score_item
        if (fmClause.clause_type === 'system') {
          for (const clause of targetClauses) {
            const clauseMax = parseFloat(clause.max_score) || 0;
            const ratio = parentMax > 0 ? (actual / parentMax) : 0;
            const actualSub = applicable ? (clauseMax * ratio) : 0;
            await ScoreItem.upsert({
              building_id: buildingId,
              clause_id: clause.id,
              chapter: clause.chapter,
              max_score: clauseMax,
              applicable_score: applicable ? clauseMax : 0,
              actual_score: actualSub,
              is_applicable: applicable,
              not_applicable_reason: applicable ? '' : (check.notes || '设施模式不参评'),
              photo_urls: check.photo_urls || [],
              scored_by: userId,
              scored_at: now
            });
            results.scoreItems++;
          }
          continue;
        }

        results.skipped++;
      }
    }

    return results;
  }
}

module.exports = new FacilityModeMappingService();
