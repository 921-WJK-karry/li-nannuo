/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-后台管理脚本（鉴权拦截、仪表盘图表、城市/用户/收藏 3 实体增删改查+搜索+分页）
*/

var LNN_API_BASE = 'http://localhost:8324';
var LNN_token = '';      // 登录令牌（登录接口签发，服务端 Map 校验）
var LNN_curUser = null;  // 当前登录用户
var LNN_charts = {};     // ECharts 实例缓存

/* ==================== 鉴权与请求封装 ==================== */

/**
 * 功能：读取登录态（localStorage / sessionStorage 的 LNN_login），未登录跳转登录页（鉴权拦截）
 */
function LNN_checkLogin() {
    var LNN_raw = localStorage.getItem('LNN_login') || sessionStorage.getItem('LNN_login');
    if (!LNN_raw) { return false; }
    try {
        var LNN_obj = JSON.parse(LNN_raw);
        if (LNN_obj && LNN_obj.token) {
            LNN_token = LNN_obj.token;
            LNN_curUser = LNN_obj.user;
            return true;
        }
    } catch (LNN_e) { /* 数据损坏按未登录处理 */ }
    return false;
}

/**
 * 功能：带 token 的请求头（后台接口统一校验 Authorization: Bearer <token>）
 */
function LNN_authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + LNN_token };
}

/**
 * 功能：统一请求封装，401 未登录时清除本地登录态并跳转登录页
 */
function LNN_api(LNN_url, LNN_opts) {
    return fetch(LNN_API_BASE + LNN_url, LNN_opts).then(function (LNN_r) {
        if (LNN_r.status === 401) {
            console.error('[LNN_admin] 接口返回 401，登录已失效，跳转登录页');
            localStorage.removeItem('LNN_login');
            sessionStorage.removeItem('LNN_login');
            alert('登录已失效，请重新登录');
            location.href = 'login.html';
            throw new Error('401 未登录');
        }
        return LNN_r.json();
    });
}

/**
 * 功能：全局轻提示 toast，2 秒后自动消失
 */
function LNN_toast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2000);
}

/* ==================== 侧边导航切换 ==================== */

/**
 * 功能：左侧导航切换显示对应管理区块
 */
function LNN_switchSec(LNN_name) {
    var LNN_titles = { dash: '仪表盘', city: '城市管理', user: '用户管理', fav: '收藏管理' };
    document.querySelectorAll('.LNN_adm_sec').forEach(function (LNN_s) { LNN_s.classList.remove('LNN_sec_on'); });
    document.getElementById('LNN_sec' + LNN_name.charAt(0).toUpperCase() + LNN_name.slice(1)).classList.add('LNN_sec_on');
    document.querySelectorAll('.LNN_adm_nav_item').forEach(function (LNN_n) {
        LNN_n.classList.toggle('LNN_nav_on', LNN_n.getAttribute('data-sec') === LNN_name);
    });
    document.getElementById('LNN_admTitle').textContent = LNN_titles[LNN_name];
    if (LNN_name === 'dash') { LNN_loadStat(); }
}

/* ==================== 仪表盘（图表由统计接口真实数据驱动） ==================== */

/**
 * 功能：加载仪表盘统计卡片与三张 ECharts 图表（数据来自 GET /api/lnn_admin_stat）
 */
