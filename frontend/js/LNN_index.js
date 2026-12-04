/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-首页脚本（数据驱动渲染、选项卡、Canvas 趋势图、本地存储）
*/

// LNN 本地备用模拟数据（接口异常时兜底，正式数据来自 Supabase）
var LNN_MOCK = {
    hourly: [
        { hour_label: '12:00', weather_text: '多云', temp: 9, icon: '⛅', is_now: false },
        { hour_label: '现在', weather_text: '多云', temp: 9, icon: '🌤️', is_now: true },
        { hour_label: '14:00', weather_text: '阴', temp: 9, icon: '☁️', is_now: false },
        { hour_label: '15:00', weather_text: '多云', temp: 9, icon: '⛅', is_now: false },
        { hour_label: '16:00', weather_text: '阴', temp: 8, icon: '☁️', is_now: false },
        { hour_label: '16:32', weather_text: '日落', temp: 8, icon: '🌅', is_now: false }
    ],
    daily: [
        { week_label: '昨天', date_label: '12/03', icon: '☀️', weather: '晴', temp: '-6~8°' },
        { week_label: '今天', date_label: '12/04', icon: '🌤️', weather: '多云转小雨', temp: '0~9°' },
        { week_label: '明天', date_label: '12/05', icon: '🌧️', weather: '中雨转阴', temp: '2~7°' },
        { week_label: '周日', date_label: '12/06', icon: '☁️', weather: '阴转小雪', temp: '0~2°' },
        { week_label: '周一', date_label: '12/07', icon: '🌨️', weather: '小雪转阴', temp: '-3~0°' }
    ]
};

/**
 * 功能：渲染首页逐小时预报横条
 */
function LNN_renderHourly(LNN_list) {
    var LNN_box = document.getElementById('LNN_hourlyScroll');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_item) {
        var LNN_cls = LNN_item.is_now ? ' LNN_hour_now' : '';
        LNN_html += '<div class="LNN_hour_item' + LNN_cls + '">' +
            '<p>' + LNN_item.hour_label + '</p>' +
            '<p class="LNN_hour_desc">' + LNN_item.weather_text + '</p>' +
            '<p class="LNN_hour_ico">' + (LNN_item.icon || '⛅') + '</p>' +
            '<p class="LNN_hour_temp">' + LNN_item.temp + '°</p>' +
            '</div>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：渲染 15 日天气列表行
 */
function LNN_renderDaily(LNN_list) {
    var LNN_box = document.getElementById('LNN_dailyList');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_item) {
        var LNN_labelCls = 'LNN_row_label';
        if (LNN_item.week_label === '昨天') { LNN_labelCls += ' LNN_lb_gray'; }
        if (LNN_item.week_label === '明天' || LNN_item.week_label === '今天') { LNN_labelCls += ' LNN_lb_red'; }
        if (LNN_item.week_label === '今天') { LNN_labelCls = 'LNN_row_label'; }
        var LNN_rowCls = LNN_item.week_label === '今天' ? ' LNN_row_today' : '';
        LNN_html += '<li class="LNN_daily_row' + LNN_rowCls + '">' +
            '<span class="' + LNN_labelCls + '">' + LNN_item.week_label + '</span>' +
            '<span class="LNN_row_date">' + LNN_item.date_label + '</span>' +
            '<span class="LNN_row_wicon">' + (LNN_item.icon || '⛅') + '</span>' +
            '<span class="LNN_row_wtext">' + LNN_item.weather + '</span>' +
            '<span class="LNN_row_temp">' + LNN_item.temp + '</span>' +
            '</li>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：加载逐小时与每日预报（优先 Supabase 接口，失败回退本地模拟数据）
 */
function LNN_loadWeather() {
    var LNN_cityId = localStorage.getItem('LNN_cityId') || '1';
    LNN_apiGet('lnn_hourly_forecast', '?select=*&city_id=eq.' + LNN_cityId + '&order=id.asc')
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                LNN_renderHourly(LNN_res.data);
            } else {
                console.error('[LNN_index] 逐小时接口无数据，使用本地模拟数据');
                LNN_renderHourly(LNN_MOCK.hourly);
            }
        });
    LNN_apiGet('lnn_daily_forecast', '?select=*&city_id=eq.' + LNN_cityId + '&order=forecast_date.asc')
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                var LNN_rows = LNN_res.data.map(function (LNN_d) {
                    var LNN_arr = (LNN_d.forecast_date || '').split('-');
                    return {
                        week_label: LNN_d.week_label,
                        date_label: LNN_arr.length === 3 ? LNN_arr[1] + '/' + LNN_arr[2] : '',
                        icon: LNN_d.icon,
                        weather: LNN_d.day_text + '转' + LNN_d.night_text,
                        temp: LNN_d.temp_low + '~' + LNN_d.temp_high + '°'
                    };
                });
                LNN_renderDaily(LNN_rows);
            } else {
                console.error('[LNN_index] 每日接口无数据，使用本地模拟数据');
                LNN_renderDaily(LNN_MOCK.daily);
            }
        });
}

