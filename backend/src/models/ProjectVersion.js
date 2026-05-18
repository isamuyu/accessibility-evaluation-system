const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ProjectVersion = sequelize.define('ProjectVersion', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  project_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '项目ID'
  },
  version_number: {
    type: DataTypes.INTEGER,
    allowNull: false,
    comment: '版本号'
  },
  version_type: {
    type: DataTypes.ENUM('initial', 're_evaluation', 'pre'),
    allowNull: false,
    comment: '版本类型'
  },
  status: {
    type: DataTypes.ENUM('draft', 'submitted', 'scoring', 'scored', 'calculated', 'completed'),
    defaultValue: 'draft',
    comment: '状态'
  },
  progress_control: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '控制项进度(%)'
  },
  progress_system: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '系统评分进度(%)'
  },
  progress_facility: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '设施评分进度(%)'
  },
  created_by: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '创建人'
  },
  submitted_at: {
    type: DataTypes.DATE,
    comment: '提交时间'
  },
  completed_at: {
    type: DataTypes.DATE,
    comment: '完成时间'
  },
  previous_version_id: {
    type: DataTypes.STRING(36),
    comment: '上一版本ID'
  },
  remark: {
    type: DataTypes.TEXT,
    comment: '备注'
  }
}, {
  tableName: 'project_version',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['project_id', 'version_number'] },
    { fields: ['created_by'] },
    { fields: ['status'] }
  ]
});

module.exports = ProjectVersion;
