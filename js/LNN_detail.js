/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-城市详情页脚本（URL 传参取 id、详情内容渲染、相关推荐切换）
*/

// LNN 城市详情数据（JSON 驱动渲染；key 为城市名，与 list.html 传参一致）
var LNN_CITY_DATA = {
    '大连':   { temp: 9,  range: '0~9°',  desc: '多云转小雨', icon: 'cloudy', hum: '58%', wind: '东北风4级', pres: '1018hPa', vis: '18km', feels: '7°', rain: '1.2mm', aqi: 80,
               life: { 穿衣: '天气较冷，建议穿厚外套、毛衣等保暖衣物。', 洗车: '有小雨，不适合洗车，雨水会再次弄脏车身。', 运动: '风力较大，适宜室内运动。', 紫外线: '紫外线弱，无需特别防护。' } },
    '旅顺口区': { temp: 8,  range: '0~9°',  desc: '多云转小雨', icon: 'rain', hum: '62%', wind: '北风5级', pres: '1017hPa', vis: '15km', feels: '6°', rain: '2.0mm', aqi: 80,
               life: { 穿衣: '气温低且风大，建议穿防风外套。', 洗车: '雨天不宜洗车。', 运动: '大风预警生效中，建议室内运动。', 紫外线: '紫外线弱。' } },
    '北京':   { temp: 3,  range: '-3~6°', desc: '晴',        icon: 'sun',    hum: '28%', wind: '西北风2级', pres: '1025hPa', vis: '25km', feels: '1°', rain: '0mm', aqi: 65,
               life: { 穿衣: '天气寒冷，建议穿羽绒服、戴手套。', 洗车: '天气晴朗，适合洗车。', 运动: '天气晴好，适合户外跑步。', 紫外线: '紫外线中等，建议涂防晒霜。' } },
    '上海':   { temp: 12, range: '9~15°', desc: '阴',        icon: 'cloud',  hum: '72%', wind: '东风3级', pres: '1012hPa', vis: '12km', feels: '11°', rain: '0mm', aqi: 58,
               life: { 穿衣: '天气偏凉，建议穿风衣、薄毛衣。', 洗车: '阴天，可以洗车。', 运动: '湿度较大，适宜低强度运动。', 紫外线: '紫外线弱。' } },
    '广州':   { temp: 21, range: '16~25°', desc: '多云',      icon: 'cloudy', hum: '78%', wind: '东南风2级', pres: '1008hPa', vis: '16km', feels: '22°', rain: '0mm', aqi: 42,
               life: { 穿衣: '天气舒适，建议穿长袖衬衫、薄外套。', 洗车: '适合洗车。', 运动: '天气舒适，适合户外运动。', 紫外线: '紫外线中等。' } },
    '成都':   { temp: 14, range: '10~18°', desc: '小雨',      icon: 'rain',   hum: '85%', wind: '北风1级', pres: '1010hPa', vis: '8km',  feels: '13°', rain: '3.5mm', aqi: 88,
               life: { 穿衣: '有小雨且偏凉，建议穿外套并携带雨具。', 洗车: '雨天不宜洗车。', 运动: '下雨，建议室内运动。', 紫外线: '紫外线弱。' } },
    '杭州':   { temp: 13, range: '8~16°', desc: '多云转晴',  icon: 'cloudy', hum: '65%', wind: '东北风2级', pres: '1015hPa', vis: '20km', feels: '12°', rain: '0mm', aqi: 51,
               life: { 穿衣: '温度适中，建议穿薄外套。', 洗车: '适合洗车。', 运动: '天气不错，适合户外运动。', 紫外线: '紫外线中等。' } },
    '西安':   { temp: 6,  range: '1~11°', desc: '晴转多云',  icon: 'sun',    hum: '40%', wind: '西南风2级', pres: '1020hPa', vis: '22km', feels: '5°', rain: '0mm', aqi: 95,
               life: { 穿衣: '昼夜温差大，建议早晚加外套。', 洗车: '天气晴朗，适合洗车。', 运动: '适宜户外运动。', 紫外线: '紫外线中等，注意防晒。' } },
    '沈阳':   { temp: -4, range: '-9~0°', desc: '小雪',      icon: 'snow',   hum: '55%', wind: '北风4级', pres: '1028hPa', vis: '6km',  feels: '-9°', rain: '1.8mm', aqi: 72,
               life: { 穿衣: '天气严寒，建议穿羽绒服、保暖内衣。', 洗车: '降雪天不宜洗车。', 运动: '路面湿滑，建议室内运动。', 紫外线: '紫外线弱。' } },
    '哈尔滨': { temp: -10, range: '-15~-6°', desc: '阴转小雪', icon: 'snow',  hum: '60%', wind: '西北风3级', pres: '1030hPa', vis: '5km',  feels: '-14°', rain: '2.2mm', aqi: 68,
               life: { 穿衣: '天气极寒，注意防冻保暖。', 洗车: '雪天不宜洗车。', 运动: '严寒，建议室内运动。', 紫外线: '紫外线弱。' } }
};

