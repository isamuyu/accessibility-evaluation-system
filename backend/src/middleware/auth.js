const jwt = require('jsonwebtoken');
const { User } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// 验证JWT令牌
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 401,
        message: '未提供认证令牌',
        data: null
      });
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      
      // 验证用户是否存在且有效
      const user = await User.findOne({
        where: {
          id: decoded.userId,
          status: 'active'
        }
      });

      if (!user) {
        return res.status(401).json({
          code: 401,
          message: '用户不存在或已被禁用',
          data: null
        });
      }

      req.user = {
        userId: user.id,
        username: user.username,
        realName: user.real_name,
        role: user.role
      };
      
      next();
    } catch (jwtError) {
      return res.status(401).json({
        code: 401,
        message: '无效的认证令牌',
        data: null
      });
    }
  } catch (error) {
    console.error('认证中间件错误:', error);
    return res.status(500).json({
      code: 500,
      message: '认证过程发生错误',
      data: null
    });
  }
};

// 检查角色权限
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        code: 401,
        message: '未认证',
        data: null
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        code: 403,
        message: '权限不足',
        data: null
      });
    }

    next();
  };
};

// 生成JWT令牌
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
};

module.exports = {
  authenticate,
  requireRole,
  generateToken
};
