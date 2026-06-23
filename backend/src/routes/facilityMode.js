const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { Op } = require('sequelize');
const { authenticate } = require('../middleware/auth');
const facilityModeMappingService = require('../services/facilityModeMappingService');
const {
  FacilityModeCategory,
  FacilityModeClause,
  FacilityModeInstance,
  FacilityModeCheck,
  Facility,
  Building
} = require('../models');

const router = express.Router();
router.use(authenticate);

// 统一校验结果处理
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ code: 400, message: errors.array()[0].msg, data: null });
  }
  next();
}

// 获取某建筑下所有设施模式类别及实例进度
router.get('/categories/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({ code: 404, message: '建筑不存在', data: null });
    }

    const categories = await FacilityModeCategory.findAll({
      where: { is_active: true },
      order: [['sort_order', 'ASC']],
      include: [{
        model: FacilityModeClause,
        as: 'clauses',
        where: { is_active: true },
        required: false
      }]
    });

    const instances = await FacilityModeInstance.findAll({
      where: { building_id: buildingId },
      include: [{ model: FacilityModeCheck, as: 'checks' }],
      order: [['sort_order', 'ASC'], ['created_at', 'ASC']]
    });

    const instanceMap = new Map();
    for (const inst of instances) {
      if (!instanceMap.has(inst.category_code)) instanceMap.set(inst.category_code, []);
      instanceMap.get(inst.category_code).push(inst);
    }

    const list = categories.map(cat => {
      const catInstances = instanceMap.get(cat.category_code) || [];
      const totalClauses = cat.clauses ? cat.clauses.length : 0;
      let checkedCount = 0;
      for (const inst of catInstances) {
        checkedCount += (inst.checks || []).length;
      }
      return {
        categoryCode: cat.category_code,
        categoryName: cat.category_name,
        chapter: cat.chapter,
        maxScore: cat.max_score,
        instanceCount: catInstances.length,
        totalClauses,
        checkedCount,
        instances: catInstances.map(inst => ({
          id: inst.id,
          name: inst.instance_name,
          location: inst.location,
          checkCount: (inst.checks || []).length
        }))
      };
    });

    res.json({ code: 200, message: 'success', data: { buildingId, categories: list } });
  } catch (error) {
    console.error('获取设施模式类别错误:', error);
    res.status(500).json({ code: 500, message: '获取设施模式类别失败', data: null });
  }
});

// 创建设施实例
router.post('/instances', [
  body('buildingId').notEmpty().withMessage('建筑ID不能为空'),
  body('categoryCode').notEmpty().withMessage('类别编码不能为空'),
  body('instanceName').notEmpty().withMessage('实例名称不能为空')
], handleValidation, async (req, res) => {
  try {
    const { buildingId, categoryCode, instanceName, location } = req.body;
    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({ code: 404, message: '建筑不存在', data: null });
    }
    const category = await FacilityModeCategory.findOne({ where: { category_code: categoryCode } });
    if (!category) {
      return res.status(404).json({ code: 404, message: '设施类别不存在', data: null });
    }

    const count = await FacilityModeInstance.count({ where: { building_id: buildingId, category_code: categoryCode } });
    const instance = await FacilityModeInstance.create({
      building_id: buildingId,
      category_code: categoryCode,
      instance_name: instanceName,
      location: location || '',
      sort_order: count + 1
    });

    // 同步创建 facility 表记录，便于后续映射
    const facility = await Facility.create({
      building_id: buildingId,
      category_code: categoryCode,
      facility_name: instanceName,
      location_description: location || '',
      status: 'active'
    });
    await instance.update({ mapped_facility_id: facility.id });

    res.json({ code: 200, message: '实例创建成功', data: { instanceId: instance.id, facilityId: facility.id } });
  } catch (error) {
    console.error('创建设施实例错误:', error);
    res.status(500).json({ code: 500, message: '创建设施实例失败', data: null });
  }
});

// 删除设施实例
router.delete('/instances/:instanceId', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const instance = await FacilityModeInstance.findByPk(instanceId);
    if (!instance) {
      return res.status(404).json({ code: 404, message: '实例不存在', data: null });
    }
    await FacilityModeCheck.destroy({ where: { instance_id: instanceId } });
    if (instance.mapped_facility_id) {
      await Facility.destroy({ where: { id: instance.mapped_facility_id } });
    }
    await instance.destroy();
    res.json({ code: 200, message: '删除成功', data: null });
  } catch (error) {
    console.error('删除设施实例错误:', error);
    res.status(500).json({ code: 500, message: '删除设施实例失败', data: null });
  }
});

