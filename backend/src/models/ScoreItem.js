const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ScoreItem = sequelize.define('ScoreItem', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  building_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '建筑ID'
  },
  clause_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '条文ID'
  },
  chapter: {
    type: DataTypes.ENUM('Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'construction', 'maintenance'),
    allowNull: false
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
    defaultValue: true,
    comment: '是否参评'
  },
  not_applicable_reason: {
    type: DataTypes.TEXT,
    comment: '不参评原因'
  },
  photo_urls: {
    type: DataTypes.JSON,
    comment: '照片URL'
  },
  scored_by: {
    type: DataTypes.STRING(36),
    comment: '评分人'
  },
  scored_at: {
    type: DataTypes.DATE,
    comment: '评分时间'
  }
}, {
  tableName: 'score_item',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['building_id', 'clause_id'] },
    { fields: ['building_id', 'chapter'] }
  ]
});

module.exports = ScoreItem;
