/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-设置页脚本（开关切换+本地存储、功能入口点击反馈）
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

/**
 * 功能：获取设置归属用户名（已登录取 LNN_login 里的账号，否则 guest）
 */
function LNN_settingUser() {
    try {
        var LNN_login = JSON.parse(localStorage.getItem('LNN_login') || 'null');
        if (LNN_login && LNN_login.user && LNN_login.user.username) { return LNN_login.user.username; }
    } catch (LNN_e) { /* 忽略解析失败 */ }
    return 'guest';
}

/**
 * 功能：初始化"空气污染提醒"开关：状态优先从数据库读取（跨设备保持），切换时写回数据库并同步 localStorage
 */
function LNN_initToggle() {
    var LNN_btn = document.getElementById('LNN_airToggle');
    var LNN_sub = document.getElementById('LNN_switchSub');
    var LNN_user = LNN_settingUser();

    function LNN_apply(LNN_on) {
        LNN_btn.classList.toggle('LNN_toggle_on', LNN_on);
        LNN_sub.textContent = LNN_on ? '天气通知已开启' : '天气通知已关闭';
    }

    // 优先读数据库设置，失败回退本地存储
    fetch('/api/lnn_setting?user=' + encodeURIComponent(LNN_user))
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data) {
                var LNN_on = !!LNN_res.data.LNN_air_notify;
                LNN_apply(LNN_on);
                localStorage.setItem('LNN_airNotify', LNN_on ? 'on' : 'off');
                console.log('[LNN_setting] 设置来自数据库：空气污染提醒 ' + (LNN_on ? '开启' : '关闭'));
            } else {
                console.log('[LNN_setting] 设置接口无数据，使用本地存储');
                LNN_apply(localStorage.getItem('LNN_airNotify') !== 'off');
            }
        })
        .catch(function () {
            console.log('[LNN_setting] 设置接口请求失败，使用本地存储');
            LNN_apply(localStorage.getItem('LNN_airNotify') !== 'off');
        });

    LNN_btn.addEventListener('click', function () {
        var LNN_on = LNN_btn.classList.toggle('LNN_toggle_on');
        localStorage.setItem('LNN_airNotify', LNN_on ? 'on' : 'off');
        LNN_apply(LNN_on);
        console.log('[LNN_setting] 空气污染提醒开关：' + (LNN_on ? '开启' : '关闭') + '，写入数据库');
        LNN_toast(LNN_on ? '空气污染提醒已开启' : '空气污染提醒已关闭');
        // 开关状态入库（POST /api/lnn_setting）
        fetch('/api/lnn_setting', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: LNN_user, airNotify: LNN_on })
        }).then(function (LNN_r) { return LNN_r.json(); })
          .then(function (LNN_res) { console.log('[LNN_setting] 数据库保存结果：' + LNN_res.msg); })
          .catch(function (LNN_e) { console.error('[LNN_setting] 数据库保存失败：' + LNN_e.message); });
    });
}

/**
 * 功能：初始化功能入口与设置行点击反馈（toast + 控制台输出）
 */
function LNN_initRows() {
    document.getElementById('LNN_funcGrid').addEventListener('click', function (LNN_e) {
        var LNN_item = LNN_e.target.closest('.LNN_func_item');
        if (!LNN_item) { return; }
        var LNN_name = LNN_item.getAttribute('data-name');
        console.log('[LNN_setting] 打开功能：' + LNN_name);
        // 允许真实跳转的入口（添加城市/实时天气/紫外线/40日天气）不拦截
        var LNN_href = LNN_item.getAttribute('href');
        if (LNN_href === 'setting.html') {
            LNN_e.preventDefault();
            LNN_toast(LNN_name + ' 页面开发中');
        }
    });

    document.querySelectorAll('.LNN_set_card .LNN_set_row').forEach(function (LNN_row) {
        LNN_row.addEventListener('click', function (LNN_e) {
            var LNN_name = LNN_row.getAttribute('data-name');
            if (!LNN_name) { return; }
            var LNN_href = LNN_row.getAttribute('href');
            if (LNN_href === 'setting.html') {
                LNN_e.preventDefault();
                LNN_toast(LNN_name + ' 设置页开发中');
            }
            console.log('[LNN_setting] 点击设置项：' + LNN_name);
        });
    });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initSettingPage() {
    console.log('[LNN_setting] 设置页初始化');
    LNN_initToggle();
    LNN_initRows();
}

document.addEventListener('DOMContentLoaded', LNN_initSettingPage);
