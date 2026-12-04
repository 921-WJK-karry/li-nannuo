/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-登录页脚本（Canvas 图形验证码、表单校验、登录接口、token 登录态保持）
*/

/**
 * 功能：全局轻提示 toast，2 秒后自动消失
 */
function LNN_toast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () {
        LNN_el.classList.remove('LNN_show');
    }, 2000);
}

// LNN 当前验证码答案（4 位）
var LNN_captchaCode = '';

/**
 * 功能：Canvas 绘制图形验证码（随机 4 位字符 + 干扰线 + 旋转噪点，高级功能2），点击画布可刷新
 */
function LNN_drawCaptcha() {
    var LNN_chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var LNN_code = '';
    for (var LNN_i = 0; LNN_i < 4; LNN_i++) {
        LNN_code += LNN_chars.charAt(Math.floor(Math.random() * LNN_chars.length));
    }
    LNN_captchaCode = LNN_code;

    var LNN_cv = document.getElementById('LNN_captchaCanvas');
    var LNN_ctx = LNN_cv.getContext('2d');
    // 背景
    LNN_ctx.fillStyle = '#eef3fa';
    LNN_ctx.fillRect(0, 0, 110, 44);
    // 干扰线
    for (var LNN_j = 0; LNN_j < 4; LNN_j++) {
        LNN_ctx.strokeStyle = 'rgba(74,144,226,' + (0.25 + Math.random() * 0.25) + ')';
        LNN_ctx.beginPath();
        LNN_ctx.moveTo(Math.random() * 110, Math.random() * 44);
        LNN_ctx.lineTo(Math.random() * 110, Math.random() * 44);
        LNN_ctx.stroke();
    }
    // 字符（随机颜色 + 旋转）
    for (var LNN_k = 0; LNN_k < 4; LNN_k++) {
        LNN_ctx.save();
        LNN_ctx.font = 'bold ' + (20 + Math.floor(Math.random() * 6)) + 'px Arial';
        LNN_ctx.fillStyle = ['#2e7ce6', '#1ba8a0', '#e07a2e', '#8a4fe0'][LNN_k % 4];
        LNN_ctx.translate(14 + LNN_k * 24, 30 + (Math.random() * 6 - 3));
        LNN_ctx.rotate((Math.random() * 30 - 15) * Math.PI / 180);
        LNN_ctx.fillText(LNN_code.charAt(LNN_k), 0, 0);
        LNN_ctx.restore();
    }
    // 噪点
    for (var LNN_n = 0; LNN_n < 30; LNN_n++) {
        LNN_ctx.fillStyle = 'rgba(40,60,90,.25)';
        LNN_ctx.fillRect(Math.random() * 110, Math.random() * 44, 1.5, 1.5);
    }
    console.log('[LNN_login] 验证码已刷新');
}

/**
 * 功能：设置字段错误提示（红框 + 行内文字）
 */
function LNN_setErr(LNN_inputId, LNN_errId, LNN_msg) {
    var LNN_input = document.getElementById(LNN_inputId);
    var LNN_err = document.getElementById(LNN_errId);
    LNN_err.textContent = LNN_msg || '';
    if (LNN_msg) {
        LNN_input.classList.add('LNN_input_err');
    } else {
        LNN_input.classList.remove('LNN_input_err');
    }
}

/**
 * 功能：表单校验（用户名 3~20 位、密码 ≥6 位、验证码 4 位且忽略大小写比对）
 * @returns {boolean} 是否全部通过
 */
function LNN_validateForm() {
    var LNN_ok = true;
    var LNN_user = document.getElementById('LNN_username').value.trim();
    var LNN_pwd = document.getElementById('LNN_password').value;
    var LNN_cap = document.getElementById('LNN_captcha').value.trim();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(LNN_user)) {
        LNN_setErr('LNN_username', 'LNN_errUser', '用户名须为 3~20 位字母/数字/下划线');
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_username', 'LNN_errUser', '');
    }

    if (LNN_pwd.length < 6 || LNN_pwd.length > 20) {
        LNN_setErr('LNN_password', 'LNN_errPwd', '密码长度须为 6~20 位');
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_password', 'LNN_errPwd', '');
    }

    if (LNN_cap.length !== 4) {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '请输入 4 位验证码');
        LNN_ok = false;
    } else if (LNN_cap.toUpperCase() !== LNN_captchaCode) {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '验证码错误，请重新输入');
        LNN_drawCaptcha();   // 错误后自动换一张
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '');
    }
    return LNN_ok;
}

/**
 * 功能：登录提交：调用 POST /api/lnn_user_login，成功后按"记住我"写入
 *       localStorage（7 天）或 sessionStorage 实现 token 登录态保持
 */
function LNN_doLogin() {
    if (!LNN_validateForm()) { return; }
    var LNN_btn = document.getElementById('LNN_btnLogin');
    LNN_btn.classList.add('LNN_loading');
    LNN_btn.textContent = '登录中...';

    fetch('http://localhost:8324/api/lnn_user_login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: document.getElementById('LNN_username').value.trim(),
            password: document.getElementById('LNN_password').value
        })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_login] 接口响应：', LNN_r);
            if (LNN_r.code === 0) {
                var LNN_payload = JSON.stringify({
                    token: LNN_r.data.token,
                    user: LNN_r.data.user,
                    ts: Date.now()
                });
                if (document.getElementById('LNN_remember').checked) {
                    localStorage.setItem('LNN_login', LNN_payload);      // 7 天免登录
                } else {
                    sessionStorage.setItem('LNN_login', LNN_payload);    // 仅本次会话
                }
                LNN_toast('登录成功，欢迎 ' + (LNN_r.data.user.nickname || LNN_r.data.user.username));
                setTimeout(function () { location.href = 'index.html'; }, 900);
            } else {
                LNN_toast(LNN_r.msg);
                LNN_drawCaptcha();
                document.getElementById('LNN_captcha').value = '';
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_login] 登录请求失败：', LNN_e);
            LNN_toast('网络异常，请确认后端服务已启动');
        })
        .finally(function () {
            LNN_btn.classList.remove('LNN_loading');
            LNN_btn.textContent = '登 录';
        });
}

/**
 * 功能：初始化：已有登录态直接跳首页；绑定验证码刷新与登录按钮
 */
function LNN_initLoginPage() {
    console.log('[LNN_login] 登录页初始化');

    // 登录态保持检查：7 天内有效则免登录
    var LNN_saved = localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login');
    if (LNN_saved) {
        try {
            var LNN_info = JSON.parse(LNN_saved);
            if (Date.now() - LNN_info.ts < 7 * 24 * 3600 * 1000) {
                console.log('[LNN_login] 检测到有效登录态（' + LNN_info.user.username + '），免登录跳转');
                LNN_toast('已自动登录：' + LNN_info.user.username);
                setTimeout(function () { location.href = 'index.html'; }, 700);
                return;
            }
            localStorage.removeItem('LNN_login');
        } catch (LNN_e) { /* 数据损坏则清除 */ }
    }

    LNN_drawCaptcha();
    document.getElementById('LNN_captchaCanvas').addEventListener('click', LNN_drawCaptcha);
    document.getElementById('LNN_btnLogin').addEventListener('click', LNN_doLogin);
    document.getElementById('LNN_password').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_doLogin(); }
    });
    document.getElementById('LNN_forgot').addEventListener('click', function (LNN_e) {
        LNN_e.preventDefault();
        LNN_toast('请联系管理员重置密码（课程演示）');
    });
}

document.addEventListener('DOMContentLoaded', LNN_initLoginPage);
