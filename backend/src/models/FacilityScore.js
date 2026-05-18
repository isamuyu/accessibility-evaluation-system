const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityScore = sequelize.define('FacilityScore', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  facility_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '设施ID'
  },
  clause_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '条文ID'
  },
  max_score: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    comment: '满分'
  },
  applicable_score: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    comment: '参评分值'
  },
  actual_score: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    comment: '实际得分'
  },
  is_applicable: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  not_applicable_reason: {
    type: DataTypes.TEXT
  },
  photo_urls: {
    type: DataTypes.JSON
  },
  scored_by: {
    type: DataTypes.STRING(36)
  },
  scored_at: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'facility_score',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['facility_id', 'clause_id'] },
    { fields: ['facility_id'] }
  ]
});

module.exports = FacilityScore;
