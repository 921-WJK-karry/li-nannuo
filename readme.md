# 准点天气 APP（高级网页设计课程大作业）

- **姓名**：李南诺
- **学号**：24002120324
- **完成时间**：2026-12-11（最后更新）
- **使用大模型**：GLM-5.3-Flash（全部提示词记录见 `linannuo_prompt.md`）
- **仓库**：`git@github.com:921-WJK-karry/li-nannuo.git`（main 分支）

## 一、项目介绍

以「准点天气」为主题的移动端天气网站（路径 A：真实后端 + 真实数据库）。

- **前端**：原生 HTML / CSS / JavaScript（ES6+），22 个页面，无任何框架与 CDN 外链
- **后端**：Node.js + Express（RESTful，`/api/` 前缀，端口 8324），36 个接口
- **数据库**：MySQL `lnn_weather` 库，13 张表，全部页面数据接口化（无一处写死数据）
- **特色功能**：天气详情 / 万年历 / 空气质量 / 全国 AQI 排行榜 / 节日节气倒计时 / 桌面小组件 /
  收藏跨设备同步 / AI 助手 / 知识库问答（RAG）/ 图像识别 / 语音识别 / 后台管理 / 数据大屏
- **兜底设计**：三级数据兜底——数据库优先 → 表数据推算 → 前端本地模拟，
  GitHub Pages 线上静态版无后端时页面仍可正常展示

## 二、技术架构

```
浏览器（22 个页面，原生三件套）
   │  fetch / FormData / Blob
   ▼
Express（backend/server.js，端口 8324）
   ├── cors 全域跨域（课程作业配置）
   ├── express.static 托管项目根目录
   ├── bcryptjs 密码加密、multer 文件上传、jsonwebtoken 鉴权(401)
   ├── mysql2/promise 连接池（LNN_pool）
   └── 七牛云 / 大模型代理（AI 对话、图像描述、语音转写）
   ▼
MySQL 8.0（lnn_weather，13 张表）
```

- **布局**：Flex / Grid，移动端视口适配；CSS3 过渡 + 关键帧动画 + Canvas 四类动效
- **统一响应**：`{ "code": 0, "msg": "提示信息", "data": {} }`，`code=0` 成功
- **命名规范**：CSS 类 / JS 变量函数 / 数据库表字段统一 `LNN_` 前缀；文件头含姓名学号时间注释

## 三、页面清单（22 个，导航门户：nav.html）

| 页面 | 层级 | 说明 |
|------|------|------|
| index.html | 一级 | 首页：轮播图、逐小时预报、15日天气（趋势图/列表）、热门城市推荐 |
| list.html | 二级 | 城市列表：区域筛选、卡片列表、分页 |
| detail.html | 三级 | 城市详情：URL 传参、气象要素、生活指数、收藏星标、相关推荐 |
| login.html | 必选 | 登录：表单校验、bcrypt 加密比对、登录态 7 天保持 |
| register.html | 必选 | 注册：校验与后端一致、重名检测 |
| profile.html | 必选 | 个人中心：用户信息、收藏城市（登录读库/游客本地）、退出登录 |
| calendar.html | 二级 | 万年历：35 格月历（接口数据）、农历、宜忌、倒数日 |
| air.html | 二级 | 空气质量：AQI 仪表盘、污染物六宫格、7 日预报条 |
| air_rank.html | 二级 | 全国空气质量排行榜：180 城排名、绿橙 VS 对比卡、排序切换 |
| festival.html | 二级 | 节日节气：节气/法定节假日/其他节日三选项卡、动态倒计时 |
| widget.html | 二级 | 添加桌面小组件：五风格选项卡、4x2/4x1 预览、实时时钟、立即添加 |
| setting.html | 二级 | 设置：功能宫格、推送开关入库、桌面小组件入口 |
| ai.html | 扩展 | AI 助手：多轮对话（大模型代理） |
| service.html | 扩展 | 在线客服：规则 + 大模型混合应答 |
| kb.html | 扩展 | 知识库：文档上传、RAG 检索问答 |
| vision.html | 扩展 | 图像识别：上传图片调用大模型视觉理解 |
| speech.html | 扩展 | 语音识别：录音上传转写 |
| admin.html | 后台 | 后台管理：401 鉴权、城市/用户/收藏 3 实体增删改查 + 搜索分页 |
| dashboard.html | 后台 | 数据大屏：深蓝科技风、KPI 卡片、Canvas 图表 |
| api.html | 工具 | 接口测试：正确/错误流程对照演示 |
| database.html | 工具 | 数据库连接测试（成功/错误提示） |
| nav.html | 门户 | 项目导航：Canvas 粒子背景动画 + 全站入口 |

