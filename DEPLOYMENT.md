# 民用建筑无障碍设施评价系统 — 部署说明

## 一、系统概述

本系统基于 T/CNAEC 1304—2022《民用建筑无障碍设施评价标准》开发，为认证工程师提供完整的建筑无障碍设施评价工作流。

| 组件 | 技术栈 | 说明 |
|------|--------|------|
| 后端 | Node.js 18+ / Express / Sequelize / SQLite | RESTful API 服务 |
| 前端 | HTML5 + Tailwind CSS + Vanilla JS | 单页应用，无需构建 |
| 数据库 | SQLite（默认）/ MySQL（可选） | 轻量部署，开箱即用 |
| PDF 报告 | Puppeteer | 自动生成评价报告 |

---

## 二、系统要求

| 项目 | 最低要求 | 推荐配置 |
|------|----------|----------|
| 操作系统 | Linux (Ubuntu 20.04+) / macOS / Windows Server | Linux x86_64 |
| Node.js | ≥ 18.0 | LTS 版本（当前推荐 v20+） |
| 内存 | 512 MB | 1 GB+ |
| 磁盘空间 | 200 MB | 500 MB+（含 Puppeteer Chromium） |
| 网络 | 无需公网访问 | 可选：反向代理 + HTTPS |

> **注意**：Puppeteer 需要下载 Chromium 浏览器（约 170MB），首次安装时需要联网。

---

## 三、快速部署（3 步）

### 步骤 1：解压并安装依赖

```bash
# 解压发布包
tar -xzf accessibility-evaluation-system-v1.0.0.tar.gz
cd accessibility-evaluation-system

# 安装后端依赖
cd backend
npm install

cd ..
```

### 步骤 2：配置环境变量

```bash
cd backend
cp .env.example .env
```

编辑 `.env` 文件，根据实际需求修改：

```env
# === 基础配置 ===
PORT=3003                    # 后端服务端口
NODE_ENV=production          # 生产环境模式

# === 数据库配置（使用 SQLite 时以下可保持默认） ===
DB_DIALECT=sqlite            # sqlite 或 mysql
DB_STORAGE=./database.sqlite # SQLite 文件路径（相对路径即可）
# 如需 MySQL，取消注释以下行：
# DB_HOST=localhost
# DB_PORT=3306
# DB_NAME=accessibility_eval
# DB_USER=root
# DB_PASSWORD=your_password

# === JWT 认证（生产环境务必更换！） ===
JWT_SECRET=请替换为一个随机的强密码字符串-至少32位字符
JWT_EXPIRES_IN=24h

# === 文件上传 ===
UPLOAD_DIR=uploads
MAX_FILE_SIZE=10485760       # 10MB

# === 报告生成 ===
REPORT_OUTPUT_DIR=reports
```

### 步骤 3：启动系统

```bash
# 方式一：使用一键脚本
chmod +x start.sh stop.sh status.sh
./start.sh

# 方式二：手动启动
cd backend && npm install && node src/app.js &
```

启动后访问：
- **前端界面**：http://你的服务器IP:8080（或直接打开 `frontend/index.html`）
- **后端 API**：http://你的服务器IP:3003
- **健康检查**：http://你的服务器IP:3003/health

---

## 四、详细部署指南

### 4.1 后端部署

```bash
cd backend/

# 1. 安装依赖
npm install --production   # 生产环境跳过 devDependencies

# 2. 初始化数据库（自动建表 + 种子数据）
npm run seed

# 3. 启动服务（生产环境建议用 PM2 管理进程）
npm start                  # 直接运行（适合测试）
pm2 start src/app.js --name "accessibility-eval"   # PM2 管理（推荐）
pm2 startup                # 设置开机自启
pm2 save                  # 保存进程列表

# 4. 查看日志
tail -f logs/app.log      # Winston 默认日志路径
pm2 logs accessibility-eval  # PM2 日志
```

### 4.2 前端部署

前端是纯静态文件，有三种方式：

**方式 A：内置 HTTP 服务器（项目自带）**

```bash
./start.sh                 # 一键脚本已包含前端启动（端口 8080）
```

**方式 B：Nginx 反向代理（推荐生产环境）**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端静态文件
    root /path/to/accessibility-evaluation-system/frontend;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # API 代理到后端
    location /api/ {
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 上传文件目录
    location /uploads/ {
        alias /path/to/backend/uploads/;
        expires 30d;
    }
}
```

**方式 C：直接打开文件**

```bash
# 开发/内网环境可直接双击打开
open frontend/index.html     # macOS
xdg-open frontend/index.html # Linux
start frontend/index.html    # Windows
```

> ⚠️ **直接打开文件时**：由于浏览器安全策略，API 请求可能遇到 CORS 问题。此时需确保后端的 CORS 配置允许 `file://` 协议，或使用本地服务器方式。

### 4.3 数据库切换（SQLite ↔ MySQL）

**默认 SQLite**：零配置，数据存储在 `backend/database.sqlite`。

**切换 MySQL**：

```bash
# 1. 创建数据库
mysql -u root -p -e "CREATE DATABASE accessibility_eval DEFAULT CHARACTER SET utf8mb4;"

# 2. 修改 .env
DB_DIALECT=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=accessibility_eval
DB_USER=root
DB_PASSWORD=your_password

# 3. 重新初始化（建表 + 种子数据）
cd backend
npm run seed
```

