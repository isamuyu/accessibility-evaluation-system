const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { Op } = require('sequelize');
const { 
  ControlItemCheck, 
  ScoreItem, 
  Facility, 
  FacilityScore,
  FacilityCategory,
  Building,
  ProjectVersion,
  StandardClause 
} = require('../models');
const sequelize = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// ========== 控制项核查 ==========

// 获取建筑的控制项核查列表
router.get('/control/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const { chapter } = req.query;

    // 验证建筑存在
    const building = await Building.findByPk(buildingId);

    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 根据竣工日期判断是否一年内，超过一年则不返回施工验收项
    let isWithinOneYear = false;
    if (building.completion_date) {
      const now = new Date();
      const compDate = new Date(building.completion_date);
      if (!isNaN(compDate.getTime())) {
        const oneYearLater = new Date(compDate);
        oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
        isWithinOneYear = (now < oneYearLater);
      }
    }

    // 获取该建筑类型的控制项
    const where = { 
      clause_type: 'control'
    };
    if (chapter) where.chapter = chapter;
    // 超过一年的建筑，排除施工验收章节
    if (!isWithinOneYear && !chapter) {
      where.chapter = { [Op.ne]: 'construction' };
    }

    const clauses = await StandardClause.findAll({ where });

    // 按 clause_number 自然排序（避免 "10.1" 排在 "2.1" 前面）
    clauses.sort((a, b) => {
      const aStr = a.clause_number || '';
      const bStr = b.clause_number || '';
      return aStr.localeCompare(bStr, undefined, { numeric: true, sensitivity: 'base' });
    });

    // 获取已有的核查记录
    const checks = await ControlItemCheck.findAll({
      where: { building_id: buildingId }
    });

    const checkMap = new Map(checks.map(c => [c.clause_id, c]));

    const list = clauses.map(clause => {
      const check = checkMap.get(clause.id);
      return {
        checkId: check?.id,
        clauseId: clause.id,
        clauseCode: clause.clause_number,
        chapterCode: clause.chapter,
        itemName: clause.description.substring(0, 30) + '...',
        itemContent: clause.description,
        checkMethod: clause.score_type,
        checkResult: check ? (check.is_compliant ? 'passed' : 'failed') : 'pending',
        issueDescription: check?.check_note || '',
        photoUrls: check?.photo_urls || [],
        checkedAt: check?.checked_at,
        checkedBy: check?.checked_by
      };
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        buildingType: building.building_type,
        total: list.length,
        passed: list.filter(i => i.checkResult === 'passed').length,
        failed: list.filter(i => i.checkResult === 'failed').length,
        pending: list.filter(i => i.checkResult === 'pending').length,
        list
      }
    });
  } catch (error) {
    console.error('获取控制项列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取控制项列表过程发生错误',
      data: null
    });
  }
});

// 提交控制项核查
router.post('/control/:buildingId', [
  body('clauseId').notEmpty().withMessage('条款ID不能为空'),
  body('checkResult').isIn(['passed', 'failed', 'pending']).withMessage('核查结果无效')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { buildingId } = req.params;
    const { clauseId, checkResult, issueDescription, photoUrls } = req.body;

    // 验证建筑存在
    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 查找或创建核查记录
    const [check, created] = await ControlItemCheck.findOrCreate({
      where: { building_id: buildingId, clause_id: clauseId },
      defaults: {
        building_id: buildingId,
        clause_id: clauseId,
        is_compliant: checkResult === 'passed',
        check_note: issueDescription || '',
        photo_urls: photoUrls || [],
        checked_by: req.user.userId,
        checked_at: new Date()
      }
    });

    if (!created) {
      await check.update({
        is_compliant: checkResult === 'passed',
        check_note: issueDescription || '',
        photo_urls: photoUrls || check.photo_urls,
        checked_by: req.user.userId,
        checked_at: new Date()
      });
    }

    res.json({
      code: 200,
      message: '核查记录保存成功',
      data: {
        checkId: check.id,
        clauseId,
        checkResult,
        checkedAt: check.checked_at
      }
    });
  } catch (error) {
    console.error('保存控制项核查错误:', error);
    res.status(500).json({
      code: 500,
      message: '保存核查记录过程发生错误',
      data: null
    });
  }
});

