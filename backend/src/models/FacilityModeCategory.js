const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityModeCategory = sequelize.define('FacilityModeCategory', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  category_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    unique: true,
    comment: '设施模式类别编码'
  },
  category_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '类别名称'
  },
  chapter: {
    type: DataTypes.ENUM('Q1', 'Q2', 'Q3', 'Q4'),
    allowNull: false,
    comment: '所属章节'
  },
  max_score: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    comment: '类别满分'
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
  tableName: 'facility_mode_category',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = FacilityModeCategory;
