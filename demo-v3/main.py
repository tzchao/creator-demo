from fastapi import FastAPI, Header, Request, Response
from fastapi.responses import StreamingResponse, JSONResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import os
from typing import Optional

app = FastAPI()

# CORS settings
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def log_requests(request: Request, call_next):
    device_type = request.headers.get("x-device-type", "unknown")
    print(f"[{request.method}] {request.url.path} | Device: {device_type}")
    response = await call_next(request)
    return response

# Base directory for static files
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")

# Simple in-memory state
device_state = {}

# Helper to get base URL
def get_base_url(request: Request):
    return str(request.base_url).rstrip("/")

@app.get("/api/nfc-scan")
async def nfc_scan(
    request: Request,
    x_device_type: Optional[str] = Header(None, alias="x-device-type"),
    x_device_id: Optional[str] = Header(None, alias="x-device-id"),
    format: Optional[str] = "stream",
    type: Optional[str] = "m3u8"
):
    if type == "mobile":
        # 跳转到支付页
        device_id = x_device_id or x_device_type or "unknown"
        return RedirectResponse(url=f"/payment-mock?deviceId={device_id}")
        
    device_type = x_device_type or "unknown"
    print(f"Device Type: {device_type}")
    device_id = x_device_id or device_type

    # Initialize state
    if device_id not in device_state:
        device_state[device_id] = {"hasPaid": False}

    files_to_play = ["rxq.mp3","ad.mp3"]

    # Stream mode (only when explicitly requested)
    if format == "stream":
        print(f"[API] Streaming playlist: {files_to_play} for {device_id}")
        base_url = get_base_url(request)
        
        # 方案选择：可以通过 format 参数选择不同的输出格式
        # format=stream&type=m3u8  -> M3U8 播放列表
        # format=stream&type=json  -> JSON 播放列表（默认）
        playlist_type = request.query_params.get("type", "json")
        
        if playlist_type == "m3u8":
            # 方案1: 返回 M3U8 播放列表（HLS格式）
            # 浏览器可以使用 hls.js 库来播放，或者某些浏览器原生支持
            m3u8_lines = [
                "#EXTM3U",
                "#EXT-X-VERSION:3",
                "#EXT-X-TARGETDURATION:300",  # 最大片段时长（秒）
                "#EXT-X-MEDIA-SEQUENCE:0",
            ]
            
            # 为每个音频文件添加条目
            # 注意：这里使用估算的时长，实际应该解析 MP3 文件获取准确时长
            for file_name in files_to_play:
                file_path = os.path.join(PUBLIC_DIR, file_name)
                if os.path.exists(file_path):
                    # 估算时长：假设 128kbps 比特率
                    file_size = os.path.getsize(file_path)
                    # 估算：文件大小(字节) * 8 / 比特率(bps) = 时长(秒)
                    estimated_duration = max(1, int((file_size * 8) / (128 * 1000)))
                    m3u8_lines.append(f"#EXTINF:{estimated_duration},")
                    m3u8_lines.append(f"{base_url}/{file_name}")
                else:
                    print(f"File not found: {file_path}")
            
            m3u8_lines.append("#EXT-X-ENDLIST")
            m3u8_content = "\n".join(m3u8_lines) + "\n"
            
            return Response(
                content=m3u8_content,
                media_type="application/vnd.apple.mpegurl"
            )
        else:
            # 方案2: 返回 JSON 播放列表（默认，更简单，前端易于处理）
            # 前端可以依次播放列表中的每个音频文件
            playlist = []
            for file_name in files_to_play:
                file_path = os.path.join(PUBLIC_DIR, file_name)
                if os.path.exists(file_path):
                    playlist.append({
                        "url": f"{base_url}/{file_name}",
                        "name": file_name
                    })
                else:
                    print(f"File not found: {file_path}")
            
            return JSONResponse(content={
                "type": "playlist",
                "playlist": playlist,
                "deviceType": device_type,
                "paymentUrl": f"{base_url}/payment-mock?deviceId={device_id}",
                "status": "paid" if device_state[device_id]["hasPaid"] else "unpaid"
            })

    # JSON mode
    print(f"[API] JSON Response for {device_type}")
    base_url = get_base_url(request)
    
    response_data = {
        "advert": f"{base_url}/ad.mp3",
        "content": f"{base_url}/rxq.mp3",
        "deviceType": device_type,
        "paymentUrl": f"{base_url}/payment-mock?deviceId={device_id}",
        "status": "paid" if device_state[device_id]["hasPaid"] else "unpaid"
    }
    
    return JSONResponse(content=response_data)

@app.get("/payment-mock")
async def payment_mock(deviceId: str):
    html_content = f"""
    <div style="background:#fff; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
        <h1 style="color:#27ae60;">¥ 支付页面</h1>
        <p>设备ID: {deviceId or 'Unknown'}</p>
        <button onclick="confirmPay()" style="padding:10px 20px; font-size:18px; background:#27ae60; color:white; border:none; border-radius:5px;">确认支付 1.00元</button>
        <script>
            function confirmPay() {{
                // 真实场景这里会调用服务端接口通知支付成功
                fetch('/api/pay-success?deviceId={deviceId or ''}').then(() => {{
                    window.parent.postMessage('payment_done', '*');
                    alert('支付成功！下次扫描将直接播放正文');
                }});
            }}
        </script>
    </div>
    """
    return HTMLResponse(content=html_content)

@app.get("/api/pay-success")
async def pay_success(deviceId: Optional[str] = None):
    if deviceId and deviceId in device_state:
        device_state[deviceId]["hasPaid"] = True
        print(f"[Payment] {deviceId} paid successfully.")
    return Response(content="ok")

# Mount static files at root
# Note: This should be last to avoid overriding API routes
if os.path.exists(PUBLIC_DIR):
    app.mount("/", StaticFiles(directory=PUBLIC_DIR, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    print("🚀 Server starting...")
    uvicorn.run(app, host="0.0.0.0", port=3100)