// ========== 系统评分项 ==========

// 获取建筑的系统评分项
router.get('/system/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const { chapter } = req.query;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 根据竣工日期判断是否一年内，超过一年则不返回施工验收项
    let isWithinOneYear = false;
    if (building.completion_date) {
      const now = new Date();
      const compDate = new Date(building.completion_date);
      if (!isNaN(compDate.getTime())) {
        const oneYearLater = new Date(compDate);
        oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
        isWithinOneYear = (now < oneYearLater);
      }
    }

    // 获取系统评分项 (包含 system 和 bonus 类型，Q5是bonus类型)
    const where = {
      clause_type: { [Op.in]: ['system', 'bonus'] }
    };
    if (chapter) where.chapter = chapter;
    // 超过一年的建筑，排除施工验收章节
    if (!isWithinOneYear && !chapter) {
      where.chapter = { [Op.in]: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'maintenance'] };
    }

    const clauses = await StandardClause.findAll({ where });

    // 按 clause_number 自然排序（避免 "10.1" 排在 "2.1" 前面）
    clauses.sort((a, b) => {
      const aStr = a.clause_number || '';
      const bStr = b.clause_number || '';
      return aStr.localeCompare(bStr, undefined, { numeric: true, sensitivity: 'base' });
    });

    // 获取已有的评分记录
    const scores = await ScoreItem.findAll({
      where: { building_id: buildingId }
    });

    const scoreMap = new Map(scores.map(s => [s.clause_id, s]));

    const list = clauses.map(clause => {
      const score = scoreMap.get(clause.id);
      return {
        scoreId: score?.id,
        clauseId: clause.id,
        clauseCode: clause.clause_number,
        chapterCode: clause.chapter,
        dimensionCode: clause.chapter,
        itemName: clause.description.substring(0, 30) + '...',
        itemContent: clause.description,
        scoreStandard: clause.score_options,
        maxScore: clause.max_score,
        score: score?.actual_score ?? null,
        applicableScore: score?.applicable_score ?? clause.max_score,
        isApplicable: score?.is_applicable ?? true,
        notApplicableReason: score?.not_applicable_reason || '',
        photoUrls: score?.photo_urls || [],
        scoredAt: score?.scored_at,
        scoredBy: score?.scored_by
      };
    });

    // 按维度分组
    const chapterNames = {
      Q1: 'Q1 通行与游览', Q2: 'Q2 无障碍服务设施', Q3: 'Q3 居住无障碍',
      Q4: 'Q4 信息交流', Q5: 'Q5 创新与提升',
      construction: '施工验收', maintenance: '运行维护'
    };

    const dimensions = {};
    list.forEach(item => {
      const dimCode = item.dimensionCode || 'other';
      if (!dimensions[dimCode]) {
        dimensions[dimCode] = {
          dimensionCode: dimCode,
          dimensionName: chapterNames[dimCode] || dimCode,
          items: [],
          totalItems: 0,
          scoredItems: 0,
          totalMaxScore: 0,
          totalScore: 0
        };
      }
      dimensions[dimCode].items.push(item);
      dimensions[dimCode].totalItems++;
      dimensions[dimCode].totalMaxScore += parseFloat(item.maxScore) || 0;
      if (item.score !== null) {
        dimensions[dimCode].totalScore += parseFloat(item.score) || 0;
        dimensions[dimCode].scoredItems++;
      }
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        buildingType: building.building_type,
        totalItems: list.length,
        scoredItems: list.filter(i => i.score !== null).length,
        dimensions: Object.values(dimensions)
      }
    });
  } catch (error) {
    console.error('获取系统评分项错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取系统评分项过程发生错误',
      data: null
    });
  }
});

