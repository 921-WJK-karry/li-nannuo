# LNN 接口记录（追加式，不覆盖）

> 后端路径：B（BAAS 平台）— Supabase REST API
> Base URL：`https://rmzobvrzphpduwrupcgz.supabase.co/rest/v1`
> 请求头：`apikey: {anon key}`、`Authorization: Bearer {anon key}`
> 统一响应：前端封装于 `js/LNN_api.js` 的 `LNN_apiGet()`，统一返回 `{ "code": 0, "msg": "提示信息", "data": [...] }`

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

### 5. POST /api/lnn_kb_upload（知识库文件上传解析，RAG）
- 请求：multipart/form-data，字段名 file（doc/docx/pptx/pdf/txt，≤15MB）
- 成功响应：`{ "code": 0, "msg": "上传并解析成功", "data": { "fileId": 3, "filename": "xx.docx", "chunks": 3, "vecMode": "bge-m3", "chars": 708 } }`
- 说明：解析（docx/pptx 走 zip+XML 提取、pdf 走 pdf-parse、doc 二进制尽力提取）→ 400 字分块 → 硅流 BAAI/bge-m3 向量化（失败回退 keyword 模式）→ 入库 LNN_kb_file/LNN_kb_chunk
- 修改时间：2026-12-04

### 6. GET /api/lnn_kb_files（知识库文件列表）
- 成功响应：`{ "code": 0, "data": { "files": [ { "LNN_file_id": 1, "LNN_filename": "准点天气产品知识手册.txt", "LNN_filetype": "txt", "LNN_chunk_count": 4, "LNN_vec_mode": "bge-m3", "LNN_created_at": "…" } ], "total": 2 } }`
- 修改时间：2026-12-04

### 7. DELETE /api/lnn_kb_delete/:id（删除知识文件及全部知识块）
- 成功响应：`{ "code": 0, "msg": "已删除 xx", "data": null }`
- 修改时间：2026-12-04

### 8. POST /api/lnn_kb_query（基于知识库的 RAG 问答）
- 请求参数：`{ "question": "天气数据是从哪里来的？多久更新一次？" }`
- 成功响应：

```json
{ "code": 0, "msg": "ok", "data": {
  "answer": "您好！我是小准……（依据知识库生成）",
  "sources": [ { "filename": "准点天气产品知识手册.txt", "score": 0.715 } ] } }
```

- 说明：向量余弦检索 top3（回退 bigram 关键词）→ 拼装 system 上下文 → 七牛客服模型生成；
  服务端控制台完整打印【发送给大模型的数据】与【大模型返回的数据】；
  知识库无相关内容时模型如实告知不编造
- 修改时间：2026-12-04

### 9. POST /api/lnn_vision_describe（图像识别，Qwen3-VL 视觉模型）
- 请求参数（JSON body）：

```json
{ "image": "data:image/jpeg;base64,/9j/4AAQ..." }
```

- 成功响应：

```json
{
  "code": 0, "msg": "ok",
  "data": {
    "description": "这张图片展示了……（80~150 字中文描述）",
    "model": "Qwen/Qwen3-VL-8B-Instruct"
  }
}
```

- 失败响应（类型/大小）：`{ "code": 1, "msg": "请上传 png/jpg/webp/gif 图片", "data": null }`
- 说明：后端读取 .env 的 SILICONFLOW_API_KEY 与 SILICONFLOW_VISION_MODEL（Qwen/Qwen3-VL-8B-Instruct），
  以 OpenAI 兼容 messages（image_url + text）调用 {SILICONFLOW_BASE_URL}/chat/completions；
  前端已 Canvas 等比压缩至最长边 1024px（jpeg 0.85）；服务端控制台打印发送与返回数据（图片截断显示）
- 修改时间：2026-12-04

### 10. POST /api/lnn_asr_transcribe（语音识别，七牛 qwen3.8-omni-flash 音频转文字）
- 请求参数（JSON body）：

```json
{ "audio": "data:audio/wav;base64,UklGRh..." }
```

- 成功响应：

```json
{
  "code": 0, "msg": "ok",
  "data": {
    "text": "大连今天多云转小雨，出门请记得带伞。",
    "model": "qwen/qwen3.8-omni-flash"
  }
}
```

