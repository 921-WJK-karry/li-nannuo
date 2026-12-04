# AGENTS.md — 项目工程规范（强制）

本文件为本项目的强制开发规范，所有代码生成与修改必须遵守。

## 一、项目结构与技术栈

- 前端：HTML 页面文件位于**项目根目录**（如 index.html、list.html、database.html）
  - 原生 HTML、CSS、JavaScript，禁止使用任何第三方库、框架、CDN 链接
  - 目录结构（与实验指导书一致）：项目根目录下建 `css/`、`js/`、`fonts/`、`images/` 子目录存放样式、脚本与资源；
    `fonts/` 存放 iconfont 图标文件（如果有）
  - HTML 中引用资源路径统一从根目录出发（如 `css/LNN_index.css`、`js/LNN_index.js`、`images/sun.svg`）
  - 禁止使用带文字的截图充当页面图片（截图中的文字必须用真实 HTML 文本实现）
- 后端：`backend/` 目录，Node.js + Express，RESTful + MVC 风格
  - 所有接口以 `/api/` 为前缀，端口固定为 `8324`（324 为本人学号最后三位）
  - 使用 `express.static` 托管项目根目录（HTML 与 css/js/fonts/images 均在根目录）
  - 通过 `cors` 中间件开放全部跨域访问（本配置仅用于课程作业）
  - 依赖安装前先将 npm 源切换为国内镜像：
    ```powershell
    npm config set registry https://registry.npmmirror.com
    ```
  - 依赖安装：`npm i 包名`
- 数据库：MySQL（用户名 root、密码：root）
  - 数据库凭据写入 `backend/.env`（变量名：`DB_USER`、`DB_PASSWORD`、`DB_HOST`、`DB_NAME`），
    不得出现在代码或本文件中；`.env` 必须加入 `.gitignore`
  - 根据后端要求自行建立和修改数据库表；每张表建立后，插入至少 8 条有真实业务意义的测试数据

## 二、命名与注释

- CSS 类名、JS 变量名、JS 函数名、数据库表名（及字段相关命名）一律以 `LNN_` 开头
- 每个文件头部包含注释块：
  ```
  姓名：李南诺 | 学号：24002120324
  时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}
  ```
- 新建 HTML 页面时，文件开头注释还需包含**功能名称**：
  ```html
  <!--
    姓名：李南诺 | 学号：24002120324
    时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}
    功能名称：{本页面功能}
  -->
  ```
- JS 每个函数上方必须加注释，说明该函数的主要实现功能：
  ```javascript
  // 功能：{函数主要实现功能}
  function LNN_xxx() { ... }
  ```

## 三、记录文件（一律追加写入，禁止覆盖已有内容）

- `linannuo_prompt.md`（项目根目录）：每次向 AI 发出开发指令后，追加记录：
  `时间 | 提示词全文 | 大模型名称`
- `backend/LNN_interface.md`：每次创建或修改接口后，追加：
  `接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间`
- `backend/LNN_database.md`：每次建表、改表或插入数据后，按执行顺序追加对应 SQL
  语句（含测试数据的 INSERT），要求仅凭此文件即可在新机器上完整重建数据库
- 统一 JSON 响应格式：
  ```json
  { "code": 0, "msg": "提示信息", "data": {} }
  ```
  `code=0` 表示成功，非 0 表示失败

## 四、前端约定

- 服务器返回的数据和错误信息输出到浏览器控制台（`console.log` / `console.error`）
- 新建 HTML 页面后，在根目录 `index.html` 中追加超链接入口；文件名包含 `detail` 的页面除外

## 五、Git

- 远程仓库：`git@github.com:921-WJK-karry/li-nannuo.git`，主分支 `main`
- `.env`、`node_modules/` 等禁止提交；推送流程见 `.trae/skills/lnn-github-push/SKILL.md`
