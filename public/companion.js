'use strict';

// 一格对应一个像素。半边图案包括中轴，左右耳、眼睛和前爪可以单独换帧。
function pixelKitten(canvas, starCanvas) {
    const ctx = canvas.getContext('2d');
    const colors = {
        '#':'#101d31', b:'#123f43', d:'#06795b', g:'#0bb96c', m:'#28e787', l:'#86ffb2',
        w:'#fff9de', c:'#ffd79d', p:'#ff908b', r:'#e24a60', y:'#ffb92d', o:'#ff733e',
        W:'#ffffff', s:'rgba(33,22,74,.22)', a:'#7779f5'
    };
    function rect(color, x, y, width, height, target = ctx) {
        target.fillStyle = colors[color];
        target.fillRect(x, y, width, height);
    }
    // 把每行连续的同色像素合成一次绘制。
    function sprite(rows, mirror = false, target = ctx) {
        const runs = [];
        rows.forEach((row, y) => {
            if (mirror) row += [...row].reverse().slice(1).join('');
            for (const match of row.matchAll(/([^.])\1*/g)) {
                runs.push([match[1], match.index - (row.length >> 1), y, match[0].length]);
            }
        });
        return (x, y, flip = 1) => {
            for (const [color, dx, dy, width] of runs) {
                rect(color, x + (flip === 1 ? dx : 1 - dx - width), y + dy, width, 1, target);
            }
        };
    }
    const ear = sprite([
        '...###.......',
        '..#llm##.....',
        '..#lmmlm#....',
        '.#lmggmmm#...',
        '.#lm#pggmm#..',
        '.#lm#cprgmm#.',
        '.#lm#ccprgm#.',
        '#lmm#ccpprgm#',
        '#lmg#pprrrgm#',
        '#mmg#rrrgmmm#',
        '#mgdgmmmmmmm#',
        '#dgmmmmmmmmm#',
        '.#gmmmmmmmmm#',
        '.#ggmmmmmmmg#',
        '..##########.'
    ]);
    const face = sprite([
        '..........########',
        '.......###llllllgg',
        '.....##llmmmggmmgg',
        '....#llmmmmmggmmgg',
        '...#lmmmmmmmggmmmg',
        '..#lmmmmmmmmmmmmmm',
        '..#lmmmmmmmmmmmmmm',
        '.#lmmmmmmmmmmmmmmm',
        '.#lmmmmmmmmmmmmmmm',
        '#lmmmmmmmmmmmmmmmm',
        '#lggmmmmmmmmmmmmmm',
        '#mgggmmmmmmmmmmmmm',
        '#mmmmmmmmmmmmmmmmm',
        '#mgmmmmmmmmmmmmmww',
        '#gggmmmmmmmmmmwwww',
        '#gmmmmmmmmmmmwwwww',
        '.#gmmmmmmmwwwwwwww',
        '.#ggmmmwwwwwwwwwww',
        '..#dggwwwwwwwwwwww',
        '...##dgccwwwwwwwww',
        '.....##ddccccccccc',
        '.......###########'
    ], true);
    const body = sprite([
        '.....########',
        '....#gmmmmmmm',
        '...#gmmmmmmww',
        '...#gmmmmmwww',
        '..#lgmmmmwwww',
        '..#lmmmmgwwww',
        '..#lmmmmgwwww',
        '.#lmmmmmgwwww',
        '.#lmmmmmgcwww',
        '.#mmmmmmgcwww',
        '.#gmmmmmggcww',
        '..#gggggggdcc',
        '...##ddddddbb',
        '.....########',
    ], true);
    const scarf = sprite([
        '....#################....',
        '..##ooooooooooooooooo##..',
        '..#oyyoooooooooooooooo#..',
        '..#rooooooooyoooooooor#..',
        '...##rrrrr#ywy#rrrrr##...',
        '.....#####ywwyy#####.....',
        '.........#yyyyy#.........',
        '.........#oy#yo#.........',
        '..........#o#o#..........',
        '...........###...........'
    ]);
    const knot = sprite([
        '.......###..',
        '...####oyo#.',
        '.##oyyooro#.',
        '#oooooorr#..',
        '###rrr#ro#..',
        '...###ro#...',
        '....#ror#...',
        '...#orr#....',
        '...####.....'
    ]);
    const foot = sprite([
        '..#####..',
        '.#wwwww#.',
        '#wWwwwww#',
        '#wwwwwww#',
        '#cwccwcc#',
        '.#######.'
    ]);
    const paw = sprite([
        '..##.##..',
        '.#ww#ww#.',
        '#wppwppw#',
        '#wwwwwww#',
        '#pwrrrwp#',
        '#wpppppw#',
        '.#cpppc#.',
        '.#gcccg#.',
        '..#gmg#..',
        '..#ggd#..',
        '...###...'
    ]);
    const arm = sprite([
        '....#####',
        '...#lmgd#',
        '..#mmggd#',
        '.#mmggd#.',
        '.#gggd#..',
        '..#dd#...',
        '...##....'
    ]);
    const eye = sprite(['.###.', '#####', '#WW##', '#WW##', '#####', '#bbW#', '.###.']);
    const happy = sprite(['..##..', '.####.', '##..##', '#....#']);
    const wink = sprite(['##....', '.###..', '..####', '.###..', '##....']);
    const snooze = sprite(['#....#', '######', '.####.']);
    const mouth = sprite([
        '...###...',
        '....#....',
        '#...#...#',
        '.###.###.'
    ]);
    const tongue = sprite(['.#####.', '#rpppr#', '.#ppp#.', '..###..']);
    const star = sprite([
        '.....o.....',
        '....oyo....',
        '....oyo....',
        '...oywyo...',
        '.oyywwwyyo.',
        'oywwwwwwwyo',
        '.oyywwwyyo.',
        '...oywyo...',
        '....oyo....',
        '....oyo....',
        '.....o.....'
    ], false, starCanvas.getContext('2d'));
    star(5, 0);
    const heart = sprite(['.rr.rr.', 'rWprppr', 'rpppppr', '.rpppr.', '..rpr..', '...r...']);
    const zed = sprite(['aaaaa','...aa','..aa.','.aa..','aaaaa']);
    function spark(x, y, color, size) {
        rect(color, x-size, y, 2*size+1, 1);
        rect(color, x, y-size, 1, 2*size+1);
    }
    function tail(x, y, swing, pose, extension = 1) {
        // 先连出外轮廓，再从根部往尾尖铺色，转弯处保持连贯。
        const path = pose === 'stretch'
            ? [[-7,9],[-11,11],[-14,14],[-16,18],[-16,22],[-14,26],[-11+swing,29]]
            : pose === 'run'
            ? [[-9,9],[-13,10],[-17,11],[-21,11+swing],[-25,12+swing],[-28,15+2*swing]]
            : pose === 'nap'
            ? [[9,4],[13,3],[17,3],[20,4],[23,6],[24,9+swing]]
            : [[9,5],[13,5],[17,5],[21,7],[24,10],[25+swing,14],[25+swing,18+swing]];
        for (const outline of [true,false]) {
            path.forEach(([dx, dy], i) => {
                const cx = x + Math.round(dx*extension), cy = y - Math.round(dy*extension);
                const tip = i === path.length-1;
                const r = outline ? 4 : 3;
                const fill = outline ? '#' : tip ? 'w' : i%2 ? 'g' : 'm';
                rect(fill, cx-r, cy-r+1, 2*r+1, 2*r-1);
                rect(fill, cx-r+1, cy-r, 2*r-1, 2*r+1);
                if (!outline) {
                    rect(tip ? 'W' : 'l', cx-2, cy-2, 3, 1);
                    rect(tip ? 'c' : 'd', cx-2, cy+3, 5, 1);
                }
            });
        }
    }
    // 小跑时对角的两爪同时着地。冲刺时后腿蹬地，前腿随后接住重心。
    function run({phase, fast}, floor) {
        const beat = Math.sin(phase*2*Math.PI);
        const bob = Math.round(fast ? 2*beat : Math.cos(phase*4*Math.PI));
        const back = floor - 18 + bob;
        const swing = Math.round(beat*1.5);
        tail(33, floor-4+bob, swing, 'run');
        function leg(rear, far) {
            const offset = (rear ? 0 : fast ? .45 : .5) + (far ? fast ? .14 : .5 : 0);
            const t = (phase+offset)%1;
            const stance = fast ? .32 : .49;
            const lift = Math.max(0, (t-stance)/(1-stance));
            const hip = (rear ? 23 : 41) + (far ? 2 : -1);
            const reach = lift ? -Math.cos(lift*Math.PI) : 1-2*t/stance;
            const px = hip + Math.round(8*reach);
            const py = floor - 5 - (far ? 2 : 0) - Math.round((fast ? 6 : 4)*Math.sin(lift*Math.PI));
            const knee = Math.round((px+hip)/2) + (rear ? 2 : -2);
            const color = far ? 'd' : 'g';
            for (const edge of [1,0]) {
                const ink = edge ? '#' : color;
                rect(ink,Math.min(hip,knee)-3-edge,back+7-edge,Math.abs(knee-hip)+7+edge*2,5+edge*2);
                rect(ink,Math.min(knee,px)-2-edge,Math.min(back+10,py)-edge,
                    Math.abs(knee-px)+5+edge*2,Math.abs(py-back-10)+3+edge*2);
            }
            foot(px+1,py);
        }
        leg(true,true);
        leg(false,true);
        body(30,back);
        leg(true,false);
        leg(false,false);
        knot(29,back+1+swing);
        scarf(41,back-1);
        return bob;
    }
    // 伸懒腰时后爪留在原地，抬高后腰，胸口下沉，两只前爪依次向前探。
    function stretchBody(floor, amount, swing, out) {
        const rise = Math.round(7*amount);
        tail(24, floor-3-rise, swing, 'stretch', out);
        for (const x of [19,29]) {
            rect('#',x-4,floor-14-rise,9,13+rise);
            rect(x === 19 ? 'g' : 'd',x-3,floor-14-rise,7,11+rise);
            foot(x+1,floor-5);
        }
        body(24,floor-18-rise);
        body(33,floor-18);
        function foreleg(x, y, length, color) {
            rect('#',x-3,y-4,length+5,8);
            rect(color,x-2,y-3,length+3,6);
            foot(x+length,y);
        }
        foreleg(34, floor-8, 8+Math.round(21*amount), 'd');
        foreleg(39, floor-5, 3+Math.round(15*amount), 'm');
        knot(29,floor-17+swing);
        scarf(40,floor-19+Math.round(6*amount));
    }
    return ({time, lift, pose, gaze, bob, hearts, pawUp, dust, airborne, stride, stretch = 0, out = 1, reveal, blink}) => {
        const x = 33;
        ctx.clearRect(0, 0, 72, 72);
        const y = 59 - lift;
        const low = pose === 'nap';
        const love = pose === 'love';
        const rub = pose === 'pet' || love;
        const crouch = pose === 'ready';
        const jump = pose === 'pounce' || pose === 'startled';
        const reach = low ? 9 : crouch ? 5 : 0;
        const swing = Math.round(Math.sin(time*(low ? 2 : crouch ? 15 : 5)));
        if (!airborne) {
            const shadow = 19 - Math.round(lift / 2);
            rect('s', x-shadow, 58, 2*shadow+1, 3);
            rect('s', x-shadow+4, 61, 2*shadow-7, 1);
            rect('s', x-shadow+4, 57, 2*shadow-7, 1);
        }
        const peeking = pose === 'peek';
        const stretching = pose === 'stretch';
        if (!stretching && !peeking) {
            spark(10, 24, 'a', 1 + Number(time%2 < .55));
            spark(61, 32, 'm', 1 + Number(time%1.8 < .5));
        }
        let headX = x + gaze.x + (rub ? swing : 0);
        if (stretching || peeking) {
            if (out > 0) stretchBody(y,stretch,swing,out);
            headX = peeking ? headX+Math.round(out*8) : 42+Math.round(stretch*6);
        } else if (stride) {
            if (stride.left) ctx.setTransform(-1,0,0,1,72,0);
            bob = run(stride,y);
            headX = 45;
        } else {
            tail(x, y, swing, pose);
            body(x, y-13);
            if (!low) {
                knot(x-13, y-14+bob);
                scarf(x, y-16+bob);
            }
        }
        const headY = y - 36 + (stretching ? Math.round(stretch*7) : reach + bob);
        const flick = time%3.4 < .16 || (rub && swing > 0);
        for (const dir of [-1, 1]) {
            ear(headX+dir*10, headY-7+(low ? 3 : flick && dir===1 ? 2 : 0), -dir);
        }
        face(headX, headY);
        const fx = headX + (stride || stretching ? 3 : gaze.x), fy = headY + 9 + gaze.y;
        for (const dir of [-1, 1]) {
            const ex = fx + dir*8;
            if (low) snooze(ex, fy+3);
            else if (love) heart(ex, fy);
            else if (rub || stretch > .4) happy(ex, fy+2);
            else if (pose === 'hello' && dir === 1) wink(ex, fy+1);
            else if (pose === 'blink' || blink) rect('#', ex-2, fy+3, 5, 2);
            else eye(ex, fy);
            rect('p', fx + dir*12 - 2, fy+6, 4, 2);
            rect('w', fx + dir*12 - 1, fy+6, 1, 1);
            rect('#', headX + dir*17 - 2, headY+14, 5, 1);
            rect('#', headX + dir*17 - 1, headY+17, 3, 1);
        }
        if (rub || pose === 'hello' || stretch > .65) tongue(fx, fy+8);
        if (jump) rect('#', fx-1, fy+6, 3, 4);
        else mouth(fx, fy+5);
        if (peeking) {
            ctx.clearRect(0,reveal,72,72-reveal);
            if (reveal >= 35 && reveal < 52) {
                foot(headX-11,reveal-3);
                if (reveal >= 40) foot(headX+11,reveal-3);
            }
        }
        if (stretching || peeking) return;
        if (stride) {
            if (stride.left) ctx.resetTransform();
            return;
        }
        for (const dir of [-1, 1]) {
            if (jump || love || dir === pawUp) {
                arm(x+dir*11, y-10, dir);
                paw(x+dir*14, y-15+(jump ? -2 : swing*2));
            } else foot(x+dir*(low ? 10 : 6), y-5);
        }
        if (low) {
            zed(x+12, headY-10-Math.floor(time*3%4));
            if (time%2 > 1) zed(x+18, headY-16);
        } else if (pose === 'startled') {
            rect('o', x-1, headY-11, 3, 6);
            rect('y', x-1, headY-11, 1, 5);
            rect('o', x-1, headY-4, 3, 2);
            spark(x+6, headY-7, 'y', 1);
        }
        for (const h of hearts) heart(h.x, h.y);
        if (dust) for (const dir of [-1, 1]) {
            rect('w', x+dir*(16+dust), y-2-dust, 3, 2);
            rect('c', x+dir*(20+dust), y-dust, 2, 2);
        }
    };
}

