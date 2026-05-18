const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Facility = sequelize.define('Facility', {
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
    comment: '设施类别编码'
  },
  facility_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '设施名称'
  },
  location_description: {
    type: DataTypes.TEXT,
    comment: '位置描述'
  },
  floor_number: {
    type: DataTypes.STRING(20),
    comment: '楼层'
  },
  area_name: {
    type: DataTypes.STRING(100),
    comment: '区域'
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive'),
    defaultValue: 'active'
  },
  created_by: {
    type: DataTypes.STRING(36)
  }
}, {
  tableName: 'facility',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['building_id', 'category_code'] }
  ]
});

module.exports = Facility;