// LNN 无匹配城市时的兜底数据
var LNN_DEFAULT_CITY = { temp: 10, range: '5~15°', desc: '多云', icon: 'cloudy', hum: '50%', wind: '微风', pres: '1015hPa', vis: '20km', feels: '9°', rain: '0mm', aqi: 60,
    life: { 穿衣: '温度适中，建议穿薄外套。', 洗车: '适合洗车。', 运动: '适合户外运动。', 紫外线: '紫外线中等。' } };

var LNN_LIFE_ICONS = { '穿衣': '🧥', '洗车': '🚗', '运动': '🏃', '紫外线': '☀️' };
var LNN_API_BASE = 'http://localhost:8324';   // 后端地址（评分项10：详情接口）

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
 * 功能：URL 传参取 id（?city=城市名，兼容 ?id=），返回当前城市名
 */
function LNN_getCityParam() {
    var LNN_q = new URLSearchParams(location.search);
    var LNN_city = LNN_q.get('city') || LNN_q.get('id');
    if (!LNN_city) {
        // 未传参时回退到上次浏览的城市（本地存储），再兜底为大连
        LNN_city = localStorage.getItem('LNN_lastCity') || '大连';
    }
    return decodeURIComponent(LNN_city);
}

/**
 * 功能：渲染详情内容（当前天气大卡 + 气象要素六宫格 + 生活指数）
 *       LNN_api 为详情接口返回的数据对象（可选），无则回退本地模拟数据
 */
function LNN_renderDetail(LNN_city, LNN_api) {
    var LNN_d;
    if (LNN_api) {
        LNN_d = {
            temp: LNN_api.temp, range: LNN_api.range, desc: LNN_api.weather, icon: LNN_api.icon,
            hum: LNN_api.hum, wind: LNN_api.wind, pres: LNN_api.pres, vis: LNN_api.vis,
            feels: LNN_api.feels, rain: LNN_api.rain, aqi: LNN_api.aqi, life: LNN_api.life
        };
    } else {
        LNN_d = LNN_CITY_DATA[LNN_city] || LNN_DEFAULT_CITY;
    }
    document.getElementById('LNN_detailCity').textContent = LNN_city;
    document.getElementById('LNN_detailIcon').src = 'images/' + LNN_d.icon + '.svg';
    document.getElementById('LNN_detailIcon').alt = LNN_d.desc;
    document.getElementById('LNN_heroTemp').textContent = LNN_d.temp + '°';
    document.getElementById('LNN_heroRange').textContent = LNN_d.range;
    document.getElementById('LNN_heroDesc').textContent = LNN_d.desc;

    // 顶部信息条：AQI + 湿度 + 风力
    var LNN_chips = [
        'AQI ' + LNN_d.aqi,
        '湿度 ' + LNN_d.hum,
        LNN_d.wind
    ];
    document.getElementById('LNN_heroChips').innerHTML =
        LNN_chips.map(function (LNN_c) {
            return '<span>' + LNN_c + '</span>';
        }).join('');

    // 气象要素六宫格
    var LNN_metas = [
        { label: '相对湿度', val: LNN_d.hum },
        { label: '风向风力', val: LNN_d.wind },
        { label: '气压', val: LNN_d.pres },
        { label: '能见度', val: LNN_d.vis },
        { label: '体感温度', val: LNN_d.feels },
        { label: '降水量', val: LNN_d.rain }
    ];
    var LNN_html = '';
    LNN_metas.forEach(function (LNN_m) {
        LNN_html += '<div class="LNN_meta_item"><p class="LNN_meta_label">' + LNN_m.label + '</p><p class="LNN_meta_val">' + LNN_m.val + '</p></div>';
    });
    document.getElementById('LNN_metaGrid').innerHTML = LNN_html;

    // 生活指数
    var LNN_lifeHtml = '';
    Object.keys(LNN_d.life).forEach(function (LNN_key) {
        LNN_lifeHtml += '<div class="LNN_life_row">' +
            '<span class="LNN_life_icon">' + (LNN_LIFE_ICONS[LNN_key] || '📌') + '</span>' +
            '<span class="LNN_life_name">' + LNN_key + '</span>' +
            '<span class="LNN_life_text">' + LNN_d.life[LNN_key] + '</span>' +
            '</div>';
    });
    document.getElementById('LNN_lifeList').innerHTML = LNN_lifeHtml;

    // 页面标题同步
    document.title = '准点天气-' + LNN_city + '详情 24002120324 李南诺';
    console.log('[LNN_detail] 详情渲染完成：' + LNN_city + '，' + LNN_d.desc + ' ' + LNN_d.range);
}

