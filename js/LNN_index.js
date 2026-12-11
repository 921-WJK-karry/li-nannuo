/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-首页脚本（轮播图、数据驱动渲染、推荐列表、选项卡、Canvas 趋势图、本地存储）
*/

// LNN 本地备用模拟数据（接口异常时兜底；icon 对应 images/ 下本地 SVG 文件名）
var LNN_MOCK = {
    hourly: [
        { hour_label: '12:00', weather_text: '多云', temp: 9, icon: 'cloudy', is_now: false, past: true },
        { hour_label: '现在', weather_text: '多云', temp: 9, icon: 'cloudy', is_now: true, past: false },
        { hour_label: '14:00', weather_text: '阴', temp: 9, icon: 'cloud', is_now: false, past: false },
        { hour_label: '15:00', weather_text: '多云', temp: 9, icon: 'cloudy', is_now: false, past: false },
        { hour_label: '16:00', weather_text: '阴', temp: 8, icon: 'cloud', is_now: false, past: false },
        { hour_label: '16:32', weather_text: '日落', temp: 8, icon: 'sunset', is_now: false, past: false }
    ],
    daily: [
        { week_label: '昨天', date_label: '12/03', icon: 'sun', weather: '晴', temp: '-6~8°', gray: true },
        { week_label: '今天', date_label: '12/04', icon: 'cloudy', weather: '多云转小雨', temp: '0~9°', gray: false },
        { week_label: '明天', date_label: '12/05', icon: 'rain', weather: '中雨转阴', temp: '2~7°', gray: false },
        { week_label: '周日', date_label: '12/06', icon: 'cloud', weather: '阴转小雪', temp: '0~2°', gray: false },
        { week_label: '周一', date_label: '12/07', icon: 'snow', weather: '小雪转阴', temp: '-3~0°', gray: false },
        { week_label: '周二', date_label: '12/08', icon: 'cloudy', weather: '多云', temp: '-2~3°', gray: false },
        { week_label: '周三', date_label: '12/09', icon: 'sun', weather: '晴', temp: '-4~4°', gray: false },
        { week_label: '周四', date_label: '12/10', icon: 'cloud', weather: '阴', temp: '-3~2°', gray: false },
        { week_label: '周五', date_label: '12/11', icon: 'snow', weather: '小雪', temp: '-5~0°', gray: false },
        { week_label: '周六', date_label: '12/12', icon: 'cloudy', weather: '多云转晴', temp: '-4~3°', gray: false },
        { week_label: '周日', date_label: '12/13', icon: 'sun', weather: '晴', temp: '-3~5°', gray: false },
        { week_label: '周一', date_label: '12/14', icon: 'cloud', weather: '阴转多云', temp: '-2~4°', gray: false },
        { week_label: '周二', date_label: '12/15', icon: 'rain', weather: '小雨', temp: '1~6°', gray: false },
        { week_label: '周三', date_label: '12/16', icon: 'cloudy', weather: '多云', temp: '-1~5°', gray: false },
        { week_label: '周四', date_label: '12/17', icon: 'sun', weather: '晴', temp: '-2~6°', gray: false }
    ],
    hot: [
        { city: '北京', icon: 'sun', weather: '晴', temp: '-2~6°' },
        { city: '上海', icon: 'cloudy', weather: '多云', temp: '6~13°' },
        { city: '广州', icon: 'rain', weather: '小雨', temp: '15~22°' },
        { city: '成都', icon: 'cloud', weather: '阴', temp: '8~14°' },
        { city: '杭州', icon: 'cloudy', weather: '多云', temp: '7~14°' },
        { city: '西安', icon: 'snow', weather: '小雪', temp: '-1~5°' }
    ]
};

// LNN 数据库 emoji 图标 → 本地 SVG 图片名 映射表
var LNN_iconMap = {
    '☀️': 'sun', '🌤️': 'cloudy', '⛅': 'cloudy', '🌥️': 'cloudy',
    '☁️': 'cloud', '🌧️': 'rain', '🌦️': 'rain', '💧': 'rain',
    '🌨️': 'snow', '❄️': 'snow', '🌩️': 'rain', '🌅': 'sunset', '🌇': 'sunset', '🌙': 'moon'
};

