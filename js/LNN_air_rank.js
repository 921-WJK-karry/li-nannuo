/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 功能：准点天气-全国空气质量排行榜页脚本（调用排行榜接口渲染 VS 卡与排名列表、最优/最差排序切换、当前城市高亮）
*/

// LNN 本地备用数据（接口异常时兜底）
var LNN_RANK_MOCK = [
    { rank: 1, city: '大连', province: '辽宁省', aqi: 55, level: '良' },
    { rank: 2, city: '北京', province: '北京市', aqi: 120, level: '轻度污染' },
    { rank: 3, city: '上海', province: '上海市', aqi: 55, level: '良' },
    { rank: 4, city: '哈尔滨', province: '黑龙江省', aqi: 45, level: '优' },
    { rank: 5, city: '三亚', province: '海南省', aqi: 18, level: '优' }
];
var LNN_rankData = null;      // 接口返回的完整列表（升序）
var LNN_rankAsc = true;       // 当前排序方向：true 最优在前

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
 * 功能：等级文本截短（"轻度污染"→"轻度"），用于对比卡与色丸
 */
function LNN_shortLevel(LNN_lv) {
    return String(LNN_lv || '').replace('污染', '');
}

/**
 * 功能：渲染最好/最差城市对比卡（绿橙 VS）
 */
function LNN_renderVs(LNN_best, LNN_worst) {
    document.getElementById('LNN_rkBestCity').textContent = LNN_best.city;
    document.getElementById('LNN_rkBestLevel').textContent = LNN_shortLevel(LNN_best.level);
    document.getElementById('LNN_rkBestVal').textContent = LNN_best.aqi;
    document.getElementById('LNN_rkWorstCity').textContent = LNN_worst.city;
    document.getElementById('LNN_rkWorstLevel').textContent = LNN_shortLevel(LNN_worst.level);
    document.getElementById('LNN_rkWorstVal').textContent = LNN_worst.aqi;
}

/**
 * 功能：渲染排名列表（按当前排序方向；当前城市整行置灰 + 定位图钉）
 */
function LNN_renderList() {
    var LNN_box = document.getElementById('LNN_rkList');
    var LNN_curCity = localStorage.getItem('LNN_lastCity') || '大连';
    var LNN_arr = LNN_rankAsc ? LNN_rankData : LNN_rankData.slice().reverse();
    var LNN_html = '';
    LNN_arr.forEach(function (LNN_d) {
        var LNN_cls = 'LNN_rk_row' + (LNN_d.city === LNN_curCity ? ' LNN_rk_cur' : '');
        LNN_html += '<li class="' + LNN_cls + '">' +
            '<span class="LNN_rk_num">' + LNN_d.rank + '</span>' +
            '<span class="LNN_rk_city">' + (LNN_d.city === LNN_curCity ? '<span class="LNN_rk_pin">📍</span>' : '') + LNN_d.city +
            '<span class="LNN_rk_prov">' + LNN_d.province + '</span></span>' +
            '<span class="LNN_rk_val">' + LNN_d.aqi + '</span>' +
            '<span class="LNN_rk_pill LNN_lv_' + LNN_shortLevel(LNN_d.level) + '">' + LNN_shortLevel(LNN_d.level) + '</span>' +
            '</li>';
    });
    LNN_box.innerHTML = LNN_html;
    // 排名方向切换后重新滚动到当前城市
    var LNN_curRow = LNN_box.querySelector('.LNN_rk_cur');
    if (LNN_curRow) { LNN_curRow.scrollIntoView({ block: 'center' }); }
}

/**
 * 功能：更新"更新时间"行为当前日期时间（YYYY-MM-DD HH:mm更新）
 */
function LNN_renderUpdateTime() {
    var LNN_n = new Date();
    var LNN_pad = function (LNN_v) { return String(LNN_v).padStart(2, '0'); };
    document.getElementById('LNN_rkUpdate').textContent =
        LNN_n.getFullYear() + '-' + LNN_pad(LNN_n.getMonth() + 1) + '-' + LNN_pad(LNN_n.getDate()) + ' ' +
        LNN_pad(LNN_n.getHours()) + ':' + LNN_pad(LNN_n.getMinutes()) + '更新';
}

/**
 * 功能：加载排行榜数据（调用本地后端 /api/lnn_air_rank，失败回退本地模拟数据）
 */
function LNN_loadRank() {
    fetch('/api/lnn_air_rank')
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.list && LNN_res.data.list.length > 0) {
                LNN_rankData = LNN_res.data.list;
                console.log('[LNN_rank] 排行榜接口返回 ' + LNN_rankData.length + ' 城，最优 ' + LNN_res.data.best.city + ' / 最差 ' + LNN_res.data.worst.city);
                LNN_renderVs(LNN_res.data.best, LNN_res.data.worst);
            } else {
                console.log('[LNN_rank] 排行榜接口无数据(' + (LNN_res.msg || '') + ')，使用本地模拟数据');
                LNN_rankData = LNN_RANK_MOCK;
                LNN_renderVs(LNN_RANK_MOCK[0], LNN_RANK_MOCK[LNN_RANK_MOCK.length - 1]);
            }
            LNN_renderList();
        })
        .catch(function (LNN_e) {
            console.error('[LNN_rank] 排行榜接口请求失败：' + LNN_e.message + '，使用本地数据');
            LNN_rankData = LNN_RANK_MOCK;
            LNN_renderVs(LNN_RANK_MOCK[0], LNN_RANK_MOCK[LNN_RANK_MOCK.length - 1]);
            LNN_renderList();
        });
}

/**
 * 功能：初始化交互（排序切换、分享按钮），JS 交互效果
 */
function LNN_initRankInteractions() {
    document.getElementById('LNN_rkSort').addEventListener('click', function () {
        LNN_rankAsc = !LNN_rankAsc;
        document.getElementById('LNN_rkSort').childNodes[0].textContent = LNN_rankAsc ? '空气最优 ' : '空气最差 ';
        document.getElementById('LNN_rkSortArrow').textContent = LNN_rankAsc ? '▲▼' : '▼▲';
        LNN_renderList();
        LNN_toast(LNN_rankAsc ? '已按空气质量最优排序' : '已按空气质量最差排序');
        console.log('[LNN_rank] 排序切换：' + (LNN_rankAsc ? '最优' : '最差'));
    });
    document.getElementById('LNN_rkShare').addEventListener('click', function () {
        LNN_toast('排行榜分享功能开发中');
        console.log('[LNN_rank] 分享按钮点击');
    });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initRankPage() {
    console.log('[LNN_rank] 全国空气质量排行榜页初始化');
    LNN_renderUpdateTime();
    LNN_initRankInteractions();
    LNN_loadRank();
}

document.addEventListener('DOMContentLoaded', LNN_initRankPage);