function LNN_loadStat() {
    LNN_api('/api/lnn_admin_stat', { headers: LNN_authHeaders() })
        .then(function (LNN_j) {
            console.log('[LNN_admin] 统计接口响应：', LNN_j);
            if (LNN_j.code !== 0) { LNN_toast(LNN_j.msg || '统计查询失败'); return; }
            const LNN_d = LNN_j.data;
            document.getElementById('LNN_statCity').textContent = LNN_d.counts.city;
            document.getElementById('LNN_statUser').textContent = LNN_d.counts.user;
            document.getElementById('LNN_statFav').textContent = LNN_d.counts.favorite;

            // 最新注册用户表
            var LNN_rows = LNN_d.recentUsers.map(function (LNN_u) {
                return '<tr><td>' + LNN_u.id + '</td><td>' + LNN_u.LNN_username + '</td><td>' +
                    (LNN_u.LNN_nickname || '-') + '</td><td class="LNN_td_sub">' + String(LNN_u.LNN_created_at || '').slice(0, 19) + '</td></tr>';
            }).join('');
            document.getElementById('LNN_recentUsers').innerHTML = LNN_rows || '<tr class="LNN_empty_row"><td colspan="4">暂无用户</td></tr>';

            LNN_renderAqiChart(LNN_d.aqiTop);
            LNN_renderPieChart('LNN_chartWeather', LNN_d.weatherDist, '天气类型分布');
            LNN_renderPieChart('LNN_chartRegion', LNN_d.regionDist, '区域分布');
        })
        .catch(function (LNN_e) { console.error('[LNN_admin] 统计接口异常：' + LNN_e.message); });
}

/**
 * 功能：渲染 AQI 柱状图（AQI 最高的 10 个城市）
 */
function LNN_renderAqiChart(LNN_data) {
    var LNN_el = document.getElementById('LNN_chartAqi');
    LNN_charts.aqi = LNN_charts.aqi || echarts.init(LNN_el);
    LNN_charts.aqi.setOption({
        tooltip: { trigger: 'axis' },
        grid: { left: 40, right: 16, top: 20, bottom: 40 },
        xAxis: { type: 'category', data: LNN_data.map(function (LNN_x) { return LNN_x.name; }), axisLabel: { rotate: 40, fontSize: 11 } },
        yAxis: { type: 'value' },
        series: [{
            type: 'bar', barWidth: 18, data: LNN_data.map(function (LNN_x) { return LNN_x.aqi; }),
            itemStyle: { borderRadius: [6, 6, 0, 0], color: '#4a90e2' }
        }]
    });
}

/**
 * 功能：渲染饼图（天气类型分布 / 区域分布共用）
 */
function LNN_renderPieChart(LNN_id, LNN_data, LNN_title) {
    var LNN_el = document.getElementById(LNN_id);
    LNN_charts[LNN_id] = LNN_charts[LNN_id] || echarts.init(LNN_el);
    LNN_charts[LNN_id].setOption({
        tooltip: { trigger: 'item', formatter: LNN_title + '<br/>{b}：{c}（{d}%）' },
        legend: { bottom: 0, itemWidth: 12, itemHeight: 12, textStyle: { fontSize: 11 } },
        series: [{
            type: 'pie', radius: ['38%', '66%'], center: ['50%', '44%'],
            label: { fontSize: 11, formatter: '{b} {c}' },
            data: LNN_data
        }]
    });
}

/* ==================== 通用分页 ==================== */

/**
 * 功能：渲染分页控件（上一页/页码/下一页），LNN_onGo 为页码切换回调
 */
function LNN_renderPager(LNN_boxId, LNN_page, LNN_total, LNN_size, LNN_onGo) {
    var LNN_pages = Math.max(1, Math.ceil(LNN_total / LNN_size));
    var LNN_html = '<button class="LNN_page_btn2" data-go="prev" ' + (LNN_page <= 1 ? 'disabled' : '') + '>上一页</button>';
    for (var LNN_i = 1; LNN_i <= LNN_pages; LNN_i++) {
        LNN_html += '<button class="LNN_page_btn2' + (LNN_i === LNN_page ? ' LNN_pg_on' : '') + '" data-go="' + LNN_i + '">' + LNN_i + '</button>';
    }
    LNN_html += '<button class="LNN_page_btn2" data-go="next" ' + (LNN_page >= LNN_pages ? 'disabled' : '') + '>下一页</button>';
    var LNN_box = document.getElementById(LNN_boxId);
    LNN_box.innerHTML = LNN_html;
    LNN_box.onclick = function (LNN_e) {
        var LNN_btn = LNN_e.target.closest('.LNN_page_btn2');
        if (!LNN_btn || LNN_btn.disabled) { return; }
        var LNN_go = LNN_btn.getAttribute('data-go');
        if (LNN_go === 'prev' && LNN_page > 1) { LNN_onGo(LNN_page - 1); }
        else if (LNN_go === 'next' && LNN_page < LNN_pages) { LNN_onGo(LNN_page + 1); }
        else if (LNN_go !== 'prev' && LNN_go !== 'next') { LNN_onGo(Number(LNN_go)); }
    };
}

