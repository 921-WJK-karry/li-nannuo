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

LNN_app.listen(LNN_PORT, function () {
    console.log('[LNN_server] 准点天气后端已启动：http://localhost:' + LNN_PORT);
});
