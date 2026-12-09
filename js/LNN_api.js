/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-前端接口公共脚本：
       ① LNN_apiGet：Supabase REST GET 统一封装（路径B预留，未配置 key 时页面自动回退本地模拟数据）
       ② 接口测试页逻辑（api.html 专用：接口预设/发送请求/响应展示）
*/

// LNN Supabase 项目配置（anon key 需要在 Supabase 控制台获取后填入）
var LNN_CONFIG = {
    SUPABASE_URL: 'https://rmzobvrzphpduwrupcgz.supabase.co',
    SUPABASE_ANON_KEY: 'YOUR_LNN_ANON_KEY'   // TODO: 填入 anon public key
};

/**
 * 功能：统一封装 Supabase REST GET 请求，返回统一 JSON 格式 {code,msg,data}
 * @param {string} LNN_table 表名
 * @param {string} LNN_query 查询串，如 ?select=*&city_id=eq.1&order=forecast_date.asc
 */
function LNN_apiGet(LNN_table, LNN_query) {
    // anon key 未配置时直接返回失败，由页面回退本地模拟数据，避免控制台刷错误日志
    if (!LNN_CONFIG.SUPABASE_ANON_KEY || LNN_CONFIG.SUPABASE_ANON_KEY === 'YOUR_LNN_ANON_KEY') {
        console.log('[LNN_api] 尚未配置 Supabase anon key，接口 ' + LNN_table + ' 使用本地模拟数据');
        return Promise.resolve({ code: 1, msg: '未配置 anon key', data: null });
    }
    var LNN_url = LNN_CONFIG.SUPABASE_URL + '/rest/v1/' + LNN_table + (LNN_query || '?select=*');
    return fetch(LNN_url, {
        method: 'GET',
        headers: {
            'apikey': LNN_CONFIG.SUPABASE_ANON_KEY,
            'Authorization': 'Bearer ' + LNN_CONFIG.SUPABASE_ANON_KEY
        }
    })
    .then(function (LNN_res) {
        if (!LNN_res.ok) {
            throw new Error('HTTP ' + LNN_res.status);
        }
        return LNN_res.json();
    })
    .then(function (LNN_data) {
        console.log('[LNN_api] 读取 ' + LNN_table + ' 成功：', LNN_data);
        return { code: 0, msg: '查询成功', data: LNN_data };
    })
    .catch(function (LNN_err) {
        console.error('[LNN_api] 读取 ' + LNN_table + ' 失败：', LNN_err);
        return { code: 1, msg: '网络请求失败：' + LNN_err.message, data: null };
    });
}

/* ==================== 接口测试页（api.html） ==================== */

var LNN_API_BASE = 'http://localhost:8324';
var LNN_curPreset = null;   // 当前选中的接口预设

