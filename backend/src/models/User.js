const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.STRING(36),
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4
  },
  username: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
    comment: '登录账号'
  },
  password_hash: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '密码哈希(BCrypt)'
  },
  real_name: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: '真实姓名'
  },
  phone: {
    type: DataTypes.STRING(20),
    comment: '手机号'
  },
  email: {
    type: DataTypes.STRING(100),
    comment: '邮箱'
  },
  role: {
    type: DataTypes.ENUM('admin', 'engineer'),
    allowNull: false,
    defaultValue: 'engineer',
    comment: '角色'
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive'),
    defaultValue: 'active',
    comment: '状态'
  },
  last_login_at: {
    type: DataTypes.DATE,
    comment: '最后登录时间'
  }
}, {
  tableName: 'sys_user',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['username'] },
    { fields: ['role'] }
  ]
});

module.exports = User;
