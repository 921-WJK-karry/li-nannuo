/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-知识库管理页脚本（文件上传/拖拽、列表与删除、基于知识库的 RAG 问答对话）
*/

/**
 * 功能：全局轻提示 toast，2 秒后自动消失
 */
function LNN_kbToast(LNN_msg) {
    var LNN_el = document.getElementById('LNN_toast');
    LNN_el.textContent = LNN_msg;
    LNN_el.classList.add('LNN_show');
    clearTimeout(LNN_el.LNN_timer);
    LNN_el.LNN_timer = setTimeout(function () { LNN_el.classList.remove('LNN_show'); }, 2000);
}

/**
 * 功能：加载知识库文件列表，并更新页头统计（文件数/分块数/向量模式）
 */
function LNN_loadFiles() {
    fetch('http://localhost:8324/api/lnn_kb_files')
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_kb] 文件列表响应：', LNN_r.code, '共 ' + (LNN_r.data ? LNN_r.data.total : 0) + ' 个文件');
            var LNN_ul = document.getElementById('LNN_fileList');
            LNN_ul.innerHTML = '';
            if (!LNN_r.data || !LNN_r.data.files.length) {
                LNN_ul.innerHTML = '<li class="LNN_file_empty">知识库还是空的，上传第一个文件吧</li>';
                document.getElementById('LNN_kbStat').textContent = '知识库为空';
                return;
            }
            var LNN_totalChunks = 0;
            LNN_r.data.files.forEach(function (LNN_f) {
                LNN_totalChunks += LNN_f.LNN_chunk_count;
                var LNN_li = document.createElement('li');
                LNN_li.className = 'LNN_file_item';
                LNN_li.innerHTML =
                    '<span class="LNN_file_icon">' + String(LNN_f.LNN_filetype).toUpperCase().slice(0, 4) + '</span>' +
                    '<div class="LNN_file_info">' +
                        '<p class="LNN_file_name"></p>' +
                        '<p class="LNN_file_meta">' + LNN_f.LNN_chunk_count + ' 个知识块 · ' +
                            (LNN_f.LNN_vec_mode === 'bge-m3' ? 'bge-m3 向量检索' : '关键词检索') +
                            ' · ' + String(LNN_f.LNN_created_at).slice(0, 16).replace('T', ' ') + '</p>' +
                    '</div>' +
                    '<button class="LNN_file_del">删除</button>';
                LNN_li.querySelector('.LNN_file_name').textContent = LNN_f.LNN_filename;
                LNN_li.querySelector('.LNN_file_del').addEventListener('click', function () { LNN_delFile(LNN_f.LNN_file_id); });
                LNN_ul.appendChild(LNN_li);
            });
            document.getElementById('LNN_kbStat').textContent =
                '共 ' + LNN_r.data.files.length + ' 个文件 / ' + LNN_totalChunks + ' 个知识块';
        })
        .catch(function (LNN_e) {
            console.error('[LNN_kb] 文件列表加载失败：', LNN_e);
            document.getElementById('LNN_kbStat').textContent = '后端未启动，列表加载失败';
        });
}

/**
 * 功能：删除知识库文件（及其全部知识块）
 */
function LNN_delFile(LNN_id) {
    if (!confirm('确定删除该知识文件及其全部分块吗？')) { return; }
    fetch('http://localhost:8324/api/lnn_kb_delete/' + LNN_id, { method: 'DELETE' })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_kb] 删除响应：', LNN_r.code, LNN_r.msg);
            LNN_kbToast(LNN_r.msg);
            LNN_loadFiles();
        })
        .catch(function (LNN_e) { console.error('[LNN_kb] 删除失败：', LNN_e); LNN_kbToast('删除失败'); });
}

/**
 * 功能：上传知识库文件（FormData），展示进度与解析结果
 */