// LNN 接口预设模板（与 backend/LNN_interface.md 文档一一对应）
var LNN_PRESETS = [
    { group: '城市数据（评分项10）', items: [
        { name: '城市列表', method: 'GET', url: '/api/lnn_city_list?page=1&size=8',
          desc: '主数据列表接口：分页返回城市集合，支持 region 区域过滤（如 &region=东北）', body: '' },
        { name: '城市搜索', method: 'GET', url: '/api/lnn_city_search?kw=大连',
          desc: '主数据搜索接口：kw 按城市名/省份模糊匹配，改 kw 试试"哈"或"山东省"', body: '' },
        { name: '城市详情', method: 'GET', url: '/api/lnn_city_detail?city=哈尔滨',
          desc: '主数据详情接口：详情字段多于列表（湿度/气压/能见度/体感/生活指数），也可 ?id=5', body: '' }
    ]},
    { group: '用户模块', items: [
        { name: '数据库连接', method: 'POST', url: '/api/lnn_database_connect',
          desc: '测试 MySQL 连接，故意改错密码可看失败响应 errCode', body: '{\n  "username": "root",\n  "password": "root"\n}' },
        { name: '用户登录', method: 'POST', url: '/api/lnn_user_login',
          desc: 'bcrypt 校验密码，成功返回 token（复制后可勾选"携带 token"调后台接口）', body: '{\n  "username": "zhangwei",\n  "password": "123456"\n}' },
        { name: '用户注册', method: 'POST', url: '/api/lnn_user_register',
          desc: '注册新用户（密码须含字母+数字，用户名重复返回 code=2）', body: '{\n  "username": "testlnn02",\n  "password": "abc12345",\n  "nickname": "测试用户02",\n  "phone": "13900002222",\n  "email": "test02@example.com"\n}' }
    ]},
    { group: 'AI 服务（大模型调用）', items: [
        { name: 'AI 聊天', method: 'POST', url: '/api/lnn_ai_chat',
          desc: '代理硅基流动 DeepSeek-V4-Flash，服务端控制台会打印发送与返回数据', body: '{\n  "messages": [\n    { "role": "user", "content": "用一句话介绍大连的天气特点" }\n  ]\n}' },
        { name: '在线客服', method: 'POST', url: '/api/lnn_service_chat',
          desc: '代理七牛网关 qiniu/conatus-free，偶发免费限流会自动重试 2 次', body: '{\n  "messages": [\n    { "role": "user", "content": "天气数据多久更新一次？" }\n  ]\n}' },
        { name: 'RAG 知识问答', method: 'POST', url: '/api/lnn_kb_query',
          desc: '先向量检索知识库再生成回答（需先上传知识文件）', body: '{\n  "question": "准点天气的产品定位是什么？"\n}' },
        { name: '知识文件列表', method: 'GET', url: '/api/lnn_kb_files',
          desc: '查询已上传解析的知识文件（文件名/类型/分块数/向量化模式）', body: '' },
        { name: '知识文件上传', method: 'POST', url: '/api/lnn_kb_upload',
          desc: 'multipart/form-data 上传 doc/docx/pptx/pdf/txt（≤15MB），超限返回友好提示', body: '', files: true },
        { name: '删除知识文件', method: 'POST', url: '/api/lnn_kb_delete/1',
          desc: '删除指定知识文件及其全部知识块（改 URL 末尾的文件 id）', body: '' }
    ]},
    { group: '多模态大模型', items: [
        { name: '图像识别', method: 'POST', url: '/api/lnn_vision_describe',
          desc: 'Qwen3-VL 视觉模型；base64 过长，建议把 dataURL 粘到 image 字段（可在图像识别页 F12 控制台复制）', body: '{\n  "image": "data:image/jpeg;base64,<粘贴图片base64>",\n  "prompt": "请用80字描述这张图片"\n}' },
        { name: '语音识别', method: 'POST', url: '/api/lnn_asr_transcribe',
          desc: 'qwen3.8-omni-flash 音频模型；同样在语音识别页控制台复制 dataURL 再粘贴到 audio 字段', body: '{\n  "audio": "data:audio/wav;base64,<粘贴音频base64>"\n}' }
    ]},
    { group: '后台管理（评分项12/13）', items: [
        { name: '仪表盘统计', method: 'GET', url: '/api/lnn_admin_stat',
          desc: '城市/用户/收藏计数 + AQI Top10 + 天气/区域分布（ECharts 数据源，需登录）', body: '' },
        { name: '城市列表(后台)', method: 'GET', url: '/api/lnn_admin_city?page=1&size=8&kw=',
          desc: '后台城市管理列表，kw 模糊搜索 + 分页', body: '' },
        { name: '新增城市', method: 'POST', url: '/api/lnn_admin_city',
          desc: '新增城市（重名返回 code=2），生活指数自动生成', body: '{\n  "LNN_name": "桂林",\n  "LNN_province": "广西壮族自治区",\n  "LNN_region": "华南",\n  "LNN_icon": "sun",\n  "LNN_weather": "晴",\n  "LNN_low": 8,\n  "LNN_high": 18,\n  "LNN_aqi": 35,\n  "LNN_aqi_text": "优",\n  "LNN_wind": "东北风2级",\n  "LNN_humidity": "55%"\n}' },
        { name: '修改城市', method: 'PUT', url: '/api/lnn_admin_city/1',
          desc: '修改城市 id=1（大连）的天气为多云转晴，改 URL 可操作其他城市', body: '{\n  "LNN_name": "大连",\n  "LNN_province": "辽宁省",\n  "LNN_region": "东北",\n  "LNN_icon": "cloudy",\n  "LNN_weather": "多云转晴",\n  "LNN_low": 0,\n  "LNN_high": 9,\n  "LNN_aqi": 55,\n  "LNN_aqi_text": "良",\n  "LNN_wind": "东北风4级",\n  "LNN_humidity": "58%"\n}' },
        { name: '删除城市', method: 'DELETE', url: '/api/lnn_admin_city/28',
          desc: '删除指定城市并级联删除其收藏（建议先新增一个测试城市再删它）', body: '' },
        { name: '用户列表(后台)', method: 'GET', url: '/api/lnn_admin_user?page=1&size=8&kw=',
          desc: '后台用户管理列表（不返回密码），kw 按用户名/昵称搜索', body: '' },
        { name: '收藏列表(后台)', method: 'GET', url: '/api/lnn_admin_favorite?page=1&size=8',
          desc: '收藏管理列表：LEFT JOIN 联查用户名与城市名', body: '' },
        { name: '鉴权拦截演示', method: 'GET', url: '/api/lnn_admin_stat',
          desc: '★ 取消勾选"携带登录 token"再发送，观察 HTTP 401 统一拦截（评分项12）', body: '', noAuth: true }
    ]},
    { group: '错误流程演示（统一错误响应）', items: [
        { name: '登录密码错误', method: 'POST', url: '/api/lnn_user_login', err: true,
          desc: '预期返回 code=2「用户名或密码错误」——对照上一组"用户登录"的正确流程', body: '{\n  "username": "zhangwei",\n  "password": "wrongpass123"\n}' },
        { name: '登录参数为空', method: 'POST', url: '/api/lnn_user_login', err: true,
          desc: '预期返回 code=1「用户名不能为空」——服务端参数校验', body: '{\n  "username": "",\n  "password": ""\n}' },
        { name: '注册弱密码', method: 'POST', url: '/api/lnn_user_register', err: true,
          desc: '预期返回 code=1「密码须为 6~20 位且同时包含字母和数字」', body: '{\n  "username": "qaweak01",\n  "password": "123",\n  "nickname": "弱密码测试"\n}' },
        { name: '注册用户名重复', method: 'POST', url: '/api/lnn_user_register', err: true,
          desc: '预期返回 code=2「用户名已被注册」——zhangwei 是已存在的种子用户', body: '{\n  "username": "zhangwei",\n  "password": "abc12345",\n  "nickname": "重复测试"\n}' },
        { name: '数据库密码错误', method: 'POST', url: '/api/lnn_database_connect', err: true,
          desc: '预期返回 code=2 + errCode「ER_ACCESS_DENIED_ERROR」——对照正确流程 root/root', body: '{\n  "username": "root",\n  "password": "wrong-password"\n}' },
        { name: 'AI 聊天空消息', method: 'POST', url: '/api/lnn_ai_chat', err: true,
          desc: '预期返回 code=1「messages 不能为空」', body: '{\n  "messages": []\n}' },
        { name: '城市详情不存在', method: 'GET', url: '/api/lnn_city_detail?city=不存在城市xyz', err: true,
          desc: '预期返回 code=2「城市不存在：不存在城市xyz」——对照正确流程 ?city=大连', body: '' },
        { name: '图像类型非法', method: 'POST', url: '/api/lnn_vision_describe', err: true,
          desc: '预期返回 code=1「请上传 png/jpg/webp/gif 图片」——传了 text/html 类型', body: '{\n  "image": "data:text/html;base64,PGgxPjwvaDE+"\n}' },
        { name: '音频类型非法', method: 'POST', url: '/api/lnn_asr_transcribe', err: true,
          desc: '预期返回 code=1「请上传 wav/mp3/m4a/webm/ogg 音频」——audio 不是 dataURL', body: '{\n  "audio": "not-a-dataurl"\n}' },
        { name: '删除不存在的城市', method: 'DELETE', url: '/api/lnn_admin_city/9999', err: true,
          desc: '预期返回 code=2「城市不存在」（需登录 token）——对照正确流程：先新增再删除', body: '' },
        { name: '未登录访问后台', method: 'GET', url: '/api/lnn_admin_stat', err: true,
          desc: '预期返回 HTTP 401 + code=401「未登录或登录已失效」——已自动取消 token 勾选', body: '', noAuth: true }
    ]}
];

