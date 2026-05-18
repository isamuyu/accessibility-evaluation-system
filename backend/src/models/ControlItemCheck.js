const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ControlItemCheck = sequelize.define('ControlItemCheck', {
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
  is_compliant: {
    type: DataTypes.BOOLEAN,
    comment: '是否达标'
  },
  check_note: {
    type: DataTypes.TEXT,
    comment: '核查说明'
  },
  photo_urls: {
    type: DataTypes.JSON,
    comment: '照片URL列表'
  },
  checked_by: {
    type: DataTypes.STRING(36),
    comment: '核查人'
  },
  checked_at: {
    type: DataTypes.DATE,
    comment: '核查时间'
  }
}, {
  tableName: 'control_item_check',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['building_id', 'clause_id'] },
    { fields: ['building_id'] }
  ]
});

module.exports = ControlItemCheck;
