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
LNN_app.use(LNN_express.json({ limit: '12mb' }));   // 解析 JSON 请求体（放宽限制以支持图片/音频 base64）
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

/**
 * 功能：图像识别接口：接收前端压缩后的 base64 图片，
 *       调用硅基流动视觉模型（Qwen3-VL）返回中文图片描述；
 *       控制台打印发送给大模型的数据与大模型返回的数据
 * 路由：POST /api/lnn_vision_describe  body: { image: "data:image/jpeg;base64,..." }
 */
LNN_app.post('/api/lnn_vision_describe', async function (LNN_req, LNN_res) {
    const LNN_image = String((LNN_req.body || {}).image || '');
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(LNN_image)) {
        return LNN_res.json({ code: 1, msg: '请上传 png/jpg/webp/gif 图片', data: null });
    }
    if (LNN_image.length > 7 * 1024 * 1024) {
        return LNN_res.json({ code: 1, msg: '图片过大（>5MB），请压缩后再试', data: null });
    }
    const LNN_prompt = String(LNN_req.body.prompt || '请用简体中文详细描述这张图片的内容，包括主要物体、场景、颜色和氛围，80到150字。').slice(0, 300);
    const LNN_messages = [{
        role: 'user',
        content: [
            { type: 'image_url', image_url: { url: LNN_image } },
            { type: 'text', text: LNN_prompt }
        ]
    }];

    // 控制台输出发送给大模型的数据（图片仅打印前 80 字符，避免刷屏）
    console.log('\n[LNN_vision] ===== 发送给大模型的数据 =====');
    console.log(JSON.stringify({
        model: process.env.SILICONFLOW_VISION_MODEL,
        messages: [{
            role: 'user',
            content: [
                { type: 'image_url', image_url: { url: LNN_image.slice(0, 80) + '...(base64 共 ' + LNN_image.length + ' 字符)' } },
                { type: 'text', text: LNN_prompt }
            ]
        }]
    }, null, 2));

    try {
        const LNN_base = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
        const LNN_ret = await fetch(LNN_base + '/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.SILICONFLOW_API_KEY },
            body: JSON.stringify({
                model: process.env.SILICONFLOW_VISION_MODEL || 'Qwen/Qwen3-VL-8B-Instruct',
                messages: LNN_messages,
                temperature: 0.4,
                max_tokens: 500,
                stream: false
            })
        });
        const LNN_data = await LNN_ret.json();
        console.log('\n[LNN_vision] ===== 大模型返回的数据 =====');
        console.log(JSON.stringify(LNN_data, null, 2).slice(0, 2000));
        if (!LNN_ret.ok || !LNN_data.choices || !LNN_data.choices[0]) {
            console.error('[LNN_vision] 视觉模型返回异常：' + JSON.stringify(LNN_data).slice(0, 300));
            return LNN_res.json({ code: 2, msg: '视觉模型返回异常：' + (LNN_data.message || LNN_ret.status), data: null });
        }
        const LNN_desc = LNN_data.choices[0].message.content;
        console.log('[LNN_vision] 图片描述成功，长度 ' + LNN_desc.length);
        LNN_res.json({ code: 0, msg: 'ok', data: { description: LNN_desc, model: LNN_data.model } });
    } catch (LNN_e) {
        console.error('[LNN_vision] 请求失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '图像识别失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：语音识别（ASR）接口：接收 base64 音频（dataURL），
 *       调用七牛 qwen3.8-omni-flash（input_audio 格式）转写为文字；
 *       控制台打印发送给大模型的数据与大模型返回的数据
 * 路由：POST /api/lnn_asr_transcribe  body: { audio: "data:audio/wav;base64,..." }
 */
LNN_app.post('/api/lnn_asr_transcribe', async function (LNN_req, LNN_res) {
    const LNN_audio = String((LNN_req.body || {}).audio || '');
    if (!/^data:audio\/(wav|mp3|mpeg|m4a|aac|webm|ogg|x-m4a);base64,/.test(LNN_audio)) {
        return LNN_res.json({ code: 1, msg: '请上传 wav/mp3/m4a/webm/ogg 音频', data: null });
    }
    if (LNN_audio.length > 10 * 1024 * 1024) {
        return LNN_res.json({ code: 1, msg: '音频过大（>7MB），请缩短时长后重试', data: null });
    }
    const LNN_messages = [{
        role: 'user',
        content: [
            { type: 'input_audio', input_audio: { data: LNN_audio, format: 'wav' } },
            { type: 'text', text: '请把这段语音转成文字，只输出识别结果，不要任何解释' }
        ]
    }];

    // 控制台输出发送给大模型的数据（音频仅打印前 60 字符，避免刷屏）
    console.log('\n[LNN_asr] ===== 发送给大模型的数据 =====');
    console.log(JSON.stringify({
        model: process.env.QINIU_ASR_MODEL,
        messages: [{
            role: 'user',
            content: [
                { type: 'input_audio', input_audio: { data: LNN_audio.slice(0, 60) + '...(base64 共 ' + LNN_audio.length + ' 字符)', format: 'wav' } },
                { type: 'text', text: '请把这段语音转成文字，只输出识别结果，不要任何解释' }
            ]
        }]
    }, null, 2));

    try {
        const LNN_base = (process.env.QINIU_ASR_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/+$/, '');
        const LNN_ret = await fetch(LNN_base + '/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.QINIU_CUSTOMER_SERVICE_API_KEY },
            body: JSON.stringify({
                model: process.env.QINIU_ASR_MODEL || 'qwen/qwen3.8-omni-flash',
                messages: LNN_messages,
                temperature: 0.1,
                max_tokens: 300,
                stream: false
            })
        });
        const LNN_data = await LNN_ret.json();
        console.log('\n[LNN_asr] ===== 大模型返回的数据 =====');
        console.log(JSON.stringify(LNN_data, null, 2).slice(0, 1500));
        if (!LNN_ret.ok || !LNN_data.choices || !LNN_data.choices[0]) {
            console.error('[LNN_asr] ASR 模型返回异常：' + JSON.stringify(LNN_data).slice(0, 300));
            return LNN_res.json({ code: 2, msg: '识别服务返回异常：' + (LNN_data.message || LNN_ret.status), data: null });
        }
        const LNN_text = String(LNN_data.choices[0].message.content || '').trim();
        console.log('[LNN_asr] 语音识别成功：' + LNN_text);
        LNN_res.json({ code: 0, msg: 'ok', data: { text: LNN_text, model: LNN_data.model } });
    } catch (LNN_e) {
        console.error('[LNN_asr] 请求失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '语音识别失败：' + LNN_e.message, data: null });
    }
});

/* ==================== 知识库 RAG 模块：上传/解析/向量化/检索/问答 ==================== */

const LNN_multer = require('multer');
const LNN_rag = require('./LNN_rag.js');

// LNN 上传暂存目录（解析后即可删除原文，也可保留备份）
const LNN_KB_DIR = LNN_path.join(__dirname, 'kb');
if (!LNN_fs.existsSync(LNN_KB_DIR)) { LNN_fs.mkdirSync(LNN_KB_DIR); }

const LNN_kbUpload = LNN_multer({
    storage: LNN_multer.diskStorage({
        destination: function (LNN_req, LNN_file, LNN_cb) { LNN_cb(null, LNN_KB_DIR); },
        filename: function (LNN_req, LNN_file, LNN_cb) {
            LNN_cb(null, Date.now() + '_' + LNN_file.originalname);
        }
    }),
    limits: { fileSize: 15 * 1024 * 1024 }
});

/**
 * 功能：RAG 问答：检索知识块 top3 → 拼装上下文 → 调七牛客服模型；
 *      控制台完整输出发送给大模型的数据与大模型返回的数据
 */
async function LNN_kbQuery(LNN_question) {
    // 1. 取出全部知识块
    const [LNN_chunks] = await LNN_pool.query(
        'SELECT c.LNN_chunk_id, c.LNN_content, c.LNN_vector, f.LNN_filename FROM LNN_kb_chunk c JOIN LNN_kb_file f ON c.LNN_file_id = f.LNN_file_id'
    );
    if (LNN_chunks.length === 0) { return { LNN_reply: null, LNN_sources: [] }; }

    // 2. 检索 top3：优先向量余弦，失败回退关键词 bigram
    var LNN_scored = [];
    const LNN_qEmb = await LNN_rag.LNN_embedTexts([LNN_question]);
    if (LNN_qEmb) {
        const LNN_qv = LNN_qEmb[0];
        LNN_scored = LNN_chunks.map(function (LNN_c) {
            var LNN_v = [];
            try { LNN_v = JSON.parse(LNN_c.LNN_vector || '[]'); } catch (LNN_e) { /* 忽略坏块 */ }
            return { LNN_c: LNN_c, LNN_score: LNN_v.length ? LNN_rag.LNN_cosine(LNN_qv, LNN_v) : 0 };
        }).sort(function (LNN_a, LNN_b) { return LNN_b.LNN_score - LNN_a.LNN_score; }).slice(0, 3);
        console.log('[LNN_RAG] 向量检索 top3 得分：' + LNN_scored.map(function (LNN_s) { return LNN_s.LNN_score.toFixed(3); }).join(', '));
    } else {
        LNN_scored = LNN_chunks.map(function (LNN_c) {
            return { LNN_c: LNN_c, LNN_score: LNN_rag.LNN_bigramScore(LNN_question, LNN_c.LNN_content) };
        }).sort(function (LNN_a, LNN_b) { return LNN_b.LNN_score - LNN_a.LNN_score; }).slice(0, 3);
        console.log('[LNN_RAG] 关键词回退检索 top3 得分：' + LNN_scored.map(function (LNN_s) { return LNN_s.LNN_score.toFixed(3); }).join(', '));
    }

    // 3. 拼装上下文与消息
    const LNN_ctx = LNN_scored
        .filter(function (LNN_s) { return LNN_s.LNN_score > 0.01; })
        .map(function (LNN_s, LNN_i) {
            return '【知识' + (LNN_i + 1) + '｜来源:' + LNN_s.LNN_c.LNN_filename + '】\n' + LNN_s.LNN_c.LNN_content;
        }).join('\n\n---\n\n');
    const LNN_messages = [
        { role: 'system', content: '你是"准点天气"APP 的在线客服"小准"。请优先依据下面的知识库内容回答用户问题；' +
            '知识库中没有的内容如实告知没有掌握，不要编造。回答用简体中文，简洁友好。\n\n===== 知识库检索结果 =====\n' + LNN_ctx },
        { role: 'user', content: LNN_question }
    ];

    // 4. 控制台输出发送给大模型的数据（要求项）
    console.log('\n[LNN_RAG] ===== 发送给大模型的数据 =====');
    console.log(JSON.stringify({ model: process.env.QINIU_CUSTOMER_SERVICE_MODEL, messages: LNN_messages }, null, 2));

    // 5. 调用七牛客服模型（复用限流重试）
    const LNN_base = (process.env.QINIU_CUSTOMER_SERVICE_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/+$/, '');
    let LNN_ret, LNN_data;
    for (var LNN_try = 0; LNN_try < 3; LNN_try++) {
        if (LNN_try > 0) { await new Promise(function (LNN_r) { setTimeout(LNN_r, LNN_try * 3000); }); }
        LNN_ret = await fetch(LNN_base + '/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.QINIU_CUSTOMER_SERVICE_API_KEY },
            body: JSON.stringify({ model: process.env.QINIU_CUSTOMER_SERVICE_MODEL || 'qiniu/conatus-free', messages: LNN_messages, temperature: 0.5, max_tokens: 800, stream: false })
        });
        LNN_data = await LNN_ret.json();
        if (!(LNN_data.error && LNN_data.error.code === 'free_campaign_global_limit')) { break; }
        console.log('[LNN_RAG] 客服限流，第 ' + LNN_try + ' 次重试...');
    }

    // 6. 控制台输出大模型返回的数据（要求项）
    console.log('\n[LNN_RAG] ===== 大模型返回的数据 =====');
    console.log(JSON.stringify(LNN_data, null, 2));

    if (!LNN_ret.ok || !LNN_data.choices || !LNN_data.choices[0]) {
        return { LNN_reply: null, LNN_sources: [] };
    }
    return {
        LNN_reply: LNN_data.choices[0].message.content,
        LNN_sources: LNN_scored.map(function (LNN_s) { return { filename: LNN_s.LNN_c.LNN_filename, score: Number(LNN_s.LNN_score.toFixed(3)) }; })
    };
}

/**
 * 功能：上传知识库文件（doc/docx/pptx/pdf/txt），解析→分块→向量化→入库
 * 路由：POST /api/lnn_kb_upload  multipart 字段名 file
 */
LNN_app.post('/api/lnn_kb_upload', LNN_kbUpload.single('file'), async function (LNN_req, LNN_res) {
    if (!LNN_req.file) { return LNN_res.json({ code: 1, msg: '请选择文件上传', data: null }); }
    // multer 默认按 latin1 解码文件名，浏览器实际发送 UTF-8，需转回中文
    LNN_req.file.originalname = Buffer.from(LNN_req.file.originalname, 'latin1').toString('utf8');
    const LNN_name = LNN_req.file.originalname;
    const LNN_ext = LNN_name.toLowerCase().split('.').pop();
    const LNN_okExt = ['doc', 'docx', 'pptx', 'pdf', 'txt'];
    if (LNN_okExt.indexOf(LNN_ext) === -1) {
        LNN_fs.unlinkSync(LNN_req.file.path);
        return LNN_res.json({ code: 1, msg: '不支持的文件类型：.' + LNN_ext + '（支持 doc/docx/pptx/pdf/txt）', data: null });
    }
    try {
        const LNN_text = await LNN_rag.LNN_extractText(LNN_name, LNN_fs.readFileSync(LNN_req.file.path));
        if (!LNN_text || LNN_text.length < 10) {
            LNN_fs.unlinkSync(LNN_req.file.path);
            return LNN_res.json({ code: 2, msg: '文件解析后未提取到有效文本（.doc 老格式可能提取不全，建议另存为 .docx）', data: null });
        }
        const LNN_blocks = LNN_rag.LNN_chunkText(LNN_text);
        const LNN_vectors = await LNN_rag.LNN_embedTexts(LNN_blocks);
        const [LNN_ret] = await LNN_pool.query(
            'INSERT INTO LNN_kb_file (LNN_filename, LNN_filetype, LNN_chunk_count, LNN_vec_mode) VALUES (?,?,?,?)',
            [LNN_name, LNN_ext, LNN_blocks.length, LNN_vectors ? 'bge-m3' : 'keyword']
        );
        const LNN_fileId = LNN_ret.insertId;
        for (var LNN_i = 0; LNN_i < LNN_blocks.length; LNN_i++) {
            await LNN_pool.query(
                'INSERT INTO LNN_kb_chunk (LNN_file_id, LNN_content, LNN_vector) VALUES (?,?,?)',
                [LNN_fileId, LNN_blocks[LNN_i], LNN_vectors ? JSON.stringify(LNN_vectors[LNN_i]) : '[]']
            );
        }
        console.log('[LNN_RAG] 知识文件入库：' + LNN_name + '，' + LNN_blocks.length + ' 块，向量模式 ' + (LNN_vectors ? 'bge-m3' : 'keyword'));
        LNN_res.json({ code: 0, msg: '上传并解析成功', data: { fileId: LNN_fileId, filename: LNN_name, chunks: LNN_blocks.length, vecMode: LNN_vectors ? 'bge-m3' : 'keyword', chars: LNN_text.length } });
    } catch (LNN_e) {
        console.error('[LNN_RAG] 上传解析失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '解析失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：知识库文件列表（含分块数与向量模式）
 * 路由：GET /api/lnn_kb_files
 */
LNN_app.get('/api/lnn_kb_files', async function (LNN_req, LNN_res) {
    const [LNN_rows] = await LNN_pool.query(
        'SELECT LNN_file_id, LNN_filename, LNN_filetype, LNN_chunk_count, LNN_vec_mode, LNN_created_at FROM LNN_kb_file ORDER BY LNN_file_id DESC'
    );
    LNN_res.json({ code: 0, msg: 'ok', data: { files: LNN_rows, total: LNN_rows.length } });
});

/**
 * 功能：删除知识库文件及其全部知识块
 * 路由：DELETE /api/lnn_kb_delete/:id
 */
LNN_app.delete('/api/lnn_kb_delete/:id', async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const [LNN_rows] = await LNN_pool.query('SELECT LNN_filename FROM LNN_kb_file WHERE LNN_file_id=?', [LNN_id]);
    if (!LNN_rows.length) { return LNN_res.json({ code: 1, msg: '文件不存在', data: null }); }
    await LNN_pool.query('DELETE FROM LNN_kb_chunk WHERE LNN_file_id=?', [LNN_id]);
    await LNN_pool.query('DELETE FROM LNN_kb_file WHERE LNN_file_id=?', [LNN_id]);
    console.log('[LNN_RAG] 已删除知识文件 id=' + LNN_id + ' ' + LNN_rows[0].LNN_filename);
    LNN_res.json({ code: 0, msg: '已删除 ' + LNN_rows[0].LNN_filename, data: null });
});

/**
 * 功能：基于知识库的 RAG 问答（检索 top3 + 大模型生成）
 * 路由：POST /api/lnn_kb_query  body: { question }
 */
LNN_app.post('/api/lnn_kb_query', async function (LNN_req, LNN_res) {
    const LNN_question = String((LNN_req.body || {}).question || '').trim();
    if (!LNN_question) { return LNN_res.json({ code: 1, msg: '问题不能为空', data: null }); }
    try {
        const LNN_out = await LNN_kbQuery(LNN_question);
        if (!LNN_out.LNN_reply) { return LNN_res.json({ code: 2, msg: '大模型暂时不可用（可能限流），请稍后再试', data: null }); }
        LNN_res.json({ code: 0, msg: 'ok', data: { answer: LNN_out.LNN_reply, sources: LNN_out.LNN_sources } });
    } catch (LNN_e) {
        console.error('[LNN_RAG] 问答失败：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '问答失败：' + LNN_e.message, data: null });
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
 * 功能：启动时确保知识库两张表存在；空库时自动导入 backend/kb/ 内置的 2 个种子知识文件
 */
async function LNN_ensureKbTables() {
    try {
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS LNN_kb_file (' +
            'LNN_file_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_filename VARCHAR(200) NOT NULL,' +
            'LNN_filetype VARCHAR(10) NOT NULL,' +
            'LNN_chunk_count INT DEFAULT 0,' +
            'LNN_vec_mode VARCHAR(20) DEFAULT "keyword",' +
            'LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS LNN_kb_chunk (' +
            'LNN_chunk_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_file_id INT NOT NULL,' +
            'LNN_content MEDIUMTEXT NOT NULL,' +
            'LNN_vector MEDIUMTEXT,' +
            'INDEX idx_kb_file (LNN_file_id)' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        const [LNN_rows] = await LNN_pool.query('SELECT COUNT(*) AS cnt FROM LNN_kb_file');
        if (LNN_rows[0].cnt > 0) {
            console.log('[LNN_RAG] 知识库已存在 ' + LNN_rows[0].cnt + ' 个文件');
            return;
        }
        // 空库：导入内置 2 个种子知识文件（构建知识库）；排除带时间戳前缀的上传文件
        const LNN_seeds = LNN_fs.readdirSync(LNN_KB_DIR).filter(function (LNN_n) {
            return /\.(txt|docx)$/i.test(LNN_n) && !/^\d+_/.test(LNN_n);
        });
        for (const LNN_name of LNN_seeds) {
            try {
                const LNN_buf = LNN_fs.readFileSync(LNN_path.join(LNN_KB_DIR, LNN_name));
                const LNN_text = await LNN_rag.LNN_extractText(LNN_name, LNN_buf);
                if (!LNN_text || LNN_text.length < 10) { continue; }
                const LNN_blocks = LNN_rag.LNN_chunkText(LNN_text);
                const LNN_vectors = await LNN_rag.LNN_embedTexts(LNN_blocks);
                const [LNN_ret] = await LNN_pool.query(
                    'INSERT INTO LNN_kb_file (LNN_filename, LNN_filetype, LNN_chunk_count, LNN_vec_mode) VALUES (?,?,?,?)',
                    [LNN_name, LNN_name.split('.').pop().toLowerCase(), LNN_blocks.length, LNN_vectors ? 'bge-m3' : 'keyword']
                );
                for (var LNN_i = 0; LNN_i < LNN_blocks.length; LNN_i++) {
                    await LNN_pool.query('INSERT INTO LNN_kb_chunk (LNN_file_id, LNN_content, LNN_vector) VALUES (?,?,?)',
                        [LNN_ret.insertId, LNN_blocks[LNN_i], LNN_vectors ? JSON.stringify(LNN_vectors[LNN_i]) : '[]']);
                }
                console.log('[LNN_RAG] 种子知识文件已入库：' + LNN_name + '（' + LNN_blocks.length + ' 块）');
            } catch (LNN_e) {
                console.error('[LNN_RAG] 种子文件 ' + LNN_name + ' 入库失败：' + LNN_e.message);
            }
        }
    } catch (LNN_e) {
        console.error('[LNN_RAG] 知识库表初始化失败：' + LNN_e.message);
    }
}
LNN_ensureKbTables();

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