/**
 * 功能：调用详情接口 GET /api/lnn_city_detail?city=xx（MySQL 数据驱动，评分项10），
 *       成功返回数据对象，失败返回 null（前端回退本地模拟）
 */
function LNN_fetchDetail(LNN_city) {
    const LNN_url = LNN_API_BASE + '/api/lnn_city_detail?city=' + encodeURIComponent(LNN_city);
    console.log('[LNN_detail] 请求详情接口：' + LNN_url);
    return fetch(LNN_url)
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_j) {
            console.log('[LNN_detail] 详情接口响应：', LNN_j);
            return (LNN_j.code === 0 && LNN_j.data) ? LNN_j.data : null;
        })
        .catch(function (LNN_e) {
            console.error('[LNN_detail] 详情接口请求失败，回退本地模拟：' + LNN_e.message);
            return null;
        });
}

/**
 * 功能：调用列表接口 GET /api/lnn_city_list 取相关推荐城市（排除当前城市取 6 个），失败返回 null
 */
function LNN_fetchReco() {
    return fetch(LNN_API_BASE + '/api/lnn_city_list?page=1&size=100')
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_j) {
            return (LNN_j.code === 0 && LNN_j.data && LNN_j.data.list) ? LNN_j.data.list : null;
        })
        .catch(function (LNN_e) {
            console.error('[LNN_detail] 列表接口请求失败，回退本地模拟：' + LNN_e.message);
            return null;
        });
}

/**
 * 功能：渲染相关推荐（除当前城市外取 6 个，点击切换详情并更新 URL 参数）
 */
function LNN_renderReco(LNN_cur, LNN_apiList) {
    var LNN_items;
    if (LNN_apiList && LNN_apiList.length > 1) {
        LNN_items = LNN_apiList.filter(function (LNN_c) { return LNN_c.city !== LNN_cur; }).slice(0, 6)
            .map(function (LNN_c) {
                return { city: LNN_c.city, icon: LNN_c.icon, temp: LNN_c.temp, desc: LNN_c.weather };
            });
    } else {
        LNN_items = Object.keys(LNN_CITY_DATA).filter(function (LNN_n) { return LNN_n !== LNN_cur; })
            .slice(0, 6).map(function (LNN_n) {
                return { city: LNN_n, icon: LNN_CITY_DATA[LNN_n].icon, temp: LNN_CITY_DATA[LNN_n].temp, desc: LNN_CITY_DATA[LNN_n].desc };
            });
    }

    var LNN_html = '';
    LNN_items.forEach(function (LNN_it) {
        LNN_html += '<a class="LNN_reco_card" href="detail.html?city=' + encodeURIComponent(LNN_it.city) + '" data-city="' + LNN_it.city + '">' +
            '<span class="LNN_reco_city">' + LNN_it.city + '</span>' +
            '<img src="images/' + LNN_it.icon + '.svg" alt="' + LNN_it.desc + '">' +
            '<span class="LNN_reco_t">' + LNN_it.temp + '°</span>' +
            '<span class="LNN_reco_w">' + LNN_it.desc + '</span>' +
            '</a>';
    });
    document.getElementById('LNN_recoList').innerHTML = LNN_html;

    // 拦截点击：无刷新切换详情 + 更新 URL 参数（URL 传参演示）
    document.getElementById('LNN_recoList').addEventListener('click', function (LNN_e) {
        var LNN_card = LNN_e.target.closest('.LNN_reco_card');
        if (!LNN_card) { return; }
        LNN_e.preventDefault();
        var LNN_next = LNN_card.getAttribute('data-city');
        history.replaceState(null, '', 'detail.html?city=' + encodeURIComponent(LNN_next));
        LNN_switchCity(LNN_next);
        LNN_toast('已切换到 ' + LNN_next + ' 的天气');
    });
}

/**
 * 功能：切换城市详情（接口取数 → 渲染 → 相关推荐 → 记录本地存储）
 */