// 提交系统评分
router.post('/system/:buildingId', [
  body('clauseId').notEmpty().withMessage('条款ID不能为空'),
  body('score').isFloat({ min: 0 }).withMessage('评分必须为非负数'),
  body('deduction').optional().isFloat({ min: 0 }).withMessage('扣分必须为非负数')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { buildingId } = req.params;
    const { clauseId, score, isApplicable = true, notApplicableReason, photoUrls } = req.body;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 验证条款存在并获取最大分值
    const clause = await StandardClause.findByPk(clauseId);
    if (!clause) {
      return res.status(404).json({
        code: 404,
        message: '评分项不存在',
        data: null
      });
    }

    if (score > clause.max_score) {
      return res.status(400).json({
        code: 400,
        message: `评分不能超过最大分值 ${clause.max_score}`,
        data: null
      });
    }

    // 查找或创建评分记录
    const [scoreRecord, created] = await ScoreItem.findOrCreate({
      where: { building_id: buildingId, clause_id: clauseId },
      defaults: {
        building_id: buildingId,
        clause_id: clauseId,
        chapter: clause.chapter,
        max_score: clause.max_score,
        applicable_score: isApplicable ? clause.max_score : 0,
        actual_score: isApplicable ? score : 0,
        is_applicable: isApplicable,
        not_applicable_reason: notApplicableReason || '',
        photo_urls: photoUrls || [],
        scored_by: req.user.userId,
        scored_at: new Date()
      }
    });

    if (!created) {
      await scoreRecord.update({
        applicable_score: isApplicable ? clause.max_score : 0,
        actual_score: isApplicable ? score : 0,
        is_applicable: isApplicable,
        not_applicable_reason: notApplicableReason || '',
        photo_urls: photoUrls || scoreRecord.photo_urls,
        scored_by: req.user.userId,
        scored_at: new Date()
      });
    }

    res.json({
      code: 200,
      message: '评分保存成功',
      data: {
        scoreId: scoreRecord.id,
        clauseId,
        score,
        scoredAt: scoreRecord.scored_at
      }
    });
  } catch (error) {
    console.error('保存系统评分错误:', error);
    res.status(500).json({
      code: 500,
      message: '保存评分过程发生错误',
      data: null
    });
  }
});

// ========== 设施评分 ==========

