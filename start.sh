#!/bin/bash

# 无障碍评估系统 - 启动脚本

echo "================================"
echo "  启动无障碍评估系统"
echo "================================"

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 启动后端
echo "[1/2] 启动后端服务..."
cd "$SCRIPT_DIR/backend"

# 检查是否已有后端进程在运行
BACKEND_PID=$(lsof -t -i:3003 2>/dev/null)
if [ -n "$BACKEND_PID" ]; then
    echo "      后端已在运行 (PID: $BACKEND_PID)"
else
    nohup npm start > /tmp/backend.log 2>&1 &
    sleep 2
    BACKEND_PID=$(lsof -t -i:3003 2>/dev/null)
    if [ -n "$BACKEND_PID" ]; then
        echo "      后端启动成功 (PID: $BACKEND_PID, 端口: 3003)"
    else
        echo "      后端启动失败，查看日志: /tmp/backend.log"
    fi
fi

# 启动前端
echo "[2/2] 启动前端服务..."
cd "$SCRIPT_DIR/frontend"

# 检查是否已有前端进程在运行
FRONTEND_PID=$(lsof -t -i:8080 2>/dev/null)
if [ -n "$FRONTEND_PID" ]; then
    echo "      前端已在运行 (PID: $FRONTEND_PID)"
else
    nohup /usr/local/bin/node -e "
const http = require('http');
const fs = require('fs');
const path = require('path');
const server = http.createServer((req, res) => {
  let filePath = '.' + (req.url === '/' ? '/index.html' : req.url.split('?')[0]);
  const ext = path.extname(filePath);
  const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, {'Content-Type': mime[ext] || 'text/plain'});
    res.end(data);
  });
});
server.listen(8080, () => console.log('Frontend running on port 8080'));
" > /tmp/frontend.log 2>&1 &
    sleep 2
    FRONTEND_PID=$(lsof -t -i:8080 2>/dev/null)
    if [ -n "$FRONTEND_PID" ]; then
        echo "      前端启动成功 (PID: $FRONTEND_PID, 端口: 8080)"
    else
        echo "      前端启动失败，查看日志: /tmp/frontend.log"
    fi
fi

echo ""
echo "================================"
echo "  系统访问地址:"
echo "    前端: http://localhost:8080"
echo "    后端: http://localhost:3003"
echo "================================"
