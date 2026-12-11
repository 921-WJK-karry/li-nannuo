# LNN 数据库记录（追加式，按执行顺序记录，仅凭本文件可完整重建数据库）

> 数据库：Supabase（PostgreSQL），project_ref：rmzobvrzphpduwrupcgz
> 命名说明：表名用英文小写 + LNN 拼音前缀，统一为 `lnn_` 开头
> 写入权限说明：每张表开启 RLS，仅添加 anon SELECT 策略；service_role 默认绕过 RLS，天然拥有全部写权限

---

## 记录 1（2026-12-04 | GLM-5.3-Flash）

### 表 1：lnn_city 城市表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| name | text | 城市名，如"旅顺口区" |
| province | text | 所属省份 |
| adcode | text | 行政区划码 |
| is_default | boolean | 是否默认城市 |
| sort_order | int | 排序权重 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_city (
  id bigint generated always as identity primary key,
  name text not null,
  province text not null,
  adcode text,
  is_default boolean default false,
  sort_order int default 0,
  created_at timestamptz default now()
);
alter table public.lnn_city enable row level security;
create policy "lnn_city_anon_select" on public.lnn_city
  for select to anon using (true);

insert into public.lnn_city (name, province, adcode, is_default, sort_order) values
('旅顺口区', '辽宁省', '210212', true,  1),
('中山区',   '辽宁省', '210202', false, 2),
('沙河口区', '辽宁省', '210204', false, 3),
('甘井子区', '辽宁省', '210211', false, 4),
('金州区',   '辽宁省', '210213', false, 5),
('西岗区',   '辽宁省', '210203', false, 6),
('高新园区', '辽宁省', '210299', false, 7),
('开发区',   '辽宁省', '210298', false, 8);
```

### 表 2：lnn_daily_forecast 每日预报表（首页今天/明天卡片、15日天气列表页数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| city_id | bigint | 城市 id，外键 → lnn_city.id |
| forecast_date | date | 预报日期 |
| week_label | text | 星期标签：昨天/今天/明天/周日… |
| day_text | text | 白天天气现象 |
| night_text | text | 夜间天气现象 |
| temp_low | int | 最低温度 ℃ |
| temp_high | int | 最高温度 ℃ |
| icon | text | 图标 emoji 标识 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_daily_forecast (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.lnn_city(id),
  forecast_date date not null,
  week_label text not null,
  day_text text not null,
  night_text text not null,
  temp_low int not null,
  temp_high int not null,
  icon text,
  created_at timestamptz default now()
);
alter table public.lnn_daily_forecast enable row level security;
create policy "lnn_daily_anon_select" on public.lnn_daily_forecast
  for select to anon using (true);

insert into public.lnn_daily_forecast (city_id, forecast_date, week_label, day_text, night_text, temp_low, temp_high, icon) values
(1, '2026-12-03', '昨天', '晴',       '晴',         -6, 8, '☀️'),
(1, '2026-12-04', '今天', '多云',     '小雨',        0, 9, '🌤️'),
(1, '2026-12-05', '明天', '中雨',     '阴',          2, 7, '🌧️'),
(1, '2026-12-06', '周日', '阴',       '小雪',        0, 2, '☁️'),
(1, '2026-12-07', '周一', '小雪',     '阴',         -3, 0, '🌨️'),
(1, '2026-12-08', '周二', '多云',     '多云',       -2, 3, '⛅'),
(1, '2026-12-09', '周三', '晴',       '晴',         -4, 5, '☀️'),
(1, '2026-12-10', '周四', '多云转小雨','小雨',       -1, 4, '🌦️');
```

### 表 3：lnn_hourly_forecast 逐小时预报表（首页逐小时横条数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| city_id | bigint | 城市 id，外键 → lnn_city.id |
| hour_label | text | 时间标签：12:00 / 现在 / 16:32 等 |
| weather_text | text | 天气现象 |
| temp | int | 气温 ℃ |
| icon | text | 图标 emoji 标识 |
| is_now | boolean | 是否"现在"高亮列 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_hourly_forecast (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.lnn_city(id),
  hour_label text not null,
  weather_text text not null,
  temp int not null,
  icon text,
  is_now boolean default false,
  created_at timestamptz default now()
);
alter table public.lnn_hourly_forecast enable row level security;
create policy "lnn_hourly_anon_select" on public.lnn_hourly_forecast
  for select to anon using (true);