/**
 * 功能：读取登录 token（localStorage / sessionStorage 的 LNN_login）
 */
function LNN_getToken() {
    var LNN_raw = localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login');
    if (!LNN_raw) { return ''; }
    try { var LNN_o = JSON.parse(LNN_raw); return (LNN_o && LNN_o.token) ? LNN_o.token : ''; }
    catch (LNN_e) { return ''; }
}

/**
 * 功能：全局轻提示 toast，2 秒后自动消失
 */
function LNN_toast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2000);
}

/**
 * 功能：渲染左侧接口列表（按分组）
 */
function LNN_renderGroupList() {
    var LNN_html = '';
    LNN_PRESETS.forEach(function (LNN_g, LNN_gi) {
        LNN_html += '<div class="LNN_api_group"><div class="LNN_api_group_t">' + LNN_g.group + '</div>';
        LNN_g.items.forEach(function (LNN_p, LNN_pi) {
            LNN_html += '<button class="LNN_api_item" data-g="' + LNN_gi + '" data-i="' + LNN_pi + '">' +
                '<span class="LNN_api_m LNN_m_' + LNN_p.method + '">' + LNN_p.method + '</span>' + LNN_p.name +
                (LNN_p.err ? '<span class="LNN_err_tag">错</span>' : '') + '</button>';
        });
        LNN_html += '</div>';
    });
    document.getElementById('LNN_apiGroupList').innerHTML = LNN_html;

    document.getElementById('LNN_apiGroupList').addEventListener('click', function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('.LNN_api_item');
        if (!LNN_btn) { return; }
        var LNN_p = LNN_PRESETS[LNN_btn.getAttribute('data-g')].items[LNN_btn.getAttribute('data-i')];
        LNN_loadPreset(LNN_p, LNN_btn);
    });
}

