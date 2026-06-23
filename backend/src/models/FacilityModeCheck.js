const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityModeCheck = sequelize.define('FacilityModeCheck', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  instance_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '设施实例ID'
  },
  clause_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '条款ID'
  },
  status: {
    type: DataTypes.ENUM('passed', 'failed', 'na'),
    defaultValue: 'failed',
    comment: '审查状态'
  },
  auto_score: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 0,
    comment: '自动计算得分'
  },
  selected_option: {
    type: DataTypes.JSON,
    comment: '用户选择内容'
  },
  notes: {
    type: DataTypes.TEXT
  },
  photo_urls: {
    type: DataTypes.JSON
  },
  checked_by: {
    type: DataTypes.STRING(36)
  },
  checked_at: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'facility_mode_check',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['instance_id', 'clause_id'] },
    { fields: ['instance_id'] }
  ]
});

module.exports = FacilityModeCheck;