// 获取建筑的设施评分（按章节分组）
router.get('/facility/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const { chapter } = req.query;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 查询设施类别
    const categoryWhere = {};
    if (chapter) categoryWhere.chapter = chapter;

    const categories = await FacilityCategory.findAll({
      where: categoryWhere,
      order: [['sort_order', 'ASC']]
    });
    const categoryCodes = categories.map(c => c.category_code);

    // 仅保留有设施评分项的标准条款的类别
    const scoredCategoryRows = await StandardClause.findAll({
      where: {
        clause_type: 'facility',
        category_code: { [Op.in]: categoryCodes }
      },
      attributes: ['category_code'],
      group: ['category_code'],
      raw: true
    });
    const scoredCategoryCodes = new Set(scoredCategoryRows.map(r => r.category_code));

    const validCategories = categories.filter(c => scoredCategoryCodes.has(c.category_code));

    // 查询该建筑的设施（仅属于有评分项类别的设施）
    const facilities = await Facility.findAll({
      where: {
        building_id: buildingId,
        category_code: { [Op.in]: Array.from(scoredCategoryCodes) }
      },
      order: [['created_at', 'ASC']]
    });

    // 查询设施评分
    const facilityIds = facilities.map(f => f.id);
    const facilityScores = await FacilityScore.findAll({
      where: { facility_id: facilityIds }
    });
    // 按设施ID分组统计评分记录
    const scoreMap = new Map();
    facilityScores.forEach(s => {
      if (!scoreMap.has(s.facility_id)) {
        scoreMap.set(s.facility_id, []);
      }
      scoreMap.get(s.facility_id).push(s);
    });

    // 按章节分组
    const chapterNames = {
      Q1: 'Q1 通行与游览', Q2: 'Q2 无障碍服务设施', Q3: 'Q3 居住无障碍',
      Q4: 'Q4 信息交流', Q5: 'Q5 创新与提升',
      construction: '施工验收', maintenance: '运行维护'
    };

    const result = [];
    categories.forEach(cat => {
      if (!scoredCategoryCodes.has(cat.category_code)) return;

      const catFacilities = facilities.filter(f => f.category_code === cat.category_code);
      // 统计已评分的设施数量（至少有一个评分项的设施）
      const scoredCount = catFacilities.filter(f => {
        const scores = scoreMap.get(f.id) || [];
        return scores.some(s => s.actual_score !== null);
      }).length;

      // 计算该类别的总分数和最大分数
      let totalScore = 0;
      let totalMaxScore = 0;
      const facilitiesWithScores = catFacilities.map(f => {
        const scores = scoreMap.get(f.id) || [];
        const hasScore = scores.some(s => s.actual_score !== null);
        // 计算设施得分：实际得分总和 / 适用评分项总分值 * 10
        const applicableItems = scores.filter(s => s.is_applicable !== false);
        const actualSum = applicableItems.length > 0
          ? applicableItems.reduce((sum, s) => sum + parseFloat(s.actual_score || 0), 0)
          : 0;
        const maxSum = applicableItems.length > 0
          ? applicableItems.reduce((sum, s) => sum + parseFloat(s.applicable_score || 0), 0)
          : 0;
        
        const facilityScore = maxSum > 0 ? (actualSum / maxSum) * 10 : 0;
        
        const facilityMaxScore = 10; // 设施得分归一化为0-10分
        const facilityActualScore = hasScore ? facilityScore : 0;
        totalScore += facilityActualScore;
        totalMaxScore += facilityMaxScore;
        
        return {
          facilityId: f.id,
          facilityName: f.facility_name,
          categoryCode: f.category_code,
          categoryName: cat.category_name,
          chapter: cat.chapter,
          location: f.location_description,
          specification: f.area_name,
          actualScore: hasScore ? facilityScore : null,
          maxScore: facilityMaxScore,
          rawActualSum: actualSum,
          rawMaxSum: maxSum,
          createdAt: f.created_at
        };
      });

      result.push({
        categoryCode: cat.category_code,
        categoryName: cat.category_name,
        chapter: cat.chapter,
        totalItems: catFacilities.length,
        scoredItems: scoredCount,
        totalScore: totalScore,
        totalMaxScore: totalMaxScore,
        facilities: facilitiesWithScores
      });
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        categories: result.filter(r => r.totalItems > 0)
      }
    });
  } catch (error) {
    console.error('获取设施评分错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取设施评分过程发生错误',
      data: null
    });
  }
});

// 获取建筑的设施列表
router.get('/facilities/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const { categoryCode } = req.query;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 查询设施（仅属于有设施评分项类别的设施）
    const scoredCategoryRows = await StandardClause.findAll({
      where: {
        clause_type: 'facility',
        category_code: { [Op.not]: null }
      },
      attributes: ['category_code'],
      group: ['category_code'],
      raw: true
    });
    const scoredCategoryCodes = new Set(scoredCategoryRows.map(r => r.category_code));

    const where = { 
      building_id: buildingId,
      category_code: { [Op.in]: Array.from(scoredCategoryCodes) }
    };
    if (categoryCode) where.category_code = categoryCode;

    const facilities = await Facility.findAll({
      where,
      order: [['created_at', 'ASC']]
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        total: facilities.length,
        list: facilities.map(f => ({
          facilityId: f.id,
          facilityName: f.facility_name,
          categoryCode: f.category_code,
          location: f.location_description,
          specification: f.area_name,
          createdAt: f.created_at
        }))
      }
    });
  } catch (error) {
    console.error('获取设施列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取设施列表过程发生错误',
      data: null
    });
  }
});

// 添加设施
router.post('/facilities/:buildingId', [
  body('facilityName').notEmpty().withMessage('设施名称不能为空'),
  body('categoryCode').notEmpty().withMessage('设施类别不能为空')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { buildingId } = req.params;
    const { facilityName, categoryCode, location, quantity, specification } = req.body;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    const facility = await Facility.create({
      building_id: buildingId,
      facility_name: facilityName,
      category_code: categoryCode,
      location_description: location || '',
      area_name: specification || '',
      created_by: req.user.userId,
      status: 'active'
    });

    res.json({
      code: 200,
      message: '设施添加成功',
      data: {
        facilityId: facility.id,
        facilityName,
        categoryCode,
        createdAt: facility.created_at
      }
    });
  } catch (error) {
    console.error('添加设施错误:', error);
    res.status(500).json({
      code: 500,
      message: '添加设施过程发生错误',
      data: null
    });
  }
});

