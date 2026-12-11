/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 功能：准点天气-添加桌面小组件脚本（选项卡切换、接口渲染小组件卡片、动态时钟、立即添加模拟）
*/

// 天气文本 → emoji 图标映射（原生字符，不依赖图片/第三方库）
var LNN_WX_ICON = {
    '晴': '☀️', '晴转多云': '🌤️', '多云': '⛅', '多云转晴': '🌤️', '多云转小雨': '🌦️',
    '阴': '☁️', '阴转小雪': '🌥️', '小雨': '🌧️', '中雨': '🌧️', '大雨': '⛈️',
    '小雪': '🌨️', '雨夹雪': '🌨️', '雷阵雨': '⛈️', '雾': '🌫️', '霾': '🌫️'
};

// 兜底模拟数据（接口失败时使用，与数据库种子一致）
var LNN_WIDGET_MOCK = [
    { name: '半透明4x2', style: 'semi', size: '4x2', usage: '1889.58', city: '乌鲁木齐', dateText: '8月24日', week: '周六', lunar: '七月廿一', weather: '多云转晴', temp: '20~26°',
      forecasts: [ { day: '明天', icon: '🌧️', temp: '26~29°' }, { day: '周一', icon: '☀️', temp: '26~32°' }, { day: '周二', icon: '🌧️', temp: '27~34°' } ] },
    { name: '半透明4x1', style: 'semi', size: '4x1', usage: '309.34', city: '乌鲁木齐', dateText: '8月24日', week: '周六', lunar: '七月廿一', weather: '多云转晴', temp: '20~26°', forecasts: [] },
    { name: '半透明4x2Pro', style: 'semi', size: '4x2', usage: '625.94', city: '乌鲁木齐', dateText: '8月24日', week: '周六', lunar: '七月廿一', weather: '多云转晴', temp: '20~26°', forecasts: [] },
    { name: '水墨4x2', style: 'ink', size: '4x2', usage: '452.10', city: '杭州', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '小雨', temp: '8~12°',
      forecasts: [ { day: '明天', icon: '☁️', temp: '7~11°' }, { day: '周六', icon: '🌤️', temp: '6~12°' }, { day: '周日', icon: '☀️', temp: '5~13°' } ] },
    { name: '水墨4x1', style: 'ink', size: '4x1', usage: '158.77', city: '成都', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '阴', temp: '10~14°', forecasts: [] },
    { name: '湖畔4x2', style: 'lake', size: '4x2', usage: '287.45', city: '上海', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '多云', temp: '6~13°',
      forecasts: [ { day: '明天', icon: '🌤️', temp: '5~12°' }, { day: '周六', icon: '☀️', temp: '4~11°' }, { day: '周日', icon: '⛅', temp: '5~12°' } ] },
    { name: '湖畔4x1', style: 'lake', size: '4x1', usage: '74.32', city: '广州', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '晴', temp: '15~24°', forecasts: [] },
    { name: '草地4x2', style: 'grass', size: '4x2', usage: '203.66', city: '西安', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '晴转多云', temp: '0~9°',
      forecasts: [ { day: '明天', icon: '⛅', temp: '-1~8°' }, { day: '周六', icon: '☁️', temp: '-2~6°' }, { day: '周日', icon: '🌤️', temp: '-1~7°' } ] },
    { name: '草地4x1', style: 'grass', size: '4x1', usage: '51.08', city: '沈阳', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '小雪', temp: '-10~-2°', forecasts: [] },
    { name: '半透明4x2青春版', style: 'semi', size: '4x2', usage: '96.21', city: '北京', dateText: '12月11日', week: '周五', lunar: '冬月廿二', weather: '晴', temp: '-3~4°',
      forecasts: [ { day: '明天', icon: '☀️', temp: '-4~3°' }, { day: '周六', icon: '🌤️', temp: '-3~5°' }, { day: '周二', icon: '⛅', temp: '-2~6°' } ] }
];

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
 * 功能：动态时钟：返回当前时间 HH:MM 与 上午/下午 标记（小组件预览实时显示）
 */
function LNN_nowClock() {
    var LNN_d = new Date();
    var LNN_h = LNN_d.getHours();
    var LNN_m = LNN_d.getMinutes();
    var LNN_pad = LNN_m < 10 ? '0' + LNN_m : '' + LNN_m;
    return { time: LNN_h + ':' + LNN_pad, ampm: LNN_h < 12 ? '上午' : '下午' };
}

/**
 * 功能：天气文本转 emoji 图标（未知文本回退多云）
 */
