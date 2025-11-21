const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const BASE_URL = 'https://perversive-latia-coevally.ngrok-free.dev';

const server = http.createServer((req, res) => {
    console.log(`Request: ${req.method} ${req.url}`);

    // 设置 CORS，允许跨域（虽然这里是同源，但为了模拟云端环境习惯）
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // 1. 模拟 NFC 扫描 API
    if (req.url === '/api/nfc-scan' && req.method === 'GET') {
        // 获取设备类型 Header
        const deviceType = req.headers['x-device-type'] || 'unknown';
        console.log(`[API] Device Type: ${deviceType}`);

        // 模拟一点网络延迟 (300ms)
        setTimeout(() => {
            const responseData = {
                advert: `${BASE_URL}/ad.mp3`,
                content: `${BASE_URL}/rxq.mp3`,
                deviceType: deviceType,
                // 始终返回支付链接，方便后续多端接力
                paymentUrl: `${BASE_URL}/payment-mock`
            };

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(responseData));
        }, 300);
        return;
    }

    // 模拟支付页面
    if (req.url === '/payment-mock') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
            <div style="background:#fff; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
                <h1 style="color:#27ae60;">¥ 支付页面</h1>
                <p>模拟第三方支付...</p>
                <button onclick="window.parent.postMessage('payment_done', '*')" style="padding:10px 20px; font-size:18px;">完成支付</button>
            </div>
        `);
        return;
    }

    // 2. 静态文件服务 (HTML, WAV)
    let filePath = path.join(PUBLIC_DIR, req.url === '/' ? 'index.html' : req.url);
    
    // 简单的文件类型映射
    const extname = path.extname(filePath);
    let contentType = 'text/html';
    switch (extname) {
        case '.js': contentType = 'text/javascript'; break;
        case '.css': contentType = 'text/css'; break;
        case '.json': contentType = 'application/json'; break;
        case '.wav': contentType = 'audio/wav'; break;
        case '.mp3': contentType = 'audio/mpeg'; break;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if(error.code == 'ENOENT'){
                res.writeHead(404);
                res.end('File not found');
            } else {
                res.writeHead(500);
                res.end('Server Error: '+error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log(`\n🚀 Server running at ${BASE_URL}/`);
    console.log(`👉 API Endpoint: ${BASE_URL}/api/nfc-scan`);
    console.log(`\n请在浏览器打开 ${BASE_URL}/ 体验 Demo\n`);
});