// 更新设施信息
router.put('/facilities/:facilityId', [
  body('facilityName').trim().optional().notEmpty().withMessage('设施名称不能为空'),
  body('location').trim().optional(),
  body('specification').trim().optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ code: 400, message: errors.array()[0].msg, data: null });
    }

    const { facilityId } = req.params;
    const { facilityName, location, specification } = req.body;

    const facility = await Facility.findByPk(facilityId);
    if (!facility) {
      return res.status(404).json({ code: 404, message: '设施不存在', data: null });
    }

    await facility.update({
      ...(facilityName !== undefined && { facility_name: facilityName }),
      ...(location !== undefined && { location_description: location }),
      ...(specification !== undefined && { area_name: specification })
    });

    res.json({
      code: 200,
      message: '设施信息更新成功',
      data: { facilityId }
    });
  } catch (error) {
    console.error('更新设施错误:', error);
    res.status(500).json({ code: 500, message: '更新设施过程发生错误', data: null });
  }
});

// 删除设施
router.delete('/facilities/:facilityId', async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { facilityId } = req.params;

    const facility = await Facility.findByPk(facilityId, { transaction });
    if (!facility) {
      await transaction.rollback();
      return res.status(404).json({
        code: 404,
        message: '设施不存在',
        data: null
      });
    }

    // 删除关联的评分记录（在事务中）
    await FacilityScore.destroy({
      where: { facility_id: facilityId },
      transaction
    });

    // 删除设施
    await facility.destroy({ transaction });

    await transaction.commit();

    res.json({
      code: 200,
      message: '设施删除成功',
      data: { facilityId }
    });
  } catch (error) {
    await transaction.rollback();
    console.error('删除设施错误:', error);
    res.status(500).json({
      code: 500,
      message: '删除设施过程发生错误: ' + error.message,
      data: null
    });
  }
});

// 获取设施的评分项
router.get('/facility-scores/:facilityId', async (req, res) => {
  try {
    const { facilityId } = req.params;

    const facility = await Facility.findByPk(facilityId, {
      include: [{
        model: Building,
        as: 'building'
      }]
    });

    if (!facility) {
      return res.status(404).json({
        code: 404,
        message: '设施不存在',
        data: null
      });
    }

    // 获取该设施类别的评分项
    const clauses = await StandardClause.findAll({
      where: {
        clause_type: 'facility',
        category_code: facility.category_code
      }
    });

    // 按 clause_number 自然排序
    clauses.sort((a, b) => {
      const aStr = a.clause_number || '';
      const bStr = b.clause_number || '';
      return aStr.localeCompare(bStr, undefined, { numeric: true, sensitivity: 'base' });
    });

    // 获取已有的评分记录
    const scores = await FacilityScore.findAll({
      where: { facility_id: facilityId }
    });

    const scoreMap = new Map(scores.map(s => [s.clause_id, s]));

    const list = clauses.map(clause => {
      const score = scoreMap.get(clause.id);
      return {
        scoreId: score?.id,
        clauseId: clause.id,
        clauseCode: clause.clause_number,
        itemName: clause.description.substring(0, 30) + '...',
        itemContent: clause.description,
        scoreStandard: clause.score_options,
        maxScore: clause.max_score,
        score: score?.actual_score ?? null,
        applicableScore: score?.applicable_score ?? clause.max_score,
        isApplicable: score?.is_applicable ?? true,
        notApplicableReason: score?.not_applicable_reason || '',
        photoUrls: score?.photo_urls || [],
        scoredAt: score?.scored_at,
        scoredBy: score?.scored_by
      };
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        facilityId,
        facilityName: facility.facility_name,
        categoryCode: facility.category_code,
        totalItems: list.length,
        scoredItems: list.filter(i => i.score !== null).length,
        list
      }
    });
  } catch (error) {
    console.error('获取设施评分项错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取设施评分项过程发生错误',
      data: null
    });
  }
});

