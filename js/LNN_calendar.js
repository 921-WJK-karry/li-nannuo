/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-万年历页脚本（月历网格渲染、农历节日标注、日期点击联动宜忌黄历卡片）
*/

// LNN 月历数据（页面加载后由 /api/lnn_calendar 接口数据替换；接口异常时兜底）
var LNN_MONTH = [
    { day: 29, lunar: '廿一', out: true,  weekend: true },
    { day: 30, lunar: '廿二', out: true },
    { day: 1,  lunar: '廿三' },
    { day: 2,  lunar: '廿四' },
    { day: 3,  lunar: '廿五' },
    { day: 4,  lunar: '廿六', today: true },
    { day: 5,  lunar: '廿七', weekend: true },
    { day: 6,  lunar: '廿八', weekend: true },
    { day: 7,  lunar: '大雪', term: true },
    { day: 8,  lunar: '三十' },
    { day: 9,  lunar: '冬月' },
    { day: 10, lunar: '初二' },
    { day: 11, lunar: '初三' },
    { day: 12, lunar: '初四', weekend: true },
    { day: 13, lunar: '初五', weekend: true },
    { day: 14, lunar: '初六' },
    { day: 15, lunar: '初七' },
    { day: 16, lunar: '初八' },
    { day: 17, lunar: '初九' },
    { day: 18, lunar: '初十' },
    { day: 19, lunar: '十一', weekend: true },
    { day: 20, lunar: '十二', weekend: true },
    { day: 21, lunar: '十三' },
    { day: 22, lunar: '冬至', term: true },
    { day: 23, lunar: '十五' },
    { day: 24, lunar: '平安夜', festival: true },
    { day: 25, lunar: '圣诞节', festival: true },
    { day: 26, lunar: '十八', weekend: true },
    { day: 27, lunar: '十九', weekend: true },
    { day: 28, lunar: '二十' },
    { day: 29, lunar: '廿一' },
    { day: 30, lunar: '廿二' },
    { day: 31, lunar: '二九', festival: true },
    { day: 1,  lunar: '元旦', festival: true, rest: true, out: false },
    { day: 2,  lunar: '廿五', rest: true }
];

// LNN 选中日期的宜忌详情（接口返回后按天重建；默认 12月4日）
var LNN_DETAIL = {
    4:  { title: '十月廿六', meta: '第49周 周五 丙午年 己亥月 壬子日[属马]',
          yi: '嫁娶 造车器 出行 会亲友 移徙 入宅 修造…', ji: '开市 纳采 造庙 安床 开渠 安葬' },
    22: { title: '冬月十三', meta: '第52周 周一 丙午年 己亥月 冬至日',
          yi: '进补 祭祀 会亲友 安床', ji: '开市 出行 掘井' },
    1:  { title: '十月廿三', meta: '第49周 周二 丙午年 己亥月 甲辰日',
          yi: '打扫 沐浴 破屋', ji: '嫁娶 开市' }
};