## 四、JavaScript 特效（16 个）

1. 全局轻提示 Toast（全站通用，自动消失）
2. 首页轮播图（自动轮播 + 圆点指示 + 触摸滑动）
3. 首页 Canvas 温度趋势折线图（接口数据驱动重绘）
4. 首页「趋势/列表」选项卡切换
5. 首页滚动位置记忆与恢复（下次打开还原阅读位置）
6. 首页手动刷新天气（重新请求接口）
7. 首页热门城市卡片渲染（接口联动）
8. 万年历 35 格月历动态渲染 + 今日高亮 +「回到今天」
9. 万年历倒数日跳转节日页
10. 导航门户 Canvas 粒子连线背景动画（粒子漂移 + 鼠标跟随连线，requestAnimationFrame）
11. 详情页收藏星标切换（实时入库，进页自动点亮已收藏城市）
12. 列表页搜索 + 分页 + 区域过滤
13. 个人中心登录态渲染 + 收藏增删联动数据库
14. 桌面小组件实时时钟（每 30 秒自动刷新）+ 选项卡切换 +「立即添加/已添加」状态切换
15. 节日页倒计时动态计算（还有 N 天）+ 选项卡缓存切换
16. 排行榜「空气最优/最差」排序切换 + 当前城市定位高亮

**CSS 动画（12 组 @keyframes）**：LNN_fadein（卡片淡入上浮）、LNN_wg_fadein、LNN_modalIn（弹窗）、
LNN_pop、LNN_ds_slidein（大屏滑入）、LNN_slide、LNN_blink（光标闪烁）、LNN_float（悬浮）、
LNN_logo_spin（logo 旋转）、LNN_logo_float、LNN_pulse（语音脉冲）、LNN_wave（声波）；
另有大量 transition 过渡（按钮 hover 抬升、toast 滑入滑出、选项卡下划线等）。

## 五、接口与数据库

- **36 个 RESTful 接口**（完整参数/响应示例见 `backend/LNN_interface.md`）：
  - 天气类 7：城市列表 / 搜索 / 详情 / 逐小时预报 / 15日预报 / 热门城市 / 空气质量
  - 日历类 2：万年历月历 / 节日节气
  - 排行类 2：全国 AQI 排行榜 / 桌面小组件
  - 用户类 3：登录 / 注册 / 设置读写（UPSERT）
  - 收藏类 3：列表 / 新增 / 删除
  - AI 类 6：AI 对话 / 在线客服 / 图像识别 / 语音识别 / 知识库上传列表查询删除
  - 系统类 2：数据库连接 / 后台统计
  - 后台 CRUD 10：城市 / 用户 / 收藏各增删改查（Bearer 鉴权）
- **13 张表**（建表 SQL 与测试数据见 `backend/LNN_database.md`，可独立重建）：
  `lnn_user`（8 用户）、`LNN_city`（27 城）、`LNN_favorite_city`（8 收藏）、
  `LNN_hourly_forecast`（24）、`LNN_daily_forecast`（45）、`LNN_calendar`（35）、
  `LNN_air_quality`（21）、`LNN_user_setting`（2）、`LNN_air_rank`（180 城）、
  `LNN_festival`（40）、`LNN_widget`（10）、`LNN_kb_file`、`LNN_kb_chunk`
- 完整数据库导出：`backend/24002120324-linannuo.sql`

## 六、目录结构