/**
 * 功能：根据图标 key 生成本地 SVG 图片标签（images/ 目录，无外部资源）
 */
function LNN_wIcon(LNN_key) {
    return '<img src="images/' + LNN_key + '.svg" alt="天气图标">';
}

/**
 * 功能：数据库返回的 emoji 图标转本地图片名，未知图标回退"多云"
 */
function LNN_mapIcon(LNN_emoji) {
    return LNN_iconMap[LNN_emoji] || 'cloudy';
}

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
 * 功能：初始化轮播图（自动播放 + 圆点切换 + 触摸滑动），JS 交互效果之一
 */
function LNN_initCarousel() {
    var LNN_track = document.getElementById('LNN_carTrack');
    var LNN_dots = document.getElementById('LNN_carDots').querySelectorAll('i');
    var LNN_total = LNN_track.children.length;
    var LNN_idx = 0;
    var LNN_timer = null;

    /** 功能：切换到第 n 张轮播 */
    function LNN_go(LNN_n) {
        LNN_idx = (LNN_n + LNN_total) % LNN_total;
        LNN_track.style.transform = 'translateX(-' + (LNN_idx * 100) + '%)';
        Array.prototype.forEach.call(LNN_dots, function (LNN_d, LNN_i) {
            LNN_d.classList.toggle('LNN_car_on', LNN_i === LNN_idx);
        });
    }

    /** 功能：启动自动播放定时器 */
    function LNN_play() {
        LNN_timer = setInterval(function () { LNN_go(LNN_idx + 1); }, 3000);
    }

    LNN_dots.forEach(function (LNN_d, LNN_i) {
        LNN_d.addEventListener('click', function () {
            clearInterval(LNN_timer);
            LNN_go(LNN_i);
            LNN_play();
        });
    });

    // 触摸滑动切换
    var LNN_startX = 0;
    LNN_track.addEventListener('touchstart', function (LNN_e) {
        clearInterval(LNN_timer);
        LNN_startX = LNN_e.touches[0].clientX;
    }, { passive: true });
    LNN_track.addEventListener('touchend', function (LNN_e) {
        var LNN_delta = LNN_e.changedTouches[0].clientX - LNN_startX;
        if (Math.abs(LNN_delta) > 40) { LNN_go(LNN_idx + (LNN_delta < 0 ? 1 : -1)); }
        LNN_play();
    }, { passive: true });

    LNN_play();
}

/**
 * 功能：渲染首页逐小时预报横条
 */
function LNN_renderHourly(LNN_list) {
    var LNN_box = document.getElementById('LNN_hourlyScroll');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_item) {
        var LNN_cls = 'LNN_hour_item';
        if (LNN_item.is_now) { LNN_cls += ' LNN_hour_now'; }
        if (LNN_item.past) { LNN_cls += ' LNN_hour_past'; }
        var LNN_icon = String(LNN_item.icon).indexOf('️') > -1 ? LNN_mapIcon(LNN_item.icon) : LNN_item.icon;
        LNN_html += '<div class="' + LNN_cls + '">' +
            '<p class="LNN_hour_time">' + LNN_item.hour_label + '</p>' +
            '<p class="LNN_hour_desc">' + LNN_item.weather_text + '</p>' +
            '<p class="LNN_hour_ico">' + LNN_wIcon(LNN_icon) + '</p>' +
            '<p class="LNN_hour_temp">' + LNN_item.temp + '°</p>' +
            '</div>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：渲染 15 日天气列表行（昨天整行置灰、今天高亮、明天红色）
 */
function LNN_renderDaily(LNN_list) {
    var LNN_box = document.getElementById('LNN_dailyList');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_item) {
        var LNN_labelCls = 'LNN_row_label';
        var LNN_rowCls = 'LNN_daily_row';
        var LNN_gray = !!LNN_item.gray;

        if (LNN_item.week_label === '昨天') { LNN_labelCls += ' LNN_lb_gray'; LNN_gray = true; }
        if (LNN_item.week_label === '明天' || LNN_item.week_label === '周日') { LNN_labelCls += ' LNN_lb_red'; }
        if (LNN_item.week_label === '今天') { LNN_rowCls += ' LNN_row_today'; }

        var LNN_icon = String(LNN_item.icon).indexOf('️') > -1 ? LNN_mapIcon(LNN_item.icon) : LNN_item.icon;
        var LNN_grayCls = LNN_gray ? ' LNN_wt_gray' : '';
        var LNN_tmpCls = LNN_gray ? ' LNN_tmp_gray' : '';

        LNN_html += '<li class="' + LNN_rowCls + '">' +
            '<span class="' + LNN_labelCls + '">' + LNN_item.week_label + '</span>' +
            '<span class="LNN_row_date">' + LNN_item.date_label + '</span>' +
            '<span class="LNN_row_wicon">' + LNN_wIcon(LNN_icon) + '</span>' +
            '<span class="LNN_row_wtext' + LNN_grayCls + '">' + LNN_item.weather + '</span>' +
            '<span class="LNN_row_temp' + LNN_tmpCls + '">' + LNN_item.temp + '</span>' +
            '</li>';
    });
    LNN_box.innerHTML = LNN_html;
}