insert into public.lnn_hourly_forecast (city_id, hour_label, weather_text, temp, icon, is_now) values
(1, '12:00', '多云', 9, '⛅', false),
(1, '现在',  '多云', 9, '🌤️', true),
(1, '14:00', '阴',   9, '☁️', false),
(1, '15:00', '多云', 9, '⛅', false),
(1, '16:00', '阴',   8, '☁️', false),
(1, '16:32', '日落', 8, '🌅', false),
(1, '17:00', '小雨', 7, '🌧️', false),
(1, '18:00', '小雨', 6, '🌧️', false);
```

### 表 4：lnn_air_quality 空气质量表（空气质量页数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| city_id | bigint | 城市 id，外键 → lnn_city.id |
| aqi | int | 空气质量指数 |
| pm25 | int | PM2.5 浓度 μg/m³ |
| pm10 | int | PM10 浓度 μg/m³ |
| so2 | int | 二氧化硫 μg/m³ |
| no2 | int | 二氧化氮 μg/m³ |
| co | numeric | 一氧化碳 mg/m³ |
| o3 | int | 臭氧 μg/m³ |
| level_text | text | 等级文字：优/良/轻度污染 |
| record_date | date | 记录日期 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_air_quality (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.lnn_city(id),
  aqi int not null,
  pm25 int not null,
  pm10 int not null,
  so2 int not null,
  no2 int not null,
  co numeric(4,1) not null,
  o3 int not null,
  level_text text not null,
  record_date date not null,
  created_at timestamptz default now()
);
alter table public.lnn_air_quality enable row level security;
create policy "lnn_air_anon_select" on public.lnn_air_quality
  for select to anon using (true);

insert into public.lnn_air_quality (city_id, aqi, pm25, pm10, so2, no2, co, o3, level_text, record_date) values
(1, 55, 32, 61, 7,  18, 0.5, 96, '良',       '2026-12-04'),
(1, 42, 24, 48, 5,  14, 0.4, 88, '优',       '2026-12-03'),
(1, 78, 55, 92, 9,  26, 0.7, 108,'良',       '2026-12-02'),
(1, 104,72, 128,12, 38, 0.9, 120,'轻度污染',  '2026-12-01'),
(1, 66, 40, 70, 6,  20, 0.6, 92, '良',       '2026-11-30'),
(1, 38, 21, 44, 4,  12, 0.3, 80, '优',       '2026-11-29'),
(1, 91, 63, 101,10, 30, 0.8, 115,'良',       '2026-11-28'),
(1, 47, 27, 52, 5,  15, 0.4, 85, '优',       '2026-11-27');
```

### 表 5：lnn_calendar 万年历表（万年历页数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| solar_date | date | 公历日期 |
| lunar_text | text | 农历文字 |
| weekday | text | 星期 |
| festival | text | 节日/节气 |
| suit_text | text | 宜 |
| avoid_text | text | 忌 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_calendar (
  id bigint generated always as identity primary key,
  solar_date date not null,
  lunar_text text not null,
  weekday text not null,
  festival text,
  suit_text text not null,
  avoid_text text not null,
  created_at timestamptz default now()
);
alter table public.lnn_calendar enable row level security;
create policy "lnn_calendar_anon_select" on public.lnn_calendar
  for select to anon using (true);

insert into public.lnn_calendar (solar_date, lunar_text, weekday, festival, suit_text, avoid_text) values
('2026-12-03', '十月十四', '星期四', null,     '出行、打扫',   '动土、安葬'),
('2026-12-04', '十月十五', '星期五', '下元节', '祭祀、祈福',   '开市、嫁娶'),
('2026-12-05', '十月十六', '星期六', null,     '会亲友、购物', '诉讼、掘井'),
('2026-12-06', '十月十七', '星期日', '大雪',   '进补、纳财',   '远行、搬家'),
('2026-12-07', '十月十八', '星期一', null,     '签约、面试',   '登高、冒险'),
('2026-12-08', '十月十九', '星期二', null,     '学习、开工',   '搬家、破土'),
('2026-12-09', '十月二十', '星期三', null,     '求医、治病',   '结婚、开业'),
('2026-12-10', '十月廿一', '星期四', null,     '置业、装修',   '出行、动土');
```

### 表 6：lnn_weather_alert 天气预警/提醒表（首页提示条、预警页数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| city_id | bigint | 城市 id，外键 → lnn_city.id |
| title | text | 预警标题 |
| content | text | 预警内容 |
| level | text | 等级：蓝色/黄色/橙色/红色 |
| publish_time | timestamptz | 发布时间 |
| created_at | timestamptz | 创建时间 |

```sql
create table if not exists public.lnn_weather_alert (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.lnn_city(id),
  title text not null,
  content text not null,
  level text not null,
  publish_time timestamptz not null,
  created_at timestamptz default now()
);
alter table public.lnn_weather_alert enable row level security;
create policy "lnn_alert_anon_select" on public.lnn_weather_alert
  for select to anon using (true);

