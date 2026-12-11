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
LNN_app.use(LNN_express.static(LNN_path.join(__dirname, '..')));  // 托管项目根目录（HTML 与 css/js/fonts/images 均在根目录）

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

// LNN 登录态令牌表（token → 用户信息），服务端校验用，重启后失效需重新登录
const LNN_tokenStore = new Map();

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
        // 签发 token（随机 32 字节），前端存 localStorage 实现登录态保持；服务端记录用于后台接口鉴权
        const LNN_token = LNN_crypto.randomBytes(32).toString('hex');
        LNN_tokenStore.set(LNN_token, {
            id: LNN_user.LNN_user_id,
            username: LNN_user.LNN_username,
            nickname: LNN_user.LNN_nickname
        });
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

/* ==================== 城市主数据模块：建表/种子/列表/详情/搜索（评分项10：列表、详情、搜索接口） ==================== */

// LNN 城市种子数据：27 个城市（含 list.html 26 城 + 详情页旅顺口区），字段与前台列表/详情页一一对应
// 格式：[名称, 省份, 区域, 图标, 天气, 最低温, 最高温, AQI, AQI等级, 风力, 湿度, 气压, 能见度, 体感, 降水量]
const LNN_CITY_SEEDS = [
    ['大连', '辽宁省', '东北', 'cloudy', '多云转小雨', 0, 9, 55, '良', '东北风4级', '58%', '1018hPa', '18km', '7°', '1.2mm'],
    ['旅顺口区', '辽宁省', '东北', 'rain', '多云转小雨', 0, 9, 80, '良', '北风5级', '62%', '1017hPa', '15km', '6°', '2.0mm'],
    ['沈阳', '辽宁省', '东北', 'snow', '小雪', -5, 2, 78, '良', '北风4级', '55%', '1028hPa', '6km', '-9°', '1.8mm'],
    ['长春', '吉林省', '东北', 'snow', '中雪', -9, -1, 91, '良', '西南风2级', '65%', '1026hPa', '5km', '-13°', '2.5mm'],
    ['哈尔滨', '黑龙江省', '东北', 'snow', '阴转小雪', -14, -4, 42, '优', '西北风3级', '60%', '1030hPa', '5km', '-14°', '2.2mm'],
    ['北京', '北京市', '华北', 'sun', '晴', -2, 6, 66, '良', '西北风2级', '28%', '1025hPa', '25km', '1°', '0mm'],
    ['天津', '天津市', '华北', 'cloud', '阴', 0, 7, 72, '良', '东北风3级', '48%', '1022hPa', '12km', '2°', '0mm'],
    ['石家庄', '河北省', '华北', 'cloud', '阴转小雪', -1, 5, 104, '轻度污染', '南风2级', '52%', '1020hPa', '8km', '0°', '0.6mm'],
    ['太原', '山西省', '华北', 'sun', '晴', -4, 4, 85, '良', '西北风3级', '30%', '1024hPa', '20km', '-2°', '0mm'],
    ['上海', '上海市', '华东', 'cloud', '阴', 6, 13, 58, '良', '东风3级', '72%', '1012hPa', '12km', '11°', '0mm'],
    ['南京', '江苏省', '华东', 'rain', '小雨', 4, 11, 58, '良', '东南风3级', '70%', '1016hPa', '10km', '8°', '1.5mm'],
    ['杭州', '浙江省', '华东', 'cloudy', '多云转晴', 7, 14, 52, '良', '东北风2级', '65%', '1015hPa', '20km', '12°', '0mm'],
    ['青岛', '山东省', '华东', 'sun', '晴', 1, 8, 38, '优', '北风5级', '40%', '1023hPa', '22km', '2°', '0mm'],
    ['厦门', '福建省', '华东', 'sun', '晴', 14, 22, 35, '优', '东北风4级', '55%', '1014hPa', '26km', '17°', '0mm'],
    ['广州', '广东省', '华南', 'cloudy', '多云', 15, 22, 44, '优', '东南风2级', '78%', '1008hPa', '16km', '22°', '0mm'],
    ['深圳', '广东省', '华南', 'cloudy', '多云', 17, 24, 31, '优', '东风3级', '68%', '1010hPa', '24km', '20°', '0mm'],
    ['海口', '海南省', '华南', 'sun', '晴', 19, 26, 28, '优', '东北风3级', '65%', '1012hPa', '28km', '23°', '0mm'],
    ['武汉', '湖北省', '华中', 'rain', '中雨', 5, 12, 62, '良', '北风3级', '80%', '1014hPa', '6km', '6°', '4.2mm'],
    ['长沙', '湖南省', '华中', 'rain', '小雨', 6, 13, 69, '良', '西北风2级', '75%', '1013hPa', '8km', '8°', '2.0mm'],
    ['郑州', '河南省', '华中', 'cloud', '阴', 1, 9, 96, '良', '南风2级', '50%', '1019hPa', '10km', '3°', '0mm'],
    ['成都', '四川省', '西南', 'rain', '小雨', 8, 14, 88, '良', '北风1级', '85%', '1010hPa', '8km', '13°', '3.5mm'],
    ['重庆', '重庆市', '西南', 'cloud', '阴', 9, 15, 74, '良', '静风', '78%', '1009hPa', '7km', '12°', '0mm'],
    ['昆明', '云南省', '西南', 'sun', '晴', 4, 18, 26, '优', '西南风3级', '40%', '1013hPa', '28km', '10°', '0mm'],
    ['西安', '陕西省', '西北', 'sun', '晴转多云', 1, 11, 95, '良', '西南风2级', '40%', '1020hPa', '22km', '5°', '0mm'],
    ['兰州', '甘肃省', '西北', 'sun', '晴', -6, 3, 56, '良', '西风3级', '35%', '1021hPa', '24km', '-4°', '0mm'],
    ['乌鲁木齐', '新疆维吾尔自治区', '西北', 'snow', '小雪', -10, -2, 63, '良', '西北风4级', '60%', '1027hPa', '4km', '-12°', '1.6mm'],
    ['拉萨', '西藏自治区', '西北', 'sun', '晴', -8, 9, 18, '优', '西风4级', '25%', '1017hPa', '30km', '-6°', '0mm']
];

/**
 * 功能：根据天气与气温生成该城市的生活指数文案（穿衣/洗车/运动/紫外线）
 */
function LNN_lifeFor(LNN_weather, LNN_low, LNN_wind) {
    const LNN_rain = LNN_weather.indexOf('雨') > -1;
    const LNN_snow = LNN_weather.indexOf('雪') > -1;
    const LNN_gloomy = LNN_rain || LNN_snow || LNN_weather.indexOf('阴') > -1;
    return {
        LNN_dress: LNN_rain ? '有降雨且气温较低，建议穿防水外套并携带雨具。'
            : LNN_snow ? '有降雪，路面湿滑，建议穿防滑保暖的羽绒服。'
            : LNN_low <= -5 ? '天气严寒，建议穿羽绒服、保暖内衣。'
            : LNN_low <= 2 ? '天气寒冷，建议穿厚外套、毛衣。'
            : '温度适中，建议穿薄外套。',
        LNN_wash: (LNN_rain || LNN_snow) ? '有降水，不适合洗车，雨水会再次弄脏车身。' : '天气晴好，适合洗车。',
        LNN_sport: (LNN_rain || LNN_snow) ? '有降水，建议室内运动。'
            : (LNN_wind.indexOf('4级') > -1 || LNN_wind.indexOf('5级') > -1) ? '风力较大，适宜室内运动。'
            : '天气不错，适合户外运动。',
        LNN_uv: LNN_gloomy ? '紫外线弱，无需特别防护。' : '紫外线中等，建议涂防晒霜。'
    };
}

/**
 * 功能：启动时确保 LNN_city 表存在，空表时插入 27 条城市种子数据（主数据，评分项10）
 */
