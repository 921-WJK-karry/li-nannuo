/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-06 | 大模型：GLM-5.3-Flash
 功能：准点天气-数据监控大屏脚本（token 鉴权拦截、实时时钟、KPI 数字滚动动画、
       AQI Top10 条形图/平均AQI 仪表盘/天气分布环形图/区域玫瑰图、最新用户动态、30 秒自动刷新）
*/

var LNN_DS_REFRESH = 30;          // 自动刷新间隔（秒）
var LNN_dsCountdown = LNN_DS_REFRESH;
var LNN_dsCharts = {};            // echarts 实例缓存
var LNN_dsTimerClock = null;
var LNN_dsTimerTick = null;

// LNN 天气图标编码 → 中文名映射（weatherDist 接口返回的是 icon 编码）
var LNN_ICON_TEXT = {
    sun: '晴', cloudy: '多云', cloud: '阴', overcast: '阴', rain: '小雨', heavyrain: '大雨',
    snow: '小雪', heavysnow: '大雪', thunder: '雷阵雨', fog: '雾', haze: '霾', wind: '大风'
};

/**
 * 功能：读取登录 token（localStorage / sessionStorage 的 LNN_login）
 */
function LNN_dsGetToken() {
    var LNN_raw = localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login');
    if (!LNN_raw) { return ''; }
    try { var LNN_o = JSON.parse(LNN_raw); return (LNN_o && LNN_o.token) ? LNN_o.token : ''; }
    catch (LNN_e) { return ''; }
}

/**
 * 功能：大屏轻提示 toast，2.4 秒后自动消失
 */
function LNN_dsToast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_dsToast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2400);
}

/**
 * 功能：更新顶部实时时钟（年-月-日 时:分:秒 星期）
 */
function LNN_dsTickClock() {
    var LNN_d = new Date();
    var LNN_pad = function (LNN_n) { return LNN_n < 10 ? '0' + LNN_n : '' + LNN_n; };
    var LNN_weeks = ['日', '一', '二', '三', '四', '五', '六'];
    document.getElementById('LNN_dsClock').textContent =
        LNN_d.getFullYear() + '-' + LNN_pad(LNN_d.getMonth() + 1) + '-' + LNN_pad(LNN_d.getDate()) +
        ' ' + LNN_pad(LNN_d.getHours()) + ':' + LNN_pad(LNN_d.getMinutes()) + ':' + LNN_pad(LNN_d.getSeconds()) +
        ' 星期' + LNN_weeks[LNN_d.getDay()];
}

/**
 * 功能：KPI 数字滚动动画：从当前值平滑增长到目标值（ease-out）
 */
function LNN_dsCountUp(LNN_id, LNN_target) {
    var LNN_el = document.getElementById(LNN_id);
    var LNN_from = parseInt(LNN_el.textContent, 10) || 0;
    var LNN_t0 = performance.now();
    var LNN_dur = 900;
    (function LNN_step(LNN_now) {
        var LNN_p = Math.min(1, (LNN_now - LNN_t0) / LNN_dur);
        var LNN_eased = 1 - Math.pow(1 - LNN_p, 3);
        LNN_el.textContent = Math.round(LNN_from + (LNN_target - LNN_from) * LNN_eased);
        if (LNN_p < 1) { requestAnimationFrame(LNN_step); }
    })(performance.now());
}

/**
 * 功能：渲染 AQI Top10 横向条形图（按 AQI 从高到低，颜色随数值由绿到红渐变）
 */
