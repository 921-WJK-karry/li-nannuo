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