var LNN_DEFAULT_DETAIL = {
    title: '十月廿六', meta: '第49周 周五 丙午年 己亥月 壬子日[属马]',
    yi: '出行 打扫 会亲友', ji: '诸事不宜'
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
 * 功能：渲染月历网格（周末红字、节日/节气着色、休徽章、今天高亮）
 */
function LNN_renderCalendar() {
    var LNN_grid = document.getElementById('LNN_daysGrid');
    var LNN_html = '';
    var LNN_todayDate = new Date().getDate();   // 动态取系统日期，避免写死"今天"过期
    LNN_MONTH.forEach(function (LNN_d, LNN_i) {
        var LNN_cls = 'LNN_day_cell';
        if (LNN_d.out) { LNN_cls += ' LNN_out'; }
        if (LNN_d.weekend) { LNN_cls += ' LNN_weekend'; }
        if (!LNN_d.out && LNN_d.day === LNN_todayDate) { LNN_cls += ' LNN_day_on'; }
        var LNN_lunarCls = 'LNN_day_lunar';
        if (LNN_d.term) { LNN_lunarCls += ' LNN_term'; }
        if (LNN_d.festival) { LNN_lunarCls += ' LNN_festival'; }
        var LNN_rest = LNN_d.rest ? '<i class="LNN_day_rest">休</i>' : '';
        LNN_html += '<div class="' + LNN_cls + '" data-idx="' + LNN_i + '" data-day="' + LNN_d.day + '" style="animation-delay:' + (LNN_i * 0.012) + 's">' +
            '<p class="LNN_day_num">' + LNN_d.day + LNN_rest + '</p>' +
            '<p class="' + LNN_lunarCls + '">' + LNN_d.lunar + '</p>' +
            '</div>';
    });
    LNN_grid.innerHTML = LNN_html;
}

/**
 * 功能：更新宜忌黄历详情卡片
 */
function LNN_showDetail(LNN_day) {
    var LNN_d = LNN_DETAIL[LNN_day] || LNN_DEFAULT_DETAIL;
    document.getElementById('LNN_lunarTitle').textContent = LNN_d.title;
    document.getElementById('LNN_lunarMeta').textContent = LNN_d.meta;
    document.getElementById('LNN_yiText').textContent = LNN_d.yi;
    document.getElementById('LNN_jiText').textContent = LNN_d.ji;
    console.log('[LNN_calendar] 查看日期 ' + LNN_day + ' 日黄历：' + LNN_d.title);
}

/**
 * 功能：初始化日期格点击联动（选中红块迁移 + 详情卡更新），JS 交互效果
 */
function LNN_initDayClick() {
    document.getElementById('LNN_daysGrid').addEventListener('click', function (LNN_e) {
        var LNN_cell = LNN_e.target.closest('.LNN_day_cell');
        if (!LNN_cell) { return; }
        var LNN_prev = document.querySelector('.LNN_day_cell.LNN_day_on');
        if (LNN_prev) { LNN_prev.classList.remove('LNN_day_on'); }
        LNN_cell.classList.add('LNN_day_on');
        LNN_showDetail(Number(LNN_cell.getAttribute('data-day')));
    });
}

/**
 * 功能：初始化按钮交互（回到今天、查看黄历、更多）
 */
function LNN_initInteractions() {
    document.getElementById('LNN_calRefresh').addEventListener('click', function () {
        var LNN_today = new Date().getDate();
        var LNN_first = document.querySelector('.LNN_day_cell[data-day="' + LNN_today + '"]:not(.LNN_out)');
        var LNN_prev = document.querySelector('.LNN_day_cell.LNN_day_on');
        if (LNN_prev) { LNN_prev.classList.remove('LNN_day_on'); }
        if (LNN_first) { LNN_first.classList.add('LNN_day_on'); }
        LNN_showDetail(LNN_today);
        LNN_toast('已回到今天：12月' + LNN_today + '日');
        console.log('[LNN_calendar] 回到今天');
    });
    document.getElementById('LNN_almanacBtn').addEventListener('click', function (LNN_e) {
        LNN_e.preventDefault();
        LNN_toast('完整黄历页开发中');
        console.log('[LNN_calendar] 查看黄历点击');
    });
    document.getElementById('LNN_cdMore').addEventListener('click', function (LNN_e) {
        LNN_e.preventDefault();
        // 跳转节日节气页（法定节假日/节气/其他节日，接口驱动）
        window.location.href = 'festival.html';
        console.log('[LNN_calendar] 倒数日：跳转 festival.html');
    });
}

/**
 * 功能：从本地后端加载月历数据（数据库驱动渲染），失败回退截图同款本地数据
 */
function LNN_loadAlmanac() {
    fetch('/api/lnn_calendar?month=2026-12')
        .then(function (LNN_r) { return LNN_r.json(); })
        .then(function (LNN_res) {
            if (LNN_res.code === 0 && LNN_res.data && LNN_res.data.length > 0) {
                console.log('[LNN_calendar] 月历接口返回 ' + LNN_res.data.length + ' 格（数据库驱动）');
                var LNN_detail = {};
                LNN_MONTH = LNN_res.data.map(function (LNN_d) {
                    var LNN_wd = new Date(LNN_d.LNN_solar_date).getDay();
                    LNN_detail[LNN_d.LNN_day] = {
                        title: LNN_d.LNN_lunar_text,
                        meta: LNN_d.LNN_solar_date.slice(5).replace('-', '月') + '日 周' + '日一二三四五六'[LNN_wd] + ' 丙午年 己亥月',
                        yi: LNN_d.LNN_yi || '出行 打扫 会亲友',
                        ji: LNN_d.LNN_ji || '诸事不宜'
                    };
                    return {
                        day: LNN_d.LNN_day, lunar: LNN_d.LNN_lunar_text,
                        out: !!LNN_d.LNN_out, weekend: !!LNN_d.LNN_weekend,
                        term: !!LNN_d.LNN_term, festival: !!LNN_d.LNN_festival,
                        rest: !!LNN_d.LNN_rest
                    };
                });
                LNN_DETAIL = LNN_detail;
                LNN_renderCalendar();
            } else {
                console.log('[LNN_calendar] 月历接口无数据(' + (LNN_res.msg || '') + ')，使用截图同款本地数据');
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_calendar] 月历接口请求失败：' + LNN_e.message + '，使用本地数据');
        });
}

/**
 * 功能：页面初始化入口
 */
function LNN_initCalendarPage() {
    console.log('[LNN_calendar] 万年历页初始化');
    LNN_renderCalendar();
    LNN_initDayClick();
    LNN_initInteractions();
    LNN_loadAlmanac();
}

document.addEventListener('DOMContentLoaded', LNN_initCalendarPage);
