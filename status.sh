#!/bin/bash

# 无障碍评估系统 - 状态检查脚本

echo "================================"
echo "  系统运行状态"
echo "================================"

# 检查后端
BACKEND_PID=$(lsof -t -i:3003 2>/dev/null)
if [ -n "$BACKEND_PID" ]; then
    echo "后端服务: 运行中 (PID: $BACKEND_PID, 端口: 3003)"
else
    echo "后端服务: 未运行"
fi

# 检查前端
FRONTEND_PID=$(lsof -t -i:8080 2>/dev/null)
if [ -n "$FRONTEND_PID" ]; then
    echo "前端服务: 运行中 (PID: $FRONTEND_PID, 端口: 8080)"
else
    echo "前端服务: 未运行"
fi

echo ""
echo "================================"

# 如果都在运行，显示访问地址
if [ -n "$BACKEND_PID" ] && [ -n "$FRONTEND_PID" ]; then
    echo "访问地址:"
    echo "  前端: http://localhost:8080"
    echo "  后端: http://localhost:3003"
    echo "================================"
fi
