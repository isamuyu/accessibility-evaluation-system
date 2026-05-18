const { Sequelize } = require('sequelize');
require('dotenv').config();

const dbType = process.env.DB_TYPE || 'sqlite';

let sequelize;

if (dbType === 'sqlite') {
  // SQLite 配置（开发测试用）
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: process.env.DB_STORAGE || './database.sqlite',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    define: {
      timestamps: true,
      underscored: true
    }
  });
} else {
  // MySQL 配置（生产环境）
  sequelize = new Sequelize(
    process.env.DB_NAME || 'accessibility_eval',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      dialect: 'mysql',
      logging: process.env.NODE_ENV === 'development' ? console.log : false,
      pool: {
        max: 10,
        min: 0,
        acquire: 30000,
        idle: 10000
      },
      define: {
        charset: 'utf8mb4',
        collate: 'utf8mb4_unicode_ci',
        timestamps: true,
        underscored: true
      }
    }
  );
}

module.exports = sequelize;
