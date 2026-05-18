const express = require('express');
const router = express.Router();
const { StandardClause, FacilityCategory, sequelize } = require('../models');
const { authenticate } = require('../middleware/auth');

// 获取标准条文列表
router.get('/', authenticate, async (req, res) => {
  try {
    const { chapter, clauseType, page = 1, pageSize = 50 } = req.query;
    
    const where = {};
    if (chapter) where.chapter = chapter;
    if (clauseType) where.clause_type = clauseType;
    
    const { count, rows } = await StandardClause.findAndCountAll({
      where,
      order: [['chapter', 'ASC'], ['sort_order', 'ASC'], ['clause_number', 'ASC']],
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize)
    });
    
    res.json({
      code: 200,
      message: '获取成功',
      data: {
        list: rows,
        pagination: {
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          total: count
        }
      }
    });
  } catch (error) {
    console.error('获取标准条文失败:', error);
    res.status(500).json({ code: 500, message: '获取失败', data: null });
  }
});

// 获取单个标准条文详情
router.get('/:id', authenticate, async (req, res) => {
  try {
    const clause = await StandardClause.findByPk(req.params.id);
    if (!clause) {
      return res.status(404).json({ code: 404, message: '条文不存在', data: null });
    }
    res.json({ code: 200, message: '获取成功', data: clause });
  } catch (error) {
    console.error('获取条文详情失败:', error);
    res.status(500).json({ code: 500, message: '获取失败', data: null });
  }
});

// 获取设施类别列表
router.get('/categories/list', authenticate, async (req, res) => {
  try {
    const { chapter } = req.query;
    const where = {};
    if (chapter) where.chapter = chapter;
    
    const categories = await FacilityCategory.findAll({
      where,
      order: [['chapter', 'ASC'], ['sort_order', 'ASC']]
    });
    
    res.json({
      code: 200,
      message: '获取成功',
      data: categories
    });
  } catch (error) {
    console.error('获取设施类别失败:', error);
    res.status(500).json({ code: 500, message: '获取失败', data: null });
  }
});

// 按章节获取评分项统计
router.get('/stats/by-chapter', authenticate, async (req, res) => {
  try {
    const stats = await StandardClause.findAll({
      attributes: ['chapter', 'clause_type', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      group: ['chapter', 'clause_type'],
      raw: true
    });
    
    res.json({
      code: 200,
      message: '获取成功',
      data: stats
    });
  } catch (error) {
    console.error('获取统计失败:', error);
    res.status(500).json({ code: 500, message: '获取失败', data: null });
  }
});

module.exports = router;
