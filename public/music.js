'use strict';

// 预先合成四小节循环，使用音频时钟播放，避免定时器抖动影响节奏。
let audio;
let player;
let analyser;
const backgroundTrack = 'background';
let stationIndex;
let radioOn = false;
const loops = new Map();
const bins = new Uint8Array(16);

// 只采样页面自己的音乐，读取低频部分作为光带的振幅。
function bassLevel() {
    if (!player) return 0;
    analyser.getByteFrequencyData(bins);
    return (bins[0] + bins[1] + bins[2]) / (255 * 3);
}
function synthesizeLoop(ctx, track) {
    // 节拍与面板上的预设顺序对应，分别为成都、南京、汉中、南昌。
    const seconds = track === backgroundTrack ? .62 : [.54, .42, .48, .32][track];
    const chords = [[50,57,61,64,66], [47,54,57,61,62], [43,50,54,57,59], [45,52,55,59,61]];
    const bars = [[2,4,3,1,2,3],[3,4,2,1,3,2],[4,3,2,1,2,4],[2,3,4,3,1,2]];
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.round(rate * seconds * 32), rate);
    const wave = buffer.getChannelData(0);
    // 把最后几拍的余音叠到开头，保持循环接缝连续。
    function note(midi, beat, volume, sustain) {
        const frequency = 440 * 2 ** ((midi - 69) / 12);
        const step = 2 * Math.PI * frequency / rate;
        const sinStep = Math.sin(step), cosStep = Math.cos(step);
        const decay = Math.exp(-6 / (rate * sustain));
        const attack = 40 / rate;
        let sample = Math.round(beat * seconds * rate);
        let sin = 0, cos = 1, gain = volume;
        // 相邻采样的相位差固定，用和角公式递推。二次谐波 sin(2x) = 2sin(x)cos(x)。
        for (let i = 0; i < rate * sustain; i++) {
            wave[sample] += gain * Math.min(1, i * attack) * sin * (1 + .24 * cos);
            if (++sample === wave.length) sample = 0;
            const nextSin = sin * cosStep + cos * sinStep;
            cos = cos * cosStep - sin * sinStep;
            sin = nextSin;
            gain *= decay;
        }
    }
    chords.forEach((chord, index) => {
        const offset = index * 8;
        if (track === backgroundTrack) {
            // 背景乐只保留舒缓的分解和弦，电台关闭时也能听出已切回背景乐。
            chord.forEach((key, i) => note(key, offset + i * .75, .038, 5));
            note(chord[0] - 12, offset, .044, 5);
            return;
        }
        if (track === 0) {
            const base = [50, 45, 47, 43][index];
            [0, 7, 14, 19, 16, 14].forEach((key, i) => note(base + key, i * 1.25 + offset, .067, 2.6));
            note(base - 12, offset, .048, 4);
            return;
        }
        if (track === 2) {
            // 汉中用五声音阶写一段上下句，后两小节由低音应答。
            const melody = [[74,76,81,78,76], [71,74,76,74,69], [67,69,74,71,69], [69,71,76,74,69]];
            melody[index].forEach((key, i) => note(key, offset + [0,1,2.5,4,6][i], .065, 2.1));
            note(chord[0] - 12, offset, .06, 4);
            note(chord[1], offset + 4, .045, 3);
            return;
        }
        if (track === 3) {
            const base = [45, 48, 43, 41][index];
            [0, 12, 15, 7, 19, 12, 22, 15].forEach((key, i) =>
                note(base + key, offset + i + (i % 2 ? .25 : 0), .075, .85));
            for (const beat of [0, 2.5, 4, 6.5]) note(base - 12, offset + beat, .09, .66);
            return;
        }
        chord.forEach((key, i) => note(key, offset + .04 * i, .042, 4));
        bars[index].forEach((key, i) => note(chord[key] + 12, offset + [0,1.5,3,4,6,7][i], .049, 1.45));
        note(chord[0] - 12, offset, .065, 3);
        note(chord[1] - 12, offset + 4, .05, 2.7);
    });
    return buffer;
}

