# 准点天气 APP（高级网页设计课程大作业）

- **姓名**：李南诺
- **学号**：24002120324
- **完成时间**：2026-12-04
- **使用大模型**：GLM-5.3-Flash（提示词记录见 `linannuo_prompt.md`）

## 项目简介

以"准点天气"为主题的移动端网站：前端原生 HTML/CSS/JavaScript（ES6+）实现 10 个页面；
后端 Node.js + Express（端口 8324）+ MySQL（路径 A：真实后端 + 真实数据库），
实现登录注册（bcrypt 密码加密 + Canvas 图形验证码）、登录态保持、数据库连接测试等接口。

## 快速开始

```bash
# 1. 配置数据库凭据（backend/.env，不提交仓库）
DB_USER=root
DB_PASSWORD=root
DB_HOST=127.0.0.1
DB_NAME=lnn_weather

# 2. 安装后端依赖并启动
cd backend
npm i
node server.js

# 3. 访问
# 项目导航门户：http://localhost:8324/nav.html
# 应用首页：    http://localhost:8324/index.html
```

测试账号：`zhangwei / 123456`（数据库 `lnn_user` 表内置 8 个种子用户，密码统一 123456，bcrypt 加密存储）。

## 页面清单（项目导航入口：nav.html）

| 页面 | 层级 | 说明 |
|------|------|------|
| index.html | 一级 | 天气总览：轮播图、逐小时、15日趋势（Canvas）、热门城市推荐 |
| list.html | 二级 | 城市列表：分类筛选、卡片列表、分页 |
| detail.html | 三级 | 城市详情：URL 传参、气象要素、相关推荐 |
| calendar.html | 二级 | 万年历：月历网格、农历节日、宜忌黄历 |
| air.html | 二级 | 空气质量：AQI 仪表盘（Canvas）、污染物六宫格 |
| setting.html | 二级 | 设置：常用功能宫格、推送开关（localStorage） |
| login.html | 必选 | 登录：表单校验、图形验证码、token 状态保持 |
| register.html | 必选 | 注册：校验与后端一致、bcrypt 加密入库 |
| profile.html | 必选 | 个人中心：用户信息、收藏城市、退出登录 |
| database.html | 工具 | MySQL 连接测试（成功/错误提示） |
| nav.html | 门户 | 项目导航：Canvas 粒子背景动画 + 全站超链接 |

## 技术要点

- **布局**：Flex/Grid，移动端视口适配；CSS3 过渡 + 关键帧动画 + Canvas（趋势图/仪表盘/验证码/粒子背景）四类动效
- **JS 交互**：轮播图、选项卡、滚动监听、本地存储（登录态/收藏/设置）、表单校验、搜索过滤、触摸滑动、URL 传参
- **接口**：RESTful 风格（`/api/` 前缀），统一响应 `{code, msg, data}`；详见 `backend/LNN_interface.md`
- **数据库**：MySQL；建表与种子数据 SQL 见 `backend/LNN_database.md`（可独立重建）
- **规范**：CSS 类/JS 变量/表名统一 `LNN_` 前缀；文件头含姓名学号时间注释；资源全部本地化，无 CDN