function LNN_dsRenderAqi(LNN_data) {
    var LNN_charts = LNN_dsCharts;
    LNN_charts.aqi = LNN_charts.aqi || echarts.init(document.getElementById('LNN_dsChartAqi'));
    var LNN_sorted = LNN_data.slice().reverse();      // 横向条形图从下往上展示
    LNN_charts.aqi.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: 64, right: 40, top: 16, bottom: 26 },
        xAxis: { type: 'value', axisLine: { show: false }, splitLine: { lineStyle: { color: 'rgba(90,160,255,.12)' } }, axisLabel: { color: '#7a92b5' } },
        yAxis: { type: 'category', data: LNN_sorted.map(function (LNN_x) { return LNN_x.name; }), axisLabel: { color: '#cfe0f5', fontSize: 12 } },
        series: [{
            type: 'bar', barWidth: 14,
            data: LNN_sorted.map(function (LNN_x) {
                var LNN_c = LNN_x.aqi >= 150 ? '#e0342c' : LNN_x.aqi >= 100 ? '#e67e22' : LNN_x.aqi >= 60 ? '#f2c94c' : '#2ecc71';
                return { value: LNN_x.aqi, itemStyle: { borderRadius: 7, color: LNN_c } };
            }),
            label: { show: true, position: 'right', color: '#9fc6f2', fontSize: 11 }
        }]
    });
}

/**
 * 功能：渲染平均 AQI 仪表盘（指针指向平均值，按优良/轻度/中度区间着色）
 */
function LNN_dsRenderGauge(LNN_avg) {
    var LNN_charts = LNN_dsCharts;
    LNN_charts.gauge = LNN_charts.gauge || echarts.init(document.getElementById('LNN_dsChartGauge'));
    LNN_charts.gauge.setOption({
        series: [{
            type: 'gauge', min: 0, max: 200, splitNumber: 5, radius: '92%', center: ['50%', '58%'],
            axisLine: { lineStyle: { width: 14, color: [[0.25, '#2ecc71'], [0.5, '#f2c94c'], [0.75, '#e67e22'], [1, '#e0342c']] } },
            pointer: { width: 4, itemStyle: { color: '#e8f4ff' } },
            axisTick: { distance: -14, lineStyle: { color: '#0a1630', width: 1 } },
            splitLine: { distance: -14, length: 14, lineStyle: { color: '#0a1630', width: 2 } },
            axisLabel: { color: '#7a92b5', distance: 20, fontSize: 10 },
            detail: { valueAnimation: true, formatter: '{value}', color: '#6fb4ff', fontSize: 30, offsetCenter: [0, '34%'] },
            title: { offsetCenter: [0, '62%'], color: '#8fa9cc', fontSize: 12 },
            data: [{ value: LNN_avg, name: '平均 AQI' }]
        }]
    });
}

/**
 * 功能：渲染环形图/玫瑰图（天气类型分布 → 环形图；区域分布 → 南丁格尔玫瑰图）
 */
function LNN_dsRenderPie(LNN_id, LNN_data, LNN_isRose) {
    var LNN_charts = LNN_dsCharts;
    var LNN_key = LNN_isRose ? 'region' : 'weather';
    LNN_charts[LNN_key] = LNN_charts[LNN_key] || echarts.init(document.getElementById(LNN_id));
    var LNN_rows = LNN_data.map(function (LNN_x) {
        return { name: LNN_ICON_TEXT[LNN_x.name] || LNN_x.name, value: LNN_x.value };
    });
    LNN_charts[LNN_key].setOption({
        tooltip: { trigger: 'item', formatter: '{b}：{c} 城（{d}%）' },
        legend: { bottom: 4, itemWidth: 12, itemHeight: 8, textStyle: { color: '#8fa9cc', fontSize: 11 } },
        color: ['#6fb4ff', '#58d68d', '#f2c94c', '#e67e22', '#e0342c', '#af7bea', '#45c5d6', '#ff8fb1'],
        series: [{
            type: 'pie', roseType: LNN_isRose ? 'area' : false,
            radius: LNN_isRose ? ['18%', '68%'] : ['42%', '66%'],
            center: ['50%', '44%'],
            label: { color: '#cfe0f5', fontSize: 11, formatter: '{b} {c}' },
            itemStyle: { borderColor: 'rgba(10,22,48,.9)', borderWidth: 2 },
            data: LNN_rows
        }]
    });
}

/**
 * 功能：渲染最新注册用户动态列表（头像首字 + 用户名 + 昵称 + 注册时间）
 */
