const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FileRecord = sequelize.define('FileRecord', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  file_name: {
    type: DataTypes.STRING(200),
    allowNull: false
  },
  file_path: {
    type: DataTypes.STRING(500),
    allowNull: false
  },
  file_type: {
    type: DataTypes.STRING(50),
    comment: '文件类型'
  },
  file_size: {
    type: DataTypes.BIGINT
  },
  mime_type: {
    type: DataTypes.STRING(100)
  },
  uploader_id: {
    type: DataTypes.STRING(36)
  },
  related_type: {
    type: DataTypes.STRING(50),
    comment: '关联类型'
  },
  related_id: {
    type: DataTypes.STRING(36),
    comment: '关联ID'
  }
}, {
  tableName: 'file_record',
  timestamps: true,
  createdAt: 'uploaded_at',
  updatedAt: false,
  indexes: [
    { fields: ['related_type', 'related_id'] },
    { fields: ['uploader_id'] }
  ]
});

module.exports = FileRecord;