insert into public.lnn_weather_alert (city_id, title, content, level, publish_time) values
(1, '大风预警',   '今天夜间偏北风较大，阵风7级，请注意防风',   '蓝色', '2026-12-04 08:30+08'),
(1, '降雨提醒',   '今天晚上19点有小雨，出门请携带雨具',       '提示', '2026-12-04 09:00+08'),
(1, '降温提醒',   '明天气温下降3~5℃，请注意添衣保暖',         '提示', '2026-12-03 17:00+08'),
(1, '道路结冰',   '昨日夜间部分路面结冰，出行注意安全',        '黄色', '2026-12-03 06:30+08'),
(1, '大雾预警',   '今晨沿海局部有雾，能见度低于1公里',        '黄色', '2026-12-02 05:50+08'),
(1, '寒潮预警',   '本周日将有寒潮过境，最低气温降至0℃以下',   '蓝色', '2026-12-01 10:00+08'),
(1, '暴雪预警',   '周日夜间有小雪，路面湿滑注意慢行',         '蓝色', '2026-11-30 15:00+08'),
(1, '空气质量',   '昨日出现轻度污染，敏感人群减少户外活动',    '提示', '2026-11-29 09:20+08');
```

### 表 7：lnn_user 用户表（登录/注册/个人中心数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| username | text unique | 登录账号 |
| password_hash | text | 密码摘要（课程演示用 md5） |
| nickname | text | 昵称 |
| avatar | text | 头像标识（emoji） |
| city_id | bigint | 默认关注城市 |
| created_at | timestamptz | 注册时间 |

```sql
create table if not exists public.lnn_user (
  id bigint generated always as identity primary key,
  username text not null unique,
  password_hash text not null,
  nickname text not null,
  avatar text default '👤',
  city_id bigint references public.lnn_city(id),
  created_at timestamptz default now()
);
alter table public.lnn_user enable row level security;
create policy "lnn_user_anon_select" on public.lnn_user
  for select to anon using (true);

insert into public.lnn_user (username, password_hash, nickname, avatar, city_id) values
('linannuo',  'md5:lnn2026',  '李南诺',   '🌞', 1),
('wangjiaqi', 'md5:wjk123456','王佳琪',   '🌈', 2),
('zhangwei',  'md5:zw666888', '张伟',     '⛅', 3),
('liuyang',   'md5:ly000111', '刘洋',     '🌧️', 4),
('chenxi',    'md5:cx202626', '陈曦',     '❄️', 5),
('zhhaotian', 'md5:zht8899',  '赵浩天',   '☀️', 6),
('sunyu',     'md5:sy202626', '孙宇',     '🌫️', 7),
('zhoulei',   'md5:zl667788', '周磊',     '🌪️', 8);
```

### 表 8：lnn_favorite_city 收藏城市表（个人中心-我的关注数据）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | bigint identity | 主键 |
| user_id | bigint | 用户 id，外键 → lnn_user.id |
| city_id | bigint | 城市 id，外键 → lnn_city.id |
| remark | text | 备注名 |
| created_at | timestamptz | 收藏时间 |

```sql
create table if not exists public.lnn_favorite_city (
  id bigint generated always as identity primary key,
  user_id bigint not null references public.lnn_user(id),
  city_id bigint not null references public.lnn_city(id),
  remark text,
  created_at timestamptz default now()
);
alter table public.lnn_favorite_city enable row level security;
create policy "lnn_fav_anon_select" on public.lnn_favorite_city
  for select to anon using (true);

insert into public.lnn_favorite_city (user_id, city_id, remark) values
(1, 1, '学校所在地'),
(1, 2, '家乡'),
(1, 3, '实习城市'),
(2, 1, '大连主城'),
(2, 5, '金州老家'),
(3, 4, '公司附近'),
(4, 6, '爷爷奶奶家'),
(5, 8, '出差常去');
```

### RLS 与写入权限说明（全部表统一）

- 以上每张表均已执行 `enable row level security`
- 仅创建 `for select to anon using (true)` 策略 → 匿名可读
- anon / authenticated 角色没有任何 insert / update / delete 策略 → 匿名写入被拒绝
- `service_role` 角色默认绕过 RLS → 后台管理与写入仅走 service_role

---

## 2026-12-04 用户表（GLM-5.3-Flash）
说明：lnn_user 表由后端 server.js 启动时自动建表（CREATE TABLE IF NOT EXISTS），空表自动插入 8 条种子数据；
密码统一为 123456，以 bcrypt 加密存储（高级功能1：密码加密存储），以下 SQL 可在新机器完整重建。

```sql
CREATE DATABASE IF NOT EXISTS lnn_weather CHARACTER SET utf8mb4;
USE lnn_weather;

