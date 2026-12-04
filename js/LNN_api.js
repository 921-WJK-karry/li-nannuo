/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-Supabase 接口统一配置与封装（路径B：BAAS 平台）
 统一响应格式：{ code: 0, msg: "提示信息", data: {...} }，code=0 成功
*/

// LNN Supabase 项目配置（anon key 需要在 Supabase 控制台获取后填入）
var LNN_CONFIG = {
    SUPABASE_URL: 'https://rmzobvrzphpduwrupcgz.supabase.co',
    SUPABASE_ANON_KEY: 'YOUR_LNN_ANON_KEY'   // TODO: 填入 anon public key
};

/**
 * 功能：统一封装 Supabase REST GET 请求，返回统一 JSON 格式 {code,msg,data}
 * @param {string} LNN_table 表名
 * @param {string} LNN_query 查询串，如 ?select=*&city_id=eq.1&order=forecast_date.asc
 */
function LNN_apiGet(LNN_table, LNN_query) {
    // anon key 未配置时直接返回失败，由页面回退本地模拟数据，避免控制台刷错误日志
    if (!LNN_CONFIG.SUPABASE_ANON_KEY || LNN_CONFIG.SUPABASE_ANON_KEY === 'YOUR_LNN_ANON_KEY') {
        console.log('[LNN_api] 尚未配置 Supabase anon key，接口 ' + LNN_table + ' 使用本地模拟数据');
        return Promise.resolve({ code: 1, msg: '未配置 anon key', data: null });
    }
    var LNN_url = LNN_CONFIG.SUPABASE_URL + '/rest/v1/' + LNN_table + (LNN_query || '?select=*');
    return fetch(LNN_url, {
        method: 'GET',
        headers: {
            'apikey': LNN_CONFIG.SUPABASE_ANON_KEY,
            'Authorization': 'Bearer ' + LNN_CONFIG.SUPABASE_ANON_KEY
        }
    })
    .then(function (LNN_res) {
        if (!LNN_res.ok) {
            throw new Error('HTTP ' + LNN_res.status);
        }
        return LNN_res.json();
    })
    .then(function (LNN_data) {
        console.log('[LNN_api] 读取 ' + LNN_table + ' 成功：', LNN_data);
        return { code: 0, msg: '查询成功', data: LNN_data };
    })
    .catch(function (LNN_err) {
        console.error('[LNN_api] 读取 ' + LNN_table + ' 失败：', LNN_err);
        return { code: 1, msg: '网络请求失败：' + LNN_err.message, data: null };
    });
}
