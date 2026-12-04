/*
 姓名：李南诺 | 学号：24002120324
 时间：2026-12-04 | 大模型：GLM-5.3-Flash
 功能：准点天气-导航门户页脚本（Canvas 粒子连线背景动画：随机粒子漂移 + 鼠标跟随连线）
*/

/**
 * 功能：初始化 Canvas 背景动画：生成随机漂浮粒子，
 *       粒子间距离较近时绘制连线，并轻微响应鼠标位置，requestAnimationFrame 循环渲染
 */
function LNN_initCanvasBg() {
    var LNN_cv = document.getElementById('LNN_bgCanvas');
    var LNN_ctx = LNN_cv.getContext('2d');
    var LNN_W, LNN_H, LNN_pts = [];
    var LNN_mouse = { x: -999, y: -999 };
    var LNN_NUM = 70;          // 粒子数量
    var LNN_LINK = 130;        // 连线距离阈值
    var LNN_MLINK = 170;       // 鼠标连线距离阈值

    // 画布尺寸自适应窗口
    function LNN_resize() {
        LNN_W = LNN_cv.width = window.innerWidth;
        LNN_H = LNN_cv.height = window.innerHeight;
    }
    LNN_resize();
    window.addEventListener('resize', LNN_resize);

    // 生成随机粒子
    for (var LNN_i = 0; LNN_i < LNN_NUM; LNN_i++) {
        LNN_pts.push({
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            vx: (Math.random() - 0.5) * 0.55,
            vy: (Math.random() - 0.5) * 0.55,
            r: 1 + Math.random() * 1.8
        });
    }

    // 鼠标跟随
    window.addEventListener('mousemove', function (LNN_e) {
        LNN_mouse.x = LNN_e.clientX;
        LNN_mouse.y = LNN_e.clientY;
    });
    window.addEventListener('mouseout', function () {
        LNN_mouse.x = -999;
        LNN_mouse.y = -999;
    });

    // 绘制一帧
    function LNN_draw() {
        LNN_ctx.clearRect(0, 0, LNN_W, LNN_H);

        // 粒子漂移 + 边界回弹
        LNN_pts.forEach(function (LNN_p) {
            LNN_p.x += LNN_p.vx;
            LNN_p.y += LNN_p.vy;
            if (LNN_p.x < 0 || LNN_p.x > LNN_W) { LNN_p.vx *= -1; }
            if (LNN_p.y < 0 || LNN_p.y > LNN_H) { LNN_p.vy *= -1; }

            LNN_ctx.beginPath();
            LNN_ctx.arc(LNN_p.x, LNN_p.y, LNN_p.r, 0, Math.PI * 2);
            LNN_ctx.fillStyle = 'rgba(255,255,255,.55)';
            LNN_ctx.fill();
        });

        // 粒子间连线
        for (var LNN_i = 0; LNN_i < LNN_NUM; LNN_i++) {
            for (var LNN_j = LNN_i + 1; LNN_j < LNN_NUM; LNN_j++) {
                var LNN_dx = LNN_pts[LNN_i].x - LNN_pts[LNN_j].x;
                var LNN_dy = LNN_pts[LNN_i].y - LNN_pts[LNN_j].y;
                var LNN_d = Math.sqrt(LNN_dx * LNN_dx + LNN_dy * LNN_dy);
                if (LNN_d < LNN_LINK) {
                    LNN_ctx.beginPath();
                    LNN_ctx.strokeStyle = 'rgba(140,190,240,' + (1 - LNN_d / LNN_LINK) * 0.35 + ')';
                    LNN_ctx.lineWidth = 1;
                    LNN_ctx.moveTo(LNN_pts[LNN_i].x, LNN_pts[LNN_i].y);
                    LNN_ctx.lineTo(LNN_pts[LNN_j].x, LNN_pts[LNN_j].y);
                    LNN_ctx.stroke();
                }
            }
            // 鼠标连线
            var LNN_mdx = LNN_pts[LNN_i].x - LNN_mouse.x;
            var LNN_mdy = LNN_pts[LNN_i].y - LNN_mouse.y;
            var LNN_md = Math.sqrt(LNN_mdx * LNN_mdx + LNN_mdy * LNN_mdy);
            if (LNN_md < LNN_MLINK) {
                LNN_ctx.beginPath();
                LNN_ctx.strokeStyle = 'rgba(190,220,255,' + (1 - LNN_md / LNN_MLINK) * 0.4 + ')';
                LNN_ctx.moveTo(LNN_pts[LNN_i].x, LNN_pts[LNN_i].y);
                LNN_ctx.lineTo(LNN_mouse.x, LNN_mouse.y);
                LNN_ctx.stroke();
            }
        }
        requestAnimationFrame(LNN_draw);
    }
    LNN_draw();
    console.log('[LNN_nav] Canvas 粒子背景动画已启动，粒子数：' + LNN_NUM);
}

document.addEventListener('DOMContentLoaded', function () {
    console.log('[LNN_nav] 项目导航页初始化');
    LNN_initCanvasBg();
});
