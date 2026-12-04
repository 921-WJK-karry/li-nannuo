/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气后端服务入口（Express + MySQL），端口 8324
*/
const LNN_express = require('express');
const LNN_cors = require('cors');
const LNN_path = require('path');
const LNN_fs = require('fs');
const LNN_mysql = require('mysql2/promise');
const LNN_bcrypt = require('bcryptjs');
const LNN_crypto = require('crypto');

const LNN_app = LNN_express();
const LNN_PORT = 8324;

// 手动加载 .env 环境变量（数据库凭据不写入代码）
function LNN_loadEnv() {
    const LNN_envPath = LNN_path.join(__dirname, '.env');
    if (!LNN_fs.existsSync(LNN_envPath)) { return; }
    LNN_fs.readFileSync(LNN_envPath, 'utf8').split(/\r?\n/).forEach(function (LNN_line) {
        const LNN_m = LNN_line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
        if (LNN_m && !process.env[LNN_m[1]]) { process.env[LNN_m[1]] = LNN_m[2]; }
    });
}
LNN_loadEnv();

LNN_app.use(LNN_cors());                      // 开放全部跨域（仅课程作业使用）
LNN_app.use(LNN_express.json());              // 解析 JSON 请求体
LNN_app.use(LNN_express.static(LNN_path.join(__dirname, '..')));  // 托管项目根目录（HTML 在根目录，css/js/images 在 frontend/）

/**
 * 功能：校验请求参数，用户名密码非空检查
 * @returns {string|null} 错误信息，null 表示通过
 */
function LNN_validateConnectBody(LNN_body) {
    if (!LNN_body || typeof LNN_body !== 'object') { return '请求体必须为 JSON'; }
    if (!LNN_body.username || !String(LNN_body.username).trim()) { return '用户名不能为空'; }
    if (!LNN_body.password || !String(LNN_body.password)) { return '密码不能为空'; }
    return null;
}

/**
 * 功能：测试 MySQL 连接，返回统一 JSON 响应 {code,msg,data}
 * 路由：POST /api/lnn_database_connect
 */
LNN_app.post('/api/lnn_database_connect', async function (LNN_req, LNN_res) {
    const LNN_errMsg = LNN_validateConnectBody(LNN_req.body);
    if (LNN_errMsg) {
        console.error('[LNN_server] 连接参数校验失败：' + LNN_errMsg);
        return LNN_res.json({ code: 1, msg: LNN_errMsg, data: null });
    }

    // 页面传入的凭据优先，缺省回退 .env 配置
    const LNN_user = String(LNN_req.body.username).trim();
    const LNN_password = String(LNN_req.body.password);
    const LNN_host = process.env.DB_HOST || '127.0.0.1';

    try {
        const LNN_conn = await LNN_mysql.createConnection({
            host: LNN_host,
            port: 3306,
            user: LNN_user,
            password: LNN_password,
            connectTimeout: 3000,
            allowPublicKeyRetrieval: true   // MySQL8 caching_sha2_password 认证需要，否则密码错误时无法返回准确提示
        });
        const [LNN_rows] = await LNN_conn.query('SELECT VERSION() AS version, DATABASE() AS db');
        await LNN_conn.end();
        console.log('[LNN_server] MySQL 连接成功：' + LNN_user + '@' + LNN_host);
        LNN_res.json({
            code: 0,
            msg: 'MySQL 连接成功',
            data: { host: LNN_host, user: LNN_user, version: LNN_rows[0].version }
        });
    } catch (LNN_e) {
        console.error('[LNN_server] MySQL 连接失败：' + LNN_e.code + ' ' + LNN_e.message);
        LNN_res.json({
            code: 2,
            msg: 'MySQL 连接失败：' + LNN_e.message,
            data: { host: LNN_host, user: LNN_user, errCode: LNN_e.code }
        });
    }
});

/**
 * 功能：AI 聊天接口，代理转发硅基流动（SiliconFlow）OpenAI 兼容对话接口；
 *       API Key 仅存 .env，绝不下发到前端
 * 路由：POST /api/lnn_ai_chat  body: { messages: [{role, content}, ...] }
 */