function LNN_uploadFile(LNN_file) {
    if (!LNN_file) { return; }
    var LNN_ext = LNN_file.name.toLowerCase().split('.').pop();
    if (['doc', 'docx', 'pptx', 'pdf', 'txt'].indexOf(LNN_ext) === -1) {
        LNN_kbToast('不支持的类型：.' + LNN_ext);
        return;
    }
    var LNN_prog = document.getElementById('LNN_uploadProg');
    var LNN_bar = document.getElementById('LNN_uploadBar');
    var LNN_msg = document.getElementById('LNN_uploadMsg');
    LNN_prog.classList.add('LNN_on');
    LNN_prog.classList.add('LNN_indet');
    LNN_msg.className = 'LNN_upload_msg LNN_on';
    LNN_msg.textContent = '正在上传并解析 ' + LNN_file.name + ' …（解析 → 分块 → 向量化）';

    var LNN_fd = new FormData();
    LNN_fd.append('file', LNN_file);
    var LNN_xhr = new XMLHttpRequest();
    LNN_xhr.open('POST', 'http://localhost:8324/api/lnn_kb_upload');
    LNN_xhr.upload.onprogress = function (LNN_e) {
        if (LNN_e.lengthComputable && LNN_e.total > 10240) {
            LNN_prog.classList.remove('LNN_indet');
            LNN_bar.style.width = Math.round(LNN_e.loaded / LNN_e.total * 100) + '%';
        }
    };
    LNN_xhr.onload = function () {
        LNN_prog.classList.remove('LNN_on');
        LNN_bar.style.width = 0;
        try {
            var LNN_r = JSON.parse(LNN_xhr.responseText);
            console.log('[LNN_kb] 上传响应：', LNN_r);
            if (LNN_r.code === 0) {
                LNN_msg.className = 'LNN_upload_msg LNN_on LNN_ok';
                LNN_msg.textContent = '✅ ' + LNN_r.msg + '：' + LNN_r.data.filename +
                    '，共 ' + LNN_r.data.chars + ' 字 → ' + LNN_r.data.chunks + ' 个知识块（' +
                    (LNN_r.data.vecMode === 'bge-m3' ? 'bge-m3 向量检索' : '关键词检索') + '）';
                LNN_kbToast('解析入库成功');
                LNN_loadFiles();
            } else {
                LNN_msg.className = 'LNN_upload_msg LNN_on LNN_err';
                LNN_msg.textContent = '❌ ' + LNN_r.msg;
                LNN_kbToast('上传失败');
            }
        } catch (LNN_e) {
            console.error('[LNN_kb] 上传响应解析失败：', LNN_e);
            LNN_msg.className = 'LNN_upload_msg LNN_on LNN_err';
            LNN_msg.textContent = '❌ 后端响应异常';
        }
    };
    LNN_xhr.onerror = function () {
        LNN_prog.classList.remove('LNN_on');
        LNN_msg.className = 'LNN_upload_msg LNN_on LNN_err';
        LNN_msg.textContent = '❌ 网络错误，请确认后端已启动';
    };
    LNN_xhr.send(LNN_fd);
}

/**
 * 功能：向 RAG 问答区追加一条气泡
 */
function LNN_qaAppend(LNN_role, LNN_html) {
    var LNN_box = document.getElementById('LNN_qaBox');
    var LNN_div = document.createElement('div');
    LNN_div.className = 'LNN_qa_item ' + (LNN_role === 'user' ? 'LNN_qa_user' : 'LNN_qa_ai');
    var LNN_b = document.createElement('div');
    LNN_b.className = 'LNN_qa_bubble';
    if (LNN_role === 'user') { LNN_b.textContent = LNN_html; } else { LNN_b.innerHTML = LNN_html; }
    LNN_div.appendChild(LNN_b);
    LNN_box.appendChild(LNN_div);
    LNN_box.scrollTop = LNN_box.scrollHeight;
    return LNN_div;
}

/**
 * 功能：基于知识库的 RAG 问答：POST /api/lnn_kb_query，渲染答案与引用来源
 */
