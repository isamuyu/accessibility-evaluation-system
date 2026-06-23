const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityModeClause = sequelize.define('FacilityModeClause', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  clause_number: {
    type: DataTypes.STRING(80),
    allowNull: false,
    unique: true,
    comment: '设施模式内部条款编号（类别编码-原始编号）'
  },
  standard_clause_number: {
    type: DataTypes.STRING(50),
    comment: '对应标准条款编号，用于映射回 standard_clause'
  },
  category_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    comment: '设施模式类别编码'
  },
  chapter: {
    type: DataTypes.ENUM('Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'construction', 'maintenance'),
    allowNull: false,
    comment: '所属章节'
  },
  clause_type: {
    type: DataTypes.ENUM('control', 'facility', 'system'),
    allowNull: false,
    comment: '条款类型'
  },
  title: {
    type: DataTypes.STRING(200),
    comment: '条款标题'
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false,
    comment: '条款内容'
  },
  max_score: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    comment: '满分'
  },
  is_control: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: '是否控制项'
  },
  score_type: {
    type: DataTypes.ENUM('boolean', 'single_choice', 'multiple'),
    allowNull: false,
    comment: '评分类型'
  },
  score_options: {
    type: DataTypes.JSON,
    comment: '评分选项'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'facility_mode_clause',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['category_code'] },
    { fields: ['standard_clause_number'] },
    { fields: ['chapter', 'clause_type'] }
  ]
});

module.exports = FacilityModeClause;
