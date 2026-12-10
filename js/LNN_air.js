/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-空气质量页脚本（AQI 仪表盘动画、污染物六宫格、15日预报渲染）
*/

// LNN 本地备用数据（对照截图：AQI 80 良，PM2.5 50 / PM10 77 / SO2 8 / NO2 20 / CO 2 / O3 66）
var LNN_AIR_MOCK = {
    aqi: 80, level: '良', slogan: '出去走走放松心情，感受下美好大自然吧。',
    rankText: '击败全国32.3%的城市', publish: '13:00发布',
    polls: [
        { name: 'PM<sub>2.5</sub>', sub: '细颗粒物', val: 50, green: false },
        { name: 'PM<sub>10</sub>', sub: '粗颗粒物', val: 77, green: false },
        { name: 'SO<sub>2</sub>',  sub: '二氧化硫', val: 8,  green: false },
        { name: 'NO<sub>2</sub>',  sub: '二氧化氮', val: 20, green: false },
        { name: 'CO',    sub: '一氧化碳', val: 2,  green: false },
        { name: 'O<sub>3</sub>',   sub: '臭氧',   val: 66, green: true }
    ],
    forecast: [
        { day: '今天', aqi: 80 }, { day: '明天', aqi: 62 }, { day: '周五', aqi: 55 },
        { day: '周六', aqi: 71 }, { day: '周日', aqi: 93 }, { day: '周一', aqi: 48 },
        { day: '周二', aqi: 39 }
    ]
};

var LNN_MAX_AQI = 500;          // 仪表盘量程
var LNN_ARC_LEN = 339.3;        // 270° 弧长（r=72 周长 452.4 的 3/4）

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
 * 功能：驱动仪表盘白色弧线动画（数值越大弧越长），并做数字滚动
 */
function LNN_runGauge(LNN_aqi) {
    var LNN_arc = document.getElementById('LNN_gaugeArc');
    var LNN_len = Math.min(1, LNN_aqi / LNN_MAX_AQI) * LNN_ARC_LEN;
    // 延迟一帧触发 CSS 过渡动画
    setTimeout(function () {
        LNN_arc.setAttribute('stroke-dasharray', LNN_len + ' 452.4');
    }, 60);

    // 数字滚动效果
    var LNN_el = document.getElementById('LNN_aqiValue');
    var LNN_cur = 0;
    var LNN_step = Math.max(1, Math.round(LNN_aqi / 30));
    var LNN_timer = setInterval(function () {
        LNN_cur += LNN_step;
        if (LNN_cur >= LNN_aqi) {
            LNN_cur = LNN_aqi;
            clearInterval(LNN_timer);
        }
        LNN_el.textContent = LNN_cur;
    }, 30);
}

/**
 * 功能：渲染污染物六宫格（PM2.5/PM10/SO2/NO2/CO/O3）
 */