```
zhundiantianqi-APP/
├── *.html                  # 22 个页面（根目录平铺）
├── css/                    # 21 个样式文件（LNN_ 前缀，与页面一一对应）
├── js/                     # 22 个脚本文件 + 本地 echarts.min.js（无 CDN）
├── fonts/                  # iconfont 字体图标（css/ttf/woff/woff2 本地化）
├── images/                 # SVG 天气图标（sun/cloud/rain/snow 等 7 枚）
├── readme.md               # 本文件
├── AGENTS.md               # 项目工程规范
├── linannuo_prompt.md      # AI 提示词记录（61 条）
├── start-backend.bat       # 双击启动后端脚本（自动装依赖）
└── backend/                # 后端
    ├── server.js           # 36 个接口 + 13 张表自动建表/种子
    ├── .env                # 数据库凭据（不入库，见 .gitignore）
    ├── package.json        # 依赖：express / mysql2 / cors / bcryptjs / multer / 七牛 等
    ├── LNN_interface.md    # 接口文档（36 个）
    ├── LNN_database.md     # 建库 SQL 记录（13 张表）
    ├── 24002120324-linannuo.sql  # 数据库完整导出
    ├── LNN_rag.js          # RAG 检索增强模块
    └── kb/                 # 知识库文档存储
```

## 七、安装与运行指南

### 环境要求
- Node.js ≥ 18、MySQL ≥ 8.0

### 步骤
```bash
# 1. 建库：导入 backend/24002120324-linannuo.sql
#    （或直接启动，server.js 会自动建表并插入全部种子数据）

# 2. 配置数据库凭据 backend/.env（该文件不入仓库）
DB_USER=root
DB_PASSWORD=root
DB_HOST=127.0.0.1
DB_NAME=lnn_weather

# 3. 安装依赖并启动（国内镜像）
npm config set registry https://registry.npmmirror.com
cd backend
npm i
npm start        # 端口 8324

# 4. 访问
#   项目导航门户：http://localhost:8324/nav.html
#   应用首页：    http://localhost:8324/index.html
```

> Windows 下可双击根目录 `start-backend.bat` 一键启动（自动切目录、自动装依赖）。

### GitHub Pages 在线版
- 地址：`https://921-wjk-karry.github.io/li-nannuo/`
- 说明：在线版为纯静态展示，无后端；各页面自动走前端兜底数据，接口功能需本地启动体验

## 八、测试账号

`lnn_user` 表内置 8 个种子用户，密码统一 `123456`（bcrypt 加密存储）：

| 用户名 | 昵称 | 用户名 | 昵称 |
|--------|------|--------|------|
| zhangwei | 张伟 | zhaomin | 赵敏 |
| wangfang | 王芳 | sunqiang | 孙强 |
| lilei | 李雷 | zhouyan | 周燕 |
| chenjing | 陈静 | liuyang | 刘洋 |

推荐演示账号：`zhangwei / 123456`（内置收藏：大连、北京、哈尔滨）。
后台管理（admin.html）需先登录任意账号获取 token。

## 九、AI 使用说明

- **使用的大模型**：GLM-5.3-Flash（本次大作业全程使用的唯一开发大模型）
- **使用方式**：在 Trae 开发环境中以自然语言提示词驱动开发，AI 负责代码生成、
  接口联调、问题排查与文档整理；所有代码经本人验证后提交
- **提示词留痕**：每次开发指令按时间顺序追加记录在根目录 `linannuo_prompt.md`（共 61 条），
  包含时间、提示词全文、大模型名称，可完整回溯项目由 AI 辅助开发的全过程
- **AI 相关功能实现**：ai.html（AI 助手）、service.html（在线客服）、vision.html（图像识别）、
  speech.html（语音识别）、kb.html（RAG 知识库问答）共 6 个接口由大模型能力驱动，
  后端作代理转发；后端/数据库与前端页面结构由 AI 辅助生成
- **代码规范合规**：全部文件头注释、函数注释、LNN_ 前缀命名均按 AGENTS.md 规范执行

## 十、其他说明

- **Git 提交历史**：全程按功能分批提交（接口化、页面还原、修复），可查 `git log`
- **评分项覆盖**：页面 22 / 接口 36 / JS 特效 16 / 动画 12 组 / 后台 3 实体 CRUD / 数据库 13 表
- **文档索引**：`backend/LNN_interface.md`（接口）、`backend/LNN_database.md`（建库）、
  `linannuo_prompt.md`（AI 提示词）、`AGENTS.md`（规范）
