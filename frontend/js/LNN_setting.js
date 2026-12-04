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
 * 功能：初始化"空气污染提醒"开关：切换动画 + 状态存 localStorage + 副标题联动
 */
function LNN_initToggle() {
    var LNN_btn = document.getElementById('LNN_airToggle');
    var LNN_sub = document.getElementById('LNN_switchSub');

    // 恢复上次状态（本地存储）
    var LNN_saved = localStorage.getItem('LNN_airNotify');
    if (LNN_saved === 'off') {
        LNN_btn.classList.remove('LNN_toggle_on');
        LNN_sub.textContent = '天气通知已关闭';
    }

    LNN_btn.addEventListener('click', function () {
        var LNN_on = LNN_btn.classList.toggle('LNN_toggle_on');
        localStorage.setItem('LNN_airNotify', LNN_on ? 'on' : 'off');
        LNN_sub.textContent = LNN_on ? '天气通知已开启' : '天气通知已关闭';
        console.log('[LNN_setting] 空气污染提醒开关：' + (LNN_on ? '开启' : '关闭'));
        LNN_toast(LNN_on ? '空气污染提醒已开启' : '空气污染提醒已关闭');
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