### 4.4 Puppeteer / PDF 报告配置

PDF 报告生成依赖 Puppeteer（含 Chromium）。如遇问题：

```bash
# 如果 npm install puppeteer 失败（网络原因），可设置镜像：
PUPPETEER_DOWNLOAD_BASE_URL=https://npmmirror.com/mirrors/chrome-for-testing npm install puppeteer

# Linux 系统可能缺少依赖库：
sudo apt-get update
sudo apt-get install -y libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 \
  libcups2 libdrm2 libdbus-1-3 libxkbcommon0 \
  libatspi2.0-0 libx11-xcb1 libxcomposite1 libxdamage1 libxfixes3 \
  libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64
```

---

## 五、运维管理

### 5.1 常用命令

```bash
# 启动 / 停止 / 状态检查
./start.sh              # 启动全部服务
./stop.sh               # 停止全部服务
./status.sh             # 查看运行状态

# PM2 管理（如果用了 PM2）
pm2 list                # 查看进程状态
pm2 restart accessibility-eval   # 重启
pm2 stop accessibility-eval      # 停止
pm2 logs accessibility-eval      # 实时日志
```

### 5.2 数据备份

```bash
# SQLite 备份（定时任务建议每日执行）
cp backend/database.sqlite backup/database_$(date +%Y%m%d_%H%M%S).sqlite

# MySQL 备份
mysqldump -u root -p accessibility_eval > backup/db_$(date +%Y%m%d).sql

# 恢复
cp backup/database_20260428.sqlite backend/database.sqlite
```

### 5.3 默认账号

| 角色 | 用户名 | 密码 | 说明 |
|------|--------|------|------|
| 管理员 | admin | admin123 | 全部权限 |
| 工程师 | engineer | engineer123 | 评价录入 |

⚠️ **首次登录后请立即修改密码。**

---

## 六、常见问题

### Q: 启动报错 "端口已被占用"
```bash
lsof -ti :3003 | xargs kill   # 杀掉占用 3003 端口的进程
lsof -ti :8080 | xargs kill   # 杀掉占用 8080 端口的进程
```

### Q: npm install 很慢或失败
```bash
# 使用淘宝镜像源
npm config set registry https://registry.npmmirror.com
npm install
```

### Q: PDF 报告生成失败
- 确认 Puppeteer 已正确安装：`node -e "require('puppeteer');"`
- 检查 Chromium 是否下载完成：`ls node_modules/puppeteer/.local-chromium`
- 确保 reports 目录存在且有写入权限

### Q: 前端页面空白 / API 请求失败
- 检查后端是否正常运行：`curl http://localhost:3003/health`
- 检查端口是否被防火墙拦截：`ufw allow 3003/tcp`（Linux）
- 确认前端 `apiFetch` 的 API 地址是否与后端一致

### Q: 数据库文件损坏
```bash
# 删除损坏的数据库，重新初始化
rm backend/database.sqlite
cd backend && npm run seed
```

---

## 七、项目文件结构

```
accessibility-evaluation-system/
├── backend/                    # 后端服务
│   ├── src/
│   │   ├── app.js              # 应用入口（Express）
│   │   ├── config/
│   │   │   └── database.js     # 数据库连接配置
│   │   ├── models/             # Sequelize 数据模型
│   │   ├── routes/             # API 路由
│   │   │   ├── auth.js         #   认证接口
│   │   │   ├── projects.js     #   项目管理
│   │   │   ├── calculate.js    #   计算引擎（核心）
│   │   │   ├── scores.js       #   评分录入
│   │   │   ├── clauses.js      #   条款查询
│   │   │   └── reports.js      #   报告生成
│   │   ├── services/           # 业务逻辑层
│   │   │   └── calculationService.js  # 评分计算核心算法
│   │   └── middleware/         # 中间件（认证、校验等）
│   ├── scripts/
│   │   └── seed.js             # 数据初始化（建表 + 种子数据）
│   ├── database.sqlite         # SQLite 数据库文件（运行后自动创建）
│   ├── uploads/                # 上传文件存储目录
│   ├── reports/                # PDF 报告输出目录
│   ├── package.json            # 依赖清单
│   ├── .env.example            # 环境变量模板
│   └── .env                    # 实际配置（需自行创建）
├── frontend/
│   ├── index.html              # 前端主页面（单页应用）
│   └── assets/                 # 前端静态资源
├── docs/                       # 项目文档
├── sql/                        # SQL 脚本备份
├── start.sh                    # 一键启动脚本
├── stop.sh                     # 一键停止脚本
├── status.sh                   # 状态检查脚本
├── README.md                   # 项目说明
└── DEPLOYMENT.md               # 本文档 ← 你正在看的
```

---

## 八、版本信息

| 项目 | 内容 |
|------|------|
| 系统名称 | 民用建筑无障碍设施评价系统 |
| 当前版本 | v1.0.0 |
| 评价标准 | T/CNAEC 1304—2022 |
| 构建时间 | 2026-04-28 |

---

*本文档最后更新于 2026 年 4 月 28 日*
