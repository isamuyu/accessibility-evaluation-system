const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityCategory = sequelize.define('FacilityCategory', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  category_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
    comment: '类别编码'
  },
  category_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '类别名称'
  },
  chapter: {
    type: DataTypes.ENUM('Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'construction', 'maintenance'),
    allowNull: false,
    comment: '所属章节'
  },
  max_score: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 10,
    comment: '该类满分'
  },
  description: {
    type: DataTypes.TEXT,
    comment: '说明'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'facility_category',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['category_code'] },
    { fields: ['chapter', 'sort_order'] }
  ]
});

module.exports = FacilityCategory;
