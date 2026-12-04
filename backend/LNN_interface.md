# LNN 接口记录（追加式，不覆盖）

> 后端路径：B（BAAS 平台）— Supabase REST API
> Base URL：`https://rmzobvrzphpduwrupcgz.supabase.co/rest/v1`
> 请求头：`apikey: {anon key}`、`Authorization: Bearer {anon key}`
> 统一响应：前端封装于 `frontend/js/LNN_api.js` 的 `LNN_apiGet()`，统一返回 `{ "code": 0, "msg": "提示信息", "data": [...] }`

---

## 记录 1（2026-12-04 | GLM-5.3-Flash）

| # | 接口路径 | HTTP 方法 | 请求参数（示例） | 响应格式（JSON 示例） | 修改时间 |
|---|----------|-----------|------------------|------------------------|----------|
| 1 | `/rest/v1/lnn_hourly_forecast?city_id=eq.1&order=id.asc` | GET | `city_id=eq.1`（城市 id） | `[{"hour_label":"现在","weather_text":"多云","temp":9,"icon":"🌤️","is_now":true}]` | 2026-12-04 |
| 2 | `/rest/v1/lnn_daily_forecast?city_id=eq.1&order=forecast_date.asc` | GET | `city_id=eq.1` | `[{"forecast_date":"2026-12-04","week_label":"今天","day_text":"多云","night_text":"小雨","temp_low":0,"temp_high":9,"icon":"🌤️"}]` | 2026-12-04 |
| 3 | `/rest/v1/lnn_city?select=*&order=sort_order.asc` | GET | `select=*`；搜索：`name=like.*旅顺*` | `[{"name":"旅顺口区","province":"辽宁省","adcode":"210212","is_default":true}]` | 2026-12-04 |
| 4 | `/rest/v1/lnn_air_quality?city_id=eq.1&order=record_date.desc` | GET | `city_id=eq.1` | `[{"aqi":55,"pm25":32,"pm10":61,"level_text":"良","record_date":"2026-12-04"}]` | 2026-12-04 |
| 5 | `/rest/v1/lnn_calendar?order=solar_date.asc` | GET | `solar_date=gte.2026-12-04` | `[{"solar_date":"2026-12-04","lunar_text":"十月十五","weekday":"星期五","festival":"下元节","suit_text":"祭祀、祈福","avoid_text":"开市、嫁娶"}]` | 2026-12-04 |
| 6 | `/rest/v1/lnn_weather_alert?city_id=eq.1&order=publish_time.desc` | GET | `city_id=eq.1` | `[{"title":"大风预警","content":"阵风7级","level":"蓝色","publish_time":"2026-12-04T08:30+08"}]` | 2026-12-04 |
| 7 | `/rest/v1/lnn_user?username=eq.linannuo` | GET | `username=eq.linannuo` | `[{"nickname":"李南诺","avatar":"🌞","city_id":1}]`（密码校验走 service_role 接口） | 2026-12-04 |
| 8 | `/rest/v1/lnn_favorite_city?user_id=eq.1&select=*,lnn_city(*)` | GET | `user_id=eq.1`（外联城市信息） | `[{"remark":"学校所在地","lnn_city":{"name":"旅顺口区"}}]` | 2026-12-04 |

### 首页已调用接口

- 接口 1（列表，逐小时预报）→ `LNN_loadWeather()` 渲染逐小时横条
- 接口 2（列表，15日天气）→ 渲染 15 日列表 / Canvas 趋势图
- 接口 3（列表+搜索，城市）→ 城市搜索页待开发
- 当前 `SUPABASE_ANON_KEY` 未填，页面自动回退本地模拟数据并在控制台输出错误（符合 AGENTS.md 控制台输出要求）

---

## 记录 2（2026-12-04 | GLM-5.3-Flash）

| # | 接口路径 | HTTP 方法 | 请求参数（示例） | 响应格式（JSON 示例） | 修改时间 |
|---|----------|-----------|------------------|------------------------|----------|
| 9 | `/api/lnn_database_connect` | POST | `{"username":"root","password":"root"}`（数据库连接页表单） | 成功：`{"code":0,"msg":"MySQL 连接成功","data":{"host":"127.0.0.1","user":"root","version":"8.0.30"}}`；失败：`{"code":2,"msg":"MySQL 连接失败：Access denied for user 'root'@'localhost' (using password: YES)","data":{"errCode":"ER_ACCESS_DENIED_ERROR"}}` | 2026-12-04 |

### 说明