// 追星星的铃声和连续抚摸时的呼噜声在本地合成，猫叫使用录音。
function kittenSample(ctx, action) {
    const rate = ctx.sampleRate;
    const length = {love:.73, chase:.5}[action];
    const sample = ctx.createBuffer(1, Math.round(rate*length), rate);
    const wave = sample.getChannelData(0);
    const tau = Math.PI*2;
    for (let i = 0; i < wave.length; i++) {
        const t = i/rate, u = i/wave.length;
        const fade = Math.min(1, t/.018) * (1-u*u);
        if (action === 'chase') {
            // 星星弹起时，两声音高不同的短铃声先后响起。
            const echo = t-.11;
            wave[i] = .075*fade*(Math.sin(tau*988*t)*Math.exp(-12*t) +
                (echo > 0 ? Math.sin(tau*1480*echo)*Math.exp(-12*echo) : 0));
        } else {
            const rumble = .55 + .45*Math.cos(tau*25*t);
            wave[i] = .13*fade*rumble*(Math.sin(tau*143*t) + .42*Math.sin(tau*286*t));
        }
    }
    return sample;
}

// 只在用户主动逗猫后启动，不改动音乐或电台的播放状态。
function kittenVoice(scriptUrl) {
    // 首页和游戏厅共用脚本目录。用原生音频播放短录音，直接打开静态文件时也能使用。
    const calls = {
        pet:new Audio(new URL('audio/meow.wav', scriptUrl).href),
        tail:new Audio(new URL('audio/chirp.wav', scriptUrl).href)
    };
    let ctx, source, call;
    const samples = new Map();
    function stop() {
        call?.pause();
        call = null;
        source?.stop();
        source = null;
        ctx?.close().catch(error => console.warn('无法释放小猫音效', error));
        ctx = null;
    }
    async function play(action) {
        if (document.hidden) return;
        call?.pause();
        call = calls[action];
        source?.stop();
        try {
            if (call) {
                call.currentTime = 0;
                await call.play();
                return;
            }
            if (!window.AudioContext) return;
            ctx ??= new AudioContext();
            const audio = ctx;
            if (audio.state !== 'running') await audio.resume();
            if (audio !== ctx || call || audio.state !== 'running') return;
            if (!samples.has(action)) samples.set(action, kittenSample(audio, action));
            const next = audio.createBufferSource();
            source = next;
            next.buffer = samples.get(action);
            next.connect(audio.destination);
            next.onended = () => {
                if (source !== next) return;
                source = null;
                audio.suspend().catch(error => console.warn('无法暂停小猫音效', error));
            };
            next.start();
        } catch (error) {
            // 连续点击或静音时，pause 会取消上一个还在加载的播放请求。
            if (error.name !== 'AbortError') console.warn('无法播放小猫音效', action, error);
        }
    }
    return {play, stop};
}