function LNN_wxIcon(LNN_text) {
    return LNN_WX_ICON[LNN_text] || '⛅';
}

/**
 * 功能：渲染 4x2 小组件预览（时钟 + 天气 + 日期农历 + 城市 + 可选 3 日预报条）
 */
function LNN_preview4x2(LNN_w) {
    var LNN_c = LNN_nowClock();
    var LNN_html =
        '<div class="LNN_wg_refresh">更新 <span>🔄</span></div>' +
        '<div class="LNN_wg_clockrow">' +
            '<div class="LNN_wg_clock">' + LNN_c.time + '</div>' +
            '<div class="LNN_wg_ampm">' + LNN_c.ampm + '</div>' +
            '<div class="LNN_wg_right">' +
                '<span class="LNN_wg_icon">' + LNN_wxIcon(LNN_w.weather) + '</span>' +
                '<span class="LNN_wg_desc">' + LNN_w.weather + '</span>' +
                '<span class="LNN_wg_temp">' + LNN_w.temp + '</span>' +
                '<button class="LNN_wg_speaker" data-spk="1" aria-label="语音播报">🔊</button>' +
            '</div>' +
        '</div>' +
        '<div class="LNN_wg_daterow">' + LNN_w.dateText + '&nbsp;' + LNN_w.week + '&nbsp;' + LNN_w.lunar + '</div>' +
        '<div class="LNN_wg_city">📍' + LNN_w.city + '</div>';
    if (LNN_w.forecasts && LNN_w.forecasts.length) {
        LNN_html += '<div class="LNN_wg_forecast">';
        LNN_w.forecasts.forEach(function (LNN_f) {
            LNN_html += '<div class="LNN_wg_fc"><span class="LNN_fc_icon">' + LNN_f.icon + '</span>' +
                '<span class="LNN_fc_day">' + LNN_f.day + '</span>' +
                '<span class="LNN_fc_temp">' + LNN_f.temp + '</span></div>';
        });
        LNN_html += '</div>';
    }
    return LNN_html;
}

/**
 * 功能：渲染 4x1 小组件预览（单行横向：日期城市 + 时钟 + 天气 + 播报）
 */
function LNN_preview4x1(LNN_w) {
    var LNN_c = LNN_nowClock();
    return '' +
        '<div class="LNN_wg_meta">📍' + LNN_w.city + '&nbsp;&nbsp;' + LNN_w.dateText + '&nbsp;' + LNN_w.week + '&nbsp;' + LNN_w.lunar +
            '<span class="LNN_wg_refresh_inline">🔄</span></div>' +
        '<div class="LNN_wg_row1x">' +
            '<div class="LNN_wg_clock">' + LNN_c.time + '</div>' +
            '<div class="LNN_wg_ampm">' + LNN_c.ampm + '</div>' +
            '<span class="LNN_wg_icon">' + LNN_wxIcon(LNN_w.weather) + '</span>' +
            '<div class="LNN_wg_info">' + LNN_w.weather + '<br>' + LNN_w.temp + '</div>' +
            '<button class="LNN_wg_speaker" data-spk="1" aria-label="语音播报">🔊</button>' +
        '</div>';
}

/**
 * 功能：渲染整个卡片列表（按当前选项卡数据：预览区 + 名称 + 使用人数 + 立即添加按钮）
 */
