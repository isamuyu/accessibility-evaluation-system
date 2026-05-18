#!/bin/bash

# 无障碍评估系统 - 关闭脚本

echo "================================"
echo "  关闭无障碍评估系统"
echo "================================"

# 关闭后端
echo "[1/2] 关闭后端服务..."
BACKEND_PID=$(lsof -t -i:3003 2>/dev/null)
if [ -n "$BACKEND_PID" ]; then
    kill $BACKEND_PID 2>/dev/null
    sleep 1
    # 检查是否还在运行
    if lsof -t -i:3003 > /dev/null 2>&1; then
        echo "      强制关闭后端..."
        kill -9 $BACKEND_PID 2>/dev/null
    fi
    echo "      后端已关闭"
else
    echo "      后端未运行"
fi

# 关闭前端
echo "[2/2] 关闭前端服务..."
FRONTEND_PID=$(lsof -t -i:8080 2>/dev/null)
if [ -n "$FRONTEND_PID" ]; then
    kill $FRONTEND_PID 2>/dev/null
    sleep 1
    # 检查是否还在运行
    if lsof -t -i:8080 > /dev/null 2>&1; then
        echo "      强制关闭前端..."
        kill -9 $FRONTEND_PID 2>/dev/null
    fi
    echo "      前端已关闭"
else
    echo "      前端未运行"
fi

echo ""
echo "================================"
echo "  系统已关闭"
echo "================================"
