# 民用建筑无障碍设施评价系统

基于 T/CNAEC 1304—2022《民用建筑无障碍设施评价标准》的轻量级认证系统。

## 系统概述

本系统为认证工程师提供建筑无障碍设施评价的工具，支持：

- 项目创建与管理
- 控制项核查
- 系统评分录入（Q1~Q5、施工验收、运行维护）
- 设施评分录入（13类设施）
- 自动计算得分与等级认定
- 认证报告生成

## 技术栈

- **后端**: Node.js + Express + Sequelize + MySQL
- **前端**: HTML5 + Tailwind CSS + Vanilla JavaScript
- **报告生成**: Puppeteer (PDF)

## 快速开始

### 1. 环境准备

```bash
# 安装 Node.js 18+ 和 MySQL 8.0+

# 克隆项目
cd accessibility-evaluation-system
```

### 2. 后端配置

```bash
cd backend

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，配置数据库连接

# 启动开发服务器
npm run dev
```

### 3. 数据库初始化

```bash
# 创建数据库
cd backend
npm run seed
```

### 4. 前端访问

直接打开 `frontend/index.html` 或使用本地服务器：

```bash
cd frontend
npx serve .
```

## 默认账号

- **管理员**: admin / admin123
- **工程师**: engineer / engineer123

## API 文档

### 认证接口

| 接口 | 方法 | 描述 |
|------|------|------|
| /api/auth/login | POST | 用户登录 |
| /api/auth/change-password | POST | 修改密码 |

### 项目管理

| 接口 | 方法 | 描述 |
|------|------|------|
| /api/projects | GET | 获取项目列表 |
| /api/projects | POST | 创建项目 |
| /api/projects/:id | GET | 获取项目详情 |
| /api/projects/:id/status | PATCH | 更新项目状态 |
| /api/projects/:id/re-evaluation | POST | 创建复评版本 |

### 计算引擎

| 接口 | 方法 | 描述 |
|------|------|------|
| /api/calculate/preview | POST | 预览计算结果 |
| /api/calculate/dimension | POST | 执行计算并保存 |
| /api/calculate/history/:buildingId | GET | 获取计算历史 |

### 报告管理

| 接口 | 方法 | 描述 |
|------|------|------|
| /api/reports/generate | POST | 生成报告 |
| /api/reports/:id/download | GET | 下载报告 |
| /api/reports/list/:buildingId | GET | 获取报告列表 |

## 项目结构

```
accessibility-evaluation-system/
├── backend/
│   ├── src/
│   │   ├── app.js              # 应用入口
│   │   ├── config/
│   │   │   └── database.js     # 数据库配置
│   │   ├── models/             # 数据模型
│   │   ├── routes/             # API路由
│   │   ├── middleware/         # 中间件
│   │   └── services/           # 业务服务
│   ├── scripts/
│   │   └── seed.js             # 数据初始化
│   └── package.json
├── frontend/
│   └── index.html              # 前端界面
├── docs/                       # 文档
└── README.md
```

## 评分计算规则

### 维度得分计算

```
Q1 = S1 × (F1/10)
Q2 = S2 × (F2/10)
Q3 = S3 × (F3/10)
Q4 = 参评项实际得分 / 参评项总分 × 100
Q5 = min(各项加分总和, 20)
```

### 总分计算（按建筑类型）

| 建筑类型 | 公式 |
|----------|------|
| 住宅类居住建筑 | Q = (Q1+Q3+Q4)/3+Q5 |
| 非住宅类居住建筑 | Q = (Q1+Q2+Q3+Q4)/4+Q5 |
| 含住宿功能的公共建筑 | Q = (Q1+Q2+Q3+Q4)/4+Q5 |
| 不含住宿功能的公共建筑 | Q = (Q1+Q2+Q4)/3+Q5 |

### 等级阈值

**竣工一年内（表2）**

| 等级 | 各维度最低分 | 总体得分 | 施工验收 | 运行维护 |
|------|-------------|----------|----------|----------|
| 一星级 | ≥20 | ≥40 | ≥60 | ≥60 |
| 二星级 | ≥40 | ≥60 | ≥70 | ≥70 |
| 三星级 | ≥60 | ≥80 | ≥80 | ≥80 |

## 许可证

MIT License