/* ==================== 通用弹窗表单 ==================== */

var LNN_modalSaveCb = null;   // 弹窗保存回调

/**
 * 功能：打开新增/编辑弹窗，LNN_fields 为 [{label,key,value,options?}]，LNN_cb 为保存回调
 */
function LNN_openModal(LNN_title, LNN_fields, LNN_cb) {
    document.getElementById('LNN_modalTitle').textContent = LNN_title;
    var LNN_html = '';
    LNN_fields.forEach(function (LNN_f) {
        if (LNN_f.options) {
            LNN_html += '<div class="LNN_field"><label>' + LNN_f.label + '</label><select data-key="' + LNN_f.key + '">';
            LNN_f.options.forEach(function (LNN_o) {
                LNN_html += '<option value="' + LNN_o + '"' + (LNN_o === LNN_f.value ? ' selected' : '') + '>' + LNN_o + '</option>';
            });
            LNN_html += '</select></div>';
        } else {
            LNN_html += '<div class="LNN_field"><label>' + LNN_f.label + '</label>' +
                '<input data-key="' + LNN_f.key + '" type="text" value="' + (LNN_f.value != null ? String(LNN_f.value).replace(/"/g, '&quot;') : '') + '" placeholder="' + (LNN_f.ph || '') + '"></div>';
        }
    });
    document.getElementById('LNN_modalFields').innerHTML = LNN_html;
    document.getElementById('LNN_modalMask').classList.add('LNN_modal_show');
    LNN_modalSaveCb = LNN_cb;
}

/**
 * 功能：收集弹窗表单值为 {key: value} 对象
 */
function LNN_collectModal() {
    var LNN_out = {};
    document.querySelectorAll('#LNN_modalFields [data-key]').forEach(function (LNN_el) {
        LNN_out[LNN_el.getAttribute('data-key')] = LNN_el.value;
    });
    return LNN_out;
}

/**
 * 功能：关闭弹窗
 */
function LNN_closeModal() {
    document.getElementById('LNN_modalMask').classList.remove('LNN_modal_show');
    LNN_modalSaveCb = null;
}

/* ==================== 城市管理（实体1） ==================== */

var LNN_cityPage = 1, LNN_citySize = 8;

/**
 * 功能：加载城市列表（GET /api/lnn_admin_city，kw 搜索 + 分页）并渲染表格
 */
function LNN_loadCity() {
    var LNN_kw = document.getElementById('LNN_cityKw').value.trim();
    var LNN_url = '/api/lnn_admin_city?page=' + LNN_cityPage + '&size=' + LNN_citySize + (LNN_kw ? '&kw=' + encodeURIComponent(LNN_kw) : '');
    LNN_api(LNN_url, { headers: LNN_authHeaders() }).then(function (LNN_j) {
        console.log('[LNN_admin] 城市列表响应：', LNN_j);
        if (LNN_j.code !== 0) { LNN_toast(LNN_j.msg); return; }
        var LNN_html = LNN_j.data.list.map(function (LNN_r) {
            return '<tr><td>' + LNN_r.LNN_id + '</td><td><b>' + LNN_r.LNN_name + '</b></td><td>' + LNN_r.LNN_province + '</td><td>' + LNN_r.LNN_region + '</td>' +
                '<td>' + LNN_r.LNN_weather + '</td><td>' + LNN_r.LNN_low + '~' + LNN_r.LNN_high + '°</td>' +
                '<td>' + LNN_r.LNN_aqi + ' ' + LNN_r.LNN_aqi_text + '</td><td>' + LNN_r.LNN_wind + '</td>' +
                '<td><button class="LNN_btn LNN_btn_sm LNN_btn_edit" data-edit="' + LNN_r.LNN_id + '">编辑</button>' +
                '<button class="LNN_btn LNN_btn_sm LNN_btn_del" data-del="' + LNN_r.LNN_id + '" data-name="' + LNN_r.LNN_name + '">删除</button></td></tr>';
        }).join('');
        document.getElementById('LNN_cityRows').innerHTML = LNN_html || '<tr class="LNN_empty_row"><td colspan="9">暂无城市数据</td></tr>';
        LNN_renderPager('LNN_cityPager', LNN_j.data.page, LNN_j.data.total, LNN_j.data.size, function (LNN_p) { LNN_cityPage = LNN_p; LNN_loadCity(); });

        // 编辑/删除按钮（事件委托）
        document.getElementById('LNN_cityRows').querySelectorAll('[data-edit]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                var LNN_r = LNN_j.data.list.filter(function (LNN_x) { return LNN_x.LNN_id === Number(LNN_b.getAttribute('data-edit')); })[0];
                LNN_openCityModal(LNN_r);
            };
        });
        document.getElementById('LNN_cityRows').querySelectorAll('[data-del]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                if (!confirm('确定删除城市「' + LNN_b.getAttribute('data-name') + '」吗？其收藏记录将一并删除。')) { return; }
                LNN_api('/api/lnn_admin_city/' + LNN_b.getAttribute('data-del'), { method: 'DELETE', headers: LNN_authHeaders() })
                    .then(function (LNN_r2) { LNN_toast(LNN_r2.msg); LNN_loadCity(); });
            };
        });
    });
}

