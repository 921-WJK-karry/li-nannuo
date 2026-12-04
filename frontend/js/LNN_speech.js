/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-语音识别页脚本（麦克风 MediaRecorder 录音 / 音频文件上传 →
       base64 dataURL → POST /api/lnn_asr_transcribe 七牛 ASR → 渲染文字、复制）
*/

// LNN 录音状态对象
var LNN_mediaRec = null;
var LNN_recChunks = [];
var LNN_recTimer = null;
var LNN_recSeconds = 0;
var LNN_isRecording = false;

/**
 * 功能：全局轻提示 toast
 */
function LNN_spToast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2000);
}

/**
 * 功能：把 Blob/File 读成 base64 dataURL
 */
function LNN_blobToData(LNN_blob) {
    return new Promise(function (LNN_resolve, LNN_reject) {
        var LNN_reader = new FileReader();
        LNN_reader.onload = function () { LNN_resolve(LNN_reader.result); };
        LNN_reader.onerror = function () { LNN_reject(new Error('文件读取失败')); };
        LNN_reader.readAsDataURL(LNN_blob);
    });
}

/**
 * 功能：调用后端 ASR 接口转写音频，渲染识别文字
 */
function LNN_spTranscribe(LNN_dataURL, LNN_sourceName) {
    var LNN_result = document.getElementById('LNN_spResult');
    var LNN_status = document.getElementById('LNN_spStatus');
    LNN_status.textContent = 'ASR 识别中…';
    LNN_result.innerHTML = '<span class="LNN_sp_typing"><i></i><i></i><i></i></span>' +
        '<div style="margin-top:8px;font-size:12px;color:#8a97a5">正在识别 ' + LNN_sourceName + '</div>';

    fetch('http://localhost:8324/api/lnn_asr_transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: LNN_dataURL })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_speech] 接口响应：', LNN_r.code, LNN_r.msg);
            if (LNN_r.code === 0) {
                LNN_result.innerHTML =
                    LNN_r.data.text.replace(/&/g, '&amp;').replace(/</g, '&lt;') +
                    '<div class="LNN_sp_model">🎙️ 模型：' + LNN_r.data.model + '</div>';
                document.getElementById('LNN_btnCopy').hidden = false;
                LNN_status.textContent = 'ASR 模型 · 就绪';
                LNN_spToast('识别完成');
            } else {
                LNN_result.innerHTML = '<span style="color:#d64545">❌ ' + LNN_r.msg + '</span>';
                LNN_status.textContent = 'ASR 模型 · 就绪';
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_speech] 请求失败：', LNN_e);
            LNN_result.innerHTML = '<span style="color:#d64545">❌ 网络异常，请确认后端已启动</span>';
            LNN_status.textContent = 'ASR 模型 · 就绪';
        });
}

/**
 * 功能：切换麦克风录音状态：开始（请求权限+MediaRecorder）或停止（上传识别）
 */