function LNN_kbAsk(LNN_q) {
    var LNN_input = document.getElementById('LNN_qaInput');
    if (typeof LNN_q !== 'string') { LNN_q = LNN_input.value.trim(); }
    if (!LNN_q) { LNN_kbToast('请输入问题'); return; }
    if (LNN_input.value.trim() === LNN_q) { LNN_input.value = ''; }

    LNN_qaAppend('user', LNN_q);
    var LNN_typing = LNN_qaAppend('ai', '<span class="LNN_typing"><i></i><i></i><i></i></span>');
    document.getElementById('LNN_qaSend').classList.add('LNN_sending');

    fetch('http://localhost:8324/api/lnn_kb_query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: LNN_q })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_r) {
            console.log('[LNN_kb] 问答响应：', LNN_r.code, LNN_r.msg);
            if (LNN_r.code === 0) {
                var LNN_srcHtml = '';
                if (LNN_r.data.sources && LNN_r.data.sources.length) {
                    LNN_srcHtml = '<div class="LNN_qa_src">📚 引用：' + LNN_r.data.sources.map(function (LNN_s) {
                        return LNN_s.filename + '(' + LNN_s.score + ')';
                    }).join('、') + '</div>';
                }
                LNN_typing.querySelector('.LNN_qa_bubble').innerHTML =
                    LNN_r.data.answer.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>') + LNN_srcHtml;
            } else {
                LNN_typing.querySelector('.LNN_qa_bubble').textContent = '抱歉：' + LNN_r.msg;
            }
        })
        .catch(function (LNN_e) {
            console.error('[LNN_kb] 问答请求失败：', LNN_e);
            LNN_typing.querySelector('.LNN_qa_bubble').textContent = '网络异常，请确认后端已启动';
        })
        .finally(function () {
            document.getElementById('LNN_qaSend').classList.remove('LNN_sending');
            document.getElementById('LNN_qaBox').scrollTop = document.getElementById('LNN_qaBox').scrollHeight;
        });
}

/**
 * 功能：页面初始化：加载列表、绑定上传（点击/拖拽/选择）、刷新、问答发送/回车/快捷提问
 */
function LNN_initKbPage() {
    console.log('[LNN_kb] 知识库管理页初始化');
    LNN_loadFiles();

    var LNN_dz = document.getElementById('LNN_dropzone');
    var LNN_input = document.getElementById('LNN_fileInput');
    LNN_dz.addEventListener('click', function () { LNN_input.click(); });
    LNN_input.addEventListener('change', function () {
        LNN_uploadFile(LNN_input.files[0]);
        LNN_input.value = '';
    });
    ['dragover', 'dragleave', 'drop'].forEach(function (LNN_ev) {
        LNN_dz.addEventListener(LNN_ev, function (LNN_e) {
            LNN_e.preventDefault();
            if (LNN_ev === 'dragover') { LNN_dz.classList.add('LNN_dragover'); }
            else { LNN_dz.classList.remove('LNN_dragover'); }
            if (LNN_ev === 'drop' && LNN_e.dataTransfer.files.length) { LNN_uploadFile(LNN_e.dataTransfer.files[0]); }
        });
    });

    document.getElementById('LNN_btnRefresh').addEventListener('click', LNN_loadFiles);
    document.getElementById('LNN_btnBack').addEventListener('click', function () {
        if (history.length > 1) { history.back(); } else { location.href = 'index.html'; }
    });

    document.getElementById('LNN_qaSend').addEventListener('click', function () { LNN_kbAsk(); });
    document.getElementById('LNN_qaInput').addEventListener('keyup', function (LNN_e) {
        if (LNN_e.key === 'Enter') { LNN_kbAsk(); }
    });
    document.querySelectorAll('.LNN_qa_chip').forEach(function (LNN_chip) {
        LNN_chip.addEventListener('click', function () { LNN_kbAsk(LNN_chip.getAttribute('data-q')); });
    });
}

document.addEventListener('DOMContentLoaded', LNN_initKbPage);