async function LNN_ensureCityTable() {
    try {
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS LNN_city (' +
            'LNN_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_name VARCHAR(30) NOT NULL UNIQUE,' +
            'LNN_province VARCHAR(30) NOT NULL,' +
            'LNN_region VARCHAR(10) NOT NULL,' +
            'LNN_icon VARCHAR(20) NOT NULL,' +
            'LNN_weather VARCHAR(30) NOT NULL,' +
            'LNN_low INT NOT NULL,' +
            'LNN_high INT NOT NULL,' +
            'LNN_temp INT NOT NULL,' +
            'LNN_aqi INT NOT NULL,' +
            'LNN_aqi_text VARCHAR(20) NOT NULL,' +
            'LNN_wind VARCHAR(20) NOT NULL,' +
            'LNN_humidity VARCHAR(10) NOT NULL,' +
            'LNN_pressure VARCHAR(12) NOT NULL,' +
            'LNN_visibility VARCHAR(10) NOT NULL,' +
            'LNN_feels VARCHAR(8) NOT NULL,' +
            'LNN_rain VARCHAR(10) NOT NULL,' +
            'LNN_dress VARCHAR(100) NOT NULL,' +
            'LNN_wash VARCHAR(100) NOT NULL,' +
            'LNN_sport VARCHAR(100) NOT NULL,' +
            'LNN_uv VARCHAR(100) NOT NULL,' +
            'LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        const [LNN_rows] = await LNN_pool.query('SELECT COUNT(*) AS cnt FROM LNN_city');
        if (LNN_rows[0].cnt === 0) {
            for (const LNN_s of LNN_CITY_SEEDS) {
                const LNN_life = LNN_lifeFor(LNN_s[4], LNN_s[5], LNN_s[9]);
                await LNN_pool.query(
                    'INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text,' +
                    ' LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv)' +
                    ' VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    [LNN_s[0], LNN_s[1], LNN_s[2], LNN_s[3], LNN_s[4], LNN_s[5], LNN_s[6], Math.round((LNN_s[5] + LNN_s[6]) / 2), LNN_s[7], LNN_s[8],
                     LNN_s[9], LNN_s[10], LNN_s[11], LNN_s[12], LNN_s[13], LNN_s[14],
                     LNN_life.LNN_dress, LNN_life.LNN_wash, LNN_life.LNN_sport, LNN_life.LNN_uv]
                );
            }
            console.log('[LNN_server] LNN_city 表已建立并插入 ' + LNN_CITY_SEEDS.length + ' 条城市数据');
        } else {
            console.log('[LNN_server] LNN_city 表已存在（' + LNN_rows[0].cnt + ' 条）');
        }
    } catch (LNN_e) {
        console.error('[LNN_server] LNN_city 表初始化失败：' + LNN_e.message);
    }
}
// 收藏表依赖城市表先建好（种子按城市名查 id），串行执行避免竞态
LNN_ensureCityTable().then(LNN_ensureFavoriteTable).then(LNN_ensureWidgetTable);

/**
 * 功能：启动时确保 LNN_widget 表存在，空表时插入 10 条小组件种子数据（添加桌面小组件页）
 */
