/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-在线客服页脚本（七牛云 AI 网关代理 /api/lnn_service_chat、
       消息渲染、快捷问题直达、历史 localStorage 保存恢复、回车发送、清空会话）
*/

// LNN 客服角色设定
var LNN_SVC_PROMPT = '你是"准点天气"APP 的在线客服"小准"，用简体中文简洁友好地回答用户关于产品功能、' +
    '天气数据来源（和风天气等公开气象数据）、城市添加、登录注册（密码 bcrypt 加密存储）、问题反馈等咨询；' +
    '回答保持礼貌专业，不清楚的问题建议用户通过"设置-问题反馈"联系人工。';

// LNN 客服会话历史
var LNN_SVC_HISTORY = [];

/**
 * 功能：全局轻提示 toast，2 秒后自动消失
 */
function LNN_svcToast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () {
        LNN_el.classList.remove('LNN_show');
    }, 2000);
}

/**
 * 功能：追加一条消息气泡到消息区（role: user / ai）
 */
function LNN_svcAppendMsg(LNN_role, LNN_text) {
    var LNN_box = document.getElementById('LNN_svcBody');
    var LNN_isUser = LNN_role === 'user';
    var LNN_div = document.createElement('div');
    LNN_div.className = 'LNN_msg ' + (LNN_isUser ? 'LNN_msg_user' : 'LNN_msg_ai');
    LNN_div.innerHTML =
        '<div class="LNN_msg_avatar">' + (LNN_isUser ? '🙂' : '🎧') + '</div>' +
        '<div class="LNN_msg_bubble"></div>';
    LNN_div.querySelector('.LNN_msg_bubble').textContent = LNN_text;
    LNN_box.appendChild(LNN_div);
    LNN_box.scrollTop = LNN_box.scrollHeight;
    return LNN_div;
}

/**
 * 功能：显示"客服输入中"三点动画占位
 */
function LNN_svcTyping() {
    var LNN_box = document.getElementById('LNN_svcBody');
    var LNN_div = document.createElement('div');
    LNN_div.className = 'LNN_msg LNN_msg_ai';
    LNN_div.innerHTML =
        '<div class="LNN_msg_avatar">🎧</div>' +
        '<div class="LNN_msg_bubble"><span class="LNN_typing"><i></i><i></i><i></i></span></div>';
    LNN_box.appendChild(LNN_div);
    LNN_box.scrollTop = LNN_box.scrollHeight;
    return LNN_div;
}

/**
 * 功能：保存客服会话历史到 localStorage（不含 system），最多 20 条
 */
function LNN_svcSave() {
    var LNN_arr = LNN_SVC_HISTORY.filter(function (LNN_m) { return LNN_m.role !== 'system'; });
    localStorage.setItem('LNN_serviceHistory', JSON.stringify(LNN_arr.slice(-20)));
}

/**
 * 功能：从 localStorage 恢复客服历史会话
 */
function LNN_svcRestore() {
    try {
        var LNN_arr = JSON.parse(localStorage.getItem('LNN_serviceHistory') || '[]');
        LNN_arr.forEach(function (LNN_m) {
            LNN_svcAppendMsg(LNN_m.role === 'user' ? 'user' : 'ai', LNN_m.content);
            LNN_SVC_HISTORY.push({ role: LNN_m.role, content: LNN_m.content });
        });
        if (LNN_arr.length > 0) {
            console.log('[LNN_svc] 已恢复客服会话 ' + LNN_arr.length + ' 条');
        }
    } catch (LNN_e) { /* 历史损坏则忽略 */ }
}

/**
 * 功能：发送消息：调用后端代理 POST /api/lnn_service_chat（七牛云 conatus-free），
 *       期间显示输入中动画，完成后渲染回复并保存历史
 */
function LNN_svcSend(LNN_text) {
    var LNN_input = document.getElementById('LNN_svcInput');
    if (typeof LNN_text !== 'string') { LNN_text = LNN_input.value.trim(); }
    if (!LNN_text) { LNN_svcToast('请输入您的问题'); return; }
    if (typeof LNN_text === 'string' && LNN_text === LNN_input.value.trim()) { LNN_input.value = ''; }

    LNN_svcAppendMsg('user', LNN_text);
    LNN_SVC_HISTORY.push({ role: 'user', content: LNN_text });
    LNN_svcSave();

    var LNN_btn = document.getElementById('LNN_svcSend');
    LNN_btn.classList.add('LNN_sending');
    var LNN_typingEl = LNN_svcTyping();
    document.getElementById('LNN_svcStatus').textContent = '客服输入中…';

    fetch('http://localhost:8324/api/lnn_service_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            messages: [{ role: 'system', content: LNN_SVC_PROMPT }].concat(LNN_SVC_HISTORY)
        })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_svc] 接口响应：', LNN_r.code, LNN_r.msg);
            if (LNN_r.code === 0) {
                LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = LNN_r.data.reply;
                LNN_SVC_HISTORY.push({ role: 'assistant', content: LNN_r.data.reply });
                LNN_svcSave();
            } else {
                LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = '抱歉，客服暂时不在：' + LNN_r.msg;
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_svc] 请求失败：', LNN_e);
            LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = '网络异常，请确认后端服务已启动';
        })
        .finally(function () {
            LNN_btn.classList.remove('LNN_sending');
            document.getElementById('LNN_svcStatus').textContent = '人工秒回 · 在线';
            document.getElementById('LNN_svcBody').scrollTop = document.getElementById('LNN_svcBody').scrollHeight;
        });
}

/**
 * 功能：清空客服会话（保留欢迎卡片）
 */
function LNN_svcClear() {
    LNN_SVC_HISTORY = [];
    localStorage.removeItem('LNN_serviceHistory');
    var LNN_box = document.getElementById('LNN_svcBody');
    var LNN_msgs = LNN_box.querySelectorAll('.LNN_msg');
    for (var LNN_i = 0; LNN_i < LNN_msgs.length; LNN_i++) {
        LNN_box.removeChild(LNN_msgs[LNN_i]);
    }
    LNN_svcToast('会话已清空');
    console.log('[LNN_svc] 客服会话已清空');
}

/**
 * 功能：页面初始化：恢复历史、绑定返回/清空/快捷问题/发送/回车事件
 */
function LNN_initServicePage() {
    console.log('[LNN_svc] 在线客服页初始化');
    LNN_svcRestore();

    document.getElementById('LNN_svcSend').addEventListener('click', function () { LNN_svcSend(); });
    document.getElementById('LNN_svcInput').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_svcSend(); }
    });
    document.getElementById('LNN_btnClear').addEventListener('click', LNN_svcClear);
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });

    // 快捷问题 chips：点击直接作为用户消息发送
    var LNN_chips = document.querySelectorAll('.LNN_faq_chip');
    LNN_chips.forEach(function (LNN_chip) {
        LNN_chip.addEventListener('click', function () {
            LNN_svcSend(LNN_chip.getAttribute('data-q'));
        });
    });
}

document.addEventListener('DOMContentLoaded', LNN_initServicePage);
