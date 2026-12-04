/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：一次性脚本：用 adm-zip 生成最小合法 docx（准点天气常见问题FAQ.docx）作为第 2 个内置知识库文件
*/
const LNN_admzip = require('adm-zip');
const LNN_fs = require('fs');
const LNN_path = require('path');

// LNN FAQ 段落
const LNN_paras = [
    '准点天气APP常见问题FAQ（客服知识库）',
    '问：准点天气是免费使用的吗？',
    '答：准点天气全部功能免费开放，包括天气查询、空气质量、万年历、AI助手与在线客服，没有任何隐藏收费项目。',
    '问：APP支持哪些天气类型图标？',
    '答：目前内置晴、多云、阴、小雨、中雨、大雨、雪、日落共8类手绘SVG天气图标，全部为本地资源，离线也可正常显示。',
    '问：15日天气页的趋势图和列表怎么切换？',
    '答：在15日天气卡片右上角有"趋势/列表"选项卡，趋势模式用Canvas绘制温度折线图，列表模式逐行展示每日天气。',
    '问：空气质量页面的污染物标准是什么？',
    '答：空气质量页展示AQI指数与PM2.5、PM10、二氧化硫、二氧化氮、一氧化碳、臭氧六项污染物浓度，并按国标给出优、良、轻度污染等等级与出行建议。',
    '问：登录密码忘记了怎么办？',
    '答：在登录页点击"忘记密码"，通过注册手机号或邮箱验证后即可重置；密码重置后请妥善保管，新密码需同时包含字母和数字。',
    '问：APP在哪些设备上可以使用？',
    '答：准点天气按移动端视口设计，手机浏览器访问效果最佳，桌面浏览器会以居中手机预览模式展示。',
    '问：数据库连接测试是做什么的？',
    '答：数据库连接页用于演示前后端与MySQL的连通性，输入用户名和密码后由后端真实连接数据库并返回版本信息，方便排查环境问题。',
    '问：AI助手和在线客服有什么区别？',
    '答：AI助手基于大语言模型自由对话，擅长天气知识与出行建议；在线客服优先依据内部知识库回答产品功能问题，答案更准确，并支持快捷常见问题直达。',
    '问：如何查看历史天气？',
    '答：在设置的常用功能宫格中点击"历史天气"，可选择城市与日期查看过去的天气记录；该功能数据来自本地模拟数据集。'
];

function LNN_esc(LNN_s) {
    return LNN_s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// LNN 拼装 document.xml（每个段落一个 w:p）
const LNN_body = LNN_paras.map(function (LNN_p) {
    const LNN_isQ = LNN_p.indexOf('问：') === 0;
    const LNN_bold = (LNN_isQ || LNN_p.indexOf('准点天气') === 0) ? '<w:b/>' : '';
    return '<w:p><w:r><w:rPr>' + LNN_bold + '<w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">' + LNN_esc(LNN_p) + '</w:t></w:r></w:p>';
}).join('');

const LNN_documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    LNN_body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>';

const LNN_contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>';

const LNN_relsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>';

const LNN_zip = new LNN_admzip();
LNN_zip.addFile('[Content_Types].xml', Buffer.from(LNN_contentTypesXml, 'utf8'));
LNN_zip.addFile('_rels/.rels', Buffer.from(LNN_relsXml, 'utf8'));
LNN_zip.addFile('word/document.xml', Buffer.from(LNN_documentXml, 'utf8'));

const LNN_out = LNN_path.join(__dirname, 'kb', '准点天气常见问题FAQ.docx');
LNN_zip.writeZip(LNN_out);
console.log('[LNN_seed] 已生成第2个知识库文件：' + LNN_out + '（' + LNN_fs.statSync(LNN_out).size + ' 字节）');