- 后端服务：`backend/server.js`（Express，端口 8324，cors 全开，`express.static` 托管 frontend/）
- 依赖：express / cors / mysql2（npm 镜像源 npmmirror 安装）
- 数据库凭据缺省值取自 `backend/.env`（DB_USER/DB_PASSWORD/DB_HOST），页面提交的凭据优先
- 对应页面：`frontend/database.html`（首页页脚有入口链接），已实测成功/错误/表单校验三条路径


---

## 2026-12-04 用户登录/注册接口（GLM-5.3-Flash）

### 1. POST /api/lnn_user_login（用户登录）
- 请求参数（JSON body）：

```json
{ "username": "zhangwei", "password": "123456" }
```

- 成功响应：

```json
{
  "code": 0,
  "msg": "登录成功",
  "data": {
    "token": "bbabeabe87c12bf7352cb32d48730ebac8742707acd1ee37e1ae61c00af5d409",
    "user": { "id": 1, "username": "zhangwei", "nickname": "张伟" }
  }
}
```

- 失败响应（密码错误）：`{ "code": 2, "msg": "用户名或密码错误", "data": null }`
- 失败响应（参数缺失）：`{ "code": 1, "msg": "用户名不能为空", "data": null }`
- 说明：bcrypt.compare 校验密码；成功签发 64 位 hex token，前端存 localStorage（记住我）/ sessionStorage 实现登录态保持
- 修改时间：2026-12-04

### 2. POST /api/lnn_user_register（用户注册）
- 请求参数（JSON body）：

```json
{ "username": "testuser1", "password": "abc12345", "nickname": "测试用户", "phone": "13900001111", "email": "test@example.com" }
```

- 成功响应：

```json
{ "code": 0, "msg": "注册成功", "data": { "id": 9, "username": "testuser1" } }
```

- 失败响应（用户名重复）：`{ "code": 2, "msg": "用户名已被注册", "data": null }`
- 失败响应（密码过弱）：`{ "code": 1, "msg": "密码须为 6~20 位且同时包含字母和数字", "data": null }`
- 说明：密码经 bcrypt.hash(saltRounds=10) 加密后存入 lnn_user.LNN_password，不存明文
- 修改时间：2026-12-04

### 3. POST /api/lnn_ai_chat（AI 聊天，硅基流动代理）
- 请求参数（JSON body）：

```json
{ "messages": [ { "role": "user", "content": "明天穿什么衣服合适？" } ] }
```

- 成功响应：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "reply": "建议穿……",
    "model": "Qwen/Qwen2.5-7B-Instruct"
  }
}
```

- 失败响应（参数缺失）：`{ "code": 1, "msg": "messages 不能为空", "data": null }`
- 失败响应（上游异常）：`{ "code": 2, "msg": "AI 服务返回异常：…", "data": null }`
- 说明：后端读取 .env 的 SILICONFLOW_API_KEY 与 SILICONFLOW_BASE_URL（默认 https://api.siliconflow.cn/v1）
  转发 {BASE_URL}/chat/completions（OpenAI 兼容），模型取 SILICONFLOW_MODEL
  （已切换为 deepseek-ai/DeepSeek-V4-Flash，2026-12-04 实测可用，带 reasoning_content 思考链字段）；
  另有 SILICONFLOW_VISION_MODEL（Qwen/Qwen3-VL-8B-Instruct）与 AI_PROVIDER（siliconflow/qiniu）预留；
  仅保留最近 12 条消息、单条 2000 字截断；key 不下发前端
- 修改时间：2026-12-04（记录 39 改为 BASE_URL 变量拼接；记录 40 默认模型切换 DeepSeek-V4-Flash）

### 4. POST /api/lnn_service_chat（在线客服，七牛云 AI 网关代理）
- 请求参数（JSON body）：

```json
{ "messages": [ { "role": "user", "content": "天气数据是从哪里来的？" } ] }
```

- 成功响应：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "reply": "准点天气的天气数据来自……",
    "model": "qiniu/conatus-free"
  }
}
```

- 失败响应（限流）：`{ "code": 2, "msg": "免费模型当前限流，请稍后再试", "data": null }`
- 说明：后端读取 .env 的 QINIU_CUSTOMER_SERVICE_API_KEY / QINIU_CUSTOMER_SERVICE_BASE_URL
  （https://api.qnaigc.com/v1）/ QINIU_CUSTOMER_SERVICE_MODEL（qiniu/conatus-free）
  转发 {BASE_URL}/chat/completions（OpenAI 兼容）；
  仅保留最近 12 条消息、单条 2000 字截断；key 不下发前端；免费模型偶发限流已做自动重试（2 次）与友好提示
- 修改时间：2026-12-04（记录 43 环境变量改名为 QINIU_CUSTOMER_SERVICE_*）