/**
 * 功能：打开城市新增/编辑弹窗（编辑时传入行数据 LNN_row）
 */
function LNN_openCityModal(LNN_row) {
    LNN_row = LNN_row || {};
    LNN_openModal(LNN_row.LNN_id ? '编辑城市 #' + LNN_row.LNN_id : '新增城市', [
        { label: '城市名 *', key: 'LNN_name', value: LNN_row.LNN_name },
        { label: '省份', key: 'LNN_province', value: LNN_row.LNN_province, ph: '如：辽宁省' },
        { label: '区域', key: 'LNN_region', value: LNN_row.LNN_region || '东北', options: ['东北', '华北', '华东', '华南', '华中', '西南', '西北'] },
        { label: '天气图标', key: 'LNN_icon', value: LNN_row.LNN_icon || 'cloudy', options: ['sun', 'cloudy', 'cloud', 'rain', 'snow'] },
        { label: '天气', key: 'LNN_weather', value: LNN_row.LNN_weather, ph: '如：多云转小雨' },
        { label: '最低温(°)', key: 'LNN_low', value: LNN_row.LNN_low },
        { label: '最高温(°)', key: 'LNN_high', value: LNN_row.LNN_high },
        { label: 'AQI', key: 'LNN_aqi', value: LNN_row.LNN_aqi },
        { label: 'AQI 等级', key: 'LNN_aqi_text', value: LNN_row.LNN_aqi_text || '良', options: ['优', '良', '轻度污染', '中度污染', '重度污染'] },
        { label: '风力', key: 'LNN_wind', value: LNN_row.LNN_wind, ph: '如：北风4级' },
        { label: '湿度', key: 'LNN_humidity', value: LNN_row.LNN_humidity, ph: '如：58%' }
    ], function (LNN_v) {
        var LNN_isEdit = !!LNN_row.LNN_id;
        LNN_api('/api/lnn_admin_city' + (LNN_isEdit ? '/' + LNN_row.LNN_id : ''), {
            method: LNN_isEdit ? 'PUT' : 'POST', headers: LNN_authHeaders(), body: JSON.stringify(LNN_v)
        }).then(function (LNN_j2) { LNN_toast(LNN_j2.msg); if (LNN_j2.code === 0) { LNN_closeModal(); LNN_loadCity(); } });
    });
}