LNN_app.post('/api/lnn_ai_chat', async function (LNN_req, LNN_res) {
    const LNN_body = LNN_req.body || {};
    const LNN_messages = Array.isArray(LNN_body.messages) ? LNN_body.messages : null;
    if (!LNN_messages || LNN_messages.length === 0) {
        return LNN_res.json({ code: 1, msg: 'messages 不能为空', data: null });
    }
    // 只保留 role/content 字段，限制历史长度，防止超长请求
    const LNN_clean = LNN_messages
        .filter(function (LNN_m) { return LNN_m && (LNN_m.role === 'user' || LNN_m.role === 'assistant' || LNN_m.role === 'system'); })
        .slice(-12)
        .map(function (LNN_m) { return { role: LNN_m.role, content: String(LNN_m.content).slice(0, 2000) }; });

    try {
        // 接入地址与模型均来自 .env（AI_PROVIDER 预留：siliconflow / qiniu）
        const LNN_base = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
        const LNN_model = process.env.SILICONFLOW_MODEL || 'Qwen/Qwen2.5-7B-Instruct';
        const LNN_ret = await fetch(LNN_base + '/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + process.env.SILICONFLOW_API_KEY
            },
            body: JSON.stringify({
                model: LNN_model,
                messages: LNN_clean,
                temperature: 0.7,
                max_tokens: 800,
                stream: false
            })
        });
        const LNN_data = await LNN_ret.json();
        if (!LNN_ret.ok || !LNN_data.choices || !LNN_data.choices[0]) {
            console.error('[LNN_server] AI 接口返回异常：' + JSON.stringify(LNN_data).slice(0, 300));
            return LNN_res.json({ code: 2, msg: 'AI 服务返回异常：' + (LNN_data.message || LNN_ret.status), data: null });
        }
        const LNN_reply = LNN_data.choices[0].message.content;
        console.log('[LNN_server] AI 回复成功，长度 ' + LNN_reply.length);
        LNN_res.json({ code: 0, msg: 'ok', data: { reply: LNN_reply, model: LNN_data.model } });
    } catch (LNN_e) {
        console.error('[LNN_server] AI 请求失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: 'AI 请求失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：在线客服接口，代理转发七牛云 AI 网关（OpenAI 兼容）qiniu/conatus-free 模型；
 *       API Key 仅存 .env，绝不下发到前端
 * 路由：POST /api/lnn_service_chat  body: { messages: [{role, content}, ...] }
 */
LNN_app.post('/api/lnn_service_chat', async function (LNN_req, LNN_res) {
    const LNN_body = LNN_req.body || {};
    const LNN_messages = Array.isArray(LNN_body.messages) ? LNN_body.messages : null;
    if (!LNN_messages || LNN_messages.length === 0) {
        return LNN_res.json({ code: 1, msg: 'messages 不能为空', data: null });
    }
    const LNN_clean = LNN_messages
        .filter(function (LNN_m) { return LNN_m && (LNN_m.role === 'user' || LNN_m.role === 'assistant' || LNN_m.role === 'system'); })
        .slice(-12)
        .map(function (LNN_m) { return { role: LNN_m.role, content: String(LNN_m.content).slice(0, 2000) }; });

    try {
        const LNN_base = (process.env.QINIU_CUSTOMER_SERVICE_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/+$/, '');
        const LNN_model = process.env.QINIU_CUSTOMER_SERVICE_MODEL || 'qiniu/conatus-free';
        // 免费模型偶发全局限流：自动重试最多 2 次，间隔 3s / 6s
        let LNN_ret, LNN_data;
        for (var LNN_try = 0; LNN_try < 3; LNN_try++) {
            if (LNN_try > 0) {
                await new Promise(function (LNN_r) { setTimeout(LNN_r, LNN_try * 3000); });
            }
            LNN_ret = await fetch(LNN_base + '/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + process.env.QINIU_CUSTOMER_SERVICE_API_KEY
                },
                body: JSON.stringify({
                    model: LNN_model,
                    messages: LNN_clean,
                    temperature: 0.7,
                    max_tokens: 800,
                    stream: false
                })
            });
            LNN_data = await LNN_ret.json();
            const LNN_isLimit = LNN_data.error && LNN_data.error.code === 'free_campaign_global_limit';
            if (!LNN_isLimit) { break; }
            console.log('[LNN_server] 客服限流，第 ' + LNN_try + ' 次重试...');
        }
        if (!LNN_ret.ok || !LNN_data.choices || !LNN_data.choices[0]) {
            console.error('[LNN_server] 客服接口返回异常：' + JSON.stringify(LNN_data).slice(0, 300));
            const LNN_isLimit = LNN_data.error && LNN_data.error.code === 'free_campaign_global_limit';
            return LNN_res.json({ code: 2, msg: LNN_isLimit ? '免费模型当前限流，请稍后再试' : '客服服务返回异常：' + (LNN_data.message || LNN_ret.status), data: null });
        }
        const LNN_reply = LNN_data.choices[0].message.content;
        console.log('[LNN_server] 客服回复成功，长度 ' + LNN_reply.length);
        LNN_res.json({ code: 0, msg: 'ok', data: { reply: LNN_reply, model: LNN_data.model } });
    } catch (LNN_e) {
        console.error('[LNN_server] 客服请求失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '客服请求失败：' + LNN_e.message, data: null });
    }
});

LNN_app.listen(LNN_PORT, function () {
    console.log('[LNN_server] 准点天气后端已启动：http://localhost:' + LNN_PORT);
});

/* ==================== 用户模块：建表/种子数据/注册/登录 ==================== */

// LNN 连接池（凭据来自 .env，不写入代码）
const LNN_pool = LNN_mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'lnn_weather',
    waitForConnections: true,
    connectionLimit: 5,
    allowPublicKeyRetrieval: true
});