// 提交设施评分
router.post('/facility-scores/:facilityId', [
  body('clauseId').notEmpty().withMessage('条款ID不能为空'),
  body('score').isFloat({ min: 0 }).withMessage('评分必须为非负数')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { facilityId } = req.params;
    const { clauseId, score, isApplicable = true, notApplicableReason, photoUrls } = req.body;

    const facility = await Facility.findByPk(facilityId);
    if (!facility) {
      return res.status(404).json({
        code: 404,
        message: '设施不存在',
        data: null
      });
    }

    // 验证条款
    const clause = await StandardClause.findByPk(clauseId);
    if (!clause) {
      return res.status(404).json({
        code: 404,
        message: '评分项不存在',
        data: null
      });
    }

    if (score > clause.max_score) {
      return res.status(400).json({
        code: 400,
        message: `评分不能超过最大分值 ${clause.max_score}`,
        data: null
      });
    }

    // 查找或创建评分记录
    const [scoreRecord, created] = await FacilityScore.findOrCreate({
      where: { facility_id: facilityId, clause_id: clauseId },
      defaults: {
        facility_id: facilityId,
        clause_id: clauseId,
        max_score: clause.max_score,
        applicable_score: isApplicable ? clause.max_score : 0,
        actual_score: isApplicable ? score : 0,
        is_applicable: isApplicable,
        not_applicable_reason: notApplicableReason || '',
        photo_urls: photoUrls || [],
        scored_by: req.user.userId,
        scored_at: new Date()
      }
    });

    if (!created) {
      await scoreRecord.update({
        applicable_score: isApplicable ? clause.max_score : 0,
        actual_score: isApplicable ? score : 0,
        is_applicable: isApplicable,
        not_applicable_reason: notApplicableReason || '',
        photo_urls: photoUrls || scoreRecord.photo_urls,
        scored_by: req.user.userId,
        scored_at: new Date()
      });
    }

    res.json({
      code: 200,
      message: '设施评分保存成功',
      data: {
        scoreId: scoreRecord.id,
        clauseId,
        score,
        scoredAt: scoreRecord.scored_at
      }
    });
  } catch (error) {
    console.error('保存设施评分错误:', error);
    res.status(500).json({
      code: 500,
      message: '保存设施评分过程发生错误',
      data: null
    });
  }
});