/* ==================== 用户管理（实体2） ==================== */

var LNN_userPage = 1, LNN_userSize = 8;

/**
 * 功能：加载用户列表（GET /api/lnn_admin_user，kw 搜索 + 分页）并渲染表格
 */
function LNN_loadUser() {
    var LNN_kw = document.getElementById('LNN_userKw').value.trim();
    var LNN_url = '/api/lnn_admin_user?page=' + LNN_userPage + '&size=' + LNN_userSize + (LNN_kw ? '&kw=' + encodeURIComponent(LNN_kw) : '');
    LNN_api(LNN_url, { headers: LNN_authHeaders() }).then(function (LNN_j) {
        console.log('[LNN_admin] 用户列表响应：', LNN_j);
        if (LNN_j.code !== 0) { LNN_toast(LNN_j.msg); return; }
        var LNN_html = LNN_j.data.list.map(function (LNN_r) {
            return '<tr><td>' + LNN_r.LNN_user_id + '</td><td><b>' + LNN_r.LNN_username + '</b></td><td>' + (LNN_r.LNN_nickname || '-') + '</td>' +
                '<td>' + (LNN_r.LNN_phone || '-') + '</td><td>' + (LNN_r.LNN_email || '-') + '</td>' +
                '<td class="LNN_td_sub">' + String(LNN_r.LNN_created_at || '').slice(0, 19) + '</td>' +
                '<td><button class="LNN_btn LNN_btn_sm LNN_btn_edit" data-edit="' + LNN_r.LNN_user_id + '">编辑</button>' +
                '<button class="LNN_btn LNN_btn_sm LNN_btn_del" data-del="' + LNN_r.LNN_user_id + '" data-name="' + LNN_r.LNN_username + '">删除</button></td></tr>';
        }).join('');
        document.getElementById('LNN_userRows').innerHTML = LNN_html || '<tr class="LNN_empty_row"><td colspan="7">暂无用户数据</td></tr>';
        LNN_renderPager('LNN_userPager', LNN_j.data.page, LNN_j.data.total, LNN_j.data.size, function (LNN_p) { LNN_userPage = LNN_p; LNN_loadUser(); });

        document.getElementById('LNN_userRows').querySelectorAll('[data-edit]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                var LNN_r = LNN_j.data.list.filter(function (LNN_x) { return LNN_x.LNN_user_id === Number(LNN_b.getAttribute('data-edit')); })[0];
                LNN_openUserModal(LNN_r);
            };
        });
        document.getElementById('LNN_userRows').querySelectorAll('[data-del]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                if (!confirm('确定删除用户「' + LNN_b.getAttribute('data-name') + '」吗？其收藏记录将一并删除。')) { return; }
                LNN_api('/api/lnn_admin_user/' + LNN_b.getAttribute('data-del'), { method: 'DELETE', headers: LNN_authHeaders() })
                    .then(function (LNN_r2) { LNN_toast(LNN_r2.msg); LNN_loadUser(); });
            };
        });
    });
}

/**
 * 功能：打开用户新增/编辑弹窗（编辑时密码留空表示不修改）
 */
function LNN_openUserModal(LNN_row) {
    LNN_row = LNN_row || {};
    LNN_openModal(LNN_row.LNN_user_id ? '编辑用户 #' + LNN_row.LNN_user_id : '新增用户（密码须含字母+数字）', [
        { label: '用户名 *', key: 'LNN_username', value: LNN_row.LNN_username, ph: '3~20 位字母/数字/下划线' },
        { label: '昵称', key: 'LNN_nickname', value: LNN_row.LNN_nickname },
        { label: '手机号', key: 'LNN_phone', value: LNN_row.LNN_phone },
        { label: '邮箱', key: 'LNN_email', value: LNN_row.LNN_email },
        { label: LNN_row.LNN_user_id ? '新密码（留空不修改）' : '密码 *', key: 'LNN_password', value: '', ph: '6~20 位字母+数字' }
    ], function (LNN_v) {
        var LNN_isEdit = !!LNN_row.LNN_user_id;
        LNN_api('/api/lnn_admin_user' + (LNN_isEdit ? '/' + LNN_row.LNN_user_id : ''), {
            method: LNN_isEdit ? 'PUT' : 'POST', headers: LNN_authHeaders(), body: JSON.stringify(LNN_v)
        }).then(function (LNN_j2) { LNN_toast(LNN_j2.msg); if (LNN_j2.code === 0) { LNN_closeModal(); LNN_loadUser(); } });
    });
}

