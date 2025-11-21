const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3200;
const PUBLIC_DIR = path.join(__dirname, 'public');

// 获取基础 URL（用于生成音频文件链接）
function getBaseUrl(req) {
    const host = req.headers.host || 'localhost:' + PORT;
    const protocol = req.connection.encrypted ? 'https' : 'http';
    return `${protocol}://${host}`;
}

// 估算音频文件时长（秒）
function estimateAudioDuration(filePath) {
    try {
        const stats = fs.statSync(filePath);
        const fileSize = stats.size; // 字节
        // 假设 128kbps 比特率，估算时长
        // 时长(秒) = 文件大小(字节) * 8 / 比特率(bps)
        const estimatedDuration = Math.max(1, Math.floor((fileSize * 8) / (128 * 1000)));
        return estimatedDuration;
    } catch (error) {
        return 10; // 默认 10 秒
    }
}

const server = http.createServer((req, res) => {
    console.log(`Request: ${req.method} ${req.url}`);

    // 设置 CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-device-type, x-device-id');
    // 设置权限策略，允许弹窗
    res.setHeader('Permissions-Policy', 'popups=*');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // 解析 URL
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const query = parsedUrl.query;

    // API 端点：/api/nfc-scan
    if (pathname === '/api/nfc-scan' && req.method === 'GET') {
        const deviceType = req.headers['x-device-type'] || 'x-device-type';
        const deviceId = req.headers['x-device-id'] || deviceType;
        const format = query.format || 'json';
        const playlistType = query.type || 'json';

        console.log(`[API] Device: ${deviceType}, Format: ${format}, Type: ${playlistType}`);

        const baseUrl = getBaseUrl(req);
        const filesToPlay = ['ad.mp3', 'rxq.mp3'];

        // Stream 模式
        if (format === 'stream') {
            if (playlistType === 'm3u8') {
                // 返回 M3U8 播放列表
                const paymentUrl = `${baseUrl}/payment-mock?deviceId=${deviceId}`;
                const m3u8Lines = [
                    '#EXTM3U',
                    '#EXT-X-VERSION:3',
                    '#EXT-X-TARGETDURATION:300',
                    '#EXT-X-MEDIA-SEQUENCE:0',
                    `#EXT-X-PAYMENT-URL:${paymentUrl}`, // 自定义注释：支付链接
                ];

                for (const fileName of filesToPlay) {
                    const filePath = path.join(PUBLIC_DIR, fileName);
                    if (fs.existsSync(filePath)) {
                        const duration = estimateAudioDuration(filePath);
                        m3u8Lines.push(`#EXTINF:${duration},`);
                        m3u8Lines.push(`${baseUrl}/${fileName}`);
                    } else {
                        console.log(`File not found: ${filePath}`);
                    }
                }

                m3u8Lines.push('#EXT-X-ENDLIST');
                const m3u8Content = m3u8Lines.join('\n') + '\n';

                res.writeHead(200, {
                    'Content-Type': 'application/vnd.apple.mpegurl',
                    'Content-Length': Buffer.byteLength(m3u8Content)
                });
                res.end(m3u8Content);
                return;
            } else {
                // 返回 JSON 播放列表
                const playlist = [];
                for (const fileName of filesToPlay) {
                    const filePath = path.join(PUBLIC_DIR, fileName);
                    if (fs.existsSync(filePath)) {
                        playlist.push({
                            url: `${baseUrl}/${fileName}`,
                            name: fileName
                        });
                    }
                }

                const responseData = {
                    type: 'playlist',
                    playlist: playlist,
                    deviceType: deviceType,
                    paymentUrl: `${baseUrl}/payment-mock?deviceId=${deviceId}`,
                    status: 'unpaid'
                };

                const jsonContent = JSON.stringify(responseData);
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(jsonContent)
                });
                res.end(jsonContent);
                return;
            }
        }

        // JSON 模式（默认）
        const responseData = {
            advert: `${baseUrl}/ad.mp3`,
            content: `${baseUrl}/rxq.mp3`,
            deviceType: deviceType,
            paymentUrl: `${baseUrl}/payment-mock?deviceId=${deviceId}`,
            status: 'unpaid'
        };

        const jsonContent = JSON.stringify(responseData);
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(jsonContent)
        });
        res.end(jsonContent);
        return;
    }

    // 模拟支付页面
    if (pathname === '/payment-mock') {
        const deviceId = query.deviceId || 'unknown';
        const htmlContent = `
            <div style="background:#fff; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
                <h1 style="color:#27ae60;">¥ 支付页面</h1>
                <p>设备ID: ${deviceId}</p>
                <button onclick="window.parent.postMessage('payment_done', '*')" style="padding:10px 20px; font-size:18px; background:#27ae60; color:white; border:none; border-radius:5px;">完成支付</button>
            </div>
        `;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(htmlContent);
        return;
    }

    // 静态文件服务（前端播放器页面）
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    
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
    console.log(`\n🚀 Frontend Server running at http://localhost:${PORT}/`);
    console.log(`👉 Backend API should be running at http://localhost:3100/api/nfc-scan`);
    console.log(`   - Stream M3U8: http://localhost:3100/api/nfc-scan?format=stream&type=m3u8`);
    console.log(`\n📝 Note: This server (${PORT}) provides static files.`);
    console.log(`   API requests should go to port 3100 (backend server).`);
});
