const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FacilityModeInstance = sequelize.define('FacilityModeInstance', {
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
  category_code: {
    type: DataTypes.STRING(20),
    allowNull: false,
    comment: '设施模式类别编码'
  },
  instance_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '实例名称'
  },
  location: {
    type: DataTypes.TEXT,
    comment: '位置描述'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  mapped_facility_id: {
    type: DataTypes.STRING(36),
    comment: '映射到 facility 表的设施ID'
  }
}, {
  tableName: 'facility_mode_instance',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['building_id', 'category_code'] }
  ]
});

module.exports = FacilityModeInstance;