// 先让爪子搭在标志上，再钻出来伸懒腰。起跑后按屏幕距离控制步幅和耗时。
function catArrival(origin, spot, size, elapsed) {
    function ease(start, duration) {
        const t = Math.max(0, Math.min(1, (elapsed-start)/duration));
        return t*t*(3-2*t);
    }
    const startX = Math.min(spot.x, Math.max(0, origin.x-size*.32));
    const startY = Math.min(spot.y, origin.y+size*.05);
    const startScale = .86;
    const stretchStart = 950;
    const runStart = stretchStart + 830;
    if (elapsed < stretchStart) {
        const out = ease(stretchStart-350,350);
        const reveal = Math.round(15 + 28*ease(0,300) + 21*out);
        const small = Math.min(.55, origin.width*1.95/size);
        // 画布绕中心缩放，露出更多像素时同步上移，让遮挡线留在标志上。
        const x = origin.x-size/2 + 3*small*size/72;
        const y = origin.y+origin.width*.12-size/2 + (36-reveal)*small*size/72;
        return {pose:'peek', x:x+(startX-x)*out, y:y+(startY-y)*out, out,
            scale:small+(startScale-small)*out, airborne:true, reveal, blink:elapsed >= 320 && elapsed < 415,
            gaze:{x:elapsed < 350 ? -1 : 1, y:0}, shine:0};
    }
    if (elapsed < runStart) {
        return {pose:'stretch', x:startX, y:startY, scale:startScale, shine:0,
            stretch:ease(stretchStart,340)*(1-ease(runStart-250,250))};
    }
    const dx = spot.x-startX, dy = spot.y-startY;
    const distance = Math.hypot(dx,dy);
    const duration = Math.max(1050, Math.min(2000, distance/size*240));
    const t = ease(runStart,duration);
    const turn = .7*t*(1-t);
    const stop = runStart+duration;
    const shine = ease(stop-100,235);
    if (t < 1) {
        return {pose:'run', x:startX+dx*(t-turn), y:startY+dy*(t+turn),
            scale:startScale+(1-startScale)*t, shine, stride:{phase:t*distance/(size*.7),fast:true,left:false}};
    }
    return {...spot, pose:'ready', scale:1, shine, dust:Math.ceil((elapsed-stop)/42), done:elapsed >= stop+135};
}

