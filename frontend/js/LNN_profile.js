/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-个人中心脚本（登录态渲染用户信息、收藏城市增删、退出登录）
*/

// LNN 收藏城市天气速览数据（与 detail.html 城市集一致，精简字段）
var LNN_CITY_BRIEF = {
    '大连':   { icon: 'cloudy', temp: 9,  desc: '多云转小雨' },
    '旅顺口区': { icon: 'rain',   temp: 8,  desc: '多云转小雨' },
    '北京':   { icon: 'sun',    temp: 3,  desc: '晴' },
    '上海':   { icon: 'cloud',  temp: 12, desc: '阴' },
    '广州':   { icon: 'cloudy', temp: 21, desc: '多云' },
    '成都':   { icon: 'rain',   temp: 14, desc: '小雨' },
    '杭州':   { icon: 'cloudy', temp: 13, desc: '多云转晴' },
    '西安':   { icon: 'sun',    temp: 6,  desc: '晴转多云' },
    '沈阳':   { icon: 'snow',   temp: -4, desc: '小雪' },
    '哈尔滨': { icon: 'snow',   temp: -10, desc: '阴转小雪' }
};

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
 * 功能：读取登录态（localStorage 优先，其次 sessionStorage，校验 7 天有效期）
 *       登录页保持的逻辑与此一致
 */
function LNN_getLoginState() {
    var LNN_raw = localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login');
    if (!LNN_raw) { return null; }
    try {
        var LNN_info = JSON.parse(LNN_raw);
        if (Date.now() - LNN_info.ts > 7 * 24 * 3600 * 1000) {
            localStorage.removeItem('LNN_login');
            return null;
        }
        return LNN_info;
    } catch (LNN_e) {
        return null;
    }
}

/**
 * 功能：渲染用户信息区（已登录显示昵称/用户名/登录态时长；未登录显示访客视图）
 */
function LNN_renderUser() {
    var LNN_state = LNN_getLoginState();
    if (LNN_state) {
        document.getElementById('LNN_userBox').style.display = 'flex';
        document.getElementById('LNN_guestBox').style.display = 'none';
        document.getElementById('LNN_userNick').textContent = LNN_state.user.nickname || LNN_state.user.username;
        document.getElementById('LNN_userName').textContent =
            '账号：' + LNN_state.user.username + '（已保持登录）';
        console.log('[LNN_profile] 登录态：', LNN_state.user);
    } else {
        document.getElementById('LNN_userBox').style.display = 'none';
        document.getElementById('LNN_guestBox').style.display = 'flex';
        console.log('[LNN_profile] 未登录，显示访客视图');
    }
    return LNN_state;
}

/**
 * 功能：读取收藏城市列表（localStorage LNN_favs，空则默认 ['大连','北京']）
 */
function LNN_getFavs() {
    try {
        var LNN_favs = JSON.parse(localStorage.getItem('LNN_favs'));
        if (Array.isArray(LNN_favs) && LNN_favs.length > 0) { return LNN_favs; }
    } catch (LNN_e) { /* 数据损坏则重置 */ }
    return ['大连', '北京'];
}

/**
 * 功能：渲染收藏城市网格（卡片点击跳详情；× 按钮删除收藏）
 */
function LNN_renderFavs() {
    var LNN_favs = LNN_getFavs();
    var LNN_html = '';
    if (LNN_favs.length === 0) {
        LNN_html = '<p class="LNN_fav_empty">还没有收藏城市，点击下方添加吧</p>';
    } else {
        LNN_favs.forEach(function (LNN_city, LNN_i) {
            var LNN_d = LNN_CITY_BRIEF[LNN_city] || { icon: 'cloudy', temp: '--', desc: '--' };
            LNN_html += '<a class="LNN_fav_item" href="detail.html?city=' + encodeURIComponent(LNN_city) + '" data-city="' + LNN_city + '" style="animation-delay:' + (LNN_i * 0.05) + 's">' +
                '<button class="LNN_fav_del" data-city="' + LNN_city + '" aria-label="删除收藏">×</button>' +
                '<p class="LNN_fav_city">' + LNN_city + '</p>' +
                '<img src="frontend/images/' + LNN_d.icon + '.svg" alt="' + LNN_d.desc + '">' +
                '<p class="LNN_fav_t">' + LNN_d.temp + '°</p>' +
                '<p class="LNN_fav_w">' + LNN_d.desc + '</p>' +
                '</a>';
        });
    }
    var LNN_grid = document.getElementById('LNN_favGrid');
    LNN_grid.innerHTML = LNN_html;

    // 事件委托：删除收藏（阻止跳详情）
    LNN_grid.addEventListener('click', function (LNN_e) {
        var LNN_del = LNN_e.target.closest('.LNN_fav_del');
        if (LNN_del) {
            LNN_e.preventDefault();
            LNN_e.stopPropagation();
            var LNN_city = LNN_del.getAttribute('data-city');
            var LNN_rest = LNN_getFavs().filter(function (LNN_c) { return LNN_c !== LNN_city; });
            localStorage.setItem('LNN_favs', JSON.stringify(LNN_rest));
            LNN_renderFavs();
            LNN_toast('已取消收藏 ' + LNN_city);
            console.log('[LNN_profile] 取消收藏：' + LNN_city + '，剩余：' + LNN_rest.join(','));
        }
    });
}

/**
 * 功能：退出登录：清空登录态并刷新为访客视图
 */
function LNN_initLogout() {
    document.getElementById('LNN_btnLogout').addEventListener('click', function () {
        localStorage.removeItem('LNN_login');
        sessionStorage.removeItem('LNN_login');
        LNN_renderUser();
        LNN_toast('已退出登录');
        console.log('[LNN_profile] 退出登录，登录态已清除');
    });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initProfilePage() {
    console.log('[LNN_profile] 个人中心初始化');
    LNN_renderUser();
    LNN_renderFavs();
    LNN_initLogout();
}

document.addEventListener('DOMContentLoaded', LNN_initProfilePage);
