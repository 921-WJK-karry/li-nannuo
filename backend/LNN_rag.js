/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-知识库 RAG 模块：
       1) 文档解析：txt / docx / pptx / pdf / doc(尽力提取)
       2) 分块：按段落聚合，约 400 字一块，块间 1 句重叠
       3) 向量化：硅基流动 BAAI/bge-m3 embeddings（失败自动回退关键词 bigram 检索）
       4) 检索：余弦相似度 top-k（回退模式为 bigram 命中计分）
*/

var LNN_admzip = require('adm-zip');

// LNN 分块参数
var LNN_CHUNK_SIZE = 400;
var LNN_CHUNK_OVERLAP = 60;

/**
 * 功能：从 docx（zip 内 word/document.xml）提取纯文本
 */
function LNN_parseDocx(LNN_buf) {
    var LNN_zip = new LNN_admzip(LNN_buf);
    var LNN_xml = LNN_zip.readAsText('word/document.xml');
    return LNN_xml
        .replace(/<w:p[ >]/g, '\n<w:p ')
        .replace(/<w:tab[^>]*\/>/g, ' ')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
        .replace(/[ \t]+/g, ' ')
        .trim();
}

/**
 * 功能：从 pptx（zip 内 ppt/slides/slideN.xml）提取纯文本，按页拼接
 */
function LNN_parsePptx(LNN_buf) {
    var LNN_zip = new LNN_admzip(LNN_buf);
    var LNN_names = LNN_zip.getEntries()
        .map(function (LNN_e) { return LNN_e.entryName; })
        .filter(function (LNN_n) { return /^ppt\/slides\/slide\d+\.xml$/.test(LNN_n); })
        .sort(function (LNN_a, LNN_b) {
            return parseInt(LNN_a.replace(/\D/g, '')) - parseInt(LNN_b.replace(/\D/g, ''));
        });
    var LNN_parts = LNN_names.map(function (LNN_n, LNN_i) {
        var LNN_xml = LNN_zip.readAsText(LNN_n);
        var LNN_text = LNN_xml.replace(/<a:p>/g, '\n').replace(/<[^>]+>/g, '')
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
        return '【第' + (LNN_i + 1) + '页】' + LNN_text;
    });
    return LNN_parts.join('\n');
}

/**
 * 功能：解析 pdf 文本（pdf-parse；引入 lib 子路径规避其自检读文件的已知问题）
 */
function LNN_parsePdf(LNN_buf) {
    var LNN_pdf = require('pdf-parse/lib/pdf-parse.js');
    return LNN_pdf(LNN_buf).then(function (LNN_d) { return (LNN_d.text || '').trim(); });
}

/**
 * 功能：解析老版 .doc（二进制）：尽力提取 UTF-16LE 与 ASCII 可读文本段
 */
