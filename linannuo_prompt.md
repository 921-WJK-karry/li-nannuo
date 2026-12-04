# 提示词记录（追加式，不覆盖）

---

## 记录 1
- **时间**：2026-12-04
- **模型**：GLM-5.3-Flash
- **提示词内容**：

> 设置规则：从现在开始，所有CSS类名，id名、js变量都以LNN_开始，所有的提示词都在执行之前写入文件LNN_prompt.md，以附加的方式写入，不覆盖之前的内容，写入的内容包括时间、使用的模型、提示词内容。类名、变量、函数、表名以本人姓LNN的拼音开头；项目根目录提供 agents.md；文件头注释含姓名李南诺、24002120324、时间；图片、图标、字体全部本地，禁止 CDN，禁止使用带文字的截图充当页面图片。

---

## 记录 2
- **时间**：2026-12-04
- **模型**：GLM-5.3-Flash
- **提示词内容**：

> 创建技能skill：提交到github，将本项目提交commit并push到 `https://github.com/921-WJK-karry/li-nannuo` ，使用已设置公钥ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIANyz/kydUiXTDfeyP8YHUZbtnJDVR6A08mqS0tyxpd9 3290985376@qq.com。

---

## 记录 3
- **时间**：2026-12-04
- **模型**：GLM-5.3-Flash
- **提示词内容**：

> 修改规则文件AGENT.md，在新建html文件时加入注释，注释包括：李南诺，建立时间，使用大模型，功能名称。在js部分函数加上函数主要实现功能的注释。

---

## 记录 4
- **时间**：2026-12-04
- **模型**：GLM-5.3-Flash
- **提示词内容**：

> 在当前项目根目录创建 AGENTS.md，写入以下规则。
>
> ## 项目结构与技术栈
> - 前端：frontend/ 目录
>   - 原生 HTML、CSS、JavaScript，禁止使用任何第三方库、框架、CDN 链接
>   - 目录结构：frontend/ 下建 css/、js/、fonts/、images/ 子目录；fonts/ 存放 iconfont 图标文件（如果有）
> - 后端：backend/ 目录，Node.js + Express，RESTful+MVC 风格，所有接口以 /api/ 为前缀，端口固定为 8324（324 为本人学号最后三位）。
> - 使用 express.static 托管 frontend/ 静态资源目录。
> - 后端通过 cors 中间件开放全部跨域访问，本配置仅用于课程作业。
> - 后端依赖安装：预先将 npm 源切换为国内镜像：npm config set registry https://registry.npmmirror.com
> - 后端依赖安装： npm i 包名
> - 数据库：MySQL（用户名 root、密码：root）
> - 数据库凭据写入 backend/.env（变量名：DB_USER、DB_PASSWORD、DB_HOST、DB_NAME），不得出现在代码或 AGENTS.md 中；.env 同时加入 .gitignore
> - 根据后端的要求自行建立和修改数据库表，每张表建立后，插入至少 8 条有真实业务意义的测试数据
>
> ## 命名与注释
> - CSS 类名、JS 变量名、JS 函数名、数据库表名（及字段相关命名）一律以 LNN_ 开头
> - 每个文件头部包含注释块：姓名：李南诺 | 学号：24002120324；时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}
>
> ## 记录文件（一律追加写入，禁止覆盖已有内容）
> - linannuo_prompt.md（项目根目录）：每次向 AI 发出开发指令后，追加记录：时间 | 提示词全文 | 大模型名称
> - backend/LNN_interface.md：每次创建或修改接口后，追加：接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间
> - backend/LNN_database.md：每次建表、改表或插入数据后，按执行顺序追加对应 SQL 语句（含测试数据的 INSERT），要求仅凭此文件即可在新机器上完整重建数据库
> - 统一 JSON 响应格式：{ "code": 0, "msg": "提示信息", "data": {...} }，code=0 表示成功，非 0 表示失败
>
> ## 前端约定
> - 服务器返回的数据和错误信息输出到浏览器控制台（console.log / console.error）
> - 新建 HTML 页面后，在 frontend/index.html 中追加超链接入口；文件名包含 detail 的页面除外

---

## 记录 5
- **时间**：2026-12-04
- **模型**：GLM-5.3-Flash
- **提示词内容**：

> 好的，推送到 GitHub

---
