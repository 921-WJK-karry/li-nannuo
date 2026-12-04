/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-图像识别页脚本（选择/拖拽图片 → Canvas 压缩为 base64 →
       POST /api/lnn_vision_describe 调 Qwen3-VL 视觉模型 → 渲染中文描述）
*/

// LNN 已压缩的 base64 图片（dataURL）
var LNN_viData = '';

/**
 * 功能：全局轻提示 toast
 */
function LNN_viToast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2000);
}

/**
 * 功能：把图片文件读入 Image 后用 Canvas 等比压缩到最长边 1024px，
 *       输出 jpeg base64（质量 0.85），减小请求体积
 */
function LNN_compressImage(LNN_file) {
    return new Promise(function (LNN_resolve, LNN_reject) {
        var LNN_reader = new FileReader();
        LNN_reader.onload = function () {
            var LNN_img = new Image();
            LNN_img.onload = function () {
                var LNN_max = 1024;
                var LNN_ratio = Math.min(1, LNN_max / Math.max(LNN_img.width, LNN_img.height));
                var LNN_w = Math.round(LNN_img.width * LNN_ratio);
                var LNN_h = Math.round(LNN_img.height * LNN_ratio);
                var LNN_cv = document.createElement('canvas');
                LNN_cv.width = LNN_w;
                LNN_cv.height = LNN_h;
                LNN_cv.getContext('2d').drawImage(LNN_img, 0, 0, LNN_w, LNN_h);
                LNN_resolve({ dataURL: LNN_cv.toDataURL('image/jpeg', 0.85), w: LNN_w, h: LNN_h });
            };
            LNN_img.onerror = function () { LNN_reject(new Error('图片读取失败')); };
            LNN_img.src = LNN_reader.result;
        };
        LNN_reader.onerror = function () { LNN_reject(new Error('文件读取失败')); };
        LNN_reader.readAsDataURL(LNN_file);
    });
}

/**
 * 功能：处理用户选择的图片：压缩 → 显示预览 → 启用识别按钮
 */
function LNN_handleFile(LNN_file) {
    if (!LNN_file) { return; }
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(LNN_file.type)) {
        LNN_viToast('请选择图片文件（png/jpg/webp/gif）');
        return;
    }
    var LNN_msg = document.getElementById('LNN_viMsg');
    LNN_msg.className = 'LNN_vi_msg LNN_on';
    LNN_msg.textContent = '正在压缩图片…';
    LNN_compressImage(LNN_file).then(function (LNN_out) {
        LNN_viData = LNN_out.dataURL;
        document.getElementById('LNN_viImg').src = LNN_viData;
        document.getElementById('LNN_viPreview').classList.add('LNN_on');
        document.getElementById('LNN_btnGo').disabled = false;
        document.getElementById('LNN_btnAgain').hidden = false;
        LNN_msg.className = 'LNN_vi_msg LNN_on LNN_ok';
        LNN_msg.textContent = '✅ 压缩完成（' + LNN_out.w + '×' + LNN_out.h + '，base64 ' +
            Math.round(LNN_viData.length / 1024) + 'KB），可以开始识别';
        console.log('[LNN_vision] 图片已压缩：' + LNN_out.w + 'x' + LNN_out.h);
        LNN_viDescribe();
    }).catch(function (LNN_e) {
        console.error('[LNN_vision] 压缩失败：', LNN_e);
        LNN_msg.className = 'LNN_vi_msg LNN_on LNN_err';
        LNN_msg.textContent = '❌ ' + LNN_e.message;
    });
}

/**
 * 功能：调用后端图像识别接口，渲染描述结果
 */
function LNN_viDescribe() {
    if (!LNN_viData) { LNN_viToast('请先上传图片'); return; }
    var LNN_result = document.getElementById('LNN_viResult');
    var LNN_status = document.getElementById('LNN_viStatus');
    var LNN_btn = document.getElementById('LNN_btnGo');
    LNN_btn.disabled = true;
    LNN_status.textContent = 'Qwen3-VL 识别中…';
    LNN_result.innerHTML = '<span class="LNN_vi_typing"><i></i><i></i><i></i></span>';

    fetch('http://localhost:8324/api/lnn_vision_describe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: LNN_viData })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_vision] 接口响应：', LNN_r.code, LNN_r.msg);
            if (LNN_r.code === 0) {
                LNN_result.innerHTML =
                    LNN_r.data.description.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>') +
                    '<div class="LNN_vi_model">🧠 模型：' + LNN_r.data.model + '</div>';
                LNN_status.textContent = 'Qwen3-VL 视觉模型 · 就绪';
                LNN_viToast('识别完成');
            } else {
                LNN_result.innerHTML = '<span style="color:#d64545">❌ ' + LNN_r.msg + '</span>';
                LNN_status.textContent = 'Qwen3-VL 视觉模型 · 就绪';
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_vision] 请求失败：', LNN_e);
            LNN_result.innerHTML = '<span style="color:#d64545">❌ 网络异常，请确认后端已启动</span>';
            LNN_status.textContent = 'Qwen3-VL 视觉模型 · 就绪';
        })
        .finally(function () { LNN_btn.disabled = false; });
}

/**
 * 功能：页面初始化：绑定上传（点击/拖拽/选择）、识别按钮、返回
 */
function LNN_initVisionPage() {
    console.log('[LNN_vision] 图像识别页初始化');

    var LNN_drop = document.getElementById('LNN_viDrop');
    var LNN_input = document.getElementById('LNN_viInput');
    LNN_drop.addEventListener('click', function () { LNN_input.click(); });
    LNN_input.addEventListener('change', function () {
        LNN_handleFile(LNN_input.files[0]);
        LNN_input.value = '';
    });
    ['dragover', 'dragleave', 'drop'].forEach(function (LNN_ev) {
        LNN_drop.addEventListener(LNN_ev, function (LNN_e) {
            LNN_e.preventDefault();
            if (LNN_ev === 'dragover') { LNN_drop.classList.add('LNN_dragover'); }
            else { LNN_drop.classList.remove('LNN_dragover'); }
            if (LNN_ev === 'drop' && LNN_e.dataTransfer.files.length) { LNN_handleFile(LNN_e.dataTransfer.files[0]); }
        });
    });

    document.getElementById('LNN_btnGo').addEventListener('click', LNN_viDescribe);
    document.getElementById('LNN_btnAgain').addEventListener('click', LNN_viDescribe);
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });
}

document.addEventListener('DOMContentLoaded', LNN_initVisionPage);
