const fs = require('fs');
const path = require('path');

// 简单的 WAV 文件头生成器 (PCM, 16bit, 44.1kHz, Mono)
function createWavHeader(dataSize) {
    const buffer = Buffer.alloc(44);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16); // Subchunk1Size
    buffer.writeUInt16LE(1, 20); // AudioFormat (PCM)
    buffer.writeUInt16LE(1, 22); // NumChannels (Mono)
    buffer.writeUInt32LE(44100, 24); // SampleRate
    buffer.writeUInt32LE(44100 * 2, 28); // ByteRate
    buffer.writeUInt16LE(2, 32); // BlockAlign
    buffer.writeUInt16LE(16, 34); // BitsPerSample
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);
    return buffer;
}

// 生成单音
function generateTone(freq, durationSec, volume = 0.5) {
    const sampleRate = 44100;
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffer = Buffer.alloc(numSamples * 2);
    
    for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        // 添加简单的包络 (Fade In/Out) 避免爆音
        let envelope = 1;
        if (t < 0.05) envelope = t / 0.05;
        if (t > durationSec - 0.05) envelope = (durationSec - t) / 0.05;

        const sample = Math.sin(2 * Math.PI * freq * t) * 32767 * volume * envelope;
        buffer.writeInt16LE(Math.floor(sample), i * 2);
    }
    return buffer;
}

// 生成"说话"感的噪音/调制音 (模拟内容)
function generateSpeechLike(durationSec, volume = 0.5) {
    const sampleRate = 44100;
    const numSamples = Math.floor(sampleRate * durationSec);
    const buffer = Buffer.alloc(numSamples * 2);
    
    for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        
        // 基础频率变化 (模拟语调)
        const baseFreq = 150 + Math.sin(2 * Math.PI * 2 * t) * 50; 
        
        // 叠加一些谐波
        let val = Math.sin(2 * Math.PI * baseFreq * t);
        val += 0.5 * Math.sin(2 * Math.PI * (baseFreq * 1.5) * t);
        val += 0.25 * Math.sin(2 * Math.PI * (baseFreq * 2.5) * t);
        
        // 简单的节奏性中断 (模拟音节)
        const rhythm = Math.sin(2 * Math.PI * 4 * t); // 每秒4个音节
        if (rhythm < -0.5) val = 0; // 停顿

        const sample = val * 32767 * volume * 0.5; // 再次衰减防止溢出
        buffer.writeInt16LE(Math.floor(Math.max(-32767, Math.min(32767, sample))), i * 2);
    }
    return buffer;
}

const assetsDir = path.join(__dirname, 'public');
if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
}

// 1. 生成广告音频 (Jingle: C-E-G-C)
console.log('Generating Ad Audio (Jingle)...');
const note1 = generateTone(523.25, 0.2); // C5
const note2 = generateTone(659.25, 0.2); // E5
const note3 = generateTone(783.99, 0.2); // G5
const note4 = generateTone(1046.50, 0.4); // C6
const adData = Buffer.concat([note1, note2, note3, note4]);
const adHeader = createWavHeader(adData.length);
fs.writeFileSync(path.join(assetsDir, 'ad.wav'), Buffer.concat([adHeader, adData]));

// 2. 生成内容音频 (5秒模拟语音)
console.log('Generating Content Audio (Speech-like)...');
const contentData = generateSpeechLike(5.0);
const contentHeader = createWavHeader(contentData.length);
fs.writeFileSync(path.join(assetsDir, 'content.wav'), Buffer.concat([contentHeader, contentData]));

// 3. 生成提示音 (滴声 + 5秒空白)
console.log('Generating Beep+Silence (0.2s Tone + 5s Silence)...');
const beepTone = generateTone(800, 0.2); // 200ms 800Hz
// 5秒静音 (16bit, 44100Hz, 1 channel = 2 bytes per sample)
const silenceLength = Math.floor(44100 * 5.0) * 2; 
const silenceBuffer = Buffer.alloc(silenceLength).fill(0);

const beepData = Buffer.concat([beepTone, silenceBuffer]);
const beepHeader = createWavHeader(beepData.length);
fs.writeFileSync(path.join(assetsDir, 'beep.wav'), Buffer.concat([beepHeader, beepData]));

// 4. 生成早晨音频 (Morning - 高频轻快)
console.log('Generating Morning Audio...');
const morningData = generateSpeechLike(10.0, 0.5); // 10s
const morningHeader = createWavHeader(morningData.length);
fs.writeFileSync(path.join(assetsDir, 'morning.wav'), Buffer.concat([morningHeader, morningData]));

// 5. 生成夜晚音频 (Evening - 低频沉稳)
// 修改 generateSpeechLike 的内部参数有点麻烦，直接生成不同时长的或者复用
// 简单起见，我们用 generateTone 生成一个长音作为区分，或者再次调用
console.log('Generating Evening Audio...');
// 简单通过改变基频来区分（虽然这里函数是写死的，但我们可以简单生成一个不同的）
const eveningNote1 = generateTone(200, 2.0); 
const eveningNote2 = generateTone(150, 2.0);
const eveningNote3 = generateTone(100, 6.0); // 共10s
const eveningData = Buffer.concat([eveningNote1, eveningNote2, eveningNote3]);
const eveningHeader = createWavHeader(eveningData.length);
fs.writeFileSync(path.join(assetsDir, 'evening.wav'), Buffer.concat([eveningHeader, eveningData]));

console.log('Done! Assets created in ./public/');