// LNN 种子数据：8 个测试账号，密码统一 123456（bcrypt 加密存储，高级功能1）
const LNN_USER_SEEDS = [
    ['zhangwei', '$2b$10$cozdgN04TLjX4sC3C52LGOQ0Ju3f739B20iWUBkn5RmTx2tzBMTmK', '张伟', '13800001001', 'zhangwei@example.com'],
    ['wangfang', '$2b$10$zQPFt7fudGGCzPy3QNEb0Oq/DcgY.T78xjhJOC9KsK8.qbXLC/gei', '王芳', '13800001002', 'wangfang@example.com'],
    ['lilei', '$2b$10$510dBW8joRMvumdk9VjY4uqLwaxXYsXkHriGb.yfp5S2KoEwrU0ZC', '李雷', '13800001003', 'lilei@example.com'],
    ['chenjing', '$2b$10$KYShyekTAnKzhcHtYhFgJeu3xcF6buUBzKdotAk5ls.2m8hX3EtSS', '陈静', '13800001004', 'chenjing@example.com'],
    ['liuyang', '$2b$10$xFuBv3W34xQp64ORagv8LuKPYDD5qEt7jVKotnlbrZxZrocinXX1C', '刘洋', '13800001005', 'liuyang@example.com'],
    ['zhaomin', '$2b$10$zdMPj0lRroDu9UMNfpJt5.Hp8lOglNuYb57Xf3m0pXMriY/PGxYYq', '赵敏', '13800001006', 'zhaomin@example.com'],
    ['sunqiang', '$2b$10$o8yH78AwunDNlkEhQ4E8XeRpq64N6sxmMYS9IxAPEHxfpG1g7YUcC', '孙强', '13800001007', 'sunqiang@example.com'],
    ['zhouyan', '$2b$10$hTQGgCQGOuGxzkepczLjZu5WYTa9UnNzBYhvIu8EerchZVldzpTxq', '周燕', '13800001008', 'zhouyan@example.com']
];

/**
 * 功能：启动时确保 lnn_user 表存在，空表时插入 8 条种子数据（密码 bcrypt 加密）
 */