/**
 * 功能：渲染热门城市推荐列表（推荐列表，入口 list.html）
 */
function LNN_renderHot(LNN_list) {
    var LNN_box = document.getElementById('LNN_hotList');
    var LNN_html = '';
    LNN_list.forEach(function (LNN_item) {
        LNN_html += '<a class="LNN_hot_card" href="list.html" data-city="' + LNN_item.city + '">' +
            '<span class="LNN_hot_city">' + LNN_item.city + '</span>' +
            LNN_wIcon(String(LNN_item.icon).indexOf('️') > -1 ? LNN_mapIcon(LNN_item.icon) : LNN_item.icon) +
            '<span class="LNN_hot_w">' + LNN_item.weather + '</span>' +
            '<b class="LNN_hot_t">' + LNN_item.temp + '</b>' +
            '</a>';
    });
    LNN_box.innerHTML = LNN_html;
    LNN_box.addEventListener('click', function (LNN_e) {
        var LNN_card = LNN_e.target.closest('.LNN_hot_card');
        if (LNN_card) {
            localStorage.setItem('LNN_cityId', LNN_card.getAttribute('data-city'));
            console.log('[LNN_index] 切换城市：' + LNN_card.getAttribute('data-city'));
        }
    });
}

// LNN 当前生效的 15 日数据（接口成功后替换为数据库真实数据，供趋势图使用）
var LNN_dailyData = LNN_MOCK.daily;

/**
 * 功能：加载逐小时与每日预报（调用本地 MySQL 后端接口，失败回退本地模拟数据）
 */