// 音乐、刻度声和调频噪声经过同一分析器。切台只替换音源，关闭时随上下文释放。
function createLoop(ctx) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = .72;
    analyser.connect(ctx.destination);
    const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const noise = hiss.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
    function source(buffer, volume) {
        const voice = ctx.createBufferSource();
        const gain = ctx.createGain();
        voice.buffer = buffer;
        voice.loop = true;
        gain.gain.value = 0;
        voice.connect(gain).connect(analyser);
        voice.start();
        gain.gain.setTargetAtTime(volume, ctx.currentTime, .034);
        return {voice, volume:gain.gain};
    }
    let channel, playing, staticSound;
    function tune(track) {
        // 音频恢复和连续拖动都可能重复请求同一段声音。
        if (track === -1 ? staticSound : !staticSound && playing === track) return;
        const now = ctx.currentTime;
        if (track !== backgroundTrack) {
            const click = ctx.createBufferSource();
            const envelope = ctx.createGain();
            click.buffer = hiss;
            envelope.gain.setValueAtTime(.072, now);
            envelope.gain.exponentialRampToValueAtTime(.0001, now + .026);
            click.connect(envelope).connect(analyser);
            click.start(now, 0, .03);
        }
        if (track === -1) {
            // 第一次操作可以直接落在两个预设台之间，此时还没有乐曲。
            channel?.volume.setTargetAtTime(.08, now, .024);
            staticSound = source(hiss, .026);
            return;
        }
        if (staticSound) {
            staticSound.volume.setTargetAtTime(0, now, .025);
            staticSound.voice.stop(now + .14);
            staticSound = null;
        }
        if (playing === track) {
            channel.volume.setTargetAtTime(1, now, .035);
            return;
        }
        if (!loops.has(track)) loops.set(track, synthesizeLoop(ctx, track));
        if (channel) {
            channel.volume.setTargetAtTime(0, now, .04);
            channel.voice.stop(now + .2);
        }
        channel = source(loops.get(track), 1);
        playing = track;
    }
    return {tune, stop() { channel?.voice.stop(); staticSound?.voice.stop(); }};
}

// 频谱只在面板可见、正在播放时运行，20 Hz 足够显示五段电平。
const meterBars = [...document.querySelectorAll('.meter i')];
const deviceMeter = document.querySelector('.dock .radio-meter');
let meterVisible = false;
let meterTimer;
function updateSpectrum() {
    clearInterval(meterTimer);
    if (!meterVisible || !radioOn || !player || audio.state !== 'running' || motionDisabled() || document.hidden) {
        for (const bar of meterBars) bar.style.removeProperty('transform');
        deviceMeter?.style.removeProperty('transform');
        return;
    }
    meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(bins);
        const levels = [2,4,6,9,13].map(i => Math.max(.09, Math.min(1, (bins[i] + bins[i+1] - 140) / 340)));
        meterBars.forEach((bar, i) => { bar.style.transform = 'scaleY(' + levels[i] + ')'; });
        deviceMeter.style.transform = 'scaleY(' + Math.max(...levels) + ')';
    }, 50);
}
if (deviceMeter) {
    new IntersectionObserver(([entry]) => {
        meterVisible = entry.isIntersecting;
        if (!meterVisible && radioOn) return setRadio(false);
        updateSpectrum();
    }).observe(document.querySelector('.radio-panel'));
    document.addEventListener('visibilitychange', updateSpectrum);
    reduced.addEventListener('change', updateSpectrum);
    new MutationObserver(updateSpectrum).observe(document.documentElement, {attributeFilter:['data-still']});
}

// 仅在访客已开启页面音频时播放轻量微交互提示音，静音状态下保持完全安静。
function playChime(midi, { gain = .05, duration = .24, type = 'triangle', delay = 0 } = {}) {
    if (!audio || audio.state !== 'running') return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const env = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), now);
    env.gain.setValueAtTime(.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + .012);
    env.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(env).connect(analyser || audio.destination);
    osc.start(now);
    osc.stop(now + duration + .02);
}

function playArcadeSfx(kind) {
    if (!audio || audio.state !== 'running') return;
    const now = audio.currentTime;
    const blip = (f0, f1, dur, gain, delay = 0) => {
        const osc = audio.createOscillator();
        const env = audio.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f0, now + delay);
        if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, now + delay + dur);
        env.gain.setValueAtTime(.0001, now + delay);
        env.gain.linearRampToValueAtTime(gain, now + delay + .008);
        env.gain.exponentialRampToValueAtTime(.0001, now + delay + dur);
        osc.connect(env).connect(analyser || audio.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + .02);
    };
    if (kind === 'off') blip(420, 150, .08, .032);
    else if (kind === 'on') blip(240, 640, .09, .034);
    else if (kind === 'tick') blip(780, 720, .035, .024);
    else if (kind === 'pick') { blip(880, 880, .07, .032, 0); blip(1318, 1318, .15, .036, .07); }
    else if (kind === '1up') {
        [659, 784, 1318, 1046, 1175, 1568].forEach((freq, i) => blip(freq, freq, .085, .036, i * .072));
    }
}