/* ==================== 收藏管理（实体3） ==================== */

var LNN_favPage = 1, LNN_favSize = 8;

/**
 * 功能：加载收藏列表（GET /api/lnn_admin_favorite 联查用户名/城市名，kw 搜索 + 分页）
 */
function LNN_loadFav() {
    var LNN_kw = document.getElementById('LNN_favKw').value.trim();
    var LNN_url = '/api/lnn_admin_favorite?page=' + LNN_favPage + '&size=' + LNN_favSize + (LNN_kw ? '&kw=' + encodeURIComponent(LNN_kw) : '');
    LNN_api(LNN_url, { headers: LNN_authHeaders() }).then(function (LNN_j) {
        console.log('[LNN_admin] 收藏列表响应：', LNN_j);
        if (LNN_j.code !== 0) { LNN_toast(LNN_j.msg); return; }
        var LNN_html = LNN_j.data.list.map(function (LNN_r) {
            return '<tr><td>' + LNN_r.LNN_fav_id + '</td><td><b>' + (LNN_r.LNN_username || ('用户' + LNN_r.LNN_user_id)) + '</b></td>' +
                '<td>' + (LNN_r.LNN_city_name || ('城市' + LNN_r.LNN_city_id)) + '</td><td>' + (LNN_r.LNN_remark || '-') + '</td>' +
                '<td class="LNN_td_sub">' + String(LNN_r.LNN_created_at || '').slice(0, 19) + '</td>' +
                '<td><button class="LNN_btn LNN_btn_sm LNN_btn_edit" data-edit="' + LNN_r.LNN_fav_id + '">编辑</button>' +
                '<button class="LNN_btn LNN_btn_sm LNN_btn_del" data-del="' + LNN_r.LNN_fav_id + '">删除</button></td></tr>';
        }).join('');
        document.getElementById('LNN_favRows').innerHTML = LNN_html || '<tr class="LNN_empty_row"><td colspan="6">暂无收藏数据</td></tr>';
        LNN_renderPager('LNN_favPager', LNN_j.data.page, LNN_j.data.total, LNN_j.data.size, function (LNN_p) { LNN_favPage = LNN_p; LNN_loadFav(); });

        document.getElementById('LNN_favRows').querySelectorAll('[data-edit]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                var LNN_r = LNN_j.data.list.filter(function (LNN_x) { return LNN_x.LNN_fav_id === Number(LNN_b.getAttribute('data-edit')); })[0];
                LNN_openFavModal(LNN_r);
            };
        });
        document.getElementById('LNN_favRows').querySelectorAll('[data-del]').forEach(function (LNN_b) {
            LNN_b.onclick = function () {
                if (!confirm('确定删除这条收藏记录吗？')) { return; }
                LNN_api('/api/lnn_admin_favorite/' + LNN_b.getAttribute('data-del'), { method: 'DELETE', headers: LNN_authHeaders() })
                    .then(function (LNN_r2) { LNN_toast(LNN_r2.msg); LNN_loadFav(); });
            };
        });
    });
}

/**
 * 功能：打开收藏新增/编辑弹窗（输入用户 id 与城市 id）
 */