function LNN_loadWeather() {
    var LNN_city = localStorage.getItem('LNN_cityId') || '大连';
    fetch('/api/lnn_hourly_forecast?city=' + encodeURIComponent(LNN_city))
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                console.log('[LNN_index] 逐小时接口返回 ' + LNN_res.data.length + ' 条（' + LNN_city + '）');
                LNN_renderHourly(LNN_res.data.map(function (LNN_d, LNN_i) {
                    return {
                        hour_label: LNN_d.LNN_hour_label,
                        weather_text: LNN_d.LNN_weather_text,
                        temp: LNN_d.LNN_temp,
                        icon: LNN_mapIcon(LNN_d.LNN_icon),
                        is_now: !!LNN_d.LNN_is_now,
                        past: LNN_i === 0
                    };
                }));
            } else {
                console.log('[LNN_index] 逐小时接口无数据(' + (LNN_res.msg || '') + ')，使用本地模拟数据');
                LNN_renderHourly(LNN_MOCK.hourly);
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_index] 逐小时接口请求失败：' + LNN_e.message + '，使用本地模拟数据');
            LNN_renderHourly(LNN_MOCK.hourly);
        });
    fetch('/api/lnn_daily_forecast?city=' + encodeURIComponent(LNN_city))
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                console.log('[LNN_index] 15日接口返回 ' + LNN_res.data.length + ' 天（' + LNN_city + '）');
                LNN_dailyData = LNN_res.data.map(function (LNN_d) {
                    var LNN_arr = (LNN_d.LNN_forecast_date || '').split('-');
                    return {
                        week_label: LNN_d.LNN_week_label,
                        date_label: LNN_arr.length === 3 ? LNN_arr[1] + '/' + LNN_arr[2] : '',
                        icon: LNN_mapIcon(LNN_d.LNN_icon),
                        weather: LNN_d.LNN_day_text + (LNN_d.LNN_night_text !== LNN_d.LNN_day_text ? '转' + LNN_d.LNN_night_text : ''),
                        temp: LNN_d.LNN_temp_low + '~' + LNN_d.LNN_temp_high + '°',
                        gray: LNN_d.LNN_week_label === '昨天'
                    };
                });
                LNN_renderDaily(LNN_dailyData);
            } else {
                console.log('[LNN_index] 15日接口无数据(' + (LNN_res.msg || '') + ')，使用本地模拟数据');
                LNN_renderDaily(LNN_MOCK.daily);
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_index] 15日接口请求失败：' + LNN_e.message + '，使用本地模拟数据');
            LNN_renderDaily(LNN_MOCK.daily);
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
    var LNN_days = LNN_dailyData;
    var LNN_stepX = LNN_w / (LNN_days.length + 1);
    var LNN_hi = [], LNN_lo = [];
    LNN_days.forEach(function (LNN_d, LNN_i) {
        var LNN_m = LNN_d.temp.match(/(-?\d+)~(-?\d+)°/);
        LNN_hi.push({ x: LNN_stepX * (LNN_i + 1), y: 110 - (Number(LNN_m[2]) + 8) * 5 });
        LNN_lo.push({ x: LNN_stepX * (LNN_i + 1), y: 110 - (Number(LNN_m[1]) + 8) * 5 });
    });
    LNN_line(LNN_hi, '#e0342c');
    LNN_line(LNN_lo, '#2e7ce6');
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
 * 功能：初始化按钮交互（刷新、语音、添加城市）与滚动位置记忆
 */
function LNN_initInteractions() {
    document.getElementById('LNN_btnRefresh').addEventListener('click', function () {
        console.log('[LNN_index] 手动刷新天气数据');
        LNN_loadWeather();
        LNN_toast('天气已更新');
    });
    document.getElementById('LNN_btnSound').addEventListener('click', function () {
        LNN_toast('语音播报：今天多云转小雨，9℃');
        console.log('[LNN_index] 语音播报触发');
    });
    document.getElementById('LNN_btnAdd').addEventListener('click', function () {
        // 跳转城市列表页（页面已实现，接口驱动）
        window.location.href = 'list.html';
        console.log('[LNN_index] 添加城市入口：跳转 list.html');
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
 * 功能：加载热门城市数据（调用本地后端 /api/lnn_hot_city，失败回退本地模拟数据）
 */
function LNN_loadHot() {
    fetch('/api/lnn_hot_city')
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                console.log('[LNN_index] 热门城市接口返回 ' + LNN_res.data.length + ' 城');
                LNN_renderHot(LNN_res.data.map(function (LNN_d) {
                    return {
                        city: LNN_d.city,
                        icon: String(LNN_d.icon).indexOf('️') > -1 ? LNN_mapIcon(LNN_d.icon) : LNN_d.icon,
                        weather: LNN_d.weather,
                        temp: LNN_d.temp
                    };
                }));
            } else {
                console.log('[LNN_index] 热门城市接口无数据(' + (LNN_res.msg || '') + ')，使用本地模拟数据');
                LNN_renderHot(LNN_MOCK.hot);
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_index] 热门城市接口请求失败：' + LNN_e.message + '，使用本地模拟数据');
            LNN_renderHot(LNN_MOCK.hot);
        });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initIndexPage() {
    console.log('[LNN_index] 准点天气首页初始化');
    LNN_initCarousel();
    LNN_loadWeather();
    LNN_loadHot();
    LNN_initTabs();
    LNN_initInteractions();
}

document.addEventListener('DOMContentLoaded', LNN_initIndexPage);
