/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-AI 聊天页脚本（消息渲染、调用 /api/lnn_ai_chat 后端代理、
       历史记录 localStorage 保存与恢复、回车发送、清空会话）
*/

// LNN 系统提示词：让 AI 扮演天气助手
var LNN_SYSTEM_PROMPT = '你是"准点天气"APP 的天气小助手，用简体中文简洁友好地回答，' +
    '重点帮助用户解答天气知识、穿衣建议、出行规划；不聊与天气生活无关的话题时也要礼貌引导回来。';

// LNN 会话历史（含 system，发给后端代理）
var LNN_HISTORY = [];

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

/**
 * 功能：追加一条消息气泡到消息区（role: user / ai），并滚动到底部
 */
function LNN_appendMsg(LNN_role, LNN_text) {
    var LNN_box = document.getElementById('LNN_chatBody');
    var LNN_isUser = LNN_role === 'user';
    var LNN_div = document.createElement('div');
    LNN_div.className = 'LNN_msg ' + (LNN_isUser ? 'LNN_msg_user' : 'LNN_msg_ai');
    LNN_div.innerHTML =
        '<div class="LNN_msg_avatar">' + (LNN_isUser ? '🙂' : '🤖') + '</div>' +
        '<div class="LNN_msg_bubble"></div>';
    LNN_div.querySelector('.LNN_msg_bubble').textContent = LNN_text;
    LNN_box.appendChild(LNN_div);
    LNN_box.scrollTop = LNN_box.scrollHeight;
    return LNN_div;
}

/**
 * 功能：在消息区显示"打字中"三点动画占位，返回该气泡元素供后续替换
 */
function LNN_showTyping() {
    var LNN_box = document.getElementById('LNN_chatBody');
    var LNN_div = document.createElement('div');
    LNN_div.className = 'LNN_msg LNN_msg_ai';
    LNN_div.innerHTML =
        '<div class="LNN_msg_avatar">🤖</div>' +
        '<div class="LNN_msg_bubble"><span class="LNN_typing"><i></i><i></i><i></i></span></div>';
    LNN_box.appendChild(LNN_div);
    LNN_box.scrollTop = LNN_box.scrollHeight;
    return LNN_div;
}

/**
 * 功能：保存会话历史到 localStorage（不含 system 提示词），最多保留 20 条
 */
function LNN_saveHistory() {
    var LNN_arr = LNN_HISTORY.filter(function (LNN_m) { return LNN_m.role !== 'system'; });
    localStorage.setItem('LNN_chatHistory', JSON.stringify(LNN_arr.slice(-20)));
}

/**
 * 功能：从 localStorage 恢复历史会话气泡
 */
function LNN_restoreHistory() {
    try {
        var LNN_arr = JSON.parse(localStorage.getItem('LNN_chatHistory') || '[]');
        LNN_arr.forEach(function (LNN_m) {
            LNN_appendMsg(LNN_m.role === 'user' ? 'user' : 'ai', LNN_m.content);
            LNN_HISTORY.push({ role: LNN_m.role, content: LNN_m.content });
        });
        if (LNN_arr.length > 0) {
            console.log('[LNN_chat] 已恢复历史会话 ' + LNN_arr.length + ' 条');
        }
    } catch (LNN_e) { /* 历史损坏则忽略 */ }
}

/**
 * 功能：发送消息：调用后端代理 POST /api/lnn_ai_chat（硅基流动），
 *       期间显示打字中动画，完成后渲染回复并保存历史
 */
function LNN_sendMsg() {
    var LNN_input = document.getElementById('LNN_chatInput');
    var LNN_text = LNN_input.value.trim();
    if (!LNN_text) { LNN_toast('请输入消息'); return; }

    LNN_appendMsg('user', LNN_text);
    LNN_HISTORY.push({ role: 'user', content: LNN_text });
    LNN_saveHistory();
    LNN_input.value = '';

    var LNN_btn = document.getElementById('LNN_btnSend');
    LNN_btn.classList.add('LNN_sending');
    var LNN_typingEl = LNN_showTyping();

    fetch('http://localhost:8324/api/lnn_ai_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            messages: [{ role: 'system', content: LNN_SYSTEM_PROMPT }].concat(LNN_HISTORY)
        })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_chat] 接口响应：', LNN_r.code, LNN_r.msg);
            if (LNN_r.code === 0) {
                var LNN_reply = LNN_r.data.reply;
                LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = LNN_reply;
                LNN_HISTORY.push({ role: 'assistant', content: LNN_reply });
                LNN_saveHistory();
                document.getElementById('LNN_modelName').textContent = '硅基流动 · ' + (LNN_r.data.model || '在线');
            } else {
                LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = '抱歉，出了点小问题：' + LNN_r.msg;
            }
            document.getElementById('LNN_chatBody').scrollTop = document.getElementById('LNN_chatBody').scrollHeight;
        })
        .catch(function (LNN_e) {
            console.error('[LNN_chat] 请求失败：', LNN_e);
            LNN_typingEl.querySelector('.LNN_msg_bubble').textContent = '网络异常，请确认后端服务已启动';
        })
        .finally(function () {
            LNN_btn.classList.remove('LNN_sending');
            document.getElementById('LNN_chatBody').scrollTop = document.getElementById('LNN_chatBody').scrollHeight;
        });
}

/**
 * 功能：清空会话：清空历史数组、localStorage 与消息区（保留欢迎气泡）
 */
function LNN_clearChat() {
    LNN_HISTORY = [];
    localStorage.removeItem('LNN_chatHistory');
    var LNN_box = document.getElementById('LNN_chatBody');
    var LNN_msgs = LNN_box.querySelectorAll('.LNN_msg');
    for (var LNN_i = 1; LNN_i < LNN_msgs.length; LNN_i++) {
        LNN_box.removeChild(LNN_msgs[LNN_i]);
    }
    LNN_toast('会话已清空');
    console.log('[LNN_chat] 会话已清空');
}

/**
 * 功能：页面初始化入口：恢复历史、绑定返回/清空/发送/回车事件
 */
function LNN_initChatPage() {
    console.log('[LNN_chat] AI 聊天页初始化');
    LNN_restoreHistory();

    document.getElementById('LNN_btnSend').addEventListener('click', LNN_sendMsg);
    document.getElementById('LNN_chatInput').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_sendMsg(); }
    });
    document.getElementById('LNN_btnClear').addEventListener('click', LNN_clearChat);
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });
}

document.addEventListener('DOMContentLoaded', LNN_initChatPage);
