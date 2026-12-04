/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-城市列表页脚本（分类筛选 + 卡片列表渲染 + 分页）
*/

// LNN 本地备用模拟数据（接口异常时兜底；icon 对应 images/ 下本地 SVG）
var LNN_MOCK = [
    { city: '大连',   region: '东北', icon: 'cloudy', weather: '多云',   low: 0,  high: 9,  aqi: 55,  aqiText: '良',   wind: '北风4级' },
    { city: '沈阳',   region: '东北', icon: 'snow',   weather: '小雪',   low: -5, high: 2,  aqi: 78,  aqiText: '良',   wind: '西北风3级' },
    { city: '长春',   region: '东北', icon: 'snow',   weather: '中雪',   low: -9, high: -1, aqi: 91,  aqiText: '良',   wind: '西南风2级' },
    { city: '哈尔滨', region: '东北', icon: 'sun',    weather: '晴',     low: -14, high: -4, aqi: 42, aqiText: '优',   wind: '西北风3级' },
    { city: '北京',   region: '华北', icon: 'sun',    weather: '晴',     low: -2, high: 6,  aqi: 66,  aqiText: '良',   wind: '北风2级' },
    { city: '天津',   region: '华北', icon: 'cloud',  weather: '阴',     low: 0,  high: 7,  aqi: 72,  aqiText: '良',   wind: '东北风3级' },
    { city: '石家庄', region: '华北', icon: 'cloud',  weather: '阴转小雪', low: -1, high: 5, aqi: 104, aqiText: '轻度污染', wind: '南风2级' },
    { city: '太原',   region: '华北', icon: 'sun',    weather: '晴',     low: -4, high: 4,  aqi: 85,  aqiText: '良',   wind: '西北风3级' },
    { city: '上海',   region: '华东', icon: 'cloudy', weather: '多云',   low: 6,  high: 13, aqi: 47,  aqiText: '优',   wind: '东风3级' },
    { city: '南京',   region: '华东', icon: 'rain',   weather: '小雨',   low: 4,  high: 11, aqi: 58,  aqiText: '良',   wind: '东南风3级' },
    { city: '杭州',   region: '华东', icon: 'cloudy', weather: '多云',   low: 7,  high: 14, aqi: 52,  aqiText: '良',   wind: '东北风2级' },
    { city: '青岛',   region: '华东', icon: 'sun',    weather: '晴',     low: 1,  high: 8,  aqi: 38,  aqiText: '优',   wind: '北风5级' },
    { city: '厦门',   region: '华东', icon: 'sun',    weather: '晴',     low: 14, high: 22, aqi: 35,  aqiText: '优',   wind: '东北风4级' },
    { city: '广州',   region: '华南', icon: 'rain',   weather: '小雨',   low: 15, high: 22, aqi: 44,  aqiText: '优',   wind: '北风3级' },
    { city: '深圳',   region: '华南', icon: 'cloudy', weather: '多云',   low: 17, high: 24, aqi: 31,  aqiText: '优',   wind: '东风3级' },
    { city: '海口',   region: '华南', icon: 'sun',    weather: '晴',     low: 19, high: 26, aqi: 28,  aqiText: '优',   wind: '东北风3级' },
    { city: '武汉',   region: '华中', icon: 'rain',   weather: '中雨',   low: 5,  high: 12, aqi: 62,  aqiText: '良',   wind: '北风3级' },
    { city: '长沙',   region: '华中', icon: 'rain',   weather: '小雨',   low: 6,  high: 13, aqi: 69,  aqiText: '良',   wind: '西北风2级' },
    { city: '郑州',   region: '华中', icon: 'cloud',  weather: '阴',     low: 1,  high: 9,  aqi: 96,  aqiText: '良',   wind: '南风2级' },
    { city: '成都',   region: '西南', icon: 'cloud',  weather: '阴',     low: 8,  high: 14, aqi: 88,  aqiText: '良',   wind: '静风' },
    { city: '重庆',   region: '西南', icon: 'cloud',  weather: '阴',     low: 9,  high: 15, aqi: 74,  aqiText: '良',   wind: '静风' },
    { city: '昆明',   region: '西南', icon: 'sun',    weather: '晴',     low: 4,  high: 18, aqi: 26,  aqiText: '优',   wind: '西南风3级' },
    { city: '西安',   region: '西北', icon: 'snow',   weather: '小雪',   low: -1, high: 5,  aqi: 99,  aqiText: '良',   wind: '东北风2级' },
    { city: '兰州',   region: '西北', icon: 'sun',    weather: '晴',     low: -6, high: 3,  aqi: 56,  aqiText: '良',   wind: '西风3级' },
    { city: '乌鲁木齐', region: '西北', icon: 'snow',  weather: '小雪',   low: -10, high: -2, aqi: 63, aqiText: '良',  wind: '西北风4级' },
    { city: '拉萨',   region: '西北', icon: 'sun',    weather: '晴',     low: -8, high: 9,  aqi: 18,  aqiText: '优',   wind: '西风4级' }
];

