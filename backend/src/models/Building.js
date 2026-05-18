const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Building = sequelize.define('Building', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  version_id: {
    type: DataTypes.STRING(36),
    allowNull: false,
    comment: '版本ID'
  },
  building_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    comment: '建筑名称'
  },
  building_type: {
    type: DataTypes.ENUM('residential', 'dormitory', 'public_with_accom', 'public_no_accom'),
    allowNull: false,
    comment: '建筑类型'
  },
  floor_area: {
    type: DataTypes.DECIMAL(10, 2),
    comment: '建筑面积(m²)'
  },
  building_height: {
    type: DataTypes.DECIMAL(8, 2),
    comment: '建筑高度(m)'
  },
  floor_count: {
    type: DataTypes.INTEGER,
    comment: '层数'
  },
  completion_date: {
    type: DataTypes.DATEONLY,
    comment: '竣工日期'
  },
  is_within_one_year: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否竣工一年内'
  },
  address: {
    type: DataTypes.TEXT,
    comment: '详细地址'
  },
  sort_order: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '排序'
  }
}, {
  tableName: 'building',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['version_id', 'sort_order'] },
    { fields: ['building_type'] }
  ]
});

module.exports = Building;
