/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-注册页脚本（表单校验、Canvas 验证码、调用注册接口后跳登录页）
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

// LNN 当前验证码答案
var LNN_captchaCode = '';

/**
 * 功能：Canvas 绘制图形验证码（随机 4 位 + 干扰线 + 旋转噪点），点击画布刷新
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
    LNN_ctx.fillStyle = '#eef3fa';
    LNN_ctx.fillRect(0, 0, 110, 44);
    for (var LNN_j = 0; LNN_j < 4; LNN_j++) {
        LNN_ctx.strokeStyle = 'rgba(74,144,226,' + (0.25 + Math.random() * 0.25) + ')';
        LNN_ctx.beginPath();
        LNN_ctx.moveTo(Math.random() * 110, Math.random() * 44);
        LNN_ctx.lineTo(Math.random() * 110, Math.random() * 44);
        LNN_ctx.stroke();
    }
    for (var LNN_k = 0; LNN_k < 4; LNN_k++) {
        LNN_ctx.save();
        LNN_ctx.font = 'bold ' + (20 + Math.floor(Math.random() * 6)) + 'px Arial';
        LNN_ctx.fillStyle = ['#2e7ce6', '#1ba8a0', '#e07a2e', '#8a4fe0'][LNN_k % 4];
        LNN_ctx.translate(14 + LNN_k * 24, 30 + (Math.random() * 6 - 3));
        LNN_ctx.rotate((Math.random() * 30 - 15) * Math.PI / 180);
        LNN_ctx.fillText(LNN_code.charAt(LNN_k), 0, 0);
        LNN_ctx.restore();
    }
    for (var LNN_n = 0; LNN_n < 30; LNN_n++) {
        LNN_ctx.fillStyle = 'rgba(40,60,90,.25)';
        LNN_ctx.fillRect(Math.random() * 110, Math.random() * 44, 1.5, 1.5);
    }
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
 * 功能：注册表单校验（用户名/密码规则与后端一致，两次密码一致，验证码比对）
 * @returns {boolean} 是否全部通过
 */
function LNN_validateForm() {
    var LNN_ok = true;
    var LNN_user = document.getElementById('LNN_username').value.trim();
    var LNN_pwd = document.getElementById('LNN_password').value;
    var LNN_pwd2 = document.getElementById('LNN_password2').value;
    var LNN_cap = document.getElementById('LNN_captcha').value.trim();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(LNN_user)) {
        LNN_setErr('LNN_username', 'LNN_errUser', '用户名须为 3~20 位字母/数字/下划线');
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_username', 'LNN_errUser', '');
    }

    if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,20}$/.test(LNN_pwd)) {
        LNN_setErr('LNN_password', 'LNN_errPwd', '密码须为 6~20 位且同时包含字母和数字');
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_password', 'LNN_errPwd', '');
    }

    if (LNN_pwd2 !== LNN_pwd || !LNN_pwd2) {
        LNN_setErr('LNN_password2', 'LNN_errPwd2', '两次输入的密码不一致');
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_password2', 'LNN_errPwd2', '');
    }

    if (LNN_cap.length !== 4) {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '请输入 4 位验证码');
        LNN_ok = false;
    } else if (LNN_cap.toUpperCase() !== LNN_captchaCode) {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '验证码错误，请重新输入');
        LNN_drawCaptcha();
        LNN_ok = false;
    } else {
        LNN_setErr('LNN_captcha', 'LNN_errCap', '');
    }
    return LNN_ok;
}

/**
 * 功能：注册提交：调用 POST /api/lnn_user_register（bcrypt 加密在服务端完成），
 *       成功后 toast 提示并跳转登录页
 */
function LNN_doRegister() {
    if (!LNN_validateForm()) { return; }
    var LNN_btn = document.getElementById('LNN_btnRegister');
    LNN_btn.classList.add('LNN_loading');
    LNN_btn.textContent = '注册中...';

    fetch('http://localhost:8324/api/lnn_user_register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: document.getElementById('LNN_username').value.trim(),
            password: document.getElementById('LNN_password').value,
            nickname: document.getElementById('LNN_nickname').value.trim() || undefined
        })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_register] 接口响应：', LNN_r);
            if (LNN_r.code === 0) {
                LNN_toast('注册成功，请登录（' + LNN_r.data.username + '）');
                setTimeout(function () { location.href = 'login.html'; }, 900);
            } else {
                LNN_toast(LNN_r.msg);
                LNN_drawCaptcha();
                document.getElementById('LNN_captcha').value = '';
                // 用户名重复时在用户名字段行内提示
                if (LNN_r.msg === '用户名已被注册') {
                    LNN_setErr('LNN_username', 'LNN_errUser', '该用户名已被注册');
                }
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_register] 注册请求失败：', LNN_e);
            LNN_toast('网络异常，请确认后端服务已启动');
        })
        .finally(function () {
            LNN_btn.classList.remove('LNN_loading');
            LNN_btn.textContent = '注 册';
        });
}

/**
 * 功能：初始化：绑定验证码刷新与注册按钮
 */
function LNN_initRegisterPage() {
    console.log('[LNN_register] 注册页初始化');
    LNN_drawCaptcha();
    document.getElementById('LNN_captchaCanvas').addEventListener('click', LNN_drawCaptcha);
    document.getElementById('LNN_btnRegister').addEventListener('click', LNN_doRegister);
    document.getElementById('LNN_password2').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_doRegister(); }
    });
}

document.addEventListener('DOMContentLoaded', LNN_initRegisterPage);