/**
 * 功能：选中接口预设 → 回填方法/URL/参数/说明，切换请求体与上传文件区
 */
function LNN_loadPreset(LNN_p, LNN_btn) {
    document.querySelectorAll('.LNN_api_item').forEach(function (LNN_it) { LNN_it.classList.remove('LNN_api_on'); });
    if (LNN_btn) { LNN_btn.classList.add('LNN_api_on'); }
    LNN_curPreset = LNN_p;
    document.getElementById('LNN_reqMethod').value = LNN_p.method;
    document.getElementById('LNN_reqUrl').value = LNN_API_BASE + LNN_p.url;
    document.getElementById('LNN_reqDesc').textContent = LNN_p.desc;
    document.getElementById('LNN_reqBody').value = LNN_p.body || '';
    document.getElementById('LNN_bodyErr').textContent = '';
    var LNN_hasBody = !LNN_p.files && !!LNN_p.body && (LNN_p.method === 'POST' || LNN_p.method === 'PUT');
    document.getElementById('LNN_bodyWrap').classList.toggle('LNN_hide', !LNN_hasBody);
    document.getElementById('LNN_uploadWrap').classList.toggle('LNN_hide', !LNN_p.files);
    document.getElementById('LNN_authChk').checked = !LNN_p.noAuth;
    document.getElementById('LNN_respMeta').innerHTML = '';
    document.getElementById('LNN_respBody').textContent = '← 点击「发送」查看响应';
}

/**
 * 功能：刷新登录状态显示（token 存在与否）
 */
function LNN_refreshLoginState() {
    var LNN_t = LNN_getToken();
    var LNN_el = document.getElementById('LNN_loginState');
    if (LNN_t) {
        LNN_el.textContent = '✓ 已登录（token: ' + LNN_t.slice(0, 8) + '...）';
        LNN_el.classList.remove('LNN_no_login');
    } else {
        LNN_el.textContent = '✗ 未登录（请先在登录页登录，或用"用户登录"接口返回的 token）';
        LNN_el.classList.add('LNN_no_login');
    }
}

/**
 * 功能：JSON 着色（key/字符串/数字/布尔/null 分色）
 */
function LNN_colorJson(LNN_str) {
    return LNN_str
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/("[^"]*")(\s*:)?/g, function (LNN_m, LNN_s, LNN_c) {
            if (LNN_c) { return '<span class="LNN_j_key">' + LNN_s + '</span>' + LNN_c; }
            return '<span class="LNN_j_str">' + LNN_s + '</span>';
        })
        .replace(/\b(true|false)\b/g, '<span class="LNN_j_bool">$1</span>')
        .replace(/\bnull\b/g, '<span class="LNN_j_null">null</span>')
        .replace(/(:\s*)(-?\d+\.?\d*)/g, '$1<span class="LNN_j_num">$2</span>');
}