// 落点用画布左上角表示。每次出发只采样一次，避开控件和最近停过的地方。
function catDestination(bounds, size, from, obstacles, recent, mode, random = Math.random) {
    const width = Math.max(0, bounds.width - size);
    const bottom = Math.max(33, bounds.height - size);
    const controlPenalty = 8;
    function obstruction({x, y}) {
        let area = 0;
        for (const r of obstacles) {
            // 身体和星星分开计算，给两者之间的空隙留出可点击空间。
            const w = Math.min(r.right, x + size*.90) - Math.max(r.left, x + size*.17);
            const h = Math.min(r.bottom, y + size*.87) - Math.max(r.top, y + size*.21);
            const covered = Math.max(w,0) * Math.max(h,0);
            const star = Math.abs(x+size*.83-(r.left+r.right)/2) < (r.right-r.left)/2+22 &&
                Math.abs(y+size*.12-(r.top+r.bottom)/2) < (r.bottom-r.top)/2+25;
            if (r.control && (covered || star)) area += controlPenalty*size*size + covered*24;
            else area += covered*2;
        }
        return area / (size * size);
    }
    const yielding = mode === 'yield';
    const blocked = obstruction(from);
    if (yielding && !blocked) return from;
    const dash = mode === 'dash';
    const reach = dash ? Math.max(size*2, width*.8) : size*1.35;
    const goal = reach * (.55 + .45*random());
    let best = from, score = yielding ? blocked : Infinity;
    for (let i = 0; i < 48; i++) {
        // 小步探路偏向当前高度，冲刺和避让也会向整屏寻找空位。
        const wide = i >= 32;
        const dx = wide ? width : reach;
        const dy = wide ? bottom : size * (dash ? 1.3 : .45);
        const left = Math.max(0, from.x-dx), top = Math.max(33, from.y-dy);
        const p = {
            x: left + random() * (Math.min(width, from.x+dx) - left),
            y: top + random() * (Math.min(bottom, from.y+dy) - top)
        };
        // 窄屏的留白大多在内容两侧，单独给边缘一些采样机会。
        if (wide && i%2) p.x = i%4 === 1 ? p.x*.14 : width-(width-p.x)*.14;
        const distance = Math.hypot(p.x-from.x,p.y-from.y);
        let cost = obstruction(p);
        if (blocked < controlPenalty && cost >= controlPenalty) continue;
        if (yielding) {
            // 翻页后只在挡住内容时挪动，就近让开。
            cost += .09 * distance / size;
        } else {
            if (distance < size*.5) continue;
            cost += Math.abs(distance-goal)/reach + (dash ? .18 : .45)*Math.abs(p.y-from.y)/size + random()*.45;
            for (const last of recent) cost += 2*Math.max(0, 1-Math.hypot(p.x-last.x,p.y-last.y)/size);
        }
        if (cost < score) {
            best = p;
            score = cost;
        }
    }
    return best;
}