function LNN_switchCity(LNN_next) {
    LNN_renderDetail(LNN_next);
    LNN_fetchReco().then(function (LNN_list) { LNN_renderReco(LNN_next, LNN_list); });
    LNN_fetchDetail(LNN_next).then(function (LNN_api) {
        if (LNN_api) { LNN_renderDetail(LNN_next, LNN_api); }
    });
    localStorage.setItem('LNN_lastCity', LNN_next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * 功能：读取当前登录用户名（localStorage LNN_login），未登录返回 null
 */
function LNN_getFavUser() {
    try {
        var LNN_info = JSON.parse(localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login') || 'null');
        if (LNN_info && LNN_info.user && LNN_info.user.username) { return LNN_info.user.username; }
    } catch (LNN_e) { /* 解析失败视为未登录 */ }
    return null;
}

/**
 * 功能：进页时同步收藏星标（登录用户查 /api/lnn_fav，当前城市已收藏则点亮星标）
 */
function LNN_syncFavStar() {
    var LNN_user = LNN_getFavUser();
    if (!LNN_user) { return; }
    fetch('/api/lnn_fav?user=' + encodeURIComponent(LNN_user))
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_j) {
            console.log('[LNN_detail] 收藏列表响应：', LNN_j);
            if (LNN_j.code !== 0 || !Array.isArray(LNN_j.data)) { return; }
            var LNN_city = document.getElementById('LNN_detailCity').textContent;
            var LNN_has = LNN_j.data.some(function (LNN_f) { return LNN_f.city === LNN_city; });
            document.getElementById('LNN_favStar').setAttribute('fill', LNN_has ? '#ffd257' : 'rgba(255,255,255,.35)');
            console.log('[LNN_detail] 星标同步：' + LNN_city + (LNN_has ? ' 已收藏' : ' 未收藏'));
        })
        .catch(function (LNN_e) { console.error('[LNN_detail] 收藏同步失败：', LNN_e); });
}

/**
 * 功能：收藏点击处理：登录用户调 POST/DELETE /api/lnn_fav 真实入库，游客仅本地提示
 */
function LNN_toggleFav() {
    var LNN_star = document.getElementById('LNN_favStar');
    var LNN_city = document.getElementById('LNN_detailCity').textContent;
    var LNN_on = LNN_star.getAttribute('fill') !== '#ffd257';
    var LNN_user = LNN_getFavUser();
    if (!LNN_user) {
        LNN_star.setAttribute('fill', LNN_on ? '#ffd257' : 'rgba(255,255,255,.35)');
        LNN_toast(LNN_on ? '已收藏 ' + LNN_city + '（游客仅本地）' : '已取消收藏 ' + LNN_city);
        console.log('[LNN_detail] 游客收藏状态：' + LNN_city + ' = ' + LNN_on);
        return;
    }
    fetch('/api/lnn_fav', {
        method: LNN_on ? 'POST' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: LNN_user, city: LNN_city })
    }).then(function (LNN_r) { return LNN_r.json(); })
      .then(function (LNN_j) {
          console.log('[LNN_detail] 收藏接口响应：', LNN_j);
          if (LNN_j.code === 0) {
              LNN_star.setAttribute('fill', LNN_on ? '#ffd257' : 'rgba(255,255,255,.35)');
              LNN_toast(LNN_j.msg + ' ' + LNN_city);
          } else {
              LNN_toast(LNN_j.msg);
          }
      })
      .catch(function (LNN_e) {
          console.error('[LNN_detail] 收藏请求失败：', LNN_e);
          LNN_toast('网络异常，收藏失败');
      });
}

/**
 * 功能：初始化返回按钮与收藏按钮
 */
function LNN_initButtons() {
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) {
            history.back();
        } else {
            location.href = 'list.html';
        }
    });

    document.getElementById('LNN_btnFav').addEventListener('click', LNN_toggleFav);
    LNN_syncFavStar();
}

/**
 * 功能：页面初始化入口（URL 传参 → 先本地渲染 → 接口取数覆盖渲染 → 相关推荐 → 记录本地存储）
 */
function LNN_initDetailPage() {
    console.log('[LNN_detail] 详情页初始化，URL 参数：' + location.search);
    var LNN_city = LNN_getCityParam();
    LNN_initButtons();
    LNN_renderDetail(LNN_city);
    LNN_renderReco(LNN_city);
    // 详情接口（评分项10）：接口成功后用真实数据库数据覆盖本地模拟渲染
    LNN_fetchDetail(LNN_city).then(function (LNN_api) {
        if (LNN_api) { LNN_renderDetail(LNN_city, LNN_api); }
    });
    LNN_fetchReco().then(function (LNN_list) { LNN_renderReco(LNN_city, LNN_list); });
    localStorage.setItem('LNN_lastCity', LNN_city);
}

document.addEventListener('DOMContentLoaded', LNN_initDetailPage);
