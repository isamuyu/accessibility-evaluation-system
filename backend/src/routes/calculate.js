const express = require('express');
const { body, validationResult } = require('express-validator');
const { Building, DimensionScore } = require('../models');
const calculationService = require('../services/calculationService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

/**
 * 根据竣工日期自动判断是否一年内（表2/表3选择逻辑）
 * - 有 completionDate 且距今天未满1年 → true（使用表2：竣工一年内阈值）
 * - 有 completionDate 且距今天已超1年 或 无 completionDate → false（使用表3：竣工一年后阈值）
 */
function determineWithinOneYear(building) {
  if (!building || !building.completion_date) return false; // 默认按超过一年处理（使用表3）
  const now = new Date();
  const compDate = new Date(building.completion_date);
  const oneYearLater = new Date(compDate);
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
  return now < oneYearLater;
}

// 预览计算结果（不保存）
router.post('/preview', [
  body('buildingId').notEmpty().withMessage('建筑ID不能为空')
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

    const { buildingId } = req.body;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 执行计算但不保存（根据竣工日期自动选择表2/表3）
    const isWithinOneYear = determineWithinOneYear(building);
    const result = await calculationService.calculateBuildingScore(
      buildingId,
      building.building_type,
      isWithinOneYear,
      req.user.userId
    );

    // 删除刚保存的记录（因为是预览）
    await DimensionScore.destroy({
      where: {
        building_id: buildingId,
        calculation_version: result.calculationVersion
      }
    });

    res.json({
      code: 200,
      message: 'success',
      data: result
    });
  } catch (error) {
    console.error('预览计算错误:', error);
    res.status(500).json({
      code: 500,
      message: '计算过程发生错误: ' + error.message,
      data: null
    });
  }
});

// 执行计算并保存
router.post('/dimension', [
  body('buildingId').notEmpty().withMessage('建筑ID不能为空')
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

    const { buildingId } = req.body;

    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 检查控制项是否全部核查
    const controlCheck = await calculationService.checkControlItems(
      buildingId,
      building.building_type
    );

    if (controlCheck.unchecked > 0) {
      return res.status(422).json({
        code: 422,
        message: `还有${controlCheck.unchecked}项控制项未核查`,
        data: {
          uncheckedItems: controlCheck.details.filter(d => !d.isChecked)
        }
      });
    }

    // 执行计算（根据竣工日期自动选择表2/表3）
    const isWithinOneYear = determineWithinOneYear(building);
    const result = await calculationService.calculateBuildingScore(
      buildingId,
      building.building_type,
      isWithinOneYear,
      req.user.userId
    );

    res.json({
      code: 200,
      message: '计算完成',
      data: result
    });
  } catch (error) {
    console.error('计算错误:', error);
    res.status(500).json({
      code: 500,
      message: '计算过程发生错误: ' + error.message,
      data: null
    });
  }
});

// 获取计算历史
router.get('/history/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;

    // 同时查询建筑信息以获取 isWithinOneYear（根据竣工日期自动计算）
    const building = await Building.findByPk(buildingId);
    const isWithinOneYear = determineWithinOneYear(building);

    const scores = await DimensionScore.findAll({
      where: { building_id: buildingId },
      order: [['calculation_version', 'DESC']]
    });

    const list = scores.map(s => {
      const gradeCheckDetail = s.grade_check_detail || {};
      // 从 grade_check_detail 中提取 controlCheck 信息
      const controlCheck = {
        passed: gradeCheckDetail.controlItems === 'passed',
        total: null,  // 历史数据不存储详情，仅标记 passed 状态
        compliant: null,
        unchecked: null
      };

      return {
        id: s.id,
        version: s.calculation_version,
        q1: s.q1_score,
        q2: s.q2_score,
        q3: s.q3_score,
        q4: s.q4_score,
        q5: s.q5_score,
        construction: s.construction_score,
        maintenance: s.maintenance_score,
        total: s.total_score,
        grade: s.determined_grade,
        gradeCheckDetail,
        controlCheck,  // 增加控制项检查结果
        calculatedAt: s.calculated_at,
        isWithinOneYear,                                    // 根据竣工日期自动计算
        completionDate: building?.completion_date || null,
        floorArea: building?.floor_area || 0               // 面积（供项目汇总加权用）
      };
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        list
      }
    });
  } catch (error) {
    console.error('获取计算历史错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取计算历史过程发生错误',
      data: null
    });
  }
});

module.exports = router;