// 获取某个实例下的所有条款及当前审查状态
router.get('/instances/:instanceId/clauses', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const instance = await FacilityModeInstance.findByPk(instanceId);
    if (!instance) {
      return res.status(404).json({ code: 404, message: '实例不存在', data: null });
    }

    const clauses = await FacilityModeClause.findAll({
      where: { category_code: instance.category_code, is_active: true },
      order: [['sort_order', 'ASC']]
    });

    const checks = await FacilityModeCheck.findAll({
      where: { instance_id: instanceId }
    });
    const checkMap = new Map(checks.map(c => [c.clause_id, c]));

    const list = clauses.map(clause => {
      const check = checkMap.get(clause.id);
      return {
        clauseId: clause.id,
        clauseNumber: clause.clause_number,
        standardClauseNumber: clause.standard_clause_number,
        clauseType: clause.clause_type,
        chapter: clause.chapter,
        title: clause.title,
        content: clause.content,
        maxScore: clause.max_score,
        isControl: clause.is_control,
        scoreType: clause.score_type,
        scoreOptions: clause.score_options,
        check: check ? {
          checkId: check.id,
          status: check.status,
          autoScore: check.auto_score,
          selectedOption: check.selected_option,
          notes: check.notes,
          photoUrls: check.photo_urls,
          checkedAt: check.checked_at
        } : null
      };
    });

    res.json({ code: 200, message: 'success', data: { instanceId, instanceName: instance.instance_name, clauses: list } });
  } catch (error) {
    console.error('获取实例条款错误:', error);
    res.status(500).json({ code: 500, message: '获取实例条款失败', data: null });
  }
});

// 批量保存审查结果
router.post('/instances/:instanceId/checks', [
  param('instanceId').notEmpty().withMessage('实例ID不能为空'),
  body('checks').isArray({ min: 1 }).withMessage('审查结果不能为空数组')
], handleValidation, async (req, res) => {
  try {
    const { instanceId } = req.params;
    const { checks } = req.body;
    const instance = await FacilityModeInstance.findByPk(instanceId);
    if (!instance) {
      return res.status(404).json({ code: 404, message: '实例不存在', data: null });
    }

    const results = [];
    for (const item of checks) {
      const clause = await FacilityModeClause.findByPk(item.clauseId);
      if (!clause || clause.category_code !== instance.category_code) {
        continue;
      }
      const status = ['passed', 'failed', 'na'].includes(item.status) ? item.status : 'failed';
      const selectedOption = item.selectedOption || { status };

      let autoScore = 0;
      if (status === 'passed') {
        if (clause.score_type === 'boolean') autoScore = parseFloat(clause.max_score);
      }

      const [check] = await FacilityModeCheck.upsert({
        instance_id: instanceId,
        clause_id: clause.id,
        status,
        auto_score: autoScore,
        selected_option: selectedOption,
        notes: item.notes || '',
        photo_urls: item.photoUrls || [],
        checked_by: req.user.userId,
        checked_at: new Date()
      });
      results.push({ checkId: check.id, clauseId: clause.id, status });
    }

    res.json({ code: 200, message: '保存成功', data: { saved: results.length, results } });
  } catch (error) {
    console.error('保存审查结果错误:', error);
    res.status(500).json({ code: 500, message: '保存审查结果失败', data: null });
  }
});

// 获取建筑总体进度
router.get('/progress/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const totalClauses = await FacilityModeClause.count({ where: { is_active: true } });
    const checkedCount = await FacilityModeCheck.count({
      include: [{
        model: FacilityModeInstance,
        as: 'instance',
        where: { building_id: buildingId },
        required: true
      }]
    });
    const instanceCount = await FacilityModeInstance.count({ where: { building_id: buildingId } });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        instanceCount,
        totalClauses,
        checkedCount,
        progress: totalClauses > 0 ? Math.round((checkedCount / totalClauses) * 100) : 0
      }
    });
  } catch (error) {
    console.error('获取进度错误:', error);
    res.status(500).json({ code: 500, message: '获取进度失败', data: null });
  }
});

// 映射到 Q 维度
router.post('/map/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;
    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({ code: 404, message: '建筑不存在', data: null });
    }

    const result = await facilityModeMappingService.mapToQDimension(buildingId, req.user.userId);
    res.json({ code: 200, message: '映射成功', data: result });
  } catch (error) {
    console.error('映射到Q维度错误:', error);
    res.status(500).json({ code: 500, message: '映射到Q维度失败', data: null });
  }
});

module.exports = router;