// 跑动和扑星共用距离曲线，起步加速、收步减速。脚下的相位由实际路程驱动。
function catStride(trip, size, elapsed) {
    const {from, to, delay, duration, distance, fast, lure} = trip;
    const t = Math.max(0, Math.min(1, (elapsed-delay)/duration));
    const progress = t*t*(3-2*t);
    const dx = to.x-from.x, dy = to.y-from.y;
    const jumping = !!lure || (Math.abs(dy) > size*.55 && Math.abs(dy) > Math.abs(dx));
    // 目标较远时先跑到附近再扑，弧顶留出头顶工具栏的空间。
    const takeoff = jumping ? 1 - Math.min(1, size*1.4/Math.max(distance,1)) : 1;
    const airborne = jumping && progress > takeoff && t < 1;
    const arc = airborne ? (progress-takeoff)/(1-takeoff) : 0;
    const y = from.y + dy*progress;
    const height = Math.min(size*.52, from.y + dy*takeoff - 33, to.y - 33);
    const bend = jumping ? 0 : trip.bend * 4*progress*(1-progress);
    return {
        x:from.x + dx*progress, y:y + bend - height*4*arc*(1-arc),
        pose:t === 0 ? 'ready' : airborne ? 'pounce' : 'run',
        phase:progress * distance / (size*(fast ? .70 : .48)),
        progress, done:t === 1
    };
}

