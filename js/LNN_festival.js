/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-11 | 大模型：GLM-5.3-Flash
 功能：准点天气-节日节气页脚本（三选项卡切换、调用节日接口渲染卡片、距离节日天数动态倒计时）
*/

// LNN 法定节假日本地备用数据（接口异常时兜底，与截图同款）
var LNN_FEST_MOCK = {
    legal: [
        { LNN_name: '元旦', LNN_date_text: '1月1日', LNN_lunar_text: '农历冬月廿四', LNN_holiday_text: '1月1日-1月3日', LNN_days_text: '共3天', LNN_swap_text: '', LNN_date_sort: '2027-01-01' },
        { LNN_name: '春节', LNN_date_text: '2月6日', LNN_lunar_text: '农历正月初一', LNN_holiday_text: '2月5日-2月13日', LNN_days_text: '共9天', LNN_swap_text: '调休：1月31日(周日)、2月14日(周日)上班', LNN_date_sort: '2027-02-06' },
        { LNN_name: '清明节', LNN_date_text: '4月5日', LNN_lunar_text: '农历二月廿九', LNN_holiday_text: '4月3日-4月5日', LNN_days_text: '共3天', LNN_swap_text: '', LNN_date_sort: '2027-04-05' },
        { LNN_name: '劳动节', LNN_date_text: '5月1日', LNN_lunar_text: '农历三月廿五', LNN_holiday_text: '5月1日-5月5日', LNN_days_text: '共5天', LNN_swap_text: '调休：5月8日(周六)上班', LNN_date_sort: '2027-05-01' },
        { LNN_name: '端午节', LNN_date_text: '6月9日', LNN_lunar_text: '农历五月初五', LNN_holiday_text: '6月9日', LNN_days_text: '共1天', LNN_swap_text: '', LNN_date_sort: '2027-06-09' },
        { LNN_name: '中秋节', LNN_date_text: '9月15日', LNN_lunar_text: '农历八月十五', LNN_holiday_text: '9月15日', LNN_days_text: '共1天', LNN_swap_text: '', LNN_date_sort: '2027-09-15' },
        { LNN_name: '国庆节', LNN_date_text: '10月1日', LNN_lunar_text: '农历九月初二', LNN_holiday_text: '10月1日-10月7日', LNN_days_text: '共7天', LNN_swap_text: '调休：9月26日(周日)、10月9日(周六)上班', LNN_date_sort: '2027-10-01' }
    ]
};
var LNN_festType = 'legal';   // 当前选项卡类型
var LNN_festCache = {};       // 各选项卡数据缓存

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
 * 功能：计算"还有 N 天"倒计时（目标日期 - 今天，向上取整；已过期显示 0）
 */
function LNN_daysLeft(LNN_sort) {
    var LNN_target = new Date(LNN_sort + 'T00:00:00').getTime();
    var LNN_today = new Date();
    LNN_today = new Date(LNN_today.getFullYear(), LNN_today.getMonth(), LNN_today.getDate()).getTime();
    return Math.max(0, Math.ceil((LNN_target - LNN_today) / 86400000));
}

/**
 * 功能：渲染节日卡片列表（法定节假日含假期/调休明细；节气与其他节日仅名称日期）
 */
function LNN_renderList(LNN_rows) {
    var LNN_box = document.getElementById('LNN_fvList');
    var LNN_html = '';
    LNN_rows.forEach(function (LNN_d) {
        var LNN_isJieqi = LNN_festType === 'jieqi';
        var LNN_htmlDate = '<p class="LNN_fv_date_row">' +
            '<span class="LNN_fv_date">' + LNN_d.LNN_date_text + '</span>' +
            (LNN_d.LNN_lunar_text ? '<span class="LNN_fv_lunar">' + LNN_d.LNN_lunar_text + '</span>' : '') +
            '<span class="LNN_fv_count">还有<b>' + LNN_daysLeft(LNN_d.LNN_date_sort) + '</b>天</span>' +
            '</p>';
        if (LNN_isJieqi) {
            // 节气：无农历/假期明细
            LNN_htmlDate = '<p class="LNN_fv_date_row">' +
                '<span class="LNN_fv_date">' + LNN_d.LNN_date_text + '</span>' +
                '<span class="LNN_fv_count">还有<b>' + LNN_daysLeft(LNN_d.LNN_date_sort) + '</b>天</span>' +
                '</p>';
        }
        LNN_html += '<div class="LNN_fv_card">' +
            '<p class="LNN_fv_name">' + LNN_d.LNN_name + '</p>' +
            LNN_htmlDate +
            (LNN_d.LNN_holiday_text ? '<p class="LNN_fv_holiday">假期：<b>' + LNN_d.LNN_holiday_text + '</b> ' + LNN_d.LNN_days_text + '</p>' : '') +
            (LNN_d.LNN_swap_text ? '<p class="LNN_fv_swap">' + LNN_d.LNN_swap_text + '</p>' : '') +
            '</div>';
    });
    LNN_box.innerHTML = LNN_html;
    // 年份标签取第一条数据年份
    if (LNN_rows.length && LNN_rows[0].LNN_date_sort) {
        document.getElementById('LNN_fvYear').textContent = LNN_rows[0].LNN_date_sort.slice(0, 4) + '年';
    }
}

/**
 * 功能：按选项卡类型加载节日数据（调用本地后端 /api/lnn_festival，失败回退本地模拟数据；已缓存不重复请求）
 */
function LNN_loadFestival(LNN_type) {
    if (LNN_festCache[LNN_type]) { LNN_renderList(LNN_festCache[LNN_type]); return; }
    fetch('/api/lnn_festival?type=' + LNN_type)
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                console.log('[LNN_festival] 节日接口返回 ' + LNN_res.data.length + ' 条（' + LNN_type + '）');
                LNN_festCache[LNN_type] = LNN_res.data;
                LNN_renderList(LNN_res.data);
            } else {
                console.log('[LNN_festival] 节日接口无数据(' + (LNN_res.msg || '') + ')，使用本地模拟数据');
                LNN_festCache[LNN_type] = LNN_FEST_MOCK.legal;
                LNN_renderList(LNN_FEST_MOCK.legal);
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_festival] 节日接口请求失败：' + LNN_e.message + '，使用本地数据');
            LNN_festCache[LNN_type] = LNN_FEST_MOCK.legal;
            LNN_renderList(LNN_FEST_MOCK.legal);
        });
}

/**
 * 功能：初始化选项卡切换与页面交互
 */
function LNN_initFestivalPage() {
    console.log('[LNN_festival] 节日节气页初始化');
    document.getElementById('LNN_fvTabs').addEventListener('click', function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('.LNN_fv_tab');
        if (!LNN_btn) { return; }
        Array.prototype.forEach.call(document.querySelectorAll('.LNN_fv_tab'), function (LNN_b) {
            LNN_b.classList.remove('LNN_fv_tab_on');
        });
        LNN_btn.classList.add('LNN_fv_tab_on');
        LNN_festType = LNN_btn.getAttribute('data-type');
        console.log('[LNN_festival] 切换选项卡：' + LNN_festType);
        LNN_loadFestival(LNN_festType);
    });
    LNN_loadFestival(LNN_festType);
}

document.addEventListener('DOMContentLoaded', LNN_initFestivalPage);