CREATE TABLE IF NOT EXISTS lnn_user (
  LNN_user_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_username VARCHAR(50) NOT NULL UNIQUE,
  LNN_password VARCHAR(100) NOT NULL,        -- bcrypt 加密哈希（60 字符）
  LNN_nickname VARCHAR(50) DEFAULT NULL,
  LNN_phone VARCHAR(20) DEFAULT NULL,
  LNN_email VARCHAR(100) DEFAULT NULL,
  LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO lnn_user (LNN_username, LNN_password, LNN_nickname, LNN_phone, LNN_email) VALUES
('zhangwei','$2b$10$cozdgN04TLjX4sC3C52LGOQ0Ju3f739B20iWUBkn5RmTx2tzBMTmK','张伟','13800001001','zhangwei@example.com'),
('wangfang','$2b$10$zQPFt7fudGGCzPy3QNEb0Oq/DcgY.T78xjhJOC9KsK8.qbXLC/gei','王芳','13800001002','wangfang@example.com'),
('lilei','$2b$10$510dBW8joRMvumdk9VjY4uqLwaxXYsXkHriGb.yfp5S2KoEwrU0ZC','李雷','13800001003','lilei@example.com'),
('chenjing','$2b$10$KYShyekTAnKzhcHtYhFgJeu3xcF6buUBzKdotAk5ls.2m8hX3EtSS','陈静','13800001004','chenjing@example.com'),
('liuyang','$2b$10$xFuBv3W34xQp64ORagv8LuKPYDD5qEt7jVKotnlbrZxZrocinXX1C','刘洋','13800001005','liuyang@example.com'),
('zhaomin','$2b$10$zdMPj0lRroDu9UMNfpJt5.Hp8lOglNuYb57Xf3m0pXMriY/PGxYYq','赵敏','13800001006','zhaomin@example.com'),
('sunqiang','$2b$10$o8yH78AwunDNlkEhQ4E8XeRpq64N6sxmMYS9IxAPEHxfpG1g7YUcC','孙强','13800001007','sunqiang@example.com'),
('zhouyan','$2b$10$hTQGgCQGOuGxzkepczLjZu5WYTa9UnNzBYhvIu8EerchZVldzpTxq','周燕','13800001008','zhouyan@example.com');
```

（以上密码哈希均为 bcrypt(password='123456', saltRounds=10) 的结果；注册新用户时由后端 bcrypt.hash 实时加密）

-- 记录 6（2026-12-04 记录44）：知识库 RAG 两张表（启动时自动建立）
CREATE TABLE IF NOT EXISTS LNN_kb_file (
  LNN_file_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_filename VARCHAR(200) NOT NULL,
  LNN_filetype VARCHAR(10) NOT NULL,
  LNN_chunk_count INT DEFAULT 0,
  LNN_vec_mode VARCHAR(20) DEFAULT 'keyword',
  LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS LNN_kb_chunk (
  LNN_chunk_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_file_id INT NOT NULL,
  LNN_content MEDIUMTEXT NOT NULL,
  LNN_vector MEDIUMTEXT,
  INDEX idx_kb_file (LNN_file_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- 种子数据：backend/kb/ 下 2 个内置知识文件（准点天气产品知识手册.txt 4 块、
-- 准点天气常见问题FAQ.docx 3 块）启动时空库自动解析入库，含 bge-m3 1024 维向量 JSON


---

## 记录 7（2026-12-04 | GLM-5.3-Flash）：后台管理新增两张表（评分项12/13）

> 执行顺序：LNN_city 先建（收藏种子按城市名查 id），LNN_favorite_city 后建；均由 backend/server.js 启动时自动执行，空表时插入种子数据。

### LNN_city 建表 SQL

`sql
CREATE TABLE IF NOT EXISTS LNN_city (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_name VARCHAR(30) NOT NULL UNIQUE,
  LNN_province VARCHAR(30) NOT NULL,
  LNN_region VARCHAR(10) NOT NULL,
  LNN_icon VARCHAR(20) NOT NULL,
  LNN_weather VARCHAR(30) NOT NULL,
  LNN_low INT NOT NULL,
  LNN_high INT NOT NULL,
  LNN_temp INT NOT NULL,
  LNN_aqi INT NOT NULL,
  LNN_aqi_text VARCHAR(20) NOT NULL,
  LNN_wind VARCHAR(20) NOT NULL,
  LNN_humidity VARCHAR(10) NOT NULL,
  LNN_pressure VARCHAR(12) NOT NULL,
  LNN_visibility VARCHAR(10) NOT NULL,
  LNN_feels VARCHAR(8) NOT NULL,
  LNN_rain VARCHAR(10) NOT NULL,
  LNN_dress VARCHAR(100) NOT NULL,
  LNN_wash VARCHAR(100) NOT NULL,
  LNN_sport VARCHAR(100) NOT NULL,
  LNN_uv VARCHAR(100) NOT NULL,
  LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

`

### LNN_city 种子数据 INSERT（27 城）

`sql
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("大连", "辽宁省", "东北", "cloudy", "多云转小雨", 0, 9, 5, 55, "良", "东北风4级", "58%", "1018hPa", "18km", "7°", "1.2mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("旅顺口区", "辽宁省", "东北", "rain", "多云转小雨", 0, 9, 5, 80, "良", "北风5级", "62%", "1017hPa", "15km", "6°", "2.0mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("沈阳", "辽宁省", "东北", "snow", "小雪", -5, 2, -1, 78, "良", "北风4级", "55%", "1028hPa", "6km", "-9°", "1.8mm", "有降雪，路面湿滑，建议穿防滑保暖的羽绒服。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("长春", "吉林省", "东北", "snow", "中雪", -9, -1, -5, 91, "良", "西南风2级", "65%", "1026hPa", "5km", "-13°", "2.5mm", "有降雪，路面湿滑，建议穿防滑保暖的羽绒服。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("哈尔滨", "黑龙江省", "东北", "snow", "阴转小雪", -14, -4, -9, 42, "优", "西北风3级", "60%", "1030hPa", "5km", "-14°", "2.2mm", "有降雪，路面湿滑，建议穿防滑保暖的羽绒服。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("北京", "北京市", "华北", "sun", "晴", -2, 6, 2, 66, "良", "西北风2级", "28%", "1025hPa", "25km", "1°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("天津", "天津市", "华北", "cloud", "阴", 0, 7, 4, 72, "良", "东北风3级", "48%", "1022hPa", "12km", "2°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("石家庄", "河北省", "华北", "cloud", "阴转小雪", -1, 5, 2, 104, "轻度污染", "南风2级", "52%", "1020hPa", "8km", "0°", "0.6mm", "有降雪，路面湿滑，建议穿防滑保暖的羽绒服。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("太原", "山西省", "华北", "sun", "晴", -4, 4, 0, 85, "良", "西北风3级", "30%", "1024hPa", "20km", "-2°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("上海", "上海市", "华东", "cloud", "阴", 6, 13, 10, 58, "良", "东风3级", "72%", "1012hPa", "12km", "11°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("南京", "江苏省", "华东", "rain", "小雨", 4, 11, 8, 58, "良", "东南风3级", "70%", "1016hPa", "10km", "8°", "1.5mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("杭州", "浙江省", "华东", "cloudy", "多云转晴", 7, 14, 11, 52, "良", "东北风2级", "65%", "1015hPa", "20km", "12°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("青岛", "山东省", "华东", "sun", "晴", 1, 8, 5, 38, "优", "北风5级", "40%", "1023hPa", "22km", "2°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "风力较大，适宜室内运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("厦门", "福建省", "华东", "sun", "晴", 14, 22, 18, 35, "优", "东北风4级", "55%", "1014hPa", "26km", "17°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "风力较大，适宜室内运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("广州", "广东省", "华南", "cloudy", "多云", 15, 22, 19, 44, "优", "东南风2级", "78%", "1008hPa", "16km", "22°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("深圳", "广东省", "华南", "cloudy", "多云", 17, 24, 21, 31, "优", "东风3级", "68%", "1010hPa", "24km", "20°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("海口", "海南省", "华南", "sun", "晴", 19, 26, 23, 28, "优", "东北风3级", "65%", "1012hPa", "28km", "23°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("武汉", "湖北省", "华中", "rain", "中雨", 5, 12, 9, 62, "良", "北风3级", "80%", "1014hPa", "6km", "6°", "4.2mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("长沙", "湖南省", "华中", "rain", "小雨", 6, 13, 10, 69, "良", "西北风2级", "75%", "1013hPa", "8km", "8°", "2.0mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("郑州", "河南省", "华中", "cloud", "阴", 1, 9, 5, 96, "良", "南风2级", "50%", "1019hPa", "10km", "3°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("成都", "四川省", "西南", "rain", "小雨", 8, 14, 11, 88, "良", "北风1级", "85%", "1010hPa", "8km", "13°", "3.5mm", "有降雨且气温较低，建议穿防水外套并携带雨具。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("重庆", "重庆市", "西南", "cloud", "阴", 9, 15, 12, 74, "良", "静风", "78%", "1009hPa", "7km", "12°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("昆明", "云南省", "西南", "sun", "晴", 4, 18, 11, 26, "优", "西南风3级", "40%", "1013hPa", "28km", "10°", "0mm", "温度适中，建议穿薄外套。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("西安", "陕西省", "西北", "sun", "晴转多云", 1, 11, 6, 95, "良", "西南风2级", "40%", "1020hPa", "22km", "5°", "0mm", "天气寒冷，建议穿厚外套、毛衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("兰州", "甘肃省", "西北", "sun", "晴", -6, 3, -1, 56, "良", "西风3级", "35%", "1021hPa", "24km", "-4°", "0mm", "天气严寒，建议穿羽绒服、保暖内衣。", "天气晴好，适合洗车。", "天气不错，适合户外运动。", "紫外线中等，建议涂防晒霜。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("乌鲁木齐", "新疆维吾尔自治区", "西北", "snow", "小雪", -10, -2, -6, 63, "良", "西北风4级", "60%", "1027hPa", "4km", "-12°", "1.6mm", "有降雪，路面湿滑，建议穿防滑保暖的羽绒服。", "有降水，不适合洗车，雨水会再次弄脏车身。", "有降水，建议室内运动。", "紫外线弱，无需特别防护。");
INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text, LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv) VALUES ("拉萨", "西藏自治区", "西北", "sun", "晴", -8, 9, 1, 18, "优", "西风4级", "25%", "1017hPa", "30km", "-6°", "0mm", "天气严寒，建议穿羽绒服、保暖内衣。", "天气晴好，适合洗车。", "风力较大，适宜室内运动。", "紫外线中等，建议涂防晒霜。");

`

### LNN_favorite_city 建表 SQL

`sql
CREATE TABLE IF NOT EXISTS LNN_favorite_city (
  LNN_fav_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_user_id INT NOT NULL,
  LNN_city_id INT NOT NULL,
  LNN_remark VARCHAR(50) DEFAULT NULL,
  LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fav_user (LNN_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

`

### LNN_favorite_city 种子数据 INSERT（8 条，城市 id 以 LNN_city 插入顺序为准）

`sql
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (1, 1, "学校所在地");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (1, 6, "出差常去");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (2, 10, "家");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (2, 12, "周末出游");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (3, 15, "分公司驻地");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (3, 16, "客户所在");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (3, 17, "过冬计划");
INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (1, 5, "家乡");
```

> 说明：lnn_user / LNN_kb_file / LNN_kb_chunk 三张表由 backend/server.js 启动时自动建表并插入种子数据（lnn_user 8 个账号密码均为 123456 的 bcrypt 哈希，kb 种子文件位于 backend/kb/）；完整数据库导出文件见同目录 24002120324-linannuo.sql（mysqldump，可 source 一键重建含全部测试数据）。


## 记录 8（2026-12-10 | GLM-5.3-Flash）：首页预报两张表

```sql
CREATE TABLE IF NOT EXISTS LNN_hourly_forecast (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_city_id INT NOT NULL,
  LNN_hour_label VARCHAR(10) NOT NULL,
  LNN_weather_text VARCHAR(20) NOT NULL,
  LNN_temp INT NOT NULL,
  LNN_icon VARCHAR(20) NOT NULL,
  LNN_is_now TINYINT(1) DEFAULT 0,
  LNN_sort INT DEFAULT 0,
  INDEX idx_hcity (LNN_city_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS LNN_daily_forecast (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_city_id INT NOT NULL,
  LNN_forecast_date DATE NOT NULL,
  LNN_week_label VARCHAR(10) NOT NULL,
  LNN_day_text VARCHAR(20) NOT NULL,
  LNN_night_text VARCHAR(20) NOT NULL,
  LNN_temp_low INT NOT NULL,
  LNN_temp_high INT NOT NULL,
  LNN_icon VARCHAR(20) NOT NULL,
  LNN_aqi INT DEFAULT 50,
  INDEX idx_dcity (LNN_city_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 测试数据（大连=1 / 北京=6 / 上海=10，逐小时 24 条、15 日 45 条）

```sql
-- 逐小时示例（大连 8 条，其余两城同构）
INSERT INTO LNN_hourly_forecast (LNN_city_id,LNN_hour_label,LNN_weather_text,LNN_temp,LNN_icon,LNN_is_now,LNN_sort) VALUES
 (1,'13:00','多云',6,'🌤️',0,0),(1,'现在','多云',6,'🌤️',1,1),(1,'15:00','多云',6,'🌤️',0,2),(1,'16:00','多云',4,'🌤️',0,3),
 (1,'17:00','多云',4,'🌤️',0,4),(1,'18:00','小雨',4,'🌧️',0,5),(1,'19:00','小雨',4,'🌧️',0,6),(1,'20:00','小雨',4,'🌧️',0,7);

-- 15 日示例（大连 昨天~今天，其余 13 天与另两城同构，日期 2026-12-09 ~ 2026-12-23）
INSERT INTO LNN_daily_forecast (LNN_city_id,LNN_forecast_date,LNN_week_label,LNN_day_text,LNN_night_text,LNN_temp_low,LNN_temp_high,LNN_icon,LNN_aqi) VALUES
 (1,'2026-12-09','昨天','晴','晴',-1,8,'☀️',47),
 (1,'2026-12-10','今天','多云','多云',2,10,'🌤️',54);
```

> 说明：两张表支持首页逐小时/15 日预报真实接口（/api/lnn_hourly_forecast、/api/lnn_daily_forecast）；
> 未入库城市由后端按 LNN_city 当前天气推算，三级兜底（数据库→推算→前端本地模拟）。
> 完整 69 条种子数据见 backend/24002120324-linannuo.sql。


## 记录 9（2026-12-10 | GLM-5.3-Flash）：万年历/空气质量/用户设置 三张表

```sql
CREATE TABLE IF NOT EXISTS LNN_calendar (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_solar_date DATE NOT NULL,
  LNN_day INT NOT NULL,
  LNN_month_tag CHAR(7) NOT NULL,
  LNN_lunar_text VARCHAR(20) NOT NULL,
  LNN_weekend TINYINT(1) DEFAULT 0,
  LNN_term TINYINT(1) DEFAULT 0,
  LNN_festival TINYINT(1) DEFAULT 0,
  LNN_rest TINYINT(1) DEFAULT 0,
  LNN_out TINYINT(1) DEFAULT 0,
  LNN_yi VARCHAR(120) DEFAULT '',
  LNN_ji VARCHAR(120) DEFAULT '',
  UNIQUE KEY uk_date (LNN_solar_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS LNN_air_quality (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_city_id INT NOT NULL,
  LNN_record_date DATE NOT NULL,
  LNN_day_label VARCHAR(10) NOT NULL,
  LNN_aqi INT NOT NULL,
  LNN_level_text VARCHAR(10) NOT NULL,
  LNN_pm25 INT DEFAULT 0, LNN_pm10 INT DEFAULT 0,
  LNN_so2 INT DEFAULT 0, LNN_no2 INT DEFAULT 0,
  LNN_co INT DEFAULT 0, LNN_o3 INT DEFAULT 0,
  INDEX idx_acity (LNN_city_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS LNN_user_setting (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_username VARCHAR(30) NOT NULL UNIQUE,
  LNN_air_notify TINYINT(1) DEFAULT 1,
  LNN_update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 测试数据（万年历 35 条 / 空气质量 21 条 / 用户设置 2 条）

```sql
-- 万年历（2026年12月视图，含 11/29~1/2 补位，节气/节日/宜忌齐全）
INSERT INTO LNN_calendar (LNN_solar_date,LNN_day,LNN_month_tag,LNN_lunar_text,LNN_weekend,LNN_term,LNN_festival,LNN_rest,LNN_out,LNN_yi,LNN_ji) VALUES
 ('2026-12-07',7,'2026-12','大雪',0,1,0,0,0,'祭祀 祈福 开市 纳财','嫁娶 出行 安葬'),
 ('2026-12-22',22,'2026-12','冬至',0,1,0,0,0,'进补 祭祀 会亲友 安床','开市 出行 掘井');

-- 空气质量（大连/北京/上海 各 7 天，首日含六项污染物）
INSERT INTO LNN_air_quality (LNN_city_id,LNN_record_date,LNN_day_label,LNN_aqi,LNN_level_text,LNN_pm25,LNN_pm10,LNN_so2,LNN_no2,LNN_co,LNN_o3) VALUES
 (1,'2026-12-10','今天',80,'良',50,77,8,20,2,66),
 (6,'2026-12-10','今天',120,'轻度',74,115,8,30,2,98),
 (10,'2026-12-10','今天',55,'优',34,53,8,14,2,45);

-- 用户设置
INSERT INTO LNN_user_setting (LNN_username,LNN_air_notify) VALUES ('zhangwei',1),('guest',1);
```

> 说明：三表支撑万年历/空气质量/设置页接口化（接口 26~29）；完整数据见 backend/24002120324-linannuo.sql。


## 记录 10（2026-12-11 | GLM-5.3-Flash）：全国空气质量排名表

```sql
CREATE TABLE IF NOT EXISTS LNN_air_rank (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_city VARCHAR(30) NOT NULL,
  LNN_province VARCHAR(30) NOT NULL,
  LNN_aqi INT NOT NULL,
  LNN_level VARCHAR(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 测试数据（180 城，AQI 升序还原原型截图）

```sql
-- 第1名（空气最好城市）：东方 海南省 6 优
INSERT INTO LNN_air_rank (LNN_city,LNN_province,LNN_aqi,LNN_level) VALUES ('东方','海南省',6,'优');
-- 第2~155名：154 个真实城市 AQI 8~38 递增（拉萨/昆明/海口/深圳/厦门/青岛/哈尔滨/广州/杭州/上海/北京等）
-- 第156~170名：与原型截图逐行一致
INSERT INTO LNN_air_rank (LNN_city,LNN_province,LNN_aqi,LNN_level) VALUES
 ('日喀则','西藏',39,'优'),('文山','云南',39,'优'),('张家界','湖南',39,'优'),('鄂尔多斯','内蒙古',39,'优'),('大连','辽宁省',40,'优'),
 ('黄冈','湖北',40,'优'),('抚州','江西',40,'优'),('甘南','甘肃',41,'优'),('西安','陕西',41,'优'),('六盘水','贵州',42,'优'),
 ('怒江','云南',42,'优'),('屏东','台湾',42,'优'),('乌海','内蒙古',43,'优'),('石嘴山','宁夏',43,'优'),('平凉','甘肃',43,'优');
-- 第171~179名：台州44/淄博55/保定68/武汉86/成都95/太原104/沈阳118/郑州126/邯郸130
-- 第180名（空气最差城市）：鞍山 辽宁省 140 轻度污染
INSERT INTO LNN_air_rank (LNN_city,LNN_province,LNN_aqi,LNN_level) VALUES ('鞍山','辽宁省',140,'轻度污染');
```

> 说明：支撑 air_rank.html 全国空气质量排行榜（接口 30 优先读本表）；完整 180 条见 backend/24002120324-linannuo.sql。


## 记录 11（2026-12-11 | GLM-5.3-Flash）：节日节气表

```sql
CREATE TABLE IF NOT EXISTS LNN_festival (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_type VARCHAR(10) NOT NULL,
  LNN_name VARCHAR(20) NOT NULL,
  LNN_date_text VARCHAR(20) NOT NULL,
  LNN_lunar_text VARCHAR(30) DEFAULT '',
  LNN_holiday_text VARCHAR(60) DEFAULT '',
  LNN_days_text VARCHAR(20) DEFAULT '',
  LNN_swap_text VARCHAR(80) DEFAULT '',
  LNN_date_sort DATE NOT NULL,
  UNIQUE KEY uk_type_date (LNN_type, LNN_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 测试数据（法定 7 + 节气 24 + 其他 9 = 40 条）

```sql
-- 法定节假日（2027年，与原型截图逐行一致）
INSERT INTO LNN_festival (LNN_type,LNN_name,LNN_date_text,LNN_lunar_text,LNN_holiday_text,LNN_days_text,LNN_swap_text,LNN_date_sort) VALUES
 ('legal','元旦','1月1日','农历冬月廿四','1月1日-1月3日','共3天','','2027-01-01'),
 ('legal','春节','2月6日','农历正月初一','2月5日-2月13日','共9天','调休：1月31日(周日)、2月14日(周日)上班','2027-02-06'),
 ('legal','清明节','4月5日','农历二月廿九','4月3日-4月5日','共3天','','2027-04-05'),
 ('legal','劳动节','5月1日','农历三月廿五','5月1日-5月5日','共5天','调休：5月8日(周六)上班','2027-05-01'),
 ('legal','端午节','6月9日','农历五月初五','6月9日','共1天','','2027-06-09'),
 ('legal','中秋节','9月15日','农历八月十五','9月15日','共1天','','2027-09-15'),
 ('legal','国庆节','10月1日','农历九月初二','10月1日-10月7日','共7天','调休：9月26日(周日)、10月9日(周六)上班','2027-10-01');
-- 节气 24 条（小寒1月5日~冬至12月22日）与其他节日 9 条（情人节~圣诞节）同结构插入，见导出文件
```

> 说明：支撑 festival.html 节日节气页（接口 32）；完整 40 条见 backend/24002120324-linannuo.sql。

-- ============ 2026-12-11 添加桌面小组件页（LNN_widget 表，接口36） ============
CREATE TABLE IF NOT EXISTS LNN_widget (
  LNN_id INT AUTO_INCREMENT PRIMARY KEY,
  LNN_name VARCHAR(50) NOT NULL,
  LNN_style VARCHAR(20) NOT NULL COMMENT 'semi/ink/lake/grass',
  LNN_size VARCHAR(10) NOT NULL COMMENT '4x2/4x1',
  LNN_usage DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '使用人数（万人）',
  LNN_city VARCHAR(50) NOT NULL,
  LNN_date_text VARCHAR(30) NOT NULL,
  LNN_week_text VARCHAR(10) NOT NULL,
  LNN_lunar_text VARCHAR(30) NOT NULL,
  LNN_weather VARCHAR(30) NOT NULL,
  LNN_temp VARCHAR(20) NOT NULL,
  LNN_forecasts TEXT DEFAULT NULL COMMENT '3日预报JSON，NULL表示无预报条',
  LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO LNN_widget (LNN_name, LNN_style, LNN_size, LNN_usage, LNN_city, LNN_date_text, LNN_week_text, LNN_lunar_text, LNN_weather, LNN_temp, LNN_forecasts) VALUES
('半透明4x2','semi','4x2',1889.58,'乌鲁木齐','8月24日','周六','七月廿一','多云转晴','20~26°','[{"day":"明天","icon":"🌧️","temp":"26~29°"},{"day":"周一","icon":"☀️","temp":"26~32°"},{"day":"周二","icon":"🌧️","temp":"27~34°"}]'),
('半透明4x1','semi','4x1',309.34,'乌鲁木齐','8月24日','周六','七月廿一','多云转晴','20~26°',NULL),
('半透明4x2Pro','semi','4x2',625.94,'乌鲁木齐','8月24日','周六','七月廿一','多云转晴','20~26°',NULL),
('半透明4x2青春版','semi','4x2',96.21,'北京','12月11日','周五','冬月廿二','晴','-3~4°','[{"day":"明天","icon":"☀️","temp":"-4~3°"},{"day":"周六","icon":"🌤️","temp":"-3~5°"},{"day":"周二","icon":"⛅","temp":"-2~6°"}]'),
('水墨4x2','ink','4x2',452.10,'杭州','12月11日','周五','冬月廿二','小雨','8~12°','[{"day":"明天","icon":"☁️","temp":"7~11°"},{"day":"周六","icon":"🌤️","temp":"6~12°"},{"day":"周日","icon":"☀️","temp":"5~13°"}]'),
('水墨4x1','ink','4x1',158.77,'成都','12月11日','周五','冬月廿二','阴','10~14°',NULL),
('湖畔4x2','lake','4x2',287.45,'上海','12月11日','周五','冬月廿二','多云','6~13°','[{"day":"明天","icon":"🌤️","temp":"5~12°"},{"day":"周六","icon":"☀️","temp":"4~11°"},{"day":"周日","icon":"⛅","temp":"5~12°"}]'),
('湖畔4x1','lake','4x1',74.32,'广州','12月11日','周五','冬月廿二','晴','15~24°',NULL),
('草地4x2','grass','4x2',203.66,'西安','12月11日','周五','冬月廿二','晴转多云','0~9°','[{"day":"明天","icon":"⛅","temp":"-1~8°"},{"day":"周六","icon":"☁️","temp":"-2~6°"},{"day":"周日","icon":"🌤️","temp":"-1~7°"}]'),
('草地4x1','grass','4x1',51.08,'沈阳','12月11日','周五','冬月廿二','小雪','-10~-2°',NULL);