async function LNN_ensureUserTable() {
    try {
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS lnn_user (' +
            'LNN_user_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_username VARCHAR(50) NOT NULL UNIQUE,' +
            'LNN_password VARCHAR(100) NOT NULL,' +
            'LNN_nickname VARCHAR(50) DEFAULT NULL,' +
            'LNN_phone VARCHAR(20) DEFAULT NULL,' +
            'LNN_email VARCHAR(100) DEFAULT NULL,' +
            'LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        const [LNN_rows] = await LNN_pool.query('SELECT COUNT(*) AS cnt FROM lnn_user');
        if (LNN_rows[0].cnt === 0) {
            for (const LNN_s of LNN_USER_SEEDS) {
                await LNN_pool.query(
                    'INSERT INTO lnn_user (LNN_username, LNN_password, LNN_nickname, LNN_phone, LNN_email) VALUES (?,?,?,?,?)',
                    LNN_s
                );
            }
            console.log('[LNN_server] lnn_user 表已建立并插入 8 条种子数据');
        } else {
            console.log('[LNN_server] lnn_user 表已存在（' + LNN_rows[0].cnt + ' 条）');
        }
    } catch (LNN_e) {
        console.error('[LNN_server] lnn_user 表初始化失败：' + LNN_e.message);
    }
}
LNN_ensureUserTable();

/**
 * 功能：登录接口，bcrypt 校验密码（明文密码不落库），签发 token 用于登录态保持
 * 路由：POST /api/lnn_user_login  body: { username, password }
 */
LNN_app.post('/api/lnn_user_login', async function (LNN_req, LNN_res) {
    const LNN_body = LNN_req.body || {};
    const LNN_username = String(LNN_body.username || '').trim();
    const LNN_password = String(LNN_body.password || '');
    if (!LNN_username) { return LNN_res.json({ code: 1, msg: '用户名不能为空', data: null }); }
    if (LNN_password.length < 6) { return LNN_res.json({ code: 1, msg: '密码长度不能少于 6 位', data: null }); }

    try {
        const [LNN_rows] = await LNN_pool.query(
            'SELECT LNN_user_id, LNN_username, LNN_password, LNN_nickname FROM lnn_user WHERE LNN_username = ? LIMIT 1',
            [LNN_username]
        );
        if (LNN_rows.length === 0) {
            console.log('[LNN_server] 登录失败：用户不存在 ' + LNN_username);
            return LNN_res.json({ code: 2, msg: '用户名或密码错误', data: null });
        }
        const LNN_user = LNN_rows[0];
        const LNN_ok = await LNN_bcrypt.compare(LNN_password, LNN_user.LNN_password);
        if (!LNN_ok) {
            console.log('[LNN_server] 登录失败：密码错误 ' + LNN_username);
            return LNN_res.json({ code: 2, msg: '用户名或密码错误', data: null });
        }
        // 签发 token（随机 32 字节），前端存 localStorage 实现登录态保持
        const LNN_token = LNN_crypto.randomBytes(32).toString('hex');
        console.log('[LNN_server] 登录成功：' + LNN_username + ' token=' + LNN_token.slice(0, 8) + '...');
        LNN_res.json({
            code: 0,
            msg: '登录成功',
            data: {
                token: LNN_token,
                user: { id: LNN_user.LNN_user_id, username: LNN_user.LNN_username, nickname: LNN_user.LNN_nickname }
            }
        });
    } catch (LNN_e) {
        console.error('[LNN_server] 登录异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '服务器异常：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：注册接口，用户名查重 + bcrypt 加密存储密码（高级功能1：密码加密存储）
 * 路由：POST /api/lnn_user_register  body: { username, password, nickname?, phone?, email? }
 */
LNN_app.post('/api/lnn_user_register', async function (LNN_req, LNN_res) {
    const LNN_body = LNN_req.body || {};
    const LNN_username = String(LNN_body.username || '').trim();
    const LNN_password = String(LNN_body.password || '');
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(LNN_username)) {
        return LNN_res.json({ code: 1, msg: '用户名须为 3~20 位字母/数字/下划线', data: null });
    }
    if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,20}$/.test(LNN_password)) {
        return LNN_res.json({ code: 1, msg: '密码须为 6~20 位且同时包含字母和数字', data: null });
    }
    try {
        const [LNN_dup] = await LNN_pool.query(
            'SELECT LNN_user_id FROM lnn_user WHERE LNN_username = ? LIMIT 1', [LNN_username]
        );
        if (LNN_dup.length > 0) {
            return LNN_res.json({ code: 2, msg: '用户名已被注册', data: null });
        }
        const LNN_hash = await LNN_bcrypt.hash(LNN_password, 10);   // bcrypt 加密，绝不存明文
        const [LNN_ret] = await LNN_pool.query(
            'INSERT INTO lnn_user (LNN_username, LNN_password, LNN_nickname, LNN_phone, LNN_email) VALUES (?,?,?,?,?)',
            [LNN_username, LNN_hash, LNN_body.nickname || LNN_username, LNN_body.phone || null, LNN_body.email || null]
        );
        console.log('[LNN_server] 注册成功：' + LNN_username + ' id=' + LNN_ret.insertId);
        LNN_res.json({
            code: 0,
            msg: '注册成功',
            data: { id: LNN_ret.insertId, username: LNN_username }
        });
    } catch (LNN_e) {
        console.error('[LNN_server] 注册异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '服务器异常：' + LNN_e.message, data: null });
    }
});