- 失败响应（类型）：`{ "code": 1, "msg": "仅支持 wav / mp3 / m4a / webm / ogg 音频", "data": null }`
- 失败响应（大小）：`{ "code": 1, "msg": "音频过大（>10MB），请压缩后再试", "data": null }`
- 说明：后端读取 .env 的 QINIU_ASR_API_KEY / QINIU_ASR_BASE_URL（https://api.qnaigc.com/v1）/
  QINIU_ASR_MODEL（qwen/qwen3.8-omni-flash）；用户指定的 Qwen-Audio-3.0-ASR-Flash 经实测
  不存在于七牛网关（/v1/models 共 95 个模型中唯一音频模型为 qwen/qwen3.8-omni-flash），已替换；
  调用格式为 OpenAI 兼容 messages，content 为 [{type:'input_audio',input_audio:{data:'完整dataURL',format:'wav'}},{type:'text',...}]；
  express.json 限制已放宽至 12mb 以支持音频 base64；
  服务端控制台打印发送与返回数据（音频截断显示）；实测转写逐字正确
- 修改时间：2026-12-04


---

## 2026-12-04 列表/详情/搜索接口 + 后台管理接口（GLM-5.3-Flash）

### 11. GET /api/lnn_city_list（城市列表，MySQL 数据驱动）
- 请求参数：`?page=1&size=100&region=东北`（page/size 分页可选，region 区域过滤可选）
- 成功响应：

```json
{ "code": 0, "msg": "ok", "data": { "total": 27, "page": 1, "size": 3, "list": [ {
  "id": 1, "city": "大连", "province": "辽宁省", "region": "东北", "icon": "cloudy",
  "weather": "多云转小雨", "low": 0, "high": 9, "temp": 5, "range": "0~9°",
  "aqi": 55, "aqiText": "良", "wind": "东北风4级", "hum": "58%", "pres": "1018hPa",
  "vis": "18km", "feels": "7°", "rain": "1.2mm",
  "life": { "穿衣": "…", "洗车": "…", "运动": "…", "紫外线": "…" } } ] } }
```

- 说明：主数据列表接口（评分项10），对应页面 list.html；27 城真实数据存 MySQL LNN_city 表
- 修改时间：2026-12-04

### 12. GET /api/lnn_city_search（城市搜索）
- 请求参数：`?kw=哈尔滨&page=1&size=20`（kw 按城市名/省份模糊匹配，必填）
- 成功响应：同上结构，`data.kw` 回显关键词
- 失败响应：`{ "code": 1, "msg": "搜索关键词 kw 不能为空", "data": null }`
- 说明：主数据搜索接口（评分项10），list.html 搜索框调用
- 修改时间：2026-12-04

### 13. GET /api/lnn_city_detail（城市详情）
- 请求参数：`?city=哈尔滨` 或 `?id=5`（二选一）
- 成功响应：单条完整数据（含详情专有字段 hum/pres/vis/feels/rain 与 life 生活指数，内容多于列表）
- 失败响应：`{ "code": 2, "msg": "城市不存在：xxx", "data": null }`
- 说明：主数据详情接口（评分项10），detail.html URL 传参调用；详情内容多于列表项
- 修改时间：2026-12-04

### 14. 后台管理接口鉴权（评分项12：未登录拦截）
- 所有 `/api/lnn_admin_*` 接口要求请求头 `Authorization: Bearer <token>`（token 由登录接口签发，服务端 Map 校验）
- 未登录响应：HTTP 401 + `{ "code": 401, "msg": "未登录或登录已失效，请先登录", "data": null }`
- 前端统一拦截：admin.html 加载时校验 localStorage LNN_login，无 token 跳转 login.html；接口 401 时清除登录态并跳转
- 修改时间：2026-12-04

### 15. GET /api/lnn_admin_stat（后台仪表盘统计，需登录）
- 成功响应：

```json
{ "code": 0, "msg": "ok", "data": {
  "counts": { "city": 27, "user": 9, "favorite": 8 },
  "aqiTop": [ { "name": "石家庄", "aqi": 104 }, "…共10条" ],
  "weatherDist": [ { "name": "sun", "value": 9 }, "…" ],
  "regionDist": [ { "name": "东北", "value": 5 }, "…" ],
  "recentUsers": [ { "id": 9, "LNN_username": "testlnn01", "LNN_nickname": "testlnn01", "LNN_created_at": "…" } ] } }
```