function LNN_parseDoc(LNN_buf) {
    var LNN_chunks = [];
    var LNN_cur = '';
    var LNN_i = 0;
    while (LNN_i < LNN_buf.length - 1) {
        // 尝试按 UTF-16LE 读双字节
        var LNN_code = LNN_buf[LNN_i] | (LNN_buf[LNN_i + 1] << 8);
        var LNN_ch = '';
        if ((LNN_code >= 0x4e00 && LNN_code <= 0x9fa5) || (LNN_code >= 0x20 && LNN_code < 0x7f && LNN_buf[LNN_i + 1] === 0)) {
            LNN_ch = String.fromCharCode(LNN_code);
        }
        if (LNN_ch) { LNN_cur += LNN_ch; LNN_i += 2; }
        else {
            if (LNN_cur.length >= 4) { LNN_chunks.push(LNN_cur); }
            LNN_cur = '';
            LNN_i += 1;
        }
    }
    if (LNN_cur.length >= 4) { LNN_chunks.push(LNN_cur); }
    return LNN_chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * 功能：按扩展名分发解析，返回 Promise<文本>
 */
function LNN_extractText(LNN_filename, LNN_buf) {
    var LNN_ext = LNN_filename.toLowerCase().split('.').pop();
    if (LNN_ext === 'txt' || LNN_ext === 'md') {
        return Promise.resolve(LNN_buf.toString('utf8').trim());
    }
    if (LNN_ext === 'docx') { return Promise.resolve(LNN_parseDocx(LNN_buf)); }
    if (LNN_ext === 'pptx') { return Promise.resolve(LNN_parsePptx(LNN_buf)); }
    if (LNN_ext === 'pdf') { return LNN_parsePdf(LNN_buf); }
    if (LNN_ext === 'doc') { return Promise.resolve(LNN_parseDoc(LNN_buf)); }
    return Promise.reject(new Error('不支持的文件类型：.' + LNN_ext + '（支持 doc/docx/pptx/pdf/txt）'));
}

/**
 * 功能：把长文本切成约 400 字的知识块（段落聚合 + 尾部重叠）
 */
function LNN_chunkText(LNN_text) {
    var LNN_paras = LNN_text.split(/\n+/).map(function (LNN_s) { return LNN_s.trim(); }).filter(Boolean);
    var LNN_blocks = [];
    var LNN_cur = '';
    LNN_paras.forEach(function (LNN_p) {
        if ((LNN_cur + '\n' + LNN_p).length > LNN_CHUNK_SIZE && LNN_cur) {
            LNN_blocks.push(LNN_cur);
            var LNN_tail = LNN_cur.slice(-LNN_CHUNK_OVERLAP);
            LNN_cur = LNN_tail + '\n' + LNN_p;
        } else {
            LNN_cur = LNN_cur ? LNN_cur + '\n' + LNN_p : LNN_p;
        }
    });
    if (LNN_cur.trim()) { LNN_blocks.push(LNN_cur); }
    // 单块过长时硬切
    var LNN_out = [];
    LNN_blocks.forEach(function (LNN_b) {
        while (LNN_b.length > LNN_CHUNK_SIZE * 1.6) {
            LNN_out.push(LNN_b.slice(0, LNN_CHUNK_SIZE));
            LNN_b = LNN_b.slice(LNN_CHUNK_SIZE - LNN_CHUNK_OVERLAP);
        }
        if (LNN_b.trim()) { LNN_out.push(LNN_b); }
    });
    return LNN_out;
}

/**
 * 功能：调用硅基流动 embeddings（BAAI/bge-m3）批量向量化；失败返回 null（走关键词回退）
 */
function LNN_embedTexts(LNN_texts) {
    var LNN_base = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/+$/, '');
    return fetch(LNN_base + '/embeddings', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + process.env.SILICONFLOW_API_KEY
        },
        body: JSON.stringify({ model: 'BAAI/bge-m3', input: LNN_texts })
    })
        .then(function (LNN_res) { return LNN_res.json(); })
        .then(function (LNN_d) {
            if (!LNN_d.data || !LNN_d.data.length) {
                console.error('[LNN_RAG] 向量化失败：' + JSON.stringify(LNN_d).slice(0, 200));
                return null;
            }
            console.log('[LNN_RAG] 向量化成功：' + LNN_texts.length + ' 块，维度 ' + LNN_d.data[0].embedding.length);
            return LNN_d.data.map(function (LNN_item) { return LNN_item.embedding; });
        })
        .catch(function (LNN_e) {
            console.error('[LNN_RAG] 向量化异常：' + LNN_e.message);
            return null;
        });
}

/**
 * 功能：中文 bigram 关键词打分（向量化的回退检索方案）
 */
function LNN_bigramScore(LNN_query, LNN_doc) {
    var LNN_set = {};
    for (var LNN_i = 0; LNN_i < LNN_query.length - 1; LNN_i++) {
        LNN_set[LNN_query.substr(LNN_i, 2)] = true;
    }
    var LNN_hit = 0;
    Object.keys(LNN_set).forEach(function (LNN_g) {
        if (LNN_doc.indexOf(LNN_g) !== -1) { LNN_hit++; }
    });
    return LNN_hit / Math.max(1, Object.keys(LNN_set).length);
}

/**
 * 功能：余弦相似度
 */
function LNN_cosine(LNN_a, LNN_b) {
    var LNN_dot = 0, LNN_na = 0, LNN_nb = 0;
    for (var LNN_i = 0; LNN_i < LNN_a.length; LNN_i++) {
        LNN_dot += LNN_a[LNN_i] * LNN_b[LNN_i];
        LNN_na += LNN_a[LNN_i] * LNN_a[LNN_i];
        LNN_nb += LNN_b[LNN_i] * LNN_b[LNN_i];
    }
    return LNN_dot / (Math.sqrt(LNN_na) * Math.sqrt(LNN_nb) || 1);
}

module.exports = {
    LNN_extractText: LNN_extractText,
    LNN_chunkText: LNN_chunkText,
    LNN_embedTexts: LNN_embedTexts,
    LNN_bigramScore: LNN_bigramScore,
    LNN_cosine: LNN_cosine
};
