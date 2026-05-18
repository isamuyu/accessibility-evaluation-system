const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Project = sequelize.define('Project', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  project_code: {
    type: DataTypes.STRING(50),
    unique: true,
    comment: '项目编号'
  },
  project_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '项目名称'
  },
  applicant_name: {
    type: DataTypes.STRING(200),
    comment: '申请单位'
  },
  applicant_contact: {
    type: DataTypes.STRING(100),
    comment: '申请单位联系人'
  },
  applicant_phone: {
    type: DataTypes.STRING(20),
    comment: '申请单位电话'
  },
  project_address: {
    type: DataTypes.TEXT,
    comment: '项目地址'
  },
  evaluation_type: {
    type: DataTypes.ENUM('initial', 're_evaluation', 'pre'),
    allowNull: false,
    comment: '评价类型'
  },
  current_version_id: {
    type: DataTypes.STRING(36),
    comment: '当前版本ID'
  },
  created_by: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '创建人'
  }
}, {
  tableName: 'project',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['project_code'] },
    { fields: ['created_by'] },
    { fields: ['created_at'] }
  ]
});

module.exports = Project;