- 说明：图表数据全部来自真实数据库（评分项13），admin.html 用 ECharts（本地 echarts.min.js）渲染 AQI 柱状图 + 天气/区域分布饼图
- 修改时间：2026-12-04

### 16-23. 城市/用户/收藏 3 实体 CRUD（评分项12，均需登录）

| # | 接口路径 | 方法 | 请求参数示例 | 成功响应示例 |
|---|----------|------|--------------|--------------|
| 16 | `/api/lnn_admin_city?page=1&size=8&kw=xx` | GET | kw 按城市名/省份模糊搜索 | `{"code":0,"data":{"list":[…],"total":27,"page":1,"size":8}}` |
| 17 | `/api/lnn_admin_city` | POST | `{"LNN_name":"测试城","LNN_province":"测试省","LNN_region":"华东","LNN_icon":"cloudy","LNN_weather":"多云","LNN_low":2,"LNN_high":10,"LNN_aqi":60,"LNN_aqi_text":"良","LNN_wind":"北风2级","LNN_humidity":"55%"}` | `{"code":0,"msg":"新增成功","data":{"id":28}}` |
| 18 | `/api/lnn_admin_city/28` | PUT | 同上字段 | `{"code":0,"msg":"修改成功","data":null}` |
| 19 | `/api/lnn_admin_city/28` | DELETE | — | `{"code":0,"msg":"删除成功","data":null}`（级联删收藏） |
| 20 | `/api/lnn_admin_user?page=1&size=8&kw=xx` | GET | kw 按用户名/昵称搜索 | `{"code":0,"data":{"list":[…],"total":9,"page":1,"size":8}}` |
| 21 | `/api/lnn_admin_user` | POST | `{"LNN_username":"testuser2","LNN_password":"abc12345","LNN_nickname":"测试"}`（bcrypt 加密存储） | `{"code":0,"msg":"新增成功","data":{"id":10}}` |
| 22 | `/api/lnn_admin_user/10` | PUT / DELETE | PUT 同上（密码留空不修改） | `{"code":0,"msg":"修改成功"/"删除成功"}` |
| 23 | `/api/lnn_admin_favorite?page=1&size=8&kw=xx` | GET / POST / PUT /:id / DELETE /:id | POST `{"LNN_user_id":1,"LNN_city_id":10,"LNN_remark":"接口测试"}`；GET 联查用户名/城市名 | `{"code":0,"msg":"ok"/"新增成功"/"删除成功"}` |

- 说明：3 个实体均具备 列表+搜索+分页+新增+编辑+删除（评分项12）；已用 curl 实测增删改查与 401 拦截全部通过
- 对应页面：admin.html（仪表盘 + 3 实体管理，ECharts 本地引入）
- 修改时间：2026-12-04


---

## 2026-12-10 首页预报接口（GLM-5.3-Flash）

### 24. GET /api/lnn_hourly_forecast?city=大连（逐小时预报）
- 请求参数：`city` 城市名（URL 编码，缺省"大连"）
- 成功响应（8 条，来源 LNN_hourly_forecast 表）：

```json
{ "code": 0, "msg": "ok", "data": [
  { "LNN_hour_label": "13:00", "LNN_weather_text": "多云", "LNN_temp": 6, "LNN_icon": "🌤️", "LNN_is_now": 0 },
  { "LNN_hour_label": "现在", "LNN_weather_text": "多云", "LNN_temp": 6, "LNN_icon": "🌤️", "LNN_is_now": 1 } ] }
```

- 失败响应：`{"code":2,"msg":"城市不存在：xxx","data":null}`
- 说明：表内无数据的城市按 LNN_city 当前天气自动推算 8 个时段（服务端日志标注来源"推算"）
- 修改时间：2026-12-10

### 25. GET /api/lnn_daily_forecast?city=大连（15 日预报）
- 成功响应（15 天，昨天起）：

```json
{ "code": 0, "msg": "ok", "data": [
  { "LNN_forecast_date": "2026-12-09", "LNN_week_label": "昨天", "LNN_day_text": "晴", "LNN_night_text": "晴", "LNN_temp_low": -1, "LNN_temp_high": 8, "LNN_icon": "☀️" } ] }
```