function LNN_toggleRecord() {
    if (LNN_isRecording) {
        // 停止录音
        if (LNN_mediaRec && LNN_mediaRec.state !== 'inactive') { LNN_mediaRec.stop(); }
        return;
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
        LNN_spToast('当前浏览器不支持录音，请使用上传方式');
        return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (LNN_stream) {
        LNN_recChunks = [];
        LNN_mediaRec = new MediaRecorder(LNN_stream);
        LNN_mediaRec.ondataavailable = function (LNN_e) {
            if (LNN_e.data.size > 0) { LNN_recChunks.push(LNN_e.data); }
        };
        LNN_mediaRec.onstop = function () {
            clearInterval(LNN_recTimer);
            LNN_stream.getTracks().forEach(function (LNN_t) { LNN_t.stop(); });
            document.getElementById('LNN_btnMic').classList.remove('LNN_recording');
            document.getElementById('LNN_recWave').classList.remove('LNN_on');
            LNN_isRecording = false;
            var LNN_tip = document.getElementById('LNN_recTip');
            LNN_tip.textContent = '点击麦克风开始录音';
            var LNN_blob = new Blob(LNN_recChunks, { type: LNN_mediaRec.mimeType || 'audio/webm' });
            console.log('[LNN_speech] 录音完成：' + Math.round(LNN_blob.size / 1024) + 'KB，时长 ' + LNN_recSeconds + 's');
            LNN_blobToData(LNN_blob).then(function (LNN_d) {
                LNN_spTranscribe(LNN_d, '录音（' + LNN_recSeconds + ' 秒）');
            });
        };
        LNN_mediaRec.start();
        LNN_isRecording = true;
        LNN_recSeconds = 0;
        document.getElementById('LNN_btnMic').classList.add('LNN_recording');
        document.getElementById('LNN_recWave').classList.add('LNN_on');
        document.getElementById('LNN_recTip').textContent = '录音中… 点击停止';
        document.getElementById('LNN_spStatus').textContent = '录音中';
        LNN_recTimer = setInterval(function () {
            LNN_recSeconds++;
            document.getElementById('LNN_recTip').textContent = '录音中 ' + LNN_recSeconds + ' 秒… 点击停止';
        }, 1000);
    }).catch(function (LNN_e) {
        console.error('[LNN_speech] 麦克风权限失败：', LNN_e);
        LNN_spToast('无法访问麦克风：' + (LNN_e.message || '请检查权限'));
    });
}

/**
 * 功能：处理上传的音频文件 → 转发识别
 */
function LNN_handleAudio(LNN_file) {
    if (!LNN_file) { return; }
    if (!/^audio\//.test(LNN_file.type) && !/\.(wav|mp3|m4a|aac|webm|ogg)$/i.test(LNN_file.name)) {
        LNN_spToast('请选择音频文件（wav/mp3/m4a/webm/ogg）');
        return;
    }
    var LNN_nameEl = document.getElementById('LNN_spFilename');
    LNN_nameEl.className = 'LNN_sp_filename LNN_on';
    LNN_nameEl.textContent = '🎵 ' + LNN_file.name + '（' + Math.round(LNN_file.size / 1024) + 'KB）';
    LNN_blobToData(LNN_file).then(function (LNN_d) {
        LNN_spTranscribe(LNN_d, LNN_file.name);
    });
}

/**
 * 功能：复制识别结果到剪贴板
 */
function LNN_copyText() {
    var LNN_text = document.getElementById('LNN_spResult').textContent.replace('🎙️ 模型：…', '').trim();
    navigator.clipboard.writeText(LNN_text).then(function () {
        LNN_spToast('已复制到剪贴板');
        console.log('[LNN_speech] 识别结果已复制');
    }).catch(function () { LNN_spToast('复制失败'); });
}

/**
 * 功能：页面初始化：绑定麦克风/上传（点击+拖拽）/复制/返回
 */
function LNN_initSpeechPage() {
    console.log('[LNN_speech] 语音识别页初始化');

    document.getElementById('LNN_btnMic').addEventListener('click', LNN_toggleRecord);

    var LNN_drop = document.getElementById('LNN_spDrop');
    var LNN_input = document.getElementById('LNN_spInput');
    LNN_drop.addEventListener('click', function () { LNN_input.click(); });
    LNN_input.addEventListener('change', function () {
        LNN_handleAudio(LNN_input.files[0]);
        LNN_input.value = '';
    });
    ['dragover', 'dragleave', 'drop'].forEach(function (LNN_ev) {
        LNN_drop.addEventListener(LNN_ev, function (LNN_e) {
            LNN_e.preventDefault();
            if (LNN_ev === 'dragover') { LNN_drop.classList.add('LNN_dragover'); }
            else { LNN_drop.classList.remove('LNN_dragover'); }
            if (LNN_ev === 'drop' && LNN_e.dataTransfer.files.length) { LNN_handleAudio(LNN_e.dataTransfer.files[0]); }
        });
    });

    document.getElementById('LNN_btnCopy').addEventListener('click', LNN_copyText);
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });
}

document.addEventListener('DOMContentLoaded', LNN_initSpeechPage);