function LNN_openFavModal(LNN_row) {
    LNN_row = LNN_row || {};
    LNN_openModal(LNN_row.LNN_fav_id ? '编辑收藏 #' + LNN_row.LNN_fav_id : '新增收藏', [
        { label: '用户 ID *', key: 'LNN_user_id', value: LNN_row.LNN_user_id, ph: '如：1' },
        { label: '城市 ID *', key: 'LNN_city_id', value: LNN_row.LNN_city_id, ph: '如：1（大连）' },
        { label: '备注', key: 'LNN_remark', value: LNN_row.LNN_remark, ph: '如：学校所在地' }
    ], function (LNN_v) {
        var LNN_isEdit = !!LNN_row.LNN_fav_id;
        LNN_api('/api/lnn_admin_favorite' + (LNN_isEdit ? '/' + LNN_row.LNN_fav_id : ''), {
            method: LNN_isEdit ? 'PUT' : 'POST', headers: LNN_authHeaders(), body: JSON.stringify(LNN_v)
        }).then(function (LNN_j2) { LNN_toast(LNN_j2.msg); if (LNN_j2.code === 0) { LNN_closeModal(); LNN_loadFav(); } });
    });
}

/* ==================== 页面初始化 ==================== */

/**
 * 功能：后台页初始化：鉴权拦截（未登录跳转 login.html）→ 渲染用户名 → 绑定事件 → 加载仪表盘
 */
function LNN_initAdminPage() {
    console.log('[LNN_admin] 后台管理页初始化');
    if (!LNN_checkLogin()) {
        console.error('[LNN_admin] 未登录，鉴权拦截：跳转登录页');
        alert('请先登录后再访问后台管理');
        location.href = 'login.html';
        return;
    }
    document.getElementById('LNN_admUser').textContent = '当前用户：' + (LNN_curUser.nickname || LNN_curUser.username) + '（' + LNN_curUser.username + '）';

    // 导航切换
    document.getElementById('LNN_admNav').addEventListener('click', function (LNN_e) {
        var LNN_item = LNN_e.target.closest('.LNN_adm_nav_item');
        if (!LNN_item) { return; }
        LNN_switchSec(LNN_item.getAttribute('data-sec'));
        if (LNN_item.getAttribute('data-sec') === 'city') { LNN_loadCity(); }
        if (LNN_item.getAttribute('data-sec') === 'user') { LNN_loadUser(); }
        if (LNN_item.getAttribute('data-sec') === 'fav') { LNN_loadFav(); }
    });

    // 退出登录：清除本地登录态
    document.getElementById('LNN_admLogout').addEventListener('click', function () {
        localStorage.removeItem('LNN_login');
        sessionStorage.removeItem('LNN_login');
        console.log('[LNN_admin] 已退出登录');
        location.href = 'login.html';
    });

    // 弹窗按钮
    document.getElementById('LNN_modalCancel').addEventListener('click', LNN_closeModal);
    document.getElementById('LNN_modalMask').addEventListener('click', function (LNN_e) {
        if (LNN_e.target === document.getElementById('LNN_modalMask')) { LNN_closeModal(); }
    });
    document.getElementById('LNN_modalSave').addEventListener('click', function () {
        if (LNN_modalSaveCb) { LNN_modalSaveCb(LNN_collectModal()); }
    });

    // 各实体新增按钮与搜索框
    document.getElementById('LNN_cityAdd').addEventListener('click', function () { LNN_openCityModal(null); });
    document.getElementById('LNN_userAdd').addEventListener('click', function () { LNN_openUserModal(null); });
    document.getElementById('LNN_favAdd').addEventListener('click', function () { LNN_openFavModal(null); });
    document.getElementById('LNN_cityKw').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_cityPage = 1; LNN_loadCity(); }
    });
    document.getElementById('LNN_userKw').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_userPage = 1; LNN_loadUser(); }
    });
    document.getElementById('LNN_favKw').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_favPage = 1; LNN_loadFav(); }
    });

    // 窗口缩放时重绘图表
    window.addEventListener('resize', function () {
        Object.keys(LNN_charts).forEach(function (LNN_k) { LNN_charts[LNN_k].resize(); });
    });

    LNN_loadStat();
}

document.addEventListener('DOMContentLoaded', LNN_initAdminPage);