// 获取评分进度汇总（按建筑类型过滤适用条款）
router.get('/progress/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 建筑类型：用于过滤适用条款
    // applicable_building_types 为 null 表示适用所有类型
    const buildingType = building.building_type;

    // 根据建筑类型确定参评章节（与 calculationService.js 一致）
    const BUILDING_APPLICABLE_CHAPTERS = {
      residential:      ['Q1', 'Q3', 'Q4'],        // 住宅：Q1、Q3、Q4
      dormitory:        ['Q1', 'Q2', 'Q3', 'Q4'],  // 宿舍：Q1-Q4
      public_with_accom:['Q1', 'Q2', 'Q3', 'Q4'], // 含住宿公建：Q1-Q4
      public_no_accom:  ['Q1', 'Q2', 'Q4']        // 不含住宿公建：Q1、Q2、Q4
    };
    const applicableChapters = BUILDING_APPLICABLE_CHAPTERS[buildingType] || ['Q1', 'Q2', 'Q3', 'Q4'];

    // SQLite 的 Op.contains 对 JSON 数组行为不一致，改用 JSON.stringify 匹配
    // 过滤条件：applicable_building_types 为 null（适用全部），或 JSON 数组中包含当前建筑类型
    const typeFilter = {
      [Op.or]: [
        { applicable_building_types: null },
        // 使用 LIKE 匹配 JSON 字符串中的建筑类型
        { applicable_building_types: { [Op.like]: `%${buildingType}%` } }
      ]
    };

    // 控制项进度（按建筑类型过滤 AND 按章节过滤）
    // 先获取参评章节的控制项 ID 列表
    const applicableControlClauses = await StandardClause.findAll({
      where: {
        clause_type: 'control',
        chapter: applicableChapters,
        ...typeFilter
      },
      attributes: ['id']
    });
    const applicableControlClauseIds = applicableControlClauses.map(c => c.id);
    const controlTotal = applicableControlClauseIds.length;

    // 只统计参评章节中已检查的控制项数
    const controlChecked = applicableControlClauseIds.length > 0
      ? await ControlItemCheck.count({
          where: {
            building_id: buildingId,
            clause_id: applicableControlClauseIds,
            is_compliant: { [Op.ne]: null }
          }
        })
      : 0;

    // 系统评分项进度（按建筑类型过滤 AND 按章节过滤）
    // 先获取参评章节的系统项 ID 列表
    const applicableSystemClauses = await StandardClause.findAll({
      where: {
        clause_type: 'system',
        chapter: applicableChapters,  // 只统计参评章节的系统项
        ...typeFilter
      },
      attributes: ['id']
    });
    const applicableSystemClauseIds = applicableSystemClauses.map(c => c.id);
    const systemTotal = applicableSystemClauseIds.length;

    // 只统计参评章节中已评分的系统项数
    const systemScored = applicableSystemClauseIds.length > 0
      ? await ScoreItem.count({
          where: {
            building_id: buildingId,
            clause_id: applicableSystemClauseIds
          }
        })
      : 0;

    // 设施评分进度 - 基于实际评分项总数计算（只统计参评章节）
    const facilityCount = await Facility.count({ where: { building_id: buildingId } });
    const facilities = await Facility.findAll({
      where: { building_id: buildingId },
      attributes: ['id', 'category_code']
    });
    const facilityIdList = facilities.map(f => f.id);

    let facilityTotalItems = 0;
    let facilityScoreCount = 0;

    if (facilityIdList.length > 0) {
      facilityScoreCount = await FacilityScore.count({
        where: { facility_id: { [Op.in]: facilityIdList } }
      });
      // 统计所有设施类别对应的评分项总数（同样按建筑类型和章节过滤）
      const categoryCodes = [...new Set(facilities.map(f => f.category_code))];
      for (const code of categoryCodes) {
        const count = await StandardClause.count({
          where: {
            clause_type: 'facility',
            category_code: code,
            chapter: applicableChapters,  // 只统计参评章节的设施项
            ...typeFilter
          }
        });
        const facilityCountOfCode = facilities.filter(f => f.category_code === code).length;
        facilityTotalItems += count * facilityCountOfCode;
      }
    }

    // 计算进度：total 为 0 表示该类没有适用的评分项，视为 100%（无需评价=已完成）
    const controlProgress = controlTotal > 0 ? Math.round((controlChecked / controlTotal) * 100) : 100;
    const systemProgress = systemTotal > 0 ? Math.round((systemScored / systemTotal) * 100) : 100;
    const facilityProgress = facilityTotalItems > 0 ? Math.round((facilityScoreCount / facilityTotalItems) * 100) : 100;

    // 调试日志
    console.log(`[进度检查] buildingId=${buildingId}, buildingType=${buildingType}`);
    console.log(`  参评章节: [${applicableChapters.join(', ')}]`);
    console.log(`  控制项: total=${controlTotal}, checked=${controlChecked}, progress=${controlProgress}%`);
    console.log(`  系统项: total=${systemTotal}, scored=${systemScored}, progress=${systemProgress}%`);
    console.log(`  设施项: total=${facilityTotalItems}, scored=${facilityScoreCount}, progress=${facilityProgress}%`);

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        buildingType,
        applicableChapters,  // 返回参评章节便于调试
        complete: controlProgress === 100 && systemProgress === 100 && facilityProgress === 100,
        control: {
          total: controlTotal,
          checked: controlChecked,
          progress: controlProgress
        },
        system: {
          total: systemTotal,
          scored: systemScored,
          progress: systemProgress
        },
        facility: {
          count: facilityCount,
          totalItems: facilityTotalItems,
          scored: facilityScoreCount,
          progress: facilityProgress
        }
      }
    });
  } catch (error) {
    console.error('获取评分进度错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取评分进度过程发生错误',
      data: null
    });
  }
});

module.exports = router;
