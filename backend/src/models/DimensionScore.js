const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DimensionScore = sequelize.define('DimensionScore', {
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
  calculation_version: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    comment: '计算版本'
  },
  
  // Q1
  q1_system_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'S1'
  },
  q1_facility_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'F1(0-10)'
  },
  q1_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'Q1'
  },
  
  // Q2
  q2_system_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'S2'
  },
  q2_facility_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'F2(0-10)'
  },
  q2_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'Q2'
  },
  
  // Q3
  q3_system_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'S3'
  },
  q3_facility_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'F3(0-10)'
  },
  q3_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'Q3'
  },
  
  // Q4 & Q5
  q4_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'Q4'
  },
  q5_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: 'Q5(上限20)'
  },
  
  // 施工与运维
  construction_score: {
    type: DataTypes.DECIMAL(5, 2)
  },
  maintenance_score: {
    type: DataTypes.DECIMAL(5, 2)
  },
  
  // 总体
  total_score: {
    type: DataTypes.DECIMAL(5, 2),
    comment: '总体Q'
  },
  determined_grade: {
    type: DataTypes.ENUM('none', 'one_star', 'two_star', 'three_star'),
    comment: '认定等级'
  },
  
  // 等级校验详情
  grade_check_detail: {
    type: DataTypes.JSON,
    comment: '等级校验详情'
  },
  
  // 设施类别平均分
  facility_category_scores: {
    type: DataTypes.JSON,
    comment: '设施类别平均分'
  },
  
  calculated_by: {
    type: DataTypes.STRING(36)
  },
  calculated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'dimension_score',
  timestamps: false,
  indexes: [
    { unique: true, fields: ['building_id', 'calculation_version'] },
    { fields: ['building_id'] }
  ]
});

module.exports = DimensionScore;
