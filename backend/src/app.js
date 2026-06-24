const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
require('dotenv').config();

const { sequelize } = require('./models');
const { authenticate } = require('./middleware/auth');

// 导入路由
const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const calculateRoutes = require('./routes/calculate');
const clauseRoutes = require('./routes/clauses');
const scoreRoutes = require('./routes/scores');
const reportRoutes = require('./routes/reports');
const facilityModeRoutes = require('./routes/facilityMode');

const app = express();
const PORT = process.env.PORT || 3003;

// 中间件
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静态文件
app.use('/uploads', express.static('uploads'));

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/calculate', calculateRoutes);
app.use('/api/clauses', clauseRoutes);
app.use('/api/scores', scoreRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/facility-mode', facilityModeRoutes);

// 404处理
app.use((req, res) => {
  res.status(404).json({
    code: 404,
    message: '接口不存在',
    data: null
  });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({
    code: 500,
    message: '服务器内部错误',
    data: null
  });
});

// 测试环境直接导出 app，不启动监听
if (process.env.NODE_ENV !== 'test') {
  // 数据库连接并启动服务器
  const startServer = async () => {
    try {
      await sequelize.authenticate();
      console.log('数据库连接成功');

      // 同步模型（开发环境）
      if (process.env.NODE_ENV === 'development') {
        await sequelize.sync({ alter: true });
        console.log('数据库模型同步完成');
      }

      app.listen(PORT, () => {
        console.log(`服务器运行在端口 ${PORT}`);
      });
    } catch (error) {
      console.error('启动失败:', error);
      process.exit(1);
    }
  };

  startServer();
}

module.exports = app;