/**
 * 功能：初始化"趋势/列表"选项卡切换，并在趋势视图用 Canvas 绘制温度曲线
 */
function LNN_initTabs() {
    var LNN_tabs = document.getElementById('LNN_dailyTabs');
    var LNN_list = document.getElementById('LNN_dailyList');
    var LNN_trend = document.getElementById('LNN_trendBox');
    LNN_tabs.addEventListener('click', function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('button');
        if (!LNN_btn) { return; }
        Array.prototype.forEach.call(LNN_tabs.querySelectorAll('button'), function (LNN_b) {
            LNN_b.classList.remove('LNN_tab_active');
        });
        LNN_btn.classList.add('LNN_tab_active');
        var LNN_view = LNN_btn.getAttribute('data-view');
        if (LNN_view === 'trend') {
            LNN_list.style.display = 'none';
            LNN_trend.classList.add('LNN_trend_show');
            LNN_drawTrend();
        } else {
            LNN_trend.classList.remove('LNN_trend_show');
            LNN_list.style.display = '';
        }
    });
}

/**
 * 功能：Canvas 绘制未来 5 天最高/最低温度趋势折线
 */
function LNN_drawTrend() {
    var LNN_cvs = document.getElementById('LNN_trendCanvas');
    var LNN_ctx = LNN_cvs.getContext('2d');
    var LNN_w = LNN_cvs.width, LNN_h = LNN_cvs.height;
    LNN_ctx.clearRect(0, 0, LNN_w, LNN_h);
    var LNN_days = LNN_MOCK.daily;
    var LNN_stepX = LNN_w / (LNN_days.length + 1);
    var LNN_hi = [], LNN_lo = [];
    LNN_days.forEach(function (LNN_d, LNN_i) {
        var LNN_m = LNN_d.temp.match(/(-?\d+)~(-?\d+)°/);
        LNN_hi.push({ x: LNN_stepX * (LNN_i + 1), y: 110 - (Number(LNN_m[2]) + 8) * 5 });
        LNN_lo.push({ x: LNN_stepX * (LNN_i + 1), y: 110 - (Number(LNN_m[1]) + 8) * 5 });
    });
    LNN_line(LNN_hi, '#e64340');
    LNN_line(LNN_lo, '#2f86f6');
    LNN_ctx.fillStyle = '#666';
    LNN_ctx.font = '11px sans-serif';
    LNN_days.forEach(function (LNN_d, LNN_i) {
        LNN_ctx.fillText(LNN_d.week_label, LNN_stepX * (LNN_i + 1) - 12, LNN_h - 4);
    });

    /** 功能：绘制一条折线及数据点 */
    function LNN_line(LNN_pts, LNN_color) {
        LNN_ctx.beginPath();
        LNN_pts.forEach(function (LNN_p, LNN_i) {
            if (LNN_i === 0) { LNN_ctx.moveTo(LNN_p.x, LNN_p.y); }
            else { LNN_ctx.lineTo(LNN_p.x, LNN_p.y); }
        });
        LNN_ctx.strokeStyle = LNN_color;
        LNN_ctx.lineWidth = 2;
        LNN_ctx.stroke();
        LNN_ctx.fillStyle = LNN_color;
        LNN_pts.forEach(function (LNN_p) {
            LNN_ctx.beginPath();
            LNN_ctx.arc(LNN_p.x, LNN_p.y, 3, 0, Math.PI * 2);
            LNN_ctx.fill();
        });
    }
}

/**
 * 功能：初始化刷新按钮（旋转动画 + 重新拉取数据）、本地存储浏览位置
 */
function LNN_initInteractions() {
    var LNN_refresh = document.getElementById('LNN_btnRefresh');
    LNN_refresh.addEventListener('click', function () {
        console.log('[LNN_index] 手动刷新天气数据');
        LNN_loadWeather();
    });

    // 滚动监听：记录阅读位置，下次进入恢复
    var LNN_main = document.getElementById('LNN_mainScroll');
    var LNN_lastTop = localStorage.getItem('LNN_homeScrollTop');
    if (LNN_lastTop) { LNN_main.scrollTop = Number(LNN_lastTop); }
    LNN_main.addEventListener('scroll', function () {
        localStorage.setItem('LNN_homeScrollTop', String(LNN_main.scrollTop));
    });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initIndexPage() {
    console.log('[LNN_index] 准点天气首页初始化');
    LNN_loadWeather();
    LNN_initTabs();
    LNN_initInteractions();
}

document.addEventListener('DOMContentLoaded', LNN_initIndexPage);
