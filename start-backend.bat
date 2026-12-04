@echo off
rem 切换为 UTF-8 代码页，避免 node 输出的中文日志乱码（须紧跟 @echo off）
chcp 65001 >nul

rem ============================================================
rem  准点天气 - 后端启动脚本
rem  姓名：李南诺 | 学号：24002120324
rem  时间：2026-12-04 | 大模型：GLM-5.3-Flash
rem  功能：双击启动后端服务，启动命令与 package.json 的 start 脚本一致
rem ============================================================
title 准点天气后端 24002120324 李南诺

rem %~dp0 = 本 bat 所在目录（含结尾反斜杠），双击时不受当前路径影响
cd /d "%~dp0backend"

echo [LNN_bat] 当前目录：%CD%
echo [LNN_bat] 启动命令：npm start（即 node server.js，端口 8324）
echo.

rem 依赖缺失时自动安装（npmmirror 国内镜像）
if not exist "node_modules" (
    echo [LNN_bat] 未检测到 node_modules，先执行 npm i 安装依赖...
    call npm i
)

rem 与 package.json 中 "start": "node server.js" 保持一致
call npm start

echo.
echo [LNN_bat] 服务已退出（Ctrl+C 停止或发生错误），按任意键关闭窗口...
pause >nul