function LNN_renderPolls(LNN_polls) {
    var LNN_box = document.getElementById('LNN_pollGrid');
    var LNN_html = '';
    LNN_polls.forEach(function (LNN_p) {
        LNN_html += '<div class="LNN_poll_item">' +
            '<p class="LNN_poll_name">' + LNN_p.name + '</p>' +
            '<p class="LNN_poll_sub">' + LNN_p.sub + '</p>' +
            '<p class="LNN_poll_val' + (LNN_p.green ? ' LNN_val_green' : '') + '">' + LNN_p.val + '</p>' +
            '</div>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：渲染 15 日 AQI 预报横条（渐变比例条）
 */
function LNN_renderForecast(LNN_list) {
    var LNN_box = document.getElementById('LNN_foreStrip');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_f) {
        var LNN_pct = Math.min(100, Math.round(LNN_f.aqi / LNN_MAX_AQI * 100 * 2.5));
        LNN_html += '<div class="LNN_fore_item">' +
            '<p class="LNN_fore_day">' + LNN_f.day + '</p>' +
            '<div class="LNN_fore_bar"><i style="width:' + LNN_pct + '%"></i></div>' +
            '<p class="LNN_fore_aqi">' + LNN_f.aqi + '</p>' +
            '</div>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：加载空气质量数据（调用本地后端 /api/lnn_air_quality，失败回退截图同款本地数据）
 */
function LNN_loadAir() {
    var LNN_city = localStorage.getItem('LNN_lastCity') || '大连';
    fetch('/api/lnn_air_quality?city=' + encodeURIComponent(LNN_city))
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            var LNN_data = LNN_AIR_MOCK;
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                var LNN_first = LNN_res.data[0];
                LNN_data = {
                    aqi: LNN_first.LNN_aqi, level: LNN_first.LNN_level_text,
                    slogan: LNN_AIR_MOCK.slogan, rankText: '击败全国32.3%的城市', publish: LNN_AIR_MOCK.publish,
                    polls: [
                        { name: 'PM<sub>2.5</sub>', sub: '细颗粒物', val: LNN_first.LNN_pm25 },
                        { name: 'PM<sub>10</sub>', sub: '粗颗粒物', val: LNN_first.LNN_pm10 },
                        { name: 'SO<sub>2</sub>',  sub: '二氧化硫', val: LNN_first.LNN_so2 },
                        { name: 'NO<sub>2</sub>',  sub: '二氧化氮', val: LNN_first.LNN_no2 },
                        { name: 'CO',    sub: '一氧化碳', val: LNN_first.LNN_co },
                        { name: 'O<sub>3</sub>',   sub: '臭氧',   val: LNN_first.LNN_o3, green: true }
                    ],
                    forecast: LNN_res.data.map(function (LNN_d) {
                        return { day: LNN_d.LNN_day_label, aqi: LNN_d.LNN_aqi };
                    })
                };
                console.log('[LNN_air] 空气质量接口返回 ' + LNN_res.data.length + ' 天（' + LNN_city + '），今日 AQI ' + LNN_first.LNN_aqi);
            } else {
                console.log('[LNN_air] 空气质量接口无数据(' + (LNN_res.msg || '') + ')，使用截图同款本地数据');
            }
            document.getElementById('LNN_aqiLevel').textContent = LNN_data.level;
            document.getElementById('LNN_rankText').textContent = LNN_data.rankText;
            LNN_runGauge(LNN_data.aqi);
            LNN_renderPolls(LNN_data.polls);
            LNN_renderForecast(LNN_data.forecast);
        })
        .catch(function (LNN_e) {
            console.error('[LNN_air] 空气质量接口请求失败：' + LNN_e.message + '，使用本地数据');
            document.getElementById('LNN_aqiLevel').textContent = LNN_AIR_MOCK.level;
            document.getElementById('LNN_rankText').textContent = LNN_AIR_MOCK.rankText;
            LNN_runGauge(LNN_AIR_MOCK.aqi);
            LNN_renderPolls(LNN_AIR_MOCK.polls);
            LNN_renderForecast(LNN_AIR_MOCK.forecast);
        });
}

/**
 * 功能：初始化按钮交互（刷新、查看排名）
 */
function LNN_initInteractions() {
    document.getElementById('LNN_airRefresh').addEventListener('click', function () {
        console.log('[LNN_air] 手动刷新空气质量');
        LNN_loadAir();
        LNN_toast('空气质量已更新');
    });
    document.getElementById('LNN_rankMore').addEventListener('click', function (LNN_e) {
        LNN_e.preventDefault();
        LNN_toast('城市空气质量排名页开发中');
        console.log('[LNN_air] 查看排名点击');
    });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initAirPage() {
    console.log('[LNN_air] 空气质量页初始化');
    LNN_initInteractions();
    LNN_loadAir();
}

document.addEventListener('DOMContentLoaded', LNN_initAirPage);
