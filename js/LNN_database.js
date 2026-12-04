/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-数据库连接页脚本（表单校验 + fetch 调用连接接口 + 结果提示）
*/

var LNN_CONNECT_API = 'http://localhost:8324/api/lnn_database_connect';

/**
 * 功能：前端表单校验，返回错误信息（空字符串表示通过）
 */
function LNN_validateForm(LNN_username, LNN_password) {
    if (!LNN_username.trim()) { return '用户名不能为空'; }
    if (!LNN_password) { return '密码不能为空'; }
    return '';
}

/**
 * 功能：展示连接结果（成功绿色 / 失败红色），并输出到控制台
 */
function LNN_showResult(LNN_ok, LNN_title, LNN_detail) {
    var LNN_box = document.getElementById('LNN_result');
    var LNN_titleEl = document.getElementById('LNN_resultTitle');
    var LNN_detailEl = document.getElementById('LNN_resultDetail');
    LNN_box.hidden = false;
    LNN_box.classList.remove('LNN_result_ok', 'LNN_result_fail');
    LNN_box.classList.add(LNN_ok ? 'LNN_result_ok' : 'LNN_result_fail');
    LNN_titleEl.textContent = LNN_title;
    LNN_detailEl.textContent = LNN_detail;
    if (LNN_ok) {
        console.log('[LNN_database] 连接成功：', LNN_detail);
    } else {
        console.error('[LNN_database] 连接失败：', LNN_detail);
    }
}

/**
 * 功能：提交连接请求，处理后端统一 JSON 响应 {code,msg,data}
 */
function LNN_connectDatabase(LNN_username, LNN_password) {
    var LNN_btn = document.getElementById('LNN_btnConnect');
    LNN_btn.classList.add('LNN_btn_loading');
    LNN_btn.textContent = '连接中…';

    fetch(LNN_CONNECT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: LNN_username, password: LNN_password })
    })
    .then(function (LNN_res) { return LNN_res.json(); })
    .then(function (LNN_res) {
        if (LNN_res.code === 0) {
            var LNN_d = LNN_res.data;
            LNN_showResult(true, '✅ ' + LNN_res.msg,
                '主机：' + LNN_d.host + '　用户：' + LNN_d.user + '　MySQL 版本：' + LNN_d.version);
            localStorage.setItem('LNN_dbUser', LNN_username);   // 本地存储记录最近一次成功账号
        } else {
            LNN_showResult(false, '❌ ' + LNN_res.msg,
                LNN_res.data ? ('错误代码：' + (LNN_res.data.errCode || '-')) : '');
        }
    })
    .catch(function (LNN_err) {
        console.error('[LNN_database] 请求异常：', LNN_err);
        LNN_showResult(false, '❌ 无法连接后端服务',
            '请确认后端已启动：cd backend && npm start（端口 8324）');
    })
    .finally(function () {
        LNN_btn.classList.remove('LNN_btn_loading');
        LNN_btn.textContent = '连 接 数 据 库';
    });
}

/**
 * 功能：页面初始化：表单提交拦截 + 校验 + 发起连接
 */
function LNN_initDatabasePage() {
    console.log('[LNN_database] 数据库连接页初始化');

    // 回显最近一次成功连接的用户名
    var LNN_lastUser = localStorage.getItem('LNN_dbUser');
    if (LNN_lastUser) { document.getElementById('LNN_username').value = LNN_lastUser; }

    document.getElementById('LNN_dbForm').addEventListener('submit', function (LNN_e) {
        LNN_e.preventDefault();
        var LNN_username = document.getElementById('LNN_username').value;
        var LNN_password = document.getElementById('LNN_password').value;
        var LNN_err = LNN_validateForm(LNN_username, LNN_password);
        var LNN_errEl = document.getElementById('LNN_formError');
        if (LNN_err) {
            LNN_errEl.textContent = LNN_err;
            console.error('[LNN_database] 表单校验未通过：' + LNN_err);
            return;
        }
        LNN_errEl.textContent = '';
        LNN_connectDatabase(LNN_username, LNN_password);
    });
}

document.addEventListener('DOMContentLoaded', LNN_initDatabasePage);
