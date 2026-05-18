const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Report = sequelize.define('Report', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  building_id: {
    type: DataTypes.STRING(36),
    allowNull: true,
    comment: '建筑ID（项目级报告为空）'
  },
  dimension_score_id: {
    type: DataTypes.STRING(36),
    comment: '维度得分ID'
  },
  report_number: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    comment: '报告编号'
  },
  report_type: {
    type: DataTypes.ENUM('full', 'summary', 'project'),
    defaultValue: 'full',
    comment: '报告类型: full=完整报告, summary=摘要报告, project=项目级报告'
  },
  file_path: {
    type: DataTypes.STRING(500),
    comment: '文件路径'
  },
  file_size: {
    type: DataTypes.BIGINT,
    comment: '文件大小(字节)'
  },
  generated_by: {
    type: DataTypes.STRING(36),
    comment: '生成人'
  },
  generated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'report',
  timestamps: false,
  indexes: [
    { fields: ['building_id'] },
    { fields: ['report_number'] }
  ]
});

module.exports = Report;
