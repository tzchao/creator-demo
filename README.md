# 电子冰箱贴 Demo 项目

这是一个电子冰箱贴的演示项目，包含多个版本的实现。

## 项目结构

- `demo-v1/` - 第一个版本的演示（Node.js + HTTP）
- `demo-v2/` - 第二个版本的演示（Node.js + 流式传输）
- `demo-v3/` - 第三个版本的演示（Python + FastAPI）
- `desgin-doc/` - 设计文档和研究资料

## 功能特性

- 音频播放（内容和广告）
- NFC 交互模拟
- 支付页面集成
- 流式音频传输支持

## 快速开始

### Demo V1 (Node.js)
```bash
cd demo-v1
node server.js
```

### Demo V2 (Node.js)
```bash
cd demo-v2
node server.js
```

### Demo V3 (Python)
```bash
cd demo-v3
uvicorn main:app --port 3100
```

## 技术栈

- Node.js (V1, V2)
- Python + FastAPI (V3)
- HTML5 Audio API
- NFC 模拟