/**
 * 功能：发送请求（fetch）：按需携带 Bearer token、解析 JSON body 或 FormData 上传，
 *       响应区展示状态码徽章、耗时与着色 JSON，控制台同步打印（AGENTS 规范）
 */
function LNN_sendRequest() {
    var LNN_method = document.getElementById('LNN_reqMethod').value;
    var LNN_url = document.getElementById('LNN_reqUrl').value.trim();
    var LNN_respBody = document.getElementById('LNN_respBody');
    var LNN_respMeta = document.getElementById('LNN_respMeta');

    if (!LNN_url) { LNN_toast('请先填写请求 URL'); return; }

    var LNN_opts = { method: LNN_method, headers: {} };

    // 携带登录 token（后台管理接口需要）
    if (document.getElementById('LNN_authChk').checked) {
        var LNN_t = LNN_getToken();
        if (LNN_t) { LNN_opts.headers['Authorization'] = 'Bearer ' + LNN_t; }
    }

    // 请求体：文件上传走 FormData，其余解析 JSON
    if (LNN_method === 'POST' || LNN_method === 'PUT') {
        if (LNN_curPreset && LNN_curPreset.files) {
            var LNN_file = document.getElementById('LNN_uploadFile').files[0];
            if (!LNN_file) { LNN_toast('请先选择要上传的文件'); return; }
            LNN_opts.body = new FormData();
            LNN_opts.body.append('file', LNN_file);
        } else {
            var LNN_raw = document.getElementById('LNN_reqBody').value.trim();
            var LNN_errEl = document.getElementById('LNN_bodyErr');
            LNN_errEl.textContent = '';
            if (LNN_raw) {
                try { JSON.parse(LNN_raw); }
                catch (LNN_e) { LNN_errEl.textContent = '✗ JSON 语法错误：' + LNN_e.message; return; }
                LNN_opts.headers['Content-Type'] = 'application/json';
                LNN_opts.body = LNN_raw;
            }
        }
    }

    console.log('[LNN_api] 发送请求：' + LNN_method + ' ' + LNN_url, LNN_opts.body || '');
    LNN_respMeta.innerHTML = '<span>请求中…</span>';
    var LNN_t0 = performance.now();

    fetch(LNN_url, LNN_opts)
        .then(function (LNN_r) {
            var LNN_cost = Math.round(performance.now() - LNN_t0);
            var LNN_badge = '<span class="LNN_status_badge ' + (LNN_r.ok ? 'LNN_status_ok' : 'LNN_status_err') + '">' +
                'HTTP ' + LNN_r.status + '</span>';
            LNN_respMeta.innerHTML = LNN_badge + '<span>耗时 ' + LNN_cost + ' ms</span>';
            return LNN_r.text().then(function (LNN_txt) { return { status: LNN_r.status, text: LNN_txt }; });
        })
        .then(function (LNN_res) {
            console.log('[LNN_api] 响应：', LNN_res.text);
            var LNN_pretty = LNN_res.text;
            try { LNN_pretty = JSON.stringify(JSON.parse(LNN_res.text), null, 2); } catch (LNN_e) { /* 非 JSON 原样显示 */ }
            LNN_respBody.innerHTML = LNN_colorJson(LNN_pretty);
        })
        .catch(function (LNN_e) {
            console.error('[LNN_api] 请求失败：' + LNN_e.message);
            LNN_respMeta.innerHTML = '';
            LNN_respBody.textContent = '✗ 请求失败：' + LNN_e.message + '（请确认后端服务已启动）';
        });
}

/**
 * 功能：页面初始化：渲染接口列表 → 默认选中第一个 → 绑定发送/回车/登录状态
 */
function LNN_initApiPage() {
    // 该脚本也被其他页面挂载引用（历史遗留），非接口测试页直接跳过初始化
    if (!document.getElementById('LNN_apiGroupList')) { return; }
    console.log('[LNN_api] 接口测试页初始化');
    LNN_renderGroupList();
    LNN_refreshLoginState();
    LNN_loadPreset(LNN_PRESETS[0].items[0], document.querySelector('.LNN_api_item'));

    document.getElementById('LNN_reqSend').addEventListener('click', LNN_sendRequest);
    document.getElementById('LNN_reqUrl').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_sendRequest(); }
    });
    window.addEventListener('storage', LNN_refreshLoginState);
}

document.addEventListener('DOMContentLoaded', LNN_initApiPage);