async function LNN_ensureWidgetTable() {
    try {
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS LNN_widget (' +
            'LNN_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_name VARCHAR(50) NOT NULL,' +
            'LNN_style VARCHAR(20) NOT NULL COMMENT "semi/ink/lake/grass",' +
            'LNN_size VARCHAR(10) NOT NULL COMMENT "4x2/4x1",' +
            'LNN_usage DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT "使用人数（万人）",' +
            'LNN_city VARCHAR(50) NOT NULL,' +
            'LNN_date_text VARCHAR(30) NOT NULL,' +
            'LNN_week_text VARCHAR(10) NOT NULL,' +
            'LNN_lunar_text VARCHAR(30) NOT NULL,' +
            'LNN_weather VARCHAR(30) NOT NULL,' +
            'LNN_temp VARCHAR(20) NOT NULL,' +
            'LNN_forecasts TEXT DEFAULT NULL COMMENT "3日预报JSON，NULL表示无预报条",' +
            'LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        const [LNN_rows] = await LNN_pool.query('SELECT COUNT(*) AS cnt FROM LNN_widget');
        if (LNN_rows[0].cnt === 0) {
            const LNN_wgSeeds = [
                ['半透明4x2', 'semi', '4x2', 1889.58, '乌鲁木齐', '8月24日', '周六', '七月廿一', '多云转晴', '20~26°',
                 '[{"day":"明天","icon":"🌧️","temp":"26~29°"},{"day":"周一","icon":"☀️","temp":"26~32°"},{"day":"周二","icon":"🌧️","temp":"27~34°"}]'],
                ['半透明4x1', 'semi', '4x1', 309.34, '乌鲁木齐', '8月24日', '周六', '七月廿一', '多云转晴', '20~26°', null],
                ['半透明4x2Pro', 'semi', '4x2', 625.94, '乌鲁木齐', '8月24日', '周六', '七月廿一', '多云转晴', '20~26°', null],
                ['半透明4x2青春版', 'semi', '4x2', 96.21, '北京', '12月11日', '周五', '冬月廿二', '晴', '-3~4°',
                 '[{"day":"明天","icon":"☀️","temp":"-4~3°"},{"day":"周六","icon":"🌤️","temp":"-3~5°"},{"day":"周二","icon":"⛅","temp":"-2~6°"}]'],
                ['水墨4x2', 'ink', '4x2', 452.10, '杭州', '12月11日', '周五', '冬月廿二', '小雨', '8~12°',
                 '[{"day":"明天","icon":"☁️","temp":"7~11°"},{"day":"周六","icon":"🌤️","temp":"6~12°"},{"day":"周日","icon":"☀️","temp":"5~13°"}]'],
                ['水墨4x1', 'ink', '4x1', 158.77, '成都', '12月11日', '周五', '冬月廿二', '阴', '10~14°', null],
                ['湖畔4x2', 'lake', '4x2', 287.45, '上海', '12月11日', '周五', '冬月廿二', '多云', '6~13°',
                 '[{"day":"明天","icon":"🌤️","temp":"5~12°"},{"day":"周六","icon":"☀️","temp":"4~11°"},{"day":"周日","icon":"⛅","temp":"5~12°"}]'],
                ['湖畔4x1', 'lake', '4x1', 74.32, '广州', '12月11日', '周五', '冬月廿二', '晴', '15~24°', null],
                ['草地4x2', 'grass', '4x2', 203.66, '西安', '12月11日', '周五', '冬月廿二', '晴转多云', '0~9°',
                 '[{"day":"明天","icon":"⛅","temp":"-1~8°"},{"day":"周六","icon":"☁️","temp":"-2~6°"},{"day":"周日","icon":"🌤️","temp":"-1~7°"}]'],
                ['草地4x1', 'grass', '4x1', 51.08, '沈阳', '12月11日', '周五', '冬月廿二', '小雪', '-10~-2°', null]
            ];
            for (const LNN_s of LNN_wgSeeds) {
                await LNN_pool.query(
                    'INSERT INTO LNN_widget (LNN_name, LNN_style, LNN_size, LNN_usage, LNN_city, LNN_date_text, LNN_week_text, LNN_lunar_text, LNN_weather, LNN_temp, LNN_forecasts) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                    LNN_s
                );
            }
            console.log('[LNN_server] LNN_widget 表已建立并插入 ' + LNN_wgSeeds.length + ' 条小组件数据');
        } else {
            console.log('[LNN_server] LNN_widget 表已存在（' + LNN_rows[0].cnt + ' 条）');
        }
    } catch (LNN_e) {
        console.error('[LNN_server] LNN_widget 表初始化失败：' + LNN_e.message);
    }
}

/**
 * 功能：把数据库城市行转换为前台所需的完整对象（列表字段 + 详情字段 + 生活指数）
 */
function LNN_cityRowToData(LNN_r) {
    return {
        id: LNN_r.LNN_id, city: LNN_r.LNN_name, province: LNN_r.LNN_province, region: LNN_r.LNN_region,
        icon: LNN_r.LNN_icon, weather: LNN_r.LNN_weather, low: LNN_r.LNN_low, high: LNN_r.LNN_high,
        temp: LNN_r.LNN_temp, range: LNN_r.LNN_low + '~' + LNN_r.LNN_high + '°',
        aqi: LNN_r.LNN_aqi, aqiText: LNN_r.LNN_aqi_text, wind: LNN_r.LNN_wind,
        hum: LNN_r.LNN_humidity, pres: LNN_r.LNN_pressure, vis: LNN_r.LNN_visibility,
        feels: LNN_r.LNN_feels, rain: LNN_r.LNN_rain,
        life: { 穿衣: LNN_r.LNN_dress, 洗车: LNN_r.LNN_wash, 运动: LNN_r.LNN_sport, 紫外线: LNN_r.LNN_uv }
    };
}

/**
 * 功能：城市列表接口（主数据列表，分页 + 可选区域过滤）
 * 路由：GET /api/lnn_city_list?page=1&size=100&region=东北
 */
LNN_app.get('/api/lnn_city_list', async function (LNN_req, LNN_res) {
    try {
        const LNN_page = Math.max(1, parseInt(LNN_req.query.page, 10) || 1);
        const LNN_size = Math.min(200, Math.max(1, parseInt(LNN_req.query.size, 10) || 100));
        const LNN_region = String(LNN_req.query.region || '').trim();
        const LNN_where = LNN_region ? 'WHERE LNN_region = ?' : '';
        const LNN_args = LNN_region ? [LNN_region] : [];
        const [LNN_cnt] = await LNN_pool.query('SELECT COUNT(*) AS total FROM LNN_city ' + LNN_where, LNN_args);
        const [LNN_rows] = await LNN_pool.query(
            'SELECT * FROM LNN_city ' + LNN_where + ' ORDER BY LNN_id ASC LIMIT ? OFFSET ?',
            LNN_args.concat([LNN_size, (LNN_page - 1) * LNN_size])
        );
        const LNN_list = LNN_rows.map(LNN_cityRowToData);
        console.log('[LNN_city] 列表接口：region=' + (LNN_region || '全部') + ' page=' + LNN_page + ' 返回 ' + LNN_list.length + '/' + LNN_cnt[0].total + ' 条');
        LNN_res.json({ code: 0, msg: 'ok', data: { list: LNN_list, total: LNN_cnt[0].total, page: LNN_page, size: LNN_size } });
    } catch (LNN_e) {
        console.error('[LNN_city] 列表接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '列表查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：城市搜索接口（按城市名/省份关键词模糊搜索，支持分页）
 * 路由：GET /api/lnn_city_search?kw=大连&page=1&size=20
 */
LNN_app.get('/api/lnn_city_search', async function (LNN_req, LNN_res) {
    const LNN_kw = String(LNN_req.query.kw || '').trim();
    if (!LNN_kw) { return LNN_res.json({ code: 1, msg: '搜索关键词 kw 不能为空', data: null }); }
    try {
        const LNN_page = Math.max(1, parseInt(LNN_req.query.page, 10) || 1);
        const LNN_size = Math.min(200, Math.max(1, parseInt(LNN_req.query.size, 10) || 20));
        const LNN_like = '%' + LNN_kw + '%';
        const [LNN_cnt] = await LNN_pool.query(
            'SELECT COUNT(*) AS total FROM LNN_city WHERE LNN_name LIKE ? OR LNN_province LIKE ?', [LNN_like, LNN_like]
        );
        const [LNN_rows] = await LNN_pool.query(
            'SELECT * FROM LNN_city WHERE LNN_name LIKE ? OR LNN_province LIKE ? ORDER BY LNN_id ASC LIMIT ? OFFSET ?',
            [LNN_like, LNN_like, LNN_size, (LNN_page - 1) * LNN_size]
        );
        const LNN_list = LNN_rows.map(LNN_cityRowToData);
        console.log('[LNN_city] 搜索接口：kw=' + LNN_kw + ' 命中 ' + LNN_cnt[0].total + ' 条');
        LNN_res.json({ code: 0, msg: 'ok', data: { list: LNN_list, total: LNN_cnt[0].total, kw: LNN_kw, page: LNN_page, size: LNN_size } });
    } catch (LNN_e) {
        console.error('[LNN_city] 搜索接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '搜索失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：城市详情接口（详情内容多于列表：气象要素 + 生活指数），支持 ?id= 或 ?city=城市名
 * 路由：GET /api/lnn_city_detail?id=1 或 GET /api/lnn_city_detail?city=大连
 */
LNN_app.get('/api/lnn_city_detail', async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.query.id, 10);
    const LNN_name = String(LNN_req.query.city || '').trim();
    if (!LNN_id && !LNN_name) { return LNN_res.json({ code: 1, msg: '请传入 id 或 city 参数', data: null }); }
    try {
        const [LNN_rows] = LNN_id
            ? await LNN_pool.query('SELECT * FROM LNN_city WHERE LNN_id = ? LIMIT 1', [LNN_id])
            : await LNN_pool.query('SELECT * FROM LNN_city WHERE LNN_name = ? LIMIT 1', [decodeURIComponent(LNN_name)]);
        if (!LNN_rows.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + (LNN_name || ('id=' + LNN_id)), data: null }); }
        const LNN_d = LNN_cityRowToData(LNN_rows[0]);
        console.log('[LNN_city] 详情接口：' + LNN_d.city + '（' + LNN_d.weather + ' ' + LNN_d.range + '）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_d });
    } catch (LNN_e) {
        console.error('[LNN_city] 详情接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '详情查询失败：' + LNN_e.message, data: null });
    }
});

/* ==================== 首页预报模块：逐小时 / 15日（数据存 MySQL，无数据城市按城市表推算） ==================== */

/**
 * 功能：emoji 图标映射（天气文本 → 数据库图标），供推算回退使用
 */
function LNN_weatherIcon(LNN_text) {
    const LNN_t = String(LNN_text).replace(/小|中|大|转/g, '');
    const LNN_map = { '晴': '☀️', '多云': '🌤️', '阴': '☁️', '雨': '🌧️', '雪': '🌨️' };
    for (const LNN_k in LNN_map) { if (LNN_t.indexOf(LNN_k) > -1) { return LNN_map[LNN_k]; } }
    return '🌤️';
}

/**
 * 功能：逐小时预报接口：优先读 LNN_hourly_forecast 表，无数据城市按 LNN_city 当前天气推算 8 个时段
 * 路由：GET /api/lnn_hourly_forecast?city=大连
 */
LNN_app.get('/api/lnn_hourly_forecast', async function (LNN_req, LNN_res) {
    const LNN_name = String(LNN_req.query.city || '大连').trim();
    try {
        const [LNN_city] = await LNN_pool.query('SELECT * FROM LNN_city WHERE LNN_name = ? LIMIT 1', [decodeURIComponent(LNN_name)]);
        if (!LNN_city.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + LNN_name, data: null }); }
        const LNN_cid = LNN_city[0].LNN_id;
        let [LNN_rows] = await LNN_pool.query('SELECT LNN_hour_label, LNN_weather_text, LNN_temp, LNN_icon, LNN_is_now FROM LNN_hourly_forecast WHERE LNN_city_id = ? ORDER BY LNN_sort ASC', [LNN_cid]);
        let LNN_src = '数据库';
        if (!LNN_rows.length) {
            // 推算回退：按城市当前天气/温度生成 8 个时段（过去1 + 现在 + 未来6）
            LNN_src = '推算';
            const LNN_w = String(LNN_city[0].LNN_weather || '多云');
            const LNN_day = LNN_w.split('转')[0], LNN_night = LNN_w.split('转')[1] || LNN_day;
            const LNN_base = Math.round((LNN_city[0].LNN_low + LNN_city[0].LNN_high) / 2);
            const LNN_hours = ['13:00', '现在', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
            LNN_rows = LNN_hours.map(function (LNN_h, LNN_i) {
                return { LNN_hour_label: LNN_h, LNN_weather_text: LNN_i >= 5 ? LNN_night : LNN_day, LNN_temp: LNN_base + (LNN_i < 3 ? 1 : -1), LNN_icon: LNN_weatherIcon(LNN_i >= 5 ? LNN_night : LNN_day), LNN_is_now: LNN_h === '现在' ? 1 : 0 };
            });
        }
        console.log('[LNN_forecast] 逐小时：' + LNN_name + '（' + LNN_rows.length + ' 条，来源 ' + LNN_src + '）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows });
    } catch (LNN_e) {
        console.error('[LNN_forecast] 逐小时接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '逐小时查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：15 日预报接口：优先读 LNN_daily_forecast 表（昨天起 15 天），无数据城市按 LNN_city 推算
 * 路由：GET /api/lnn_daily_forecast?city=大连
 */
LNN_app.get('/api/lnn_daily_forecast', async function (LNN_req, LNN_res) {
    const LNN_name = String(LNN_req.query.city || '大连').trim();
    try {
        const [LNN_city] = await LNN_pool.query('SELECT * FROM LNN_city WHERE LNN_name = ? LIMIT 1', [decodeURIComponent(LNN_name)]);
        if (!LNN_city.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + LNN_name, data: null }); }
        const LNN_cid = LNN_city[0].LNN_id;
        let [LNN_rows] = await LNN_pool.query("SELECT DATE_FORMAT(LNN_forecast_date, '%Y-%m-%d') AS LNN_forecast_date, LNN_week_label, LNN_day_text, LNN_night_text, LNN_temp_low, LNN_temp_high, LNN_icon FROM LNN_daily_forecast WHERE LNN_city_id = ? ORDER BY LNN_forecast_date ASC", [LNN_cid]);
        let LNN_src = '数据库';
        if (!LNN_rows.length) {
            // 推算回退：从昨天起 15 天，天气按晴/多云/阴/小雪轮换，温度围绕城市温度上下浮动
            LNN_src = '推算';
            const LNN_lo0 = LNN_city[0].LNN_low, LNN_hi0 = LNN_city[0].LNN_high;
            const LNN_wlist = ['多云', '晴', '多云转阴', '阴', '小雪', '多云转晴', '晴', '多云', '小雨', '多云', '阴', '晴', '多云转阴', '小雪', '晴'];
            LNN_rows = [];
            for (let LNN_d = 0; LNN_d < 15; LNN_d++) {
                const LNN_date = new Date(Date.now() + (LNN_d - 1) * 86400000);
                const LNN_iso = LNN_date.toISOString().slice(0, 10);
                const LNN_wd = LNN_date.getDay();
                LNN_rows.push({
                    LNN_forecast_date: LNN_iso,
                    LNN_week_label: LNN_d === 0 ? '昨天' : LNN_d === 1 ? '今天' : LNN_d === 2 ? '明天' : '周' + '日一二三四五六'[LNN_wd],
                    LNN_day_text: LNN_wlist[LNN_d].split('转')[0],
                    LNN_night_text: LNN_wlist[LNN_d].split('转')[1] || LNN_wlist[LNN_d].split('转')[0],
                    LNN_temp_low: LNN_lo0 + (LNN_d % 4) - 1,
                    LNN_temp_high: LNN_hi0 + (LNN_d % 3),
                    LNN_icon: LNN_weatherIcon(LNN_wlist[LNN_d])
                });
            }
        }
        console.log('[LNN_forecast] 15日：' + LNN_name + '（' + LNN_rows.length + ' 天，来源 ' + LNN_src + '）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows });
    } catch (LNN_e) {
        console.error('[LNN_forecast] 15日接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '15日查询失败：' + LNN_e.message, data: null });
    }
});

/* ==================== 万年历 / 空气质量 / 设置 模块（页面数据接口化） ==================== */

/**
 * 功能：万年历接口：返回某月月历数据（农历/节气/节日/休/宜忌），缺省 2026-12
 * 路由：GET /api/lnn_calendar?month=2026-12
 */
LNN_app.get('/api/lnn_calendar', async function (LNN_req, LNN_res) {
    const LNN_month = String(LNN_req.query.month || '2026-12').trim();
    try {
        // 月视图含上月/下月补位格：取当月 1 日前 2 天 ~ 当月末日后 2 天
        const LNN_base = new Date(LNN_month + '-01T00:00:00');
        const LNN_start = new Date(LNN_base.getTime() - 2 * 86400000).toISOString().slice(0, 10);
        const LNN_end = new Date(new Date(LNN_base.getFullYear(), LNN_base.getMonth() + 1, 1).getTime() + 2 * 86400000).toISOString().slice(0, 10);
        const [LNN_rows] = await LNN_pool.query("SELECT DATE_FORMAT(LNN_solar_date, '%Y-%m-%d') AS LNN_solar_date, LNN_day, LNN_month_tag, LNN_lunar_text, LNN_weekend, LNN_term, LNN_festival, LNN_rest, LNN_out, LNN_yi, LNN_ji FROM LNN_calendar WHERE LNN_solar_date BETWEEN ? AND ? ORDER BY LNN_solar_date ASC", [LNN_start, LNN_end]);
        console.log('[LNN_calendar] 月历接口：' + LNN_month + '（' + LNN_rows.length + ' 格，含补位）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows });
    } catch (LNN_e) {
        console.error('[LNN_calendar] 月历接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '月历查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：空气质量接口：某城市今天+未来6天 AQI（含首日六项污染物浓度）
 * 路由：GET /api/lnn_air_quality?city=大连
 */
LNN_app.get('/api/lnn_air_quality', async function (LNN_req, LNN_res) {
    const LNN_name = String(LNN_req.query.city || '大连').trim();
    try {
        const [LNN_city] = await LNN_pool.query('SELECT LNN_id FROM LNN_city WHERE LNN_name = ? LIMIT 1', [decodeURIComponent(LNN_name)]);
        if (!LNN_city.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + LNN_name, data: null }); }
        const [LNN_rows] = await LNN_pool.query("SELECT DATE_FORMAT(LNN_record_date, '%Y-%m-%d') AS LNN_record_date, LNN_day_label, LNN_aqi, LNN_level_text, LNN_pm25, LNN_pm10, LNN_so2, LNN_no2, LNN_co, LNN_o3 FROM LNN_air_quality WHERE LNN_city_id = ? ORDER BY LNN_record_date ASC", [LNN_city[0].LNN_id]);
        let LNN_src = '数据库';
        if (!LNN_rows.length) {
            // 城市级兜底：该城未入库空气数据时回退大连（首城）数据
            LNN_src = '大连兜底';
            const [LNN_fb] = await LNN_pool.query("SELECT DATE_FORMAT(LNN_record_date, '%Y-%m-%d') AS LNN_record_date, LNN_day_label, LNN_aqi, LNN_level_text, LNN_pm25, LNN_pm10, LNN_so2, LNN_no2, LNN_co, LNN_o3 FROM LNN_air_quality WHERE LNN_city_id = 1 ORDER BY LNN_record_date ASC");
            LNN_rows.push(...LNN_fb);
        }
        console.log('[LNN_air] 空气质量接口：' + LNN_name + '（' + LNN_rows.length + ' 天，来源 ' + LNN_src + '）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows });
    } catch (LNN_e) {
        console.error('[LNN_air] 空气质量接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '空气质量查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：用户设置读取接口：返回某用户的设置（空气污染提醒开关等）
 * 路由：GET /api/lnn_setting?user=xxx
 */
LNN_app.get('/api/lnn_setting', async function (LNN_req, LNN_res) {
    const LNN_user = String(LNN_req.query.user || 'guest').trim();
    try {
        const [LNN_rows] = await LNN_pool.query('SELECT LNN_username, LNN_air_notify, LNN_update_time FROM LNN_user_setting WHERE LNN_username = ? LIMIT 1', [LNN_user]);
        if (!LNN_rows.length) {
            // 首次访问自动初始化一行（默认开启提醒）
            await LNN_pool.query('INSERT INTO LNN_user_setting (LNN_username, LNN_air_notify) VALUES (?, 1)', [LNN_user]);
            console.log('[LNN_setting] 为用户初始化设置：' + LNN_user);
            return LNN_res.json({ code: 0, msg: 'ok', data: { LNN_username: LNN_user, LNN_air_notify: 1 } });
        }
        console.log('[LNN_setting] 读取设置：' + LNN_user + '（提醒 ' + (LNN_rows[0].LNN_air_notify ? '开' : '关') + '）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows[0] });
    } catch (LNN_e) {
        console.error('[LNN_setting] 读取设置异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '设置读取失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：用户设置保存接口：开关状态等写入数据库（跨设备保持）
 * 路由：POST /api/lnn_setting  body: { "username": "zhangwei", "airNotify": false }
 */
LNN_app.post('/api/lnn_setting', async function (LNN_req, LNN_res) {
    const LNN_body = LNN_req.body || {};
    const LNN_user = String(LNN_body.username || 'guest').trim();
    const LNN_notify = LNN_body.airNotify === false || LNN_body.airNotify === 0 || LNN_body.airNotify === 'off' ? 0 : 1;
    try {
        await LNN_pool.query('INSERT INTO LNN_user_setting (LNN_username, LNN_air_notify) VALUES (?, ?) ON DUPLICATE KEY UPDATE LNN_air_notify = VALUES(LNN_air_notify)', [LNN_user, LNN_notify]);
        console.log('[LNN_setting] 保存设置：' + LNN_user + '（提醒 ' + (LNN_notify ? '开' : '关') + '）');
        LNN_res.json({ code: 0, msg: '设置已保存', data: { LNN_username: LNN_user, LNN_air_notify: LNN_notify } });
    } catch (LNN_e) {
        console.error('[LNN_setting] 保存设置异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '设置保存失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：全国空气质量排行榜接口：全部城市按 AQI 升序排名（含最好/最差城市）
 * 路由：GET /api/lnn_air_rank
 */
LNN_app.get('/api/lnn_air_rank', async function (LNN_req, LNN_res) {
    try {
        // 优先读全国排名表 LNN_air_rank（180 城，与截图排名一致），为空回退 LNN_city
        let [LNN_rows] = await LNN_pool.query('SELECT LNN_city, LNN_province, LNN_aqi, LNN_level FROM LNN_air_rank ORDER BY LNN_aqi ASC, LNN_id ASC');
        let LNN_src = '全国排名表';
        if (!LNN_rows.length) {
            LNN_src = '城市表';
            LNN_rows = (await LNN_pool.query('SELECT LNN_name AS LNN_city, LNN_province, LNN_aqi, LNN_aqi_text AS LNN_level FROM LNN_city ORDER BY LNN_aqi ASC, LNN_id ASC'))[0];
        }
        const LNN_list = LNN_rows.map(function (LNN_r, LNN_i) {
            return { rank: LNN_i + 1, city: LNN_r.LNN_city, province: LNN_r.LNN_province, aqi: LNN_r.LNN_aqi, level: LNN_r.LNN_level };
        });
        console.log('[LNN_air] 排行榜接口：共 ' + LNN_list.length + ' 城（来源 ' + LNN_src + '），最优 ' + LNN_list[0].city + ' / 最差 ' + LNN_list[LNN_list.length - 1].city);
        LNN_res.json({ code: 0, msg: 'ok', data: { best: LNN_list[0], worst: LNN_list[LNN_list.length - 1], list: LNN_list } });
    } catch (LNN_e) {
        console.error('[LNN_air] 排行榜接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '排行榜查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：首页热门城市接口：返回 6 个热门城市的当前天气（LNN_city 表驱动）
 * 路由：GET /api/lnn_hot_city
 */
LNN_app.get('/api/lnn_hot_city', async function (LNN_req, LNN_res) {
    try {
        const [LNN_rows] = await LNN_pool.query("SELECT LNN_name, LNN_icon, LNN_weather, LNN_low, LNN_high FROM LNN_city WHERE LNN_name IN ('北京','上海','广州','成都','杭州','西安') ORDER BY FIELD(LNN_name,'北京','上海','广州','成都','杭州','西安')");
        const LNN_list = LNN_rows.map(function (LNN_r) {
            return { city: LNN_r.LNN_name, icon: LNN_r.LNN_icon, weather: LNN_r.LNN_weather, temp: LNN_r.LNN_low + '~' + LNN_r.LNN_high + '°' };
        });
        console.log('[LNN_city] 热门城市接口：返回 ' + LNN_list.length + ' 城');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_list });
    } catch (LNN_e) {
        console.error('[LNN_city] 热门城市接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '热门城市查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：节日节气接口：按选项卡类型返回数据（legal 法定节假日 / jieqi 节气 / other 其他节日）
 * 路由：GET /api/lnn_festival?type=legal
 */
LNN_app.get('/api/lnn_festival', async function (LNN_req, LNN_res) {
    const LNN_type = String(LNN_req.query.type || 'legal').trim();
    if (['legal', 'jieqi', 'other'].indexOf(LNN_type) === -1) {
        return LNN_res.json({ code: 1, msg: 'type 仅支持 legal/jieqi/other', data: null });
    }
    try {
        const [LNN_rows] = await LNN_pool.query("SELECT DATE_FORMAT(LNN_date_sort, '%Y-%m-%d') AS LNN_date_sort, LNN_name, LNN_date_text, LNN_lunar_text, LNN_holiday_text, LNN_days_text, LNN_swap_text FROM LNN_festival WHERE LNN_type = ? ORDER BY LNN_date_sort ASC", [LNN_type]);
        console.log('[LNN_festival] 节日接口：type=' + LNN_type + '（' + LNN_rows.length + ' 条）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_rows });
    } catch (LNN_e) {
        console.error('[LNN_festival] 节日接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '节日查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：前台收藏列表接口：按用户名解析 user_id，联查返回收藏城市名列表
 * 路由：GET /api/lnn_fav?user=linannuo
 */
LNN_app.get('/api/lnn_fav', async function (LNN_req, LNN_res) {
    const LNN_user = String(LNN_req.query.user || '').trim();
    if (!LNN_user) { return LNN_res.json({ code: 1, msg: 'user 不能为空', data: null }); }
    try {
        const [LNN_u] = await LNN_pool.query('SELECT LNN_user_id FROM lnn_user WHERE LNN_username = ? LIMIT 1', [LNN_user]);
        if (!LNN_u.length) { return LNN_res.json({ code: 2, msg: '用户不存在', data: null }); }
        const [LNN_rows] = await LNN_pool.query(
            'SELECT c.LNN_name AS city, f.LNN_remark FROM LNN_favorite_city f ' +
            'LEFT JOIN LNN_city c ON f.LNN_city_id = c.LNN_id ' +
            'WHERE f.LNN_user_id = ? ORDER BY f.LNN_fav_id ASC',
            [LNN_u[0].LNN_user_id]
        );
        const LNN_list = LNN_rows.filter(function (LNN_r) { return LNN_r.city; }).map(function (LNN_r) {
            return { city: LNN_r.city, remark: LNN_r.remark || '' };
        });
        console.log('[LNN_fav] 收藏列表：用户 ' + LNN_user + '（' + LNN_list.length + ' 条）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_list });
    } catch (LNN_e) {
        console.error('[LNN_fav] 收藏列表异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '收藏查询失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：前台收藏新增接口：按用户名/城市名解析 id 后写入 LNN_favorite_city（重复收藏返回 code 2）
 * 路由：POST /api/lnn_fav  body: { user: 'linannuo', city: '北京' }
 */
LNN_app.post('/api/lnn_fav', async function (LNN_req, LNN_res) {
    const LNN_b = LNN_req.body || {};
    const LNN_user = String(LNN_b.user || '').trim();
    const LNN_city = String(LNN_b.city || '').trim();
    if (!LNN_user || !LNN_city) { return LNN_res.json({ code: 1, msg: 'user 和 city 不能为空', data: null }); }
    try {
        const [LNN_u] = await LNN_pool.query('SELECT LNN_user_id FROM lnn_user WHERE LNN_username = ? LIMIT 1', [LNN_user]);
        if (!LNN_u.length) { return LNN_res.json({ code: 2, msg: '用户不存在，请先登录', data: null }); }
        const [LNN_c] = await LNN_pool.query('SELECT LNN_id FROM LNN_city WHERE LNN_name = ? LIMIT 1', [LNN_city]);
        if (!LNN_c.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + LNN_city, data: null }); }
        const [LNN_dup] = await LNN_pool.query(
            'SELECT LNN_fav_id FROM LNN_favorite_city WHERE LNN_user_id = ? AND LNN_city_id = ? LIMIT 1',
            [LNN_u[0].LNN_user_id, LNN_c[0].LNN_id]
        );
        if (LNN_dup.length) { return LNN_res.json({ code: 2, msg: '该城市已在收藏中', data: null }); }
        const [LNN_r] = await LNN_pool.query(
            'INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (?,?,?)',
            [LNN_u[0].LNN_user_id, LNN_c[0].LNN_id, null]
        );
        console.log('[LNN_fav] 新增收藏：用户 ' + LNN_user + ' → 城市 ' + LNN_city + '（id=' + LNN_r.insertId + '）');
        LNN_res.json({ code: 0, msg: '收藏成功', data: { id: LNN_r.insertId } });
    } catch (LNN_e) {
        console.error('[LNN_fav] 新增收藏异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '收藏失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：前台收藏删除接口：按用户名/城市名解析 id 后删除 LNN_favorite_city 记录
 * 路由：DELETE /api/lnn_fav  body: { user: 'linannuo', city: '北京' }
 */
LNN_app.delete('/api/lnn_fav', async function (LNN_req, LNN_res) {
    const LNN_b = LNN_req.body || {};
    const LNN_user = String(LNN_b.user || '').trim();
    const LNN_city = String(LNN_b.city || '').trim();
    if (!LNN_user || !LNN_city) { return LNN_res.json({ code: 1, msg: 'user 和 city 不能为空', data: null }); }
    try {
        const [LNN_u] = await LNN_pool.query('SELECT LNN_user_id FROM lnn_user WHERE LNN_username = ? LIMIT 1', [LNN_user]);
        if (!LNN_u.length) { return LNN_res.json({ code: 2, msg: '用户不存在，请先登录', data: null }); }
        const [LNN_c] = await LNN_pool.query('SELECT LNN_id FROM LNN_city WHERE LNN_name = ? LIMIT 1', [LNN_city]);
        if (!LNN_c.length) { return LNN_res.json({ code: 2, msg: '城市不存在：' + LNN_city, data: null }); }
        const [LNN_r] = await LNN_pool.query(
            'DELETE FROM LNN_favorite_city WHERE LNN_user_id = ? AND LNN_city_id = ?',
            [LNN_u[0].LNN_user_id, LNN_c[0].LNN_id]
        );
        if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '该城市不在收藏中', data: null }); }
        console.log('[LNN_fav] 取消收藏：用户 ' + LNN_user + ' → 城市 ' + LNN_city);
        LNN_res.json({ code: 0, msg: '已取消收藏', data: null });
    } catch (LNN_e) {
        console.error('[LNN_fav] 取消收藏异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '取消收藏失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：桌面小组件接口：按风格返回小组件卡片数据（hot 热门=全部按使用人数降序）
 * 路由：GET /api/lnn_widget?type=hot|semi|ink|lake|grass
 */
LNN_app.get('/api/lnn_widget', async function (LNN_req, LNN_res) {
    const LNN_type = String(LNN_req.query.type || 'hot').trim();
    if (['hot', 'semi', 'ink', 'lake', 'grass'].indexOf(LNN_type) === -1) {
        return LNN_res.json({ code: 1, msg: 'type 仅支持 hot/semi/ink/lake/grass', data: null });
    }
    try {
        const [LNN_rows] = LNN_type === 'hot'
            ? await LNN_pool.query('SELECT * FROM LNN_widget ORDER BY LNN_usage DESC')
            : await LNN_pool.query('SELECT * FROM LNN_widget WHERE LNN_style = ? ORDER BY LNN_usage DESC', [LNN_type]);
        const LNN_list = LNN_rows.map(function (LNN_r) {
            var LNN_fc = null;
            if (LNN_r.LNN_forecasts) {
                try { LNN_fc = JSON.parse(LNN_r.LNN_forecasts); } catch (LNN_e) { LNN_fc = null; }
            }
            return {
                name: LNN_r.LNN_name, style: LNN_r.LNN_style, size: LNN_r.LNN_size,
                usage: String(LNN_r.LNN_usage), city: LNN_r.LNN_city,
                dateText: LNN_r.LNN_date_text, week: LNN_r.LNN_week_text, lunar: LNN_r.LNN_lunar_text,
                weather: LNN_r.LNN_weather, temp: LNN_r.LNN_temp, forecasts: LNN_fc || []
            };
        });
        console.log('[LNN_widget] 小组件接口：type=' + LNN_type + '（' + LNN_list.length + ' 条）');
        LNN_res.json({ code: 0, msg: 'ok', data: LNN_list });
    } catch (LNN_e) {
        console.error('[LNN_widget] 小组件接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '小组件查询失败：' + LNN_e.message, data: null });
    }
});

/* ==================== 后台管理模块：鉴权拦截(401) + 仪表盘统计 + 3 实体 CRUD（评分项12/13） ==================== */

/**
 * 功能：后台管理鉴权中间件：校验 Authorization: Bearer <token>，未登录返回 401 统一拦截
 */
function LNN_requireAuth(LNN_req, LNN_res, LNN_next) {
    const LNN_h = String(LNN_req.headers['authorization'] || '');
    const LNN_m = LNN_h.match(/^Bearer\s+(.+)$/i);
    const LNN_token = LNN_m ? LNN_m[1] : '';
    const LNN_user = LNN_tokenStore.get(LNN_token);
    if (!LNN_user) {
        console.log('[LNN_auth] 拦截未登录请求：' + LNN_req.method + ' ' + LNN_req.originalUrl);
        return LNN_res.status(401).json({ code: 401, msg: '未登录或登录已失效，请先登录', data: null });
    }
    LNN_req.LNN_user = LNN_user;
    LNN_next();
}

/**
 * 功能：启动时确保 LNN_favorite_city 表存在，空表时插入 8 条收藏种子数据（后台第 3 个实体）
 */
async function LNN_ensureFavoriteTable() {
    try {
        await LNN_pool.query(
            'CREATE TABLE IF NOT EXISTS LNN_favorite_city (' +
            'LNN_fav_id INT AUTO_INCREMENT PRIMARY KEY,' +
            'LNN_user_id INT NOT NULL,' +
            'LNN_city_id INT NOT NULL,' +
            'LNN_remark VARCHAR(50) DEFAULT NULL,' +
            'LNN_created_at DATETIME DEFAULT CURRENT_TIMESTAMP,' +
            'INDEX idx_fav_user (LNN_user_id)' +
            ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        const [LNN_rows] = await LNN_pool.query('SELECT COUNT(*) AS cnt FROM LNN_favorite_city');
        if (LNN_rows[0].cnt === 0) {
            // 按城市名查 id 后插入收藏关系（前 3 个用户各收藏 2~3 城）
            const LNN_favSeeds = [
                [1, '大连', '学校所在地'], [1, '北京', '出差常去'],
                [2, '上海', '家'], [2, '杭州', '周末出游'],
                [3, '广州', '分公司驻地'], [3, '深圳', '客户所在'],
                [3, '海口', '过冬计划'], [1, '哈尔滨', '家乡']
            ];
            for (const LNN_f of LNN_favSeeds) {
                const [LNN_c] = await LNN_pool.query('SELECT LNN_id FROM LNN_city WHERE LNN_name = ? LIMIT 1', [LNN_f[1]]);
                if (LNN_c.length) {
                    await LNN_pool.query(
                        'INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (?,?,?)',
                        [LNN_f[0], LNN_c[0].LNN_id, LNN_f[2]]
                    );
                }
            }
            console.log('[LNN_server] LNN_favorite_city 表已建立并插入 8 条收藏数据');
        } else {
            console.log('[LNN_server] LNN_favorite_city 表已存在（' + LNN_rows[0].cnt + ' 条）');
        }
    } catch (LNN_e) {
        console.error('[LNN_server] LNN_favorite_city 表初始化失败：' + LNN_e.message);
    }
}

/**
 * 功能：后台仪表盘统计接口（图表数据全部来自真实数据库，评分项13）
 * 路由：GET /api/lnn_admin_stat（需登录）
 */
LNN_app.get('/api/lnn_admin_stat', LNN_requireAuth, async function (LNN_req, LNN_res) {
    try {
        const [[LNN_c1]] = await LNN_pool.query('SELECT COUNT(*) AS n FROM LNN_city');
        const [[LNN_c2]] = await LNN_pool.query('SELECT COUNT(*) AS n FROM lnn_user');
        const [[LNN_c3]] = await LNN_pool.query('SELECT COUNT(*) AS n FROM LNN_favorite_city');
        const [LNN_aqiTop] = await LNN_pool.query('SELECT LNN_name AS name, LNN_aqi AS aqi FROM LNN_city ORDER BY LNN_aqi DESC LIMIT 10');
        const [LNN_weatherDist] = await LNN_pool.query(
            "SELECT LNN_icon AS name, COUNT(*) AS value FROM LNN_city GROUP BY LNN_icon ORDER BY value DESC"
        );
        const [LNN_regionDist] = await LNN_pool.query(
            'SELECT LNN_region AS name, COUNT(*) AS value FROM LNN_city GROUP BY LNN_region ORDER BY value DESC'
        );
        const [LNN_recentUsers] = await LNN_pool.query(
            'SELECT LNN_user_id AS id, LNN_username, LNN_nickname, LNN_created_at FROM lnn_user ORDER BY LNN_user_id DESC LIMIT 6'
        );
        console.log('[LNN_admin] 统计接口：城市 ' + LNN_c1.n + ' / 用户 ' + LNN_c2.n + ' / 收藏 ' + LNN_c3.n);
        LNN_res.json({
            code: 0, msg: 'ok',
            data: {
                counts: { city: LNN_c1.n, user: LNN_c2.n, favorite: LNN_c3.n },
                aqiTop: LNN_aqiTop,
                weatherDist: LNN_weatherDist,
                regionDist: LNN_regionDist,
                recentUsers: LNN_recentUsers
            }
        });
    } catch (LNN_e) {
        console.error('[LNN_admin] 统计接口异常：' + LNN_e.message);
        LNN_res.json({ code: 3, msg: '统计查询失败：' + LNN_e.message, data: null });
    }
});

// LNN 分页参数解析（后台列表接口通用）
function LNN_pageArgs(LNN_q) {
    return {
        page: Math.max(1, parseInt(LNN_q.page, 10) || 1),
        size: Math.min(50, Math.max(1, parseInt(LNN_q.size, 10) || 8))
    };
}

/* ---------- 城市 CRUD（后台实体1，对应前台列表页/详情页） ---------- */

/**
 * 功能：后台城市列表（搜索 kw 按城市名/省份模糊匹配 + 分页）
 * 路由：GET /api/lnn_admin_city?page=1&size=8&kw=xx（需登录）
 */
LNN_app.get('/api/lnn_admin_city', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_p = LNN_pageArgs(LNN_req.query);
    const LNN_kw = String(LNN_req.query.kw || '').trim();
    const LNN_where = LNN_kw ? 'WHERE LNN_name LIKE ? OR LNN_province LIKE ?' : '';
    const LNN_args = LNN_kw ? ['%' + LNN_kw + '%', '%' + LNN_kw + '%'] : [];
    const [LNN_cnt] = await LNN_pool.query('SELECT COUNT(*) AS total FROM LNN_city ' + LNN_where, LNN_args);
    const [LNN_rows] = await LNN_pool.query(
        'SELECT * FROM LNN_city ' + LNN_where + ' ORDER BY LNN_id ASC LIMIT ? OFFSET ?',
        LNN_args.concat([LNN_p.size, (LNN_p.page - 1) * LNN_p.size])
    );
    LNN_res.json({ code: 0, msg: 'ok', data: { list: LNN_rows, total: LNN_cnt[0].total, page: LNN_p.page, size: LNN_p.size } });
});

/**
 * 功能：后台新增城市
 * 路由：POST /api/lnn_admin_city（需登录）
 */
LNN_app.post('/api/lnn_admin_city', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_b = LNN_req.body || {};
    if (!LNN_b.LNN_name || !String(LNN_b.LNN_name).trim()) { return LNN_res.json({ code: 1, msg: '城市名不能为空', data: null }); }
    const LNN_life = LNN_lifeFor(String(LNN_b.LNN_weather || '多云'), Number(LNN_b.LNN_low) || 0, String(LNN_b.LNN_wind || '微风'));
    try {
        const [LNN_r] = await LNN_pool.query(
            'INSERT INTO LNN_city (LNN_name, LNN_province, LNN_region, LNN_icon, LNN_weather, LNN_low, LNN_high, LNN_temp, LNN_aqi, LNN_aqi_text,' +
            ' LNN_wind, LNN_humidity, LNN_pressure, LNN_visibility, LNN_feels, LNN_rain, LNN_dress, LNN_wash, LNN_sport, LNN_uv)' +
            ' VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [String(LNN_b.LNN_name).trim(), String(LNN_b.LNN_province || '未知'), String(LNN_b.LNN_region || '华东'), String(LNN_b.LNN_icon || 'cloudy'),
             String(LNN_b.LNN_weather || '多云'), Number(LNN_b.LNN_low) || 0, Number(LNN_b.LNN_high) || 0, Math.round(((Number(LNN_b.LNN_low) || 0) + (Number(LNN_b.LNN_high) || 0)) / 2),
             Number(LNN_b.LNN_aqi) || 50, String(LNN_b.LNN_aqi_text || '良'), String(LNN_b.LNN_wind || '微风'), String(LNN_b.LNN_humidity || '50%'),
             String(LNN_b.LNN_pressure || '1015hPa'), String(LNN_b.LNN_visibility || '20km'), String(LNN_b.LNN_feels || '0°'), String(LNN_b.LNN_rain || '0mm'),
             LNN_life.LNN_dress, LNN_life.LNN_wash, LNN_life.LNN_sport, LNN_life.LNN_uv]
        );
        console.log('[LNN_admin] 新增城市：' + LNN_b.LNN_name + ' id=' + LNN_r.insertId);
        LNN_res.json({ code: 0, msg: '新增成功', data: { id: LNN_r.insertId } });
    } catch (LNN_e) {
        if (LNN_e.code === 'ER_DUP_ENTRY') { return LNN_res.json({ code: 2, msg: '城市名已存在', data: null }); }
        LNN_res.json({ code: 3, msg: '新增失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：后台修改城市
 * 路由：PUT /api/lnn_admin_city/:id（需登录）
 */
LNN_app.put('/api/lnn_admin_city/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const LNN_b = LNN_req.body || {};
    try {
        const [LNN_r] = await LNN_pool.query(
            'UPDATE LNN_city SET LNN_name=?, LNN_province=?, LNN_region=?, LNN_icon=?, LNN_weather=?, LNN_low=?, LNN_high=?, LNN_aqi=?, LNN_aqi_text=?, LNN_wind=?, LNN_humidity=? WHERE LNN_id=?',
            [String(LNN_b.LNN_name || '').trim(), String(LNN_b.LNN_province || '未知'), String(LNN_b.LNN_region || '华东'), String(LNN_b.LNN_icon || 'cloudy'),
             String(LNN_b.LNN_weather || '多云'), Number(LNN_b.LNN_low) || 0, Number(LNN_b.LNN_high) || 0, Number(LNN_b.LNN_aqi) || 50,
             String(LNN_b.LNN_aqi_text || '良'), String(LNN_b.LNN_wind || '微风'), String(LNN_b.LNN_humidity || '50%'), LNN_id]
        );
        if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '城市不存在', data: null }); }
        console.log('[LNN_admin] 修改城市 id=' + LNN_id + ' → ' + LNN_b.LNN_name);
        LNN_res.json({ code: 0, msg: '修改成功', data: null });
    } catch (LNN_e) {
        LNN_res.json({ code: 3, msg: '修改失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：后台删除城市（级联删除该城市的收藏）
 * 路由：DELETE /api/lnn_admin_city/:id（需登录）
 */
LNN_app.delete('/api/lnn_admin_city/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const [LNN_r] = await LNN_pool.query('DELETE FROM LNN_city WHERE LNN_id=?', [LNN_id]);
    if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '城市不存在', data: null }); }
    await LNN_pool.query('DELETE FROM LNN_favorite_city WHERE LNN_city_id=?', [LNN_id]);
    console.log('[LNN_admin] 删除城市 id=' + LNN_id);
    LNN_res.json({ code: 0, msg: '删除成功', data: null });
});

/* ---------- 用户 CRUD（后台实体2，对应前台登录/注册/个人中心） ---------- */

/**
 * 功能：后台用户列表（搜索 kw 按用户名/昵称模糊匹配 + 分页）
 * 路由：GET /api/lnn_admin_user?page=1&size=8&kw=xx（需登录）
 */
LNN_app.get('/api/lnn_admin_user', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_p = LNN_pageArgs(LNN_req.query);
    const LNN_kw = String(LNN_req.query.kw || '').trim();
    const LNN_where = LNN_kw ? 'WHERE LNN_username LIKE ? OR LNN_nickname LIKE ?' : '';
    const LNN_args = LNN_kw ? ['%' + LNN_kw + '%', '%' + LNN_kw + '%'] : [];
    const [LNN_cnt] = await LNN_pool.query('SELECT COUNT(*) AS total FROM lnn_user ' + LNN_where, LNN_args);
    const [LNN_rows] = await LNN_pool.query(
        'SELECT LNN_user_id, LNN_username, LNN_nickname, LNN_phone, LNN_email, LNN_created_at FROM lnn_user ' + LNN_where +
        ' ORDER BY LNN_user_id ASC LIMIT ? OFFSET ?',
        LNN_args.concat([LNN_p.size, (LNN_p.page - 1) * LNN_p.size])
    );
    LNN_res.json({ code: 0, msg: 'ok', data: { list: LNN_rows, total: LNN_cnt[0].total, page: LNN_p.page, size: LNN_p.size } });
});

/**
 * 功能：后台新增用户（密码 bcrypt 加密存储）
 * 路由：POST /api/lnn_admin_user（需登录）
 */
LNN_app.post('/api/lnn_admin_user', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_b = LNN_req.body || {};
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(String(LNN_b.LNN_username || ''))) { return LNN_res.json({ code: 1, msg: '用户名须为 3~20 位字母/数字/下划线', data: null }); }
    if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,20}$/.test(String(LNN_b.LNN_password || ''))) { return LNN_res.json({ code: 1, msg: '密码须为 6~20 位且含字母和数字', data: null }); }
    try {
        const LNN_hash = await LNN_bcrypt.hash(String(LNN_b.LNN_password), 10);
        const [LNN_r] = await LNN_pool.query(
            'INSERT INTO lnn_user (LNN_username, LNN_password, LNN_nickname, LNN_phone, LNN_email) VALUES (?,?,?,?,?)',
            [String(LNN_b.LNN_username), LNN_hash, String(LNN_b.LNN_nickname || LNN_b.LNN_username), String(LNN_b.LNN_phone || null), String(LNN_b.LNN_email || null)]
        );
        console.log('[LNN_admin] 新增用户：' + LNN_b.LNN_username + ' id=' + LNN_r.insertId);
        LNN_res.json({ code: 0, msg: '新增成功', data: { id: LNN_r.insertId } });
    } catch (LNN_e) {
        if (LNN_e.code === 'ER_DUP_ENTRY') { return LNN_res.json({ code: 2, msg: '用户名已存在', data: null }); }
        LNN_res.json({ code: 3, msg: '新增失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：后台修改用户（填了新密码则重新 bcrypt 加密）
 * 路由：PUT /api/lnn_admin_user/:id（需登录）
 */
LNN_app.put('/api/lnn_admin_user/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const LNN_b = LNN_req.body || {};
    try {
        if (LNN_b.LNN_password) {
            if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,20}$/.test(String(LNN_b.LNN_password))) { return LNN_res.json({ code: 1, msg: '密码须为 6~20 位且含字母和数字', data: null }); }
            const LNN_hash = await LNN_bcrypt.hash(String(LNN_b.LNN_password), 10);
            const [LNN_r] = await LNN_pool.query(
                'UPDATE lnn_user SET LNN_username=?, LNN_nickname=?, LNN_phone=?, LNN_email=?, LNN_password=? WHERE LNN_user_id=?',
                [String(LNN_b.LNN_username || ''), String(LNN_b.LNN_nickname || ''), String(LNN_b.LNN_phone || null), String(LNN_b.LNN_email || null), LNN_hash, LNN_id]
            );
            if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '用户不存在', data: null }); }
        } else {
            const [LNN_r] = await LNN_pool.query(
                'UPDATE lnn_user SET LNN_username=?, LNN_nickname=?, LNN_phone=?, LNN_email=? WHERE LNN_user_id=?',
                [String(LNN_b.LNN_username || ''), String(LNN_b.LNN_nickname || ''), String(LNN_b.LNN_phone || null), String(LNN_b.LNN_email || null), LNN_id]
            );
            if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '用户不存在', data: null }); }
        }
        console.log('[LNN_admin] 修改用户 id=' + LNN_id);
        LNN_res.json({ code: 0, msg: '修改成功', data: null });
    } catch (LNN_e) {
        LNN_res.json({ code: 3, msg: '修改失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：后台删除用户（级联删除其收藏）
 * 路由：DELETE /api/lnn_admin_user/:id（需登录）
 */
LNN_app.delete('/api/lnn_admin_user/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const [LNN_r] = await LNN_pool.query('DELETE FROM lnn_user WHERE LNN_user_id=?', [LNN_id]);
    if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '用户不存在', data: null }); }
    await LNN_pool.query('DELETE FROM LNN_favorite_city WHERE LNN_user_id=?', [LNN_id]);
    console.log('[LNN_admin] 删除用户 id=' + LNN_id);
    LNN_res.json({ code: 0, msg: '删除成功', data: null });
});

/* ---------- 收藏 CRUD（后台实体3，对应前台个人中心/详情页收藏） ---------- */

/**
 * 功能：后台收藏列表（联查用户名与城市名，搜索 kw 按用户名/城市名/备注模糊匹配 + 分页）
 * 路由：GET /api/lnn_admin_favorite?page=1&size=8&kw=xx（需登录）
 */
LNN_app.get('/api/lnn_admin_favorite', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_p = LNN_pageArgs(LNN_req.query);
    const LNN_kw = String(LNN_req.query.kw || '').trim();
    const LNN_baseWhere = 'FROM LNN_favorite_city f LEFT JOIN lnn_user u ON f.LNN_user_id = u.LNN_user_id LEFT JOIN LNN_city c ON f.LNN_city_id = c.LNN_id';
    const LNN_where = LNN_kw ? ' WHERE u.LNN_username LIKE ? OR c.LNN_name LIKE ? OR f.LNN_remark LIKE ?' : '';
    const LNN_args = LNN_kw ? ['%' + LNN_kw + '%', '%' + LNN_kw + '%', '%' + LNN_kw + '%'] : [];
    const [LNN_cnt] = await LNN_pool.query('SELECT COUNT(*) AS total ' + LNN_baseWhere + LNN_where, LNN_args);
    const [LNN_rows] = await LNN_pool.query(
        'SELECT f.LNN_fav_id, f.LNN_user_id, f.LNN_city_id, f.LNN_remark, f.LNN_created_at, u.LNN_username, c.LNN_name AS LNN_city_name ' +
        LNN_baseWhere + LNN_where + ' ORDER BY f.LNN_fav_id ASC LIMIT ? OFFSET ?',
        LNN_args.concat([LNN_p.size, (LNN_p.page - 1) * LNN_p.size])
    );
    LNN_res.json({ code: 0, msg: 'ok', data: { list: LNN_rows, total: LNN_cnt[0].total, page: LNN_p.page, size: LNN_p.size } });
});

/**
 * 功能：后台新增收藏
 * 路由：POST /api/lnn_admin_favorite（需登录）
 */
LNN_app.post('/api/lnn_admin_favorite', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_b = LNN_req.body || {};
    if (!Number(LNN_b.LNN_user_id) || !Number(LNN_b.LNN_city_id)) { return LNN_res.json({ code: 1, msg: '用户 id 与城市 id 不能为空', data: null }); }
    try {
        const [LNN_r] = await LNN_pool.query(
            'INSERT INTO LNN_favorite_city (LNN_user_id, LNN_city_id, LNN_remark) VALUES (?,?,?)',
            [Number(LNN_b.LNN_user_id), Number(LNN_b.LNN_city_id), String(LNN_b.LNN_remark || '')]
        );
        console.log('[LNN_admin] 新增收藏：用户 ' + LNN_b.LNN_user_id + ' → 城市 ' + LNN_b.LNN_city_id);
        LNN_res.json({ code: 0, msg: '新增成功', data: { id: LNN_r.insertId } });
    } catch (LNN_e) {
        LNN_res.json({ code: 3, msg: '新增失败：' + LNN_e.message, data: null });
    }
});

/**
 * 功能：后台修改收藏（可改用户/城市/备注）
 * 路由：PUT /api/lnn_admin_favorite/:id（需登录）
 */
LNN_app.put('/api/lnn_admin_favorite/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const LNN_b = LNN_req.body || {};
    const [LNN_r] = await LNN_pool.query(
        'UPDATE LNN_favorite_city SET LNN_user_id=?, LNN_city_id=?, LNN_remark=? WHERE LNN_fav_id=?',
        [Number(LNN_b.LNN_user_id) || 0, Number(LNN_b.LNN_city_id) || 0, String(LNN_b.LNN_remark || ''), LNN_id]
    );
    if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '收藏不存在', data: null }); }
    console.log('[LNN_admin] 修改收藏 id=' + LNN_id);
    LNN_res.json({ code: 0, msg: '修改成功', data: null });
});

/**
 * 功能：后台删除收藏
 * 路由：DELETE /api/lnn_admin_favorite/:id（需登录）
 */
LNN_app.delete('/api/lnn_admin_favorite/:id', LNN_requireAuth, async function (LNN_req, LNN_res) {
    const LNN_id = parseInt(LNN_req.params.id, 10);
    const [LNN_r] = await LNN_pool.query('DELETE FROM LNN_favorite_city WHERE LNN_fav_id=?', [LNN_id]);
    if (!LNN_r.affectedRows) { return LNN_res.json({ code: 2, msg: '收藏不存在', data: null }); }
    console.log('[LNN_admin] 删除收藏 id=' + LNN_id);
    LNN_res.json({ code: 0, msg: '删除成功', data: null });
});

/**
 * 功能：全局错误处理中间件（必须注册在全部路由之后）：把 multer 上传错误（文件过大等）
 *       转为统一 JSON 响应，避免 Express 默认返回 HTML 500 页面导致前端 JSON.parse 失败
 */
LNN_app.use(function (LNN_err, LNN_req, LNN_res, LNN_next) {
    if (LNN_err && (LNN_err.code === 'LIMIT_FILE_SIZE' || LNN_err.name === 'MulterError')) {
        const LNN_msgMap = {
            LIMIT_FILE_SIZE: '文件过大（超过 15MB），请压缩后再上传',
            LIMIT_UNEXPECTED_FILE: '上传字段名不正确，请重新选择文件上传'
        };
        console.error('[LNN_server] 上传错误 ' + LNN_err.code + '：' + LNN_req.originalUrl);
        return LNN_res.json({ code: 1, msg: LNN_msgMap[LNN_err.code] || '文件上传失败：' + LNN_err.message, data: null });
    }
    if (LNN_err) {
        console.error('[LNN_server] 服务器异常：' + LNN_err.message);
        return LNN_res.json({ code: 3, msg: '服务器异常：' + LNN_err.message, data: null });
    }
    LNN_next();
});