function LNN_dsRenderUsers(LNN_users) {
    var LNN_html = LNN_users.map(function (LNN_u, LNN_i) {
        var LNN_t = (LNN_u.LNN_created_at || '').replace('T', ' ').slice(0, 16);
        var LNN_head = (LNN_u.LNN_nickname || LNN_u.LNN_username || '?').slice(0, 1);
        return '<li style="animation-delay:' + (LNN_i * 0.08) + 's">' +
            '<span class="LNN_u_avatar">' + LNN_head + '</span>' +
            '<span class="LNN_u_name">' + LNN_u.LNN_username + '</span>' +
            '<span>' + (LNN_u.LNN_nickname || '-') + '</span>' +
            '<span class="LNN_u_time">' + LNN_t + '</span></li>';
    }).join('');
    document.getElementById('LNN_dsUserList').innerHTML = LNN_html;
}

/**
 * 功能：拉取统计接口并刷新全部图表/KPI/用户列表（带 token，401 时跳转登录页）
 */
function LNN_dsLoad() {
    fetch('http://localhost:8324/api/lnn_admin_stat', { headers: { 'Authorization': 'Bearer ' + LNN_dsGetToken() } })
        .then(function (LNN_r) {
            if (LNN_r.status === 401) { location.href = 'login.html'; throw new Error('未登录'); }
            return LNN_r.json();
        })
        .then(function (LNN_res) {
            console.log('[LNN_dashboard] 统计数据：', LNN_res);
            if (LNN_res.code !== 0) { throw new Error(LNN_res.msg); }
            var LNN_d = LNN_res.data;
            LNN_dsCountUp('LNN_kpiCity', LNN_d.counts.city);
            LNN_dsCountUp('LNN_kpiUser', LNN_d.counts.user);
            LNN_dsCountUp('LNN_kpiFav', LNN_d.counts.favorite);
            var LNN_aqiArr = LNN_d.aqiTop.map(function (LNN_x) { return LNN_x.aqi; });
            var LNN_avg = LNN_aqiArr.length ? Math.round(LNN_aqiArr.reduce(function (LNN_a, LNN_b) { return LNN_a + LNN_b; }, 0) / LNN_aqiArr.length) : 0;
            LNN_dsCountUp('LNN_kpiAqi', LNN_avg);
            LNN_dsRenderAqi(LNN_d.aqiTop);
            LNN_dsRenderGauge(LNN_avg);
            LNN_dsRenderPie('LNN_dsChartWeather', LNN_d.weatherDist, false);
            LNN_dsRenderPie('LNN_dsChartRegion', LNN_d.regionDist, true);
            LNN_dsRenderUsers(LNN_d.recentUsers);
        })
        .catch(function (LNN_e) {
            if (LNN_e.message !== '未登录') {
                console.error('[LNN_dashboard] 加载失败：' + LNN_e.message);
                LNN_dsToast('数据加载失败：' + LNN_e.message);
            }
        });
}

/**
 * 功能：刷新倒计时（每秒减 1，归零触发重新拉取统计数据）
 */
function LNN_dsTickRefresh() {
    LNN_dsCountdown--;
    if (LNN_dsCountdown <= 0) { LNN_dsCountdown = LNN_DS_REFRESH; LNN_dsLoad(); }
    document.getElementById('LNN_dsRefresh').textContent = LNN_dsCountdown + 's 后刷新';
}

/**
 * 功能：大屏初始化：鉴权拦截 → 实时时钟 → 加载数据 → 30 秒自动刷新 → 窗口缩放自适应
 */
function LNN_dsInit() {
    console.log('[LNN_dashboard] 数据大屏初始化');
    if (!LNN_dsGetToken()) { location.href = 'login.html'; return; }

    LNN_dsTickClock();
    LNN_dsTimerClock = setInterval(LNN_dsTickClock, 1000);
    LNN_dsLoad();
    LNN_dsTimerTick = setInterval(LNN_dsTickRefresh, 1000);

    window.addEventListener('resize', function () {
        Object.keys(LNN_dsCharts).forEach(function (LNN_k) { LNN_dsCharts[LNN_k].resize(); });
    });
}

document.addEventListener('DOMContentLoaded', LNN_dsInit);