// 小猫和星星使用同一套视口坐标，72 × 72 的画布只负责绘制小猫自身的动作。
function createCatVisitor(remember, scriptUrl) {
    const layer = document.createElement('div');
    layer.className = 'cat-guest';
    layer.innerHTML = `
        <div class="cat-buddy">
            <canvas width="72" height="72" aria-hidden="true"></canvas>
            <span class="cat-tip" role="status" hidden></span>
            <button class="kitten" type="button" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"></button>
            <div class="cat-tools">
                <button class="cat-voice" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 9h4l6-5v16l-6-5H3z"/>
                    <path class="audible" d="M16 9q3 3 0 6m3-9q6 6 0 12"/>
                    <path class="muted" d="m17 10 5 5m0-5-5 5"/>
                </svg></button>
                <button class="cat-close" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M6 18 18 6"/>
                </svg></button>
            </div>
        </div>
        <button class="cat-toy" type="button"><canvas width="11" height="11" aria-hidden="true"></canvas></button>`;
    const buddy = layer.querySelector('.cat-buddy');
    const tip = layer.querySelector('.cat-tip');
    const cat = layer.querySelector('.kitten');
    const star = layer.querySelector('.cat-toy');
    const sound = layer.querySelector('.cat-voice');
    const close = layer.querySelector('.cat-close');
    const draw = pixelKitten(buddy.querySelector('canvas'), star.querySelector('canvas'));
    const voice = kittenVoice(scriptUrl);
    const pointer = matchMedia('(hover:hover)');
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const mix = (a, b, t) => a + (b-a)*t;
    let bounds, size, spot, trip, hold, hover, quiet, still, arrival;
    let action, since, strokes, runsLeft, nextWalk, frame, timer, toolsTimer, scrollTimer, exit;
    const recent = [];
    function labels() {
        tip.textContent = localize('拖动我或星星', 'Drag me or the star');
        cat.setAttribute('aria-label', localize('摸摸小猫，拖动或按方向键移动', 'Pet the cat. Drag or use arrow keys to move'));
        star.setAttribute('aria-label', localize('拖动星星逗猫', 'Drag the star to play'));
        close.title = localize('收起小猫', 'Dismiss cat');
        close.setAttribute('aria-label', close.title);
        sound.setAttribute('aria-pressed', String(!quiet));
        sound.setAttribute('aria-label', localize('小猫音效', 'Cat sounds'));
        sound.title = quiet ? localize('开启小猫音效', 'Enable cat sounds') : localize('静音', 'Mute cat');
    }
    function showTools() {
        clearTimeout(toolsTimer);
        layer.classList.add('interacting');
        toolsTimer = setTimeout(() => {
            tip.hidden = true;
            layer.classList.remove('interacting');
        }, 4100);
    }
    function position(x, y) {
        return {x:clamp(x, 0, bounds.width-size), y:clamp(y, 33, bounds.height-size+6)};
    }
    function destination(mode) {
        // 整张游戏卡片都可点击，重点保护启动按钮。所有矩形一次转换到安全区坐标。
        const obstacles = [];
        const content = '.intro, .copy, .game-copy, .section-title, .about, .device, .hint';
        const controls = 'header, main a:not(.project,.game), main button:not(.device), main input, [role=slider], .back-to-top.visible, .more, .radio-panel, .device .display';
        for (const el of $$(controls + ', ' + content)) {
            if (el.closest('dialog,[inert]')) continue;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height || r.bottom <= bounds.top || r.top >= bounds.bottom) continue;
            obstacles.push({left:r.left-bounds.left, right:r.right-bounds.left, top:r.top-bounds.top,
                bottom:r.bottom-bounds.top, control:el.matches(controls)});
        }
        return catDestination(bounds, size, spot, obstacles, recent, mode);
    }
    function place(el, x, y, pose = '') {
        el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)' + pose;
    }
    function measure(summoned = false) {
        bounds = layer.getBoundingClientRect();
        size = buddy.offsetWidth;
        trip = null;
        // 主动唤出时固定落在安全区域右下角，漫游和跨页恢复时再按页面控件避让。
        if (summoned || arrival) {
            spot = position(bounds.width-size, bounds.height-size);
        } else {
            if (spot) spot = position(spot.x,spot.y);
            else {
                spot = position(bounds.width-size, bounds.height-size);
                spot = destination('yield');
            }
        }
    }
    function beginAction(next) {
        action = next;
        since = performance.now();
        runsLeft = 2 + Math.floor(Math.random()*3);
        nextWalk = since + 4100 + Math.random()*1900;
        tip.hidden = true;
        showTools();
    }
    function act(next) {
        beginAction(next);
        tick();
    }
    function endArrival() {
        if (!arrival) return;
        arrival = null;
        layer.inert = false;
    }
    function greet(showTip) {
        endArrival();
        beginAction('hello');
        if (!showTip) return;
        if ($('.brand').matches(':focus-visible')) cat.focus({preventScroll:true});
        tip.classList.toggle('left', spot.x+size/2 > bounds.width/2);
        tip.hidden = false;
    }
    function enter(now) {
        const elapsed = now-arrival.start;
        const step = catArrival(arrival,spot,size,elapsed);
        if (still || step.done) {
            greet(!arrival.scrolled);
            return false;
        }
        place(buddy,step.x,step.y,' scale('+step.scale+')');
        place(star,spot.x+size*.83-22,spot.y+size*.12-22,' scale('+step.shine+')');
        // 位移跟随刷新率，像素表情最多每秒重绘 30 次，切换姿态时立即更新。
        if (step.pose !== arrival.pose || now-arrival.drawn >= 1000/30) {
            draw({time:elapsed/1000,lift:0,bob:0,hearts:[],pawUp:0,gaze:{x:1,y:0},...step});
            arrival.pose = step.pose;
            arrival.drawn = now;
        }
        frame = requestAnimationFrame(tick);
        return true;
    }
    function travel(to, mode, lure) {
        tip.hidden = true;
        const distance = Math.hypot(to.x-spot.x,to.y-spot.y);
        if (still) {
            spot = to;
            act('hello');
            return;
        }
        const fast = mode === 'dash' || mode === 'chase';
        const delay = mode === 'move' ? 0 : fast ? 145 : 200 + Math.random()*180;
        const duration = clamp(distance / size * (fast ? 355 : 670), fast ? 410 : 485, 3200);
        // 自主跑动时稍微绕弧线，保证最高点和最低点都在安全区内。
        const bend = mode === 'trot' || mode === 'dash'
            ? clamp((Math.random()-.5)*size*.5, 33-Math.min(spot.y,to.y), bounds.height-size-Math.max(spot.y,to.y))
            : 0;
        trip = {from:spot, to, start:performance.now(), duration, delay, fast, distance, mode, lure, bend};
    }
    function pet(longPress = false) {
        trip = null;
        const previous = action === 'pet' && performance.now()-since < 1700 ? strokes : 0;
        strokes = longPress ? 3 : previous+1;
        act('pet');
        // 第三次摸头或长按触发一次呼噜，之后只更新动作，避免反复打断低音。
        if (!quiet && previous < 3) voice.play(strokes >= 3 ? 'love' : 'pet');
    }
    function chase(point) {
        const to = position(point.x-size*.46, point.y-size*.63);
        travel(to,'chase',point);
        if (!quiet) voice.play('chase');
        if (!still) act('chase');
    }
    function stopFrames() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
    }
    function tick() {
        stopFrames();
        if (!layer.isConnected || layer.hidden || exit) return;
        const now = performance.now();
        // 媒体查询可能先于 change 事件更新，运动途中切换偏好也要立即就位。
        still = motionDisabled();
        if (still && trip) {
            spot = trip.to;
            trip = null;
        }
        if (arrival && enter(now)) return;
        const time = still ? 0 : now/1000;
        const age = still ? .4 : (now-(hold?.since ?? since))/1000;
        if (!still && !hold && !trip && !scrollTimer && now >= nextWalk && !(pointer.matches && layer.matches(':hover')) && !layer.querySelector(':focus-visible')) {
            // 一轮探索有几次短暂停顿，最后停下来打盹。摸头、拖动或逗猫会重新开始。
            if (!runsLeft) runsLeft = 2 + Math.floor(Math.random()*3);
            const mode = Math.random() < .38 ? 'dash' : 'trot';
            const to = destination(mode);
            if (to === spot) {
                // 暂时没有能落脚的空位时留在原地，稍后再观察。
                nextWalk = now + 2500;
            } else {
                recent.push(spot);
                if (recent.length > 3) recent.shift();
                travel(to,mode);
                runsLeft--;
                const pause = runsLeft ? 1100 + Math.random()*3100 : 10500 + Math.random()*12000;
                nextWalk = now + trip.delay + trip.duration + pause;
            }
        }
        let pose = time%3.1 > 2.94 ? 'blink' : 'idle';
        let look = hover;
        let lift = 0, dust = 0, pawUp = 0;
        let bob = Number(time%2.2 > 1.1);
        const hearts = [];
        let lure = null, stride;
        if (trip) {
            const {from,to,start,fast} = trip;
            const step = catStride(trip,size,now-start);
            spot = {x:step.x, y:step.y};
            look = {x:to.x+size*.46,y:to.y+size*.55};
            pose = step.pose;
            if (pose === 'run') stride = {phase:step.phase, fast, left:to.x < from.x};
            if (trip.lure) {
                const pull = clamp((step.progress-.82)/.18,0,1);
                lure = {x:mix(trip.lure.x,to.x+.83*size,pull), y:mix(trip.lure.y,to.y+.12*size,pull)};
            }
            if (step.done) {
                trip = null;
                action = 'land';
                since = now;
                pose = 'ready';
                stride = null;
            }
        } else if (hold?.kind === 'star') {
            pose = 'ready';
            lure = look = hold.point;
        } else if (hold?.kind === 'drag') {
            pose = 'pounce';
        } else if (!hold && action === 'land' && age < .45) {
            pose = age < .12 ? 'ready' : 'hello';
            dust = Math.round(age*10);
        } else if (!hold && action === 'hello' && age < 2) {
            pose = 'hello';
            pawUp = -1;
        } else if ((action === 'pet' && age < 1.4) || hold) {
            pose = strokes >= 3 || (hold && age > .7) ? 'love' : 'pet';
            look = hold?.point;
            bob = Math.round(1.5*Math.sin(age*10));
            if (pose === 'love') lift = Math.round(3*Math.abs(Math.sin(age*6)));
            const count = pose === 'love' ? 4 : 2;
            for (let i=0; i<count; i++) {
                const t = (age+i*.37)%1;
                const dx = Math.round((i-(count-1)/2)*11 + Math.sin(t*6));
                hearts.push({x:33+dx, y:Math.round(11-8*t)-lift});
            }
        } else if (action === 'tail' && age < .85) {
            pose = 'startled';
            look = {x:spot.x+size, y:spot.y+size*.5};
            lift = Math.round(8*Math.sin(Math.PI*Math.min(age/.5,1)));
        } else if (age > 4 && !runsLeft) {
            pose = 'nap';
            look = null;
        }
        const gaze = look ? {x:Math.sign(look.x-spot.x-size*.46),y:Math.sign(look.y-spot.y-size*.5)} : {x:0,y:0};
        place(buddy,spot.x,spot.y);
        const target = lure || {x:spot.x+.83*size, y:spot.y+.12*size+3*Math.sin(3*time)};
        place(star, target.x-22, target.y-22);
        // 位置随屏幕刷新，像素帧限制在 30 fps，避免高刷手机重复绘制同一步。
        if (!trip || trip.pose !== pose || now-trip.drawn >= 1000/30) {
            draw({time, lift, pose, gaze, bob, hearts, pawUp, dust, stride});
            if (trip) {
                trip.pose = pose;
                trip.drawn = now;
            }
        }
        if (still) return;
        if (trip) frame = requestAnimationFrame(tick);
        else timer = setTimeout(tick, pose === 'nap' ? 240 : 62);
    }
    function point(e) {
        return {x:clamp(e.clientX-bounds.left,18,bounds.width-18),
            y:clamp(e.clientY-bounds.top,18,bounds.height-18)};
    }
    function down(e) {
        if (!e.isPrimary || e.button !== 0) return;
        tip.hidden = true;
        const p = point(e);
        const leftTail = trip?.pose === 'run' && trip.to.x >= trip.from.x;
        const tail = (leftTail ? p.x < spot.x+.3*size : p.x > spot.x+.7*size) && p.y > spot.y+.49*size;
        const kind = e.currentTarget === star ? 'star' : tail ? 'tail' : 'head';
        hold = {id:e.pointerId, start:p, point:p, from:spot, kind, since:performance.now()};
        trip = null;
        e.currentTarget.setPointerCapture(e.pointerId);
        showTools();
        tick();
    }
    function move(e) {
        if (!hold) {
            if (e.pointerType === 'mouse' && !still) hover = point(e);
            return;
        }
        if (hold.id !== e.pointerId) return;
        hold.point = point(e);
        const dx = hold.point.x-hold.start.x, dy = hold.point.y-hold.start.y;
        if (hold.kind !== 'star' && Math.hypot(dx,dy) > 12) hold.kind = 'drag';
        if (hold.kind === 'drag') spot = position(hold.from.x+dx, hold.from.y+dy);
        tick();
    }
    function up(e) {
        if (e.pointerId !== hold?.id) return;
        const {kind,point:target,since:pressed} = hold;
        hold = null;
        if (kind === 'star') chase(target);
        else if (kind === 'drag') act('land');
        else if (kind === 'tail') {
            act('tail');
            if (!quiet) voice.play('tail');
        } else pet(performance.now()-pressed > 700);
    }
    for (const target of [cat,star]) {
        target.addEventListener('pointerdown',down);
        target.addEventListener('pointermove',move);
        target.addEventListener('pointerup',up);
        target.addEventListener('lostpointercapture', e => {
            if (hold?.id !== e.pointerId) return;
            hold = null;
            act('idle');
        });
        target.addEventListener('pointerleave', () => { hover = null; });
        target.addEventListener('click', e => {
            if (e.detail || hold) return;
            if (target === cat) pet();
            else chase({x:spot.x+.83*size,y:spot.y+.12*size});
        });
    }
    cat.addEventListener('keydown', e => {
        if (hold || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        travel(position(spot.x+dx*size,spot.y+dy*size),'move');
        if (!still) act('move');
    });
    sound.addEventListener('click', () => {
        quiet = !quiet;
        saveChoice('craster.catMuted', quiet ? 'yes' : null);
        labels();
        showTools();
        if (quiet) voice.stop();
        else voice.play('pet');
    });
    $('.reset').addEventListener('click', () => {
        quiet = false;
        labels();
    });
    function onBonusStar(e) {
        if (!layer.isConnected || layer.hidden || hold || arrival || exit) return;
        const detail = e.detail || {};
        const x = Number.isFinite(detail.clientX) ? detail.clientX - bounds.left : spot.x + .83 * size;
        const y = Number.isFinite(detail.clientY) ? detail.clientY - bounds.top : spot.y + .12 * size;
        chase({ x: clamp(x, 22, bounds.width - 22), y: clamp(y, 22, bounds.height - 22) });
    }
    function escape(e) {
        if (e.key === 'Escape' && !e.defaultPrevented && !layer.hidden) leave();
    }
    function leave() {
        if (exit) return;
        remember(false);
        if (still || layer.hidden) return dismiss();
        stopFrames();
        buddy.querySelector('canvas').animate([
            {transform:'none'}, {transform:'translateY(8%) scale(1.12,.8)',offset:.32},
            {transform:'translate(33%,-38%) scale(.08)'}
        ],{duration:230,easing:'ease-in'});
        exit = layer.animate([{opacity:1,offset:.38},{opacity:0}],{duration:240,easing:'ease-in'});
        exit.onfinish = dismiss;
    }
    function dismiss() {
        if (!layer.isConnected) return;
        exit?.cancel();
        exit = null;
        const focused = layer.contains(document.activeElement);
        endArrival();
        hold = trip = hover = null;
        layer.classList.remove('interacting');
        tip.hidden = true;
        stopFrames();
        clearTimeout(toolsTimer);
        clearTimeout(scrollTimer);
        scrollTimer = 0;
        voice.stop();
        observer.disconnect();
        layer.remove();
        if (focused) $('.brand').focus({preventScroll:true});
        window.removeEventListener('resize',resize);
        window.removeEventListener('scroll',scroll);
        document.removeEventListener('keydown',escape);
        document.removeEventListener('craster-cat-star',onBonusStar);
        document.removeEventListener('site-language',labels);
        document.removeEventListener('visibilitychange',sync);
        reduced.removeEventListener('change',sync);
    }
    function resize() {
        if (layer.hidden) return;
        tip.hidden = true;
        measure();
        tick();
    }
    function scroll() {
        if (!tip.hidden) tip.hidden = true;
        if (arrival) arrival.scrolled = true;
        // 翻页改变了控件位置，旧的自主路线作废。拖动和追星仍由用户控制。
        if (trip && trip.mode !== 'move' && trip.mode !== 'chase') {
            trip = null;
            nextWalk = performance.now() + 2500;
        }
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            scrollTimer = 0;
            if (hold || layer.hidden || trip || exit) return;
            if (arrival) return scroll();
            const to = destination('yield');
            if (to === spot) return;
            if (still) spot = to;
            else {
                travel(to,'yield');
                nextWalk = Math.max(nextWalk, trip.start + trip.delay + trip.duration + 1900);
            }
            tick();
        },350);
    }
    function obscured() {
        return document.hidden || !!$('dialog[open]') || nav.classList.contains('open') || !!$('.boot:not([hidden])');
    }
    function sync() {
        layer.hidden = obscured();
        if (layer.hidden) {
            if (exit) return dismiss();
            hold = trip = hover = null;
            stopFrames();
            voice.stop();
            return;
        }
        measure();
        tick();
    }
    const observer = new MutationObserver(sync);
    close.addEventListener('click',leave);
    window.addEventListener('pagehide',dismiss);
    return function visit(restore) {
        if (layer.isConnected) {
            if (!arrival && !exit && !layer.hidden) pet();
            return;
        }
        quiet = !!savedChoice('craster.catMuted',[{id:'yes'}]);
        labels();
        spot = null;
        recent.length = 0;
        strokes = 0;
        document.body.append(layer);
        window.addEventListener('resize',resize);
        window.addEventListener('scroll',scroll,{passive:true});
        // 电视、菜单、游戏启动画面优先处理 Escape。
        document.addEventListener('keydown',escape);
        document.addEventListener('craster-cat-star',onBonusStar);
        document.addEventListener('site-language',labels);
        document.addEventListener('visibilitychange',sync);
        reduced.addEventListener('change',sync);
        observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-still']});
        observer.observe(nav,{attributes:true,attributeFilter:['class']});
        for (const dialog of $$('dialog')) observer.observe(dialog,{attributes:true,attributeFilter:['open']});
        const boot = $('.boot');
        if (boot) observer.observe(boot,{attributeFilter:['hidden']});
        if (!restore) remember(true);
        layer.hidden = obscured();
        if (layer.hidden) return beginAction('hello');
        measure(!restore);
        const logo = $('.brand svg').getBoundingClientRect();
        if (!restore && !motionDisabled() && logo.top >= bounds.top) {
            layer.inert = true;
            arrival = {start:performance.now(), width:logo.width,
                x:logo.left+logo.width/2-bounds.left, y:logo.top+logo.height/2-bounds.top};
        } else greet(!restore);
        tick();
    };
}
