const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const StandardClause = sequelize.define('StandardClause', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  clause_number: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
    comment: '条文号(如5.2.1.1)'
  },
  chapter: {
    type: DataTypes.ENUM('Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'construction', 'maintenance', 'control'),
    allowNull: false,
    comment: '所属章节'
  },
  clause_type: {
    type: DataTypes.ENUM('system', 'facility', 'control', 'bonus'),
    allowNull: false,
    comment: '条文类型'
  },
  category_code: {
    type: DataTypes.STRING(20),
    comment: '设施类别编码(仅设施分)'
  },
  parent_clause: {
    type: DataTypes.STRING(20),
    comment: '父级条文号'
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '条文描述'
  },
  max_score: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    comment: '满分值'
  },
  score_type: {
    type: DataTypes.ENUM('boolean', 'single_choice', 'multiple', 'calculated'),
    allowNull: false,
    comment: '评分类型'
  },
  score_options: {
    type: DataTypes.JSON,
    comment: '评分选项(单选/多选时)'
  },
  applicable_building_types: {
    type: DataTypes.JSON,
    comment: '适用建筑类型'
  },
  reference_standard: {
    type: DataTypes.STRING(100),
    comment: '引用标准'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '排序'
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否启用'
  },
  version: {
    type: DataTypes.STRING(10),
    defaultValue: '2022',
    comment: '标准版本'
  }
}, {
  tableName: 'standard_clause',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['clause_number'] },
    { fields: ['chapter', 'clause_type', 'is_active'] },
    { fields: ['category_code'] }
  ]
});

module.exports = StandardClause;
