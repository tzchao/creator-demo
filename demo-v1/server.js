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

    // 1. 模拟 NFC 扫描 API - 流式传输 (chunked)
    if (req.url === '/api/nfc-scan' && req.method === 'GET') {
        // 获取设备类型 Header
        const deviceType = req.headers['x-device-type'] || 'unknown';
        console.log(`[API] Device Type: ${deviceType}`);

        // 设置 chunked transfer encoding
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Transfer-Encoding': 'chunked'
        });

        // 准备完整响应数据
        const responseData = {
            advert: `${BASE_URL}/ad.mp3`,
            content: `${BASE_URL}/rxq.mp3`,
            deviceType: deviceType,
            paymentUrl: `${BASE_URL}/payment-mock`
        };

        const jsonString = JSON.stringify(responseData);
        
        // 模拟流式发送：分块发送 JSON 数据
        // 策略：先发送部分字段，再发送剩余部分
        const chunks = [
            '{"advert":"',
            `${BASE_URL}/ad.mp3`,
            '","content":"',
            `${BASE_URL}/rxq.mp3`,
            '","deviceType":"',
            deviceType,
            '","paymentUrl":"',
            `${BASE_URL}/payment-mock`,
            '"}'
        ];

        let chunkIndex = 0;
        const sendChunk = () => {
            if (chunkIndex < chunks.length) {
                res.write(chunks[chunkIndex]);
                chunkIndex++;
                // 模拟网络延迟，每块间隔 50-100ms
                setTimeout(sendChunk, 50 + Math.random() * 50);
            } else {
                res.end();
            }
        };

        // 初始延迟 100ms 后开始发送
        setTimeout(sendChunk, 100);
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