- 说明：日期经 DATE_FORMAT 输出避免 ISO 时区偏移；无数据城市推算回退；首页 index.js 改调本接口，
  失败时保留本地模拟数据三级兜底，趋势图改用接口返回的真实数据绘制
- 修改时间：2026-12-10


---

## 2026-12-10 万年历/空气质量/设置 接口（GLM-5.3-Flash）

### 26. GET /api/lnn_calendar?month=2026-12（万年历月历）
- 请求参数：`month` 年-月（缺省 2026-12），返回该月视图 35 格（含上月/下月补位）
- 成功响应：

```json
{ "code": 0, "msg": "ok", "data": [
  { "LNN_solar_date": "2026-12-07", "LNN_day": 7, "LNN_month_tag": "2026-12", "LNN_lunar_text": "大雪",
    "LNN_weekend": 0, "LNN_term": 1, "LNN_festival": 0, "LNN_rest": 0, "LNN_out": 0,
    "LNN_yi": "动土 破屋 拆卸 安床", "LNN_ji": "开市 出行 掘井" } ] }
```

- 说明：前端点击日期联动宜忌卡、回到今天按钮均使用本接口数据；失败回退截图同款本地数据
- 修改时间：2026-12-10

### 27. GET /api/lnn_air_quality?city=大连（空气质量 7 天）
- 成功响应：首日含六项污染物（pm25/pm10/so2/no2/co/o3），其余日仅 AQI
- 说明：城市未入库时回退大连数据（来源标记"大连兜底"）；前端仪表盘/六宫格/7日预报条全部接口驱动
- 修改时间：2026-12-10

### 28. GET /api/lnn_setting?user=xxx（读取用户设置）
- 成功响应：`{ "code": 0, "msg": "ok", "data": { "LNN_username": "zhangwei", "LNN_air_notify": 1, "LNN_update_time": "…" } }`
- 说明：用户首访自动初始化默认行；已登录取 LNN_login 里的账号，未登录为 guest
- 修改时间：2026-12-10

### 29. POST /api/lnn_setting（保存用户设置）
- 请求参数：`{ "username": "zhangwei", "airNotify": false }`
- 成功响应：`{ "code": 0, "msg": "设置已保存", "data": { "LNN_username": "zhangwei", "LNN_air_notify": 0 } }`
- 说明：INSERT … ON DUPLICATE KEY UPDATE；设置页开关切换即保存，跨设备保持
- 修改时间：2026-12-10


---

## 2026-12-11 全国空气质量排行榜接口（GLM-5.3-Flash）

### 30. GET /api/lnn_air_rank（全国城市 AQI 排行榜）
- 请求参数：无
- 成功响应：

```json
{ "code": 0, "msg": "ok", "data": {
  "best":  { "rank": 1,  "city": "拉萨",   "province": "西藏自治区", "aqi": 18,  "level": "优" },
  "worst": { "rank": 27, "city": "石家庄", "province": "河北省",     "aqi": 104, "level": "轻度污染" },
  "list":  [ { "rank": 1, "city": "拉萨", "province": "西藏自治区", "aqi": 18, "level": "优" } ] } }
```

- 说明：27 城按 AQI 升序排名，数据来自 LNN_city 表；对应新页面 air_rank.html
  （绿橙 VS 对比卡 + 排名列表 + 最优/最差排序切换 + 当前城市高亮）；
  air.html「查看排名」入口已接通；前端接口失败回退本地模拟数据
- 修改时间：2026-12-11


### 2026-12-11 接口 30 说明更新（全国排名表版）
- 接口 30（GET /api/lnn_air_rank）改为优先读取 LNN_air_rank 全国排名表（180 城，与原型截图排名一致：
  最优 东方 优 6、最差 鞍山 轻度污染 140、大连第 160 名 AQI 40 优、156~170 名与截图逐行一致），为空回退 LNN_city。
- 修改时间：2026-12-11