function LNN_renderWidgets(LNN_list) {
    var LNN_box = document.getElementById('LNN_wgList');
    if (!LNN_list || !LNN_list.length) {
        LNN_box.innerHTML = '<p class="LNN_wg_empty">该风格下暂无小组件</p>';
        return;
    }
    var LNN_html = '';
    LNN_list.forEach(function (LNN_w, LNN_i) {
        var LNN_styleCls = 'LNN_sty_' + LNN_w.style;
        var LNN_sizeCls = LNN_w.size === '4x1' ? 'LNN_size_4x1' : '';
        var LNN_body = LNN_w.size === '4x1' ? LNN_preview4x1(LNN_w) : LNN_preview4x2(LNN_w);
        LNN_html += '<section class="LNN_wg_card" style="animation-delay:' + (LNN_i * 0.06) + 's">' +
            '<div class="LNN_wg_preview ' + LNN_styleCls + ' ' + LNN_sizeCls + '" data-name="' + LNN_w.name + '">' + LNN_body + '</div>' +
            '<div class="LNN_wg_info_bar">' +
                '<div><p class="LNN_wg_name">' + LNN_w.name + '</p>' +
                '<p class="LNN_wg_usage">' + LNN_w.usage + '万人使用</p></div>' +
                '<button class="LNN_wg_add" data-name="' + LNN_w.name + '">立即添加</button>' +
            '</div>' +
        '</section>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：按选项卡类型请求小组件接口（成功渲染接口数据，失败回退本地模拟数据并按类型过滤）
 */
function LNN_loadWidgets(LNN_type) {
    fetch('/api/lnn_widget?type=' + LNN_type)
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_j) {
            console.log('[LNN_widget] 接口响应（' + LNN_type + '）：', LNN_j);
            if (LNN_j.code === 0 && Array.isArray(LNN_j.data) && LNN_j.data.length) {
                LNN_renderWidgets(LNN_j.data);
            } else {
                console.warn('[LNN_widget] 接口无数据，回退本地模拟：' + LNN_j.msg);
                LNN_renderWidgets(LNN_filterMock(LNN_type));
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_widget] 接口请求失败，回退本地模拟：', LNN_e);
            LNN_renderWidgets(LNN_filterMock(LNN_type));
        });
}

/**
 * 功能：本地兜底过滤：hot 返回全部按使用人数降序，其余按风格过滤
 */
function LNN_filterMock(LNN_type) {
    if (LNN_type === 'hot') {
        return LNN_WIDGET_MOCK.slice().sort(function (LNN_a, LNN_b) {
            return parseFloat(LNN_b.usage) - parseFloat(LNN_a.usage);
        });
    }
    return LNN_WIDGET_MOCK.filter(function (LNN_w) { return LNN_w.style === LNN_type; });
}

/**
 * 功能：初始化选项卡切换（点击换色 + 重新加载对应风格数据）
 */
function LNN_initTabs() {
    var LNN_tabs = document.getElementById('LNN_wgTabs');
    LNN_tabs.addEventListener('click', function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('.LNN_wg_tab');
        if (!LNN_btn) { return; }
        var LNN_type = LNN_btn.getAttribute('data-type');
        document.querySelectorAll('.LNN_wg_tab').forEach(function (LNN_t) {
            LNN_t.classList.remove('LNN_wg_tab_on');
        });
        LNN_btn.classList.add('LNN_wg_tab_on');
        console.log('[LNN_widget] 切换选项卡：' + LNN_type);
        LNN_loadWidgets(LNN_type);
    });
}

/**
 * 功能：初始化卡片列表事件委托：立即添加（按钮变已添加 + toast）、语音播报按钮提示
 */
function LNN_initListEvents() {
    var LNN_box = document.getElementById('LNN_wgList');
    LNN_box.addEventListener('click', function (LNN_e) {
        var LNN_spk = LNN_e.target.closest('.LNN_wg_speaker');
        if (LNN_spk) {
            LNN_toast('语音播报已开启');
            console.log('[LNN_widget] 点击语音播报');
            return;
        }
        var LNN_add = LNN_e.target.closest('.LNN_wg_add');
        if (LNN_add) {
            var LNN_name = LNN_add.getAttribute('data-name');
            var LNN_added = LNN_add.classList.toggle('LNN_added');
            LNN_add.textContent = LNN_added ? '已添加' : '立即添加';
            LNN_toast(LNN_added ? '已将「' + LNN_name + '」添加到桌面（模拟）' : '已移除「' + LNN_name + '」');
            console.log('[LNN_widget] 添加状态：' + LNN_name + ' = ' + LNN_added);
        }
    });
}

/**
 * 功能：初始化返回按钮与「如何添加」提示
 */
function LNN_initNav() {
    document.getElementById('LNN_wgBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });
    document.getElementById('LNN_wgHow').addEventListener('click', function () {
        LNN_toast('长按桌面空白处 → 选择小组件 → 找到准点天气即可添加');
        console.log('[LNN_widget] 查看如何添加小组件');
    });
}

/**
 * 功能：页面初始化入口：绑定事件 + 加载默认「热门」选项卡 + 时钟每分钟刷新
 */
function LNN_initWidgetPage() {
    console.log('[LNN_widget] 添加桌面小组件页初始化');
    LNN_initNav();
    LNN_initTabs();
    LNN_initListEvents();
    LNN_loadWidgets('hot');
    setInterval(function () {
        var LNN_clocks = document.querySelectorAll('.LNN_wg_clock');
        var LNN_c = LNN_nowClock();
        LNN_clocks.forEach(function (LNN_el) {
            LNN_el.textContent = LNN_c.time;
        });
        document.querySelectorAll('.LNN_wg_ampm').forEach(function (LNN_el) {
            LNN_el.textContent = LNN_c.ampm;
        });
    }, 30000);
}

document.addEventListener('DOMContentLoaded', LNN_initWidgetPage);