var LNN_PAGE_SIZE = 8;      // 每页卡片数
var LNN_curRegion = '全部'; // 当前筛选分类
var LNN_curPage = 1;        // 当前页码
var LNN_curKw = '';         // 当前搜索关键词（空 = 不搜索）
var LNN_API_BASE = 'http://localhost:8324';   // 后端地址（评分项10：列表/搜索接口）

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
 * 功能：按当前分类过滤数据，返回过滤后的列表
 */
function LNN_filterData(LNN_data) {
    if (LNN_curRegion === '全部') { return LNN_data; }
    return LNN_data.filter(function (LNN_item) {
        return LNN_item.region === LNN_curRegion;
    });
}

/**
 * 功能：渲染当前页的城市卡片列表
 */
function LNN_renderCards(LNN_data) {
    var LNN_grid = document.getElementById('LNN_cityGrid');
    var LNN_start = (LNN_curPage - 1) * LNN_PAGE_SIZE;
    var LNN_rows = LNN_data.slice(LNN_start, LNN_start + LNN_PAGE_SIZE);

    if (LNN_rows.length === 0) {
        LNN_grid.innerHTML = '<p class="LNN_empty">该分类下暂无城市数据</p>';
        return;
    }

    var LNN_html = '';
    LNN_rows.forEach(function (LNN_item, LNN_i) {
        LNN_html += '<a class="LNN_city_card" href="detail.html?city=' + encodeURIComponent(LNN_item.city) + '" style="animation-delay:' + (LNN_i * 0.04) + 's">' +
            '<div class="LNN_cc_top">' +
                '<span class="LNN_cc_city">' + LNN_item.city + '</span>' +
                '<span class="LNN_cc_region">' + LNN_item.region + '</span>' +
            '</div>' +
            '<div class="LNN_cc_mid">' +
                '<img src="frontend/images/' + LNN_item.icon + '.svg" alt="' + LNN_item.weather + '">' +
                '<span class="LNN_cc_temp">' + LNN_item.low + '~' + LNN_item.high + '°</span>' +
            '</div>' +
            '<p class="LNN_cc_weather">' + LNN_item.weather + '</p>' +
            '<div class="LNN_cc_bottom">' +
                '<span class="LNN_cc_aqi LNN_aqi_' + (LNN_item.aqi <= 50 ? 1 : (LNN_item.aqi <= 100 ? 2 : 3)) + '">' + LNN_item.aqiText + ' ' + LNN_item.aqi + '</span>' +
                '<span class="LNN_cc_wind">' + LNN_item.wind + '</span>' +
            '</div>' +
            '</a>';
    });
    LNN_grid.innerHTML = LNN_html;
}

/**
 * 功能：渲染分页控件（页码 + 上一页/下一页状态）
 */
function LNN_renderPagination(LNN_data) {
    var LNN_total = Math.max(1, Math.ceil(LNN_data.length / LNN_PAGE_SIZE));
    if (LNN_curPage > LNN_total) { LNN_curPage = LNN_total; }
    var LNN_box = document.getElementById('LNN_pageNums');
    var LNN_html = '';
    for (var LNN_i = 1; LNN_i <= LNN_total; LNN_i++) {
        LNN_html += '<button class="LNN_page_num' + (LNN_i === LNN_curPage ? ' LNN_num_on' : '') + '" data-page="' + LNN_i + '">' + LNN_i + '</button>';
    }
    LNN_box.innerHTML = LNN_html;
    document.getElementById('LNN_prevBtn').classList.toggle('LNN_disabled', LNN_curPage === 1);
    document.getElementById('LNN_nextBtn').classList.toggle('LNN_disabled', LNN_curPage === LNN_total);
}

/**
 * 功能：优先调用后端列表/搜索接口取城市数据（MySQL 真实数据），接口异常时回退本地模拟过滤
 *       -有关键词 → GET /api/lnn_city_search?kw=xx（搜索接口）
 *       -无关键词有区域 → GET /api/lnn_city_list?region=xx（列表接口+区域过滤）
 *       -默认 → GET /api/lnn_city_list?page=1&size=100（列表接口）
 */