### 31. GET /api/lnn_hot_city（首页热门城市）
- 请求参数：无
- 成功响应：`{ "code": 0, "msg": "ok", "data": [ { "city": "北京", "icon": "sun", "weather": "晴", "temp": "-2~6°" }, …×6 ] }`
- 说明：LNN_city 表驱动（北京/上海/广州/成都/杭州/西安），首页热门城市推荐卡片改为接口渲染（失败回退本地模拟）；
  另修复 iconfont 下载包 demo_index.html 缺失 background-clip 标准属性的 IDE 警告（该文件不入库）
- 修改时间：2026-12-11


---

## 2026-12-11 节日节气接口（GLM-5.3-Flash）

### 32. GET /api/lnn_festival?type=legal（节日节气，按选项卡）
- 请求参数：`type` = legal（法定节假日）/ jieqi（节气）/ other（其他节日）
- 成功响应（legal 7 条）：

```json
{ "code": 0, "msg": "ok", "data": [
  { "LNN_date_sort": "2027-02-06", "LNN_name": "春节", "LNN_date_text": "2月6日", "LNN_lunar_text": "农历正月初一",
    "LNN_holiday_text": "2月5日-2月13日", "LNN_days_text": "共9天", "LNN_swap_text": "调休：1月31日(周日)、2月14日(周日)上班" } ] }
```

- 说明：对应新页面 festival.html（红头三选项卡，"还有 N 天"倒计时由前端按当天日期动态计算，
  节气 24 项 / 其他节日 9 项 / 法定 7 项来自 LNN_festival 表）；万年历页「倒数日」入口接通；失败回退本地模拟
- 修改时间：2026-12-11

## 33. GET /api/lnn_fav —— 前台收藏列表（个人中心）
- 参数：?user=linannuo（用户名，必填）
- 响应示例：
```json
{ "code": 0, "msg": "ok", "data": [ { "city": "大连", "remark": "学校所在地" }, { "city": "北京", "remark": "出差常去" } ] }
```
- 错误：code 1 参数为空 / code 2 用户不存在 / code 3 查询异常
- 修改时间：2026-12-11

## 34. POST /api/lnn_fav —— 前台新增收藏（详情页星标）
- 参数：body `{ "user": "zhangwei", "city": "杭州" }`
- 响应示例：
```json
{ "code": 0, "msg": "收藏成功", "data": { "id": 11 } }
```
- 错误：code 1 参数为空 / code 2 用户不存在或城市不存在或重复收藏（"该城市已在收藏中"）
- 修改时间：2026-12-11

## 35. DELETE /api/lnn_fav —— 前台取消收藏（个人中心 × / 详情页星标）
- 参数：body `{ "user": "zhangwei", "city": "哈尔滨" }`
- 响应示例：
```json
{ "code": 0, "msg": "已取消收藏", "data": null }
```
- 错误：code 1 参数为空 / code 2 用户或城市不存在（"该城市不在收藏中"）
- 说明：与后台 /api/lnn_admin_favorite 共用 LNN_favorite_city 表（当前 8 条种子数据）；
  profile.html 登录用户读库渲染，游客回退 localStorage；detail.html 进页自动点亮已收藏星标
- 修改时间：2026-12-11

## 36. GET /api/lnn_widget —— 桌面小组件列表（widget.html）
- 参数：?type=hot|semi|ink|lake|grass（默认 hot；hot=全部按使用人数降序，其余按风格过滤）
- 响应示例：
```json
{ "code": 0, "msg": "ok", "data": [
  { "name": "半透明4x2", "style": "semi", "size": "4x2", "usage": "1889.58",
    "city": "乌鲁木齐", "dateText": "8月24日", "week": "周六", "lunar": "七月廿一",
    "weather": "多云转晴", "temp": "20~26°",
    "forecasts": [ { "day": "明天", "icon": "🌧️", "temp": "26~29°" },
                   { "day": "周一", "icon": "☀️", "temp": "26~32°" },
                   { "day": "周二", "icon": "🌧️", "temp": "27~34°" } ] } ] }
```
- 错误：code 1 type 非法 / code 3 查询异常
- 说明：数据来自 LNN_widget 表（10 条种子：semi 4 / ink 2 / lake 2 / grass 2）；
  forecasts 为 NULL 时表示该组件无 3 日预报条（4x1 与 Pro 版）；预览时钟由前端实时生成
- 修改时间：2026-12-11