async function LNN_getFiltered() {
    try {
        var LNN_url;
        if (LNN_curKw) {
            LNN_url = LNN_API_BASE + '/api/lnn_city_search?kw=' + encodeURIComponent(LNN_curKw) + '&size=100';
        } else if (LNN_curRegion !== '全部') {
            LNN_url = LNN_API_BASE + '/api/lnn_city_list?region=' + encodeURIComponent(LNN_curRegion) + '&size=100';
        } else {
            LNN_url = LNN_API_BASE + '/api/lnn_city_list?page=1&size=100';
        }
        console.log('[LNN_list] 请求列表/搜索接口：' + LNN_url);
        const LNN_res = await fetch(LNN_url);
        const LNN_j = await LNN_res.json();
        console.log('[LNN_list] 接口响应：', LNN_j);
        if (LNN_j.code === 0 && LNN_j.data && Array.isArray(LNN_j.data.list)) {
            return LNN_j.data.list.map(function (LNN_r) {
                return {
                    city: LNN_r.city, region: LNN_r.region, icon: LNN_r.icon, weather: LNN_r.weather,
                    low: LNN_r.low, high: LNN_r.high, aqi: LNN_r.aqi, aqiText: LNN_r.aqiText, wind: LNN_r.wind
                };
            });
        }
        console.log('[LNN_list] 接口返回异常，回退本地模拟：' + (LNN_j.msg || ''));
    } catch (LNN_e) {
        console.error('[LNN_list] 接口请求失败，回退本地模拟：' + LNN_e.message);
    }
    return LNN_filterData(LNN_MOCK);
}

/**
 * 功能：刷新列表与分页（筛选/搜索/翻页后调用），接口数据驱动渲染并回滚到列表顶部
 */
function LNN_refreshList() {
    LNN_getFiltered().then(function (LNN_data) {
        LNN_renderCards(LNN_data);
        LNN_renderPagination(LNN_data);
        document.getElementById('LNN_totalNum').textContent = '共 ' + LNN_data.length + ' 城';
        document.getElementById('LNN_cityGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

/**
 * 功能：初始化分类筛选 chips 点击切换
 */
function LNN_initFilter() {
    document.getElementById('LNN_filterScroll').addEventListener('click', function (LNN_e) {
        var LNN_chip = LNN_e.target.closest('.LNN_filter_chip');
        if (!LNN_chip) { return; }
        Array.prototype.forEach.call(LNN_chip.parentNode.children, function (LNN_c) {
            LNN_c.classList.remove('LNN_chip_on');
        });
        LNN_chip.classList.add('LNN_chip_on');
        LNN_curRegion = LNN_chip.getAttribute('data-region');
        LNN_curPage = 1;
        console.log('[LNN_list] 切换分类：' + LNN_curRegion);
        LNN_refreshList();
    });
}

/**
 * 功能：初始化分页按钮（页码点击 / 上一页 / 下一页）
 */
function LNN_initPagination() {
    document.getElementById('LNN_pageNums').addEventListener('click', function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('.LNN_page_num');
        if (!LNN_btn) { return; }
        LNN_curPage = Number(LNN_btn.getAttribute('data-page'));
        console.log('[LNN_list] 跳转页码：' + LNN_curPage);
        LNN_refreshList();
    });
    document.getElementById('LNN_prevBtn').addEventListener('click', function () {
        if (LNN_curPage > 1) {
            LNN_curPage--;
            console.log('[LNN_list] 上一页：' + LNN_curPage);
            LNN_refreshList();
        }
    });
    document.getElementById('LNN_nextBtn').addEventListener('click', function () {
        var LNN_data = LNN_filterData(LNN_MOCK);
        if (LNN_curPage < Math.ceil(LNN_data.length / LNN_PAGE_SIZE)) {
            LNN_curPage++;
            console.log('[LNN_list] 下一页：' + LNN_curPage);
            LNN_refreshList();
        }
    });
}

/**
 * 功能：初始化搜索框（输入回车或点击搜索触发 /api/lnn_city_search 关键词搜索）
 */
function LNN_initSearch() {
    var LNN_input = document.getElementById('LNN_searchInput');
    LNN_input.addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key !== 'Enter') { return; }
        LNN_curKw = LNN_input.value.trim();
        LNN_curPage = 1;
        console.log('[LNN_list] 搜索关键词：' + (LNN_curKw || '(清空，恢复列表)'));
        LNN_refreshList();
    });
    LNN_input.addEventListener('input', function () {
        if (LNN_input.value.trim() === '' && LNN_curKw !== '') {
            LNN_curKw = '';
            LNN_curPage = 1;
            LNN_refreshList();
        }
    });
}

/**
 * 功能：尝试从 Supabase 拉取城市+每日预报合并数据，失败回退本地模拟
 */
function LNN_loadCities() {
    LNN_apiGet('lnn_city', '?select=*&order=sort_order.asc')
        .then(function (LNN_res) {
            console.log('[LNN_list] Supabase 备用数据源状态：', LNN_res.code === 0 ? '可用' : '未配置（使用 MySQL 接口/本地模拟）');
            LNN_refreshList();
        });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initListPage() {
    console.log('[LNN_list] 城市列表页初始化');
    LNN_initFilter();
    LNN_initSearch();
    LNN_initPagination();
    LNN_loadCities();
}

document.addEventListener('DOMContentLoaded', LNN_initListPage);
