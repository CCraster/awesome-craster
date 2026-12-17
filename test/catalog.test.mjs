import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';
import { bundle, loadCatalog, render } from '../build.mjs';

function gameList(catalog) {
    return catalog.projects.find(project => project.id === 'games').entries;
}

test('静态产物包含正式游戏链接、应用资源和可用的返回路径', () => {
    const pages = render(loadCatalog());
    const games = pages.get('games/index.html');
    assert.match(pages.get('index.html'), /OVERCONTROL/);
    assert.match(games, /class="game has-play" id="overcontrol" data-play-href="https:\/\/overcontrol\.craster\.top\/"/);
    assert.match(games, /href="https:\/\/github\.com\/CCraster\/overcontrol"/);
    assert.match(games, /href="https:\/\/github\.com\/CCraster\/irogue"/);
    assert.match(games, /href="https:\/\/github\.com\/CCraster\/coin-pusher"/);
    assert.match(pages.get('index.html'), /href="https:\/\/github\.com\/CCraster\/awesome-craster"/);
    assert.match(games, /href="https:\/\/github\.com\/CCraster\/awesome-craster"/);
    assert.match(games, /data-full="\.\.\/images\/overcontrol-core\.webp"/);
    assert.match(games, /data-full="\.\.\/images\/overcontrol-engineer\.webp"/);
    assert.match(games, /href="https:\/\/irogue\.craster\.top\/"/);
    assert.match(games, /href="https:\/\/tuibiji\.craster\.top\/"/);
    for (const [name, html] of pages) {
        assert.doesNotMatch(html, /{{\w+}}/);
        const base = new URL(name, 'https://craster.top/');
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
        assert.equal(new Set(ids).size, ids.length);
        for (const [, path] of html.matchAll(/(?:src|href|data-full|srcset)="([^"]+)"/g)) {
            const url = new URL(path, base);
            if (url.origin !== base.origin) continue;
            const file = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
            if (pages.has(file)) {
                if (url.hash) assert.ok(pages.get(file).includes('id="' + url.hash.slice(1) + '"'), path);
            } else {
                assert.ok(existsSync(new URL('../public/' + file, import.meta.url)), path);
            }
        }
    }
});

test('站内跳转和分享都用目录地址，旧入口一次重定向到对应页面', () => {
    const pages = render(loadCatalog());
    const {redirects} = JSON.parse(readFileSync(new URL('../edgeone.json',import.meta.url),'utf8'));
    for (const [file, html] of pages) {
        const path = '/' + file.replace(/index\.html$/, '');
        assert.ok(html.includes('rel="canonical" href="https://craster.top' + path + '"'));
        assert.doesNotMatch(html, /<a [^>]*href="[^"]*index\.html/);
        for (const alias of [path + 'index.html', path + 'index', ...(path === '/' ? [] : [path.slice(0,-1)])]) {
            const rule = redirects.find(item => item.source === alias);
            assert.deepEqual(rule, {source:alias, destination:path, statusCode:301});
        }
        assert.ok(!redirects.some(rule => rule.source === path));
    }
    assert.ok(pages.get('index.html').includes('class="project games-teaser" href="games/"'));
    assert.ok(pages.get('games/index.html').includes('href="../#workshop"'));
});

test('新游戏可以先展示开发状态，发布后替换为真实链接，首页内容保持稳定', () => {
    const catalog = loadCatalog();
    const before = render(catalog).get('index.html');
    const item = { id: 'new-game', title: '新作', tag: '益智', description: 'a < b', status: 'developing' };
    gameList(catalog).push(item);
    const pages = render(catalog);
    assert.equal(pages.get('index.html'), before);
    const html = pages.get('games/index.html');
    assert.match(html, /<article class="game" id="new-game">[\s\S]+a &lt; b[\s\S]+开发中/);
    item.status = 'live';
    assert.throws(() => render(catalog), /HTTPS/);
    item.url = 'https://example.org/play/';
    assert.ok(render(catalog).get('games/index.html').includes('href="' + item.url + '"'));
});

test('新增普通作品和独立板块，支持按需展示导航', () => {
    const catalog = loadCatalog();
    const entry = { id: 'clock', title: '时钟', tag: '工具', description: '示例', status: 'showcase' };
    catalog.projects.push(entry, { id: 'lab', title: '实验室', tag: '实验', description: '示例',
        nav: true, entries: [{ ...entry, id: 'experiment' }] });
    const pages = render(catalog);
    assert.match(pages.get('lab/index.html'), /id="experiment"/);
    assert.match(pages.get('index.html'), /更多作品（2）/);
    assert.ok(pages.get('games/index.html').includes('href="../lab/"'));
});

test('拒绝重复 ID、非法路径、丢失的图片与不安全地址', () => {
    for (const change of [{id:'games'}, {id:'../outside'}, {cover:'missing.webp'}, {url:'javascript:alert(1)'}, {repo:'http://github.com/CCraster/bad'}]) {
        const catalog = loadCatalog();
        Object.assign(gameList(catalog)[0], change);
        assert.throws(() => render(catalog));
    }
});

test('自动光线按当地时间切换，手动模式优先，设置损坏时恢复自动', () => {
    const js = readFileSync(new URL('../public/appearance.js', import.meta.url), 'utf8');
    for (const [hour, expected] of [[5,'night'], [6,'day'], [16,'day'], [17,'sunset'], [19,'sunset'], [20,'night']]) {
        const root = { dataset:{}, toggleAttribute() {} };
        const context = {
            document:{ documentElement:root, querySelector:() => ({}) },
            localStorage:{getItem:() => '{', setItem() {}},
            Date:class { getHours() { return hour; } },
            setInterval() {}
        };
        runInNewContext(js, context);
        assert.equal(root.dataset.light, expected);
        runInNewContext('appearance.save("night", true)', context);
        assert.equal(root.dataset.light, 'night');
    }
});

test('音乐仅在主动开启后跨页保留，修改光线和动效不改变音乐选择', () => {
    const js = readFileSync(new URL('../public/appearance.js', import.meta.url), 'utf8');
    let saved = '{"light":"night","still":true}';
    const load = () => runInNewContext(js + '\nappearance', {
        document:{documentElement:{dataset:{}, toggleAttribute() {}}, querySelector:() => ({})},
        localStorage:{getItem:() => saved, setItem(key, value) { saved = value; }},
        setInterval() {}
    });
    const home = load();
    assert.equal(home.music, false);
    home.save(home.light, home.still, true);
    const games = load();
    assert.equal(games.music, true);
    games.save('day', false);
    assert.equal(load().music, true);
    games.save('auto', false, false);
    home.restore();
    assert.equal(home.music, false);
    assert.equal(home.light, 'auto');
    assert.equal(home.still, false);
    saved = '{"music":"true"}';
    assert.equal(load().music, false);
});

test('首页与游戏厅提供双语内容，投影选图复用中英文固件截图', () => {
    const pages = render(loadCatalog());
    for (const html of pages.values()) {
        assert.match(html, /<html lang="zh-CN">/);
        assert.match(html, /lang="en" aria-pressed="false"/);
        assert.match(html, /data-en="Preferences"/);
        assert.match(html, /href="#home"[^>]+aria-label="回到顶部"[^>]+data-en-aria-label="Back to top"/);
        assert.match(html, /data-en="Arcade"/);
        assert.match(html, /site\.js" defer/);
        assert.match(html, /const key = 'craster.language'/);
    }
    const home = pages.get('index.html');
    assert.match(home, /data-en="I like tweaking life’s /);
    assert.match(home, /data-en="A radio in my pocket"/);
    assert.match(home, /<dialog id="screen-picker"/);
    assert.match(home, /data-en-aria-label="Use and close"/);
    assert.match(home, /aria-describedby="screen-caption screen-tip"/);
    assert.match(home, /data-en="Follow lighting"/);
    for (const screen of ['radio','cat','more']) {
        assert.ok(home.includes('data-en-src="images/' + screen + '-en.webp"'));
    }
    const games = pages.get('games/index.html');
    assert.doesNotMatch(games, /id="screen-picker"/);
    assert.match(games, /data-en="Coin Pusher">推币机/);
    assert.match(games, /data-en="Play now"/);
});

test('语言切换动画期间用最新选择恢复跨页偏好，快速切回时取消旧动画', async () => {
    const code = readFileSync(new URL('../public/language.js', import.meta.url), 'utf8');
    function choice(lang) {
        let pressed = lang === 'zh-CN';
        return {
            lang, getAttribute:() => String(pressed), setAttribute:(_, v) => { pressed = v === 'true'; },
            addEventListener(_, click) { this.click = click; }
        };
    }
    const zh = choice('zh-CN'), en = choice('en');
    const root = {lang:'zh-CN'};
    let saved;
    const block = {
        getBoundingClientRect:() => ({width:100, top:20, bottom:60}),
        animate() {
            let cancel;
            const finished = new Promise(resolve => { cancel = resolve; });
            return {finished, cancel};
        }
    };
    runInNewContext(code, {
        document:{
            documentElement:root, querySelector:() => ({querySelectorAll:() => [zh,en]}),
            querySelectorAll:s => s.startsWith('nav ') ? [block] : []
        },
        localStorage:{getItem:() => saved, setItem:(_, v) => { saved = v; }},
        innerHeight:700, appearance:{still:false}, matchMedia:() => ({matches:false}),
        window:{addEventListener(){}}
    });
    en.click();
    assert.equal(saved, 'en');
    assert.equal(root.lang, 'zh-CN');
    zh.click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(saved, 'zh-CN');
    assert.equal(root.lang, 'zh-CN');
});

test('新作品可先用中文展示，英文配置仅接受文案并转义属性字符', () => {
    const catalog = loadCatalog();
    const game = gameList(catalog).find(item => item.id === 'irogue');
    delete game.en;
    assert.match(render(catalog).get('games/index.html'), /<h2>iRogue<\/h2>/);
    game.en = { title: 'A "test" < B & C' };
    assert.match(render(catalog).get('games/index.html'), /data-en="A &quot;test&quot; &lt; B &amp; C"/);
    for (const invalid of [null, [], { title: 3 }, { title: ' ' }, { url: 'https://example.org' }]) {
        game.en = invalid;
        assert.throws(() => render(catalog), /英文/);
    }
});

test('入场只作用于吊绳和工牌的共同容器，原图解码成功后才淡出预览', async () => {
    const page = render(loadCatalog()).get('index.html');
    assert.match(page, /<div class="hanger">\s*<span class="ribbon"[^>]*><\/span>\s*<button class="device"/);
    assert.match(page, /class="shell"[^>]*>\s*<span class="shell-preview"/);
    assert.match(page, /\.hanger\s*\{\s*animation:\s*badge-entry\b/);
    assert.equal(page.match(/animation:\s*badge-entry\b/g).length, 1);

    const code = readFileSync(new URL('../public/passport.js', import.meta.url), 'utf8');
    const warnings = [];
    const model = runInNewContext(code + '\npassport', {
        document:{createElement:() => ({style:{setProperty() {}}, append() {}})},
        console:{warn:(...args) => warnings.push(args)}
    });
    let finish;
    const image = {dataset:{}, src:'images/passport.webp', classList:new Set(),
        decode:() => new Promise(resolve => { finish = resolve; })};
    const loading = model.reveal(image);
    assert.equal(image.classList.has('loaded'), false);
    finish();
    await loading;
    assert.equal(image.classList.has('loaded'), true);
    const failed = {...image, classList:new Set(), decode:async () => { throw new Error('decode'); }};
    await model.reveal(failed);
    assert.equal(failed.classList.has('loaded'), false);
    assert.equal(warnings[0][1], failed.src);
});

test('立体工牌只在首页加载，正反面、边框和挂孔可独立投影', () => {
    const pages = render(loadCatalog());
    assert.match(pages.get('index.html'), /src="passport.js"/);
    assert.doesNotMatch(pages.get('games/index.html'), /src="passport.js"/);
    assert.ok(existsSync(new URL('../public/images/passport-back.webp', import.meta.url)));

    // 用最小的节点接口验证各面朝向，避免用浏览器特有的背面剔除行为判断。
    const parts = [];
    function part() {
        const el = { style:{setProperty(){}}, append(){} };
        parts.push(el);
        return el;
    }
    const script = readFileSync(new URL('../public/passport.js', import.meta.url), 'utf8');
    const model = runInNewContext(script + '\npassport', {document:{createElement:part}});
    const front = part(), back = part();
    const panels = parts.filter(p => p.className?.startsWith('rim '));
    assert.ok(panels.every(p => p.style.backgroundImage.startsWith('linear-gradient(')));
    const edge = name => panels.find(p => p.className === 'rim ' + name).style.backgroundImage;
    assert.notEqual(edge('top'),edge('bottom'));
    assert.notEqual(edge('slot-wall'),edge('bottom'));
    const left = panels.find(p => p.className === 'rim left');
    const right = panels.find(p => p.className === 'rim right');
    const loop = Array.from({length:6}, part);
    const [fold, leftEdge, rightEdge, top, frontStrap, backStrap] = loop;
    const node = {
        style:{setProperty(){}},
        querySelectorAll:selector => selector === '.rim' ? panels : loop,
        querySelector:selector => selector === '.passport-front' ? front : back
    };
    for (const [degrees, expected, strap] of [
        [0,front,frontStrap], [90,left,leftEdge], [180,back,backStrap],
        [270,right,rightEdge], [360,front,frontStrap], [-90,right,rightEdge]
    ]) {
        model.turn(node, degrees, 0);
        const visible = [front,left,back,right].filter(face => face.style.visibility === 'visible');
        assert.equal(visible.length, 1);
        assert.equal(visible[0], expected);
        const sides = [frontStrap,leftEdge,backStrap,rightEdge].filter(face => face.style.visibility === 'visible');
        assert.equal(sides.length, 1);
        assert.equal(sides[0], strap);
    }
    model.turn(node, 42, 12);
    assert.equal(fold.style.visibility, 'visible');
    assert.equal(top.style.visibility, 'hidden');
    model.turn(node, 142, -12);
    assert.equal(fold.style.visibility, 'hidden');
    assert.equal(top.style.visibility, 'visible');
});

test('工牌来回拆合时复用同一块屏幕，后盖内侧独立于背面照片', () => {
    // 保留 append 移动节点的语义，检查快速反向滚动时屏幕能否回到前盖。
    function part(tag, className) {
        const children = new Set();
        return {
            tag, className, children, style:{setProperty(){}, removeProperty(){}},
            append(...items) {
                for (const item of items) {
                    item.parent?.children.delete(item);
                    children.add(item);
                    item.parent = this;
                }
            },
            querySelector:selector => [...children].find(el => '.' + el.className === selector)
        };
    }
    const script = readFileSync(new URL('../public/passport.js', import.meta.url), 'utf8');
    const model = runInNewContext(script + '\npassport', {document:{createElement:part}});
    const node = part('div'), front = part('span', 'passport-front');
    const screen = part('span', 'display');
    const classes = new Set();
    node.classList = {contains:k => classes.has(k), add:k => classes.add(k), remove:k => classes.delete(k)};
    node.append(front, part('img', 'passport-back'));
    front.before = (...items) => node.append(...items);
    front.append(screen);
    const separate = model.prepareLayers(node);
    const panel = node.querySelector('.lcd');
    const tray = node.querySelector('.rear-tray');
    assert.equal(tray.tag, 'span');
    assert.equal([...tray.children][0].src, 'images/passport-interior.svg');
    assert.ok(existsSync(new URL('../public/images/passport-interior.svg', import.meta.url)));
    for (const amount of [0, .4, 1, .7, 0, 1, 0]) {
        separate(amount);
        assert.equal(screen.parent, amount > 0 ? panel : front);
        assert.equal(classes.has('separated'), amount > 0);
    }
});

test('拖动只预览光线，结束后恢复实时光线或手动选择', () => {
    const js = readFileSync(new URL('../public/appearance.js', import.meta.url), 'utf8');
    let hour = 15, tick, writes = 0;
    const root = {dataset:{}, toggleAttribute() {}};
    const theme = runInNewContext(js + '\nappearance', {
        document:{documentElement:root, querySelector:() => ({})},
        localStorage:{getItem:() => null, setItem() { writes++; }},
        Date:class { getHours() { return hour; } },
        setInterval(callback) { tick = callback; }
    });
    for (const [localHour, mode] of [[5,'night'], [6,'day'], [16,'day'], [17,'sunset'], [19,'sunset'], [20,'night']]) {
        hour = localHour;
        tick();
        assert.equal(root.dataset.light, mode);
    }
    theme.preview('night');
    hour = 18;
    tick();
    assert.equal(root.dataset.light, 'night');
    theme.preview();
    assert.equal(root.dataset.light, 'sunset');
    assert.equal(writes, 0);
    theme.save('day', true);
    theme.preview('sunset');
    theme.preview();
    assert.equal(root.dataset.light, 'day');
    assert.equal(theme.still, true);
    assert.equal(writes, 1);
});

test('首页滚动在工牌朝向背面时换页，展开后合拢，电视只与紧邻的游戏厅联动', () => {
    const pages = render(loadCatalog());
    assert.match(pages.get('index.html'), /\.scan-part\s*\{/);
    assert.doesNotMatch(pages.get('games/index.html'), /\.scan-part\s*\{/);
    assert.match(bundle('passport.js'), /function mountLens\(/);
    assert.match(bundle('passport.js'), /function createTelevisionTransition\(/);
    const js = readFileSync(new URL('../public/transitions.js', import.meta.url), 'utf8');
    const {getAssemblyPose, createTelevisionTransition} = runInNewContext(js + '\n({getAssemblyPose,createTelevisionTransition})');
    assert.equal(getAssemblyPose(0).yaw, -16);
    assert.equal(getAssemblyPose(.325).yaw, 180);
    assert.equal(getAssemblyPose(.325).open, 0);
    assert.equal(getAssemblyPose(.70).open, 1);
    assert.equal(getAssemblyPose(1).yaw, 378);
    assert.equal(getAssemblyPose(1).open, 0);
    const scene = id => ({firstElementChild:{id}});
    for (const ids of [['xtv'],['games'],['games','xtv'],['xtv','new','games']]) {
        assert.equal(createTelevisionTransition(ids.map(scene)), null);
    }
});

test('手机穿屏在同一滚动区间固定电视与游戏厅，无法绑定滚动进度时仍使用脚本定位', () => {
    const js = readFileSync(new URL('../public/transitions.js', import.meta.url), 'utf8');
    const CSS = {supports:() => true};
    const pin = runInNewContext(js + '\npinOnScroll', {CSS});
    function card() {
        const classes = new Set();
        const values = new Map();
        return {
            classes, values,
            classList:{toggle:(key, enabled) => enabled ? classes.add(key) : classes.delete(key)},
            style:{setProperty:(key, value) => values.set(key, value)}
        };
    }
    const tv = card(), games = card();
    const start = 1470.5, end = 2250;
    assert.equal(pin(tv, start, end), true);
    assert.equal(pin(games, start, end, true), true);
    for (const el of [tv, games]) {
        assert.ok(el.classes.has('scroll-pin'));
        assert.equal(el.values.get('--pin-start'), start + 'px');
        assert.equal(el.values.get('--pin-end'), end + 'px');
    }
    assert.equal(tv.values.get('--pin-from'), '0px');
    assert.equal(tv.values.get('--pin-to'), '779.5px');
    assert.equal(games.values.get('--pin-from'), '-779.5px');
    assert.equal(games.values.get('--pin-to'), '0px');
    assert.equal(pin(tv, 0, 0), false);
    assert.ok(!tv.classes.has('scroll-pin'));
    CSS.supports = rule => !rule.includes('animation-range');
    assert.equal(pin(games, start, end, true), false);
    assert.ok(!games.classes.has('scroll-pin'));
});

test('手机穿屏从完整横图推近到两人的坐姿，终点与游戏厅封面重合', () => {
    const js = readFileSync(new URL('../public/transitions.js', import.meta.url), 'utf8');
    const frame = runInNewContext(js + '\nframeRooftop');
    for (const [w, nextH, ratio] of [[298,512,.62],[363,726,.73],[400,802,.73]]) {
        const imageHeight = (nextH - 2) * ratio;
        const imageWidth = imageHeight * 1672 / 941;
        const focus = .94;
        const geometry = {w, nextH, imageWidth, imageHeight, focus};
        const margin = w * .08;
        const top = (nextH - (w-2*margin)*941/1672)/2;
        let last = 0;
        for (let i=0; i<=20; i++) {
            const left = Math.max(0, margin - i*8);
            const y = top * (1 - i/20);
            const view = frame(geometry, [y,left,y,left]);
            if (i === 0) assert.ok(Math.abs(view.scale * imageWidth - (w-2*margin)) < 5);
            assert.ok(view.scale >= last && view.scale <= 1);
            last = view.scale;
            // 耳机和孩子的右手分别在原画宽度的 76% 和 93% 处。
            const x = fraction => view.x + w*focus + (fraction-focus)*imageWidth*view.scale;
            assert.ok(x(.76) > left && x(.93) < w-left);
        }
        const end = frame(geometry,[0,0,0,0]);
        assert.deepEqual([end.x,end.y,end.scale],[0,0,1]);
    }
});

test('首页和游戏厅分别声明绝对分享地址，独立加载各自的演示', () => {
    const pages = render(loadCatalog());
    for (const [name, slug, route] of [['index.html','home',''], ['games/index.html','arcade','games/']]) {
        const html = pages.get(name);
        const image = 'images/share-' + slug + '.jpg';
        assert.ok(html.includes('property="og:url" content="https://craster.top/' + route + '"'));
        assert.ok(html.includes('property="og:image" content="https://craster.top/' + image + '"'));
        assert.ok(existsSync(new URL('../public/' + image, import.meta.url)));
        assert.equal(html.includes('src="passport.js"'), slug === 'home');
        assert.equal(html.includes('src="../arcade.js"'), slug === 'arcade');
    }
    const home = pages.get('index.html');
    assert.match(bundle('passport.js'), /function changePicture\(/);
    for (const app of ['photo', 'clock', 'games', 'menu', 'wallpaper', 'seconds']) {
        assert.ok(home.includes('data-app="' + app + '"'));
    }
    const screens = [...home.matchAll(/data-file="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(screens).size, 6);
    for (const path of screens) assert.ok(existsSync(new URL('../public/' + path, import.meta.url)));
});

test('弱网首屏内置光线和预览图，工牌与游戏厅分别加载页面脚本', () => {
    const pages = render(loadCatalog());
    for (const [file, html] of pages) {
        const home = file === 'index.html';
        assert.match(html, /<script>[^<]*const appearance\s*=/);
        assert.match(html, /<style>[\s\S]*url\(data:image\/webp;base64,/);
        assert.doesNotMatch(html, /rel="stylesheet"|\.\.\/previews\//);
        const scripts = [...html.matchAll(/<script src="(?:\.\.\/)?([^"]+)" defer/g)].map(match => match[1]);
        assert.deepEqual(scripts, ['site.js', home ? 'passport.js' : 'arcade.js']);
        for (const [, source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(source);
        for (const path of scripts) {
            const js = path === 'arcade.js' ? readFileSync(new URL('../public/arcade.js', import.meta.url), 'utf8') : bundle(path);
            new Script(js, {filename:path});
        }
        assert.match(html, /src="data:image\/webp;base64,[^"]+" data-full="[^"]+\.webp"/);
    }
    const home = pages.get('index.html');
    assert.match(home, /data-full="images\/dusk\.webp"/);
    assert.match(home, /data-full="images\/rooftop\.webp"/);
    assert.doesNotMatch(home, /\ssrc="images\/(?:passport-back|rooftop|dusk)\.webp"/);
    assert.match(pages.get('games/index.html'), /srcset="\.\.\/images\/night\.webp"/);
});

test('固件的中英文介绍指向同一 FoloToy 玩法，并保留 GitHub 源码入口', () => {
    const catalog = loadCatalog();
    const home = render(catalog).get('index.html');
    const links = home.match(/<div class="firmware-links">([\s\S]*?)<\/div>/)[1];
    assert.ok(links.includes('href="https://ai-passport.folotoy.cn/plays/2331/"'));
    assert.ok(links.includes('data-en-href="https://ai-passport.folotoy.cn/en/plays/2331/"'));
    assert.ok(links.includes('href="https://github.com/CCraster/folotoy-ai-passport"'));
    const firmware = catalog.projects.find(item => item.id === 'passport');
    for (const id of [0, -1, 2.5, '2331/other']) {
        firmware.folotoyPlayId = id;
        assert.throws(() => render(catalog), /FoloToy/);
    }
});

test('小猫在标志边沿探头眨眼，原地伸懒腰后跑到右下角', () => {
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const arrival = runInNewContext(code + '\ncatArrival');
    for (const [size,x,y,logoX] of [[132,188,436,38], [132,258,712,38], [180,1260,720,124]]) {
        const origin = {x:logoX, y:37, width:30};
        const at = ms => arrival(origin,{x,y},size,ms);
        const edge = step => step.y + size/2 + (step.reveal-36)*step.scale*size/72;
        assert.equal(at(0).pose,'peek');
        assert.ok(at(0).reveal < at(300).reveal);
        assert.ok(Math.abs(edge(at(0))-edge(at(300))) < .01);
        assert.ok(Math.abs(at(300).x + size/2 - logoX) < origin.width/2);
        assert.equal(at(360).blink,true);
        assert.equal(at(430).blink,false);
        const stretch = at(1350);
        assert.equal(stretch.pose,'stretch');
        assert.equal(stretch.stretch,1);
        for (const step of [at(980),at(1750)]) {
            assert.equal(step.pose,'stretch');
            assert.ok(step.stretch < stretch.stretch);
            assert.equal(step.x,stretch.x);
            assert.equal(step.y,stretch.y);
        }
        let last = stretch;
        for (let ms=1800; ms<4000; ms+=20) {
            const step = at(ms);
            assert.ok(step.x >= last.x && step.x <= x && step.y >= last.y && step.y <= y);
            if (step.pose === 'run') {
                assert.ok(step.stride.phase > (last.stride?.phase ?? 0));
                assert.equal(step.stride.left,false);
            } else {
                assert.equal(step.x,x);
                assert.equal(step.y,y);
            }
            last = step;
        }
        assert.equal(at(2100).pose,'run');
        assert.equal(last.done,true);
        assert.equal(last.scale,1);
        assert.equal(last.shine,1);
    }
});

test('小猫随机探索安全区，避开控件和最近落点，滚动后位置合适就留在原地', () => {
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const pick = runInNewContext(code + '\ncatDestination');
    // 使用可复现的随机序列，检查整轮探索而非某一组固定坐标。
    let seed = 91;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const [width, height, size] of [[320,568,132],[390,844,132],[1366,768,180]]) {
        const bounds = {width,height};
        const controls = [{left:0,right:width,top:0,bottom:74,control:true},
            {left:width-120,right:width,top:height-90,bottom:height,control:true}];
        const recent = [], visited = new Set();
        let spot = {x:width-size,y:height-size};
        spot = pick(bounds,size,spot,controls,recent,'yield',random);
        assert.equal(pick(bounds,size,spot,controls,recent,'yield',random),spot);
        for (let i=0; i<24; i++) {
            const next = pick(bounds,size,spot,controls,recent,i%3 ? 'trot' : 'dash',random);
            assert.ok(next.x >= 0 && next.x+size <= width);
            assert.ok(next.y >= 74 && next.y+size <= height);
            assert.ok(next.x+.90*size <= width-120 || next.y+.87*size <= height-90);
            assert.ok(Math.hypot(next.x-spot.x,next.y-spot.y) >= size*.5);
            recent.push(spot);
            if (recent.length > 3) recent.shift();
            spot = next;
            visited.add(Math.round(spot.x/20) + ',' + Math.round(spot.y/20));
        }
        assert.ok(visited.size >= 12);
    }
});

test('小猫起跑和收步时减速，步幅跟随路程，远处的星星先追后扑', () => {
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const stride = runInNewContext(code + '\ncatStride');
    const trip = {from:{x:0,y:170},to:{x:500,y:170},delay:150,duration:1000,distance:500,fast:true,bend:20};
    const at = elapsed => stride(trip,132,elapsed);
    assert.equal(at(125).pose,'ready');
    assert.equal(at(650).pose,'run');
    assert.equal(at(650).y,190);
    assert.ok(at(250).x < at(650).x-at(550).x);
    assert.ok(500-at(1050).x < at(650).x-at(550).x);
    assert.equal(at(650).phase,at(1150).phase/2);
    trip.lure = {x:550,y:245};
    assert.equal(at(650).pose,'run');
    assert.equal(at(925).pose,'pounce');
    assert.ok(at(925).y < 170);
    assert.equal(at(1200).y,170);
    assert.equal(at(1200).x,500);
    assert.ok(at(1200).done);
});

test('唤出小猫后才加载录音，摸头和戳尾巴播放不同的叫声，收起时停止', async () => {
    for (const html of render(loadCatalog()).values()) assert.doesNotMatch(html, /src="[^"]*companion\.js\b/);
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const version = createHash('sha256').update(code).digest('hex').slice(0,12);
    assert.ok(bundle('site.js').includes('companion.js?v=' + version));
    const playing = new Set();
    class Audio {
        constructor(src) {
            this.url = new URL(src);
            const wav = readFileSync(this.url);
            assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
            assert.equal(wav.readUInt32LE(24), 16000);
            assert.ok(wav.length > 10000 && wav.length < 32000);
        }
        play() { playing.add(this.url.pathname.split('/').pop()); }
        pause() { playing.delete(this.url.pathname.split('/').pop()); }
    }
    const create = runInNewContext(code + '\nkittenVoice', {Audio, URL, document:{hidden:false}});
    const voice = create(new URL('../public/companion.js', import.meta.url));
    assert.equal(playing.size, 0);
    await voice.play('pet');
    assert.deepEqual([...playing], ['meow.wav']);
    await voice.play('tail');
    assert.deepEqual([...playing], ['chirp.wav']);
    voice.stop();
    assert.equal(playing.size, 0);
});

test('每轮抚摸只触发一次呼噜，继续摸头仍有动作，停顿后可以再次触发', () => {
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const sounds = [];
    let now = 0, actions = 0;
    const state = {
        action:'idle', since:0, strokes:0, trip:null, quiet:false,
        performance:{now:() => now},
        act(action) { state.action = action; state.since = now; actions++; },
        voice:{play:sound => sounds.push(sound)}
    };
    const pet = runInNewContext(code.match(/function pet\([\s\S]*?\n    \}/)[0] + '\npet', state);
    for (let i = 0; i < 10; i++) {
        now += 90;
        pet();
    }
    assert.deepEqual(sounds, ['pet','pet','love']);
    assert.equal(actions, 10);

    now += 1700;
    pet(true);
    pet();
    assert.deepEqual(sounds, ['pet','pet','love','love']);
    now += 1700;
    state.quiet = true;
    pet(true);
    assert.equal(actions, 13);
    assert.equal(sounds.length, 4);
});

test('呼噜声和星星铃声音量受控且首尾淡入淡出', () => {
    const code = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const sample = runInNewContext(code + '\nkittenSample');
    const ctx = {
        sampleRate:44100,
        createBuffer(channels, length, rate) {
            assert.equal(channels, 1);
            assert.equal(rate, this.sampleRate);
            const data = new Float32Array(length);
            return {getChannelData:() => data};
        }
    };
    const lengths = new Set();
    for (const action of ['love','chase']) {
        const data = sample(ctx, action).getChannelData(0);
        const peak = data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
        assert.ok(peak > .04 && peak < .25, action);
        assert.ok(Math.abs(data[0]) < .001 && Math.abs(data.at(-1)) < .001);
        lengths.add(data.length);
    }
    assert.equal(lengths.size, 2);
});

test('背景音乐与面板上四个预设台的节拍各异，采样在可播放范围内', () => {
    const home = render(loadCatalog()).get('index.html');
    const stations = [...home.matchAll(/data-frequency="(\d+)" data-en="([^"]+)">([^<]+)/g)];
    assert.deepEqual(stations.map(([, , en, zh]) => [zh, en]), [
        ['成都', 'Chengdu'], ['南京', 'Nanjing'], ['汉中', 'Hanzhong'], ['南昌', 'Nanchang']
    ]);
    const presets = stations.map(([, value]) => Number(value));
    assert.ok(presets.every((value, i) => i === 0 || value > presets[i - 1]));
    assert.equal(Number(home.match(/id="tuning"[^>]*value="(\d+)"/)[1]), presets[0]);
    const code = readFileSync(new URL('../public/music.js', import.meta.url), 'utf8');
    const {synthesizeLoop, backgroundTrack} = runInNewContext(code + '\n({synthesizeLoop, backgroundTrack})', {
        document:{querySelectorAll:() => [], querySelector:() => null}, Math
    });
    const context = {
        sampleRate:8000,
        createBuffer(channels, length, rate) {
            assert.equal(channels, 1);
            assert.equal(rate, this.sampleRate);
            const samples = new Float32Array(length);
            return {getChannelData:() => samples};
        }
    };
    const lengths = new Set();
    for (const track of [...stations.keys(), backgroundTrack]) {
        const samples = synthesizeLoop(context, track).getChannelData(0);
        const peak = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
        assert.ok(peak > .05 && peak < 1);
        lengths.add(samples.length);
    }
    assert.equal(lengths.size, stations.length + 1);
});

test('未开背景音乐也能从空频开始调台，切回背景乐时释放原电台声源', () => {
    const code = readFileSync(new URL('../public/music.js', import.meta.url), 'utf8');
    const {createLoop, backgroundTrack, loops} = runInNewContext(code + '\n({createLoop, backgroundTrack, loops})', {
        document:{querySelectorAll:() => [], querySelector:() => null}
    });
    const active = new Set();
    const connect = node => node;
    const player = createLoop({
        sampleRate:8000, currentTime:0,
        createBuffer:(_, length) => ({getChannelData:() => new Float32Array(length)}),
        createAnalyser:() => ({connect}),
        createGain:() => ({connect, gain:{setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}}}),
        createBufferSource:() => ({
            connect,
            start() { if (this.loop) active.add(this); },
            stop() { active.delete(this); }
        })
    });
    player.tune(-1);
    player.tune(-1);
    assert.equal(active.size, 1);
    assert.equal(loops.size, 0);
    player.tune(0);
    assert.deepEqual([...active].map(source => source.buffer), [loops.get(0)]);
    assert.equal(loops.has(backgroundTrack), false);
    player.tune(backgroundTrack);
    assert.deepEqual([...active].map(source => source.buffer), [loops.get(backgroundTrack)]);
    player.stop();
    assert.equal(active.size, 0);
});

test('作品锚点按静态文档流计算落点，不受桌面 sticky 吸顶偏移影响', () => {
    const code = readFileSync(new URL('../public/site.js', import.meta.url), 'utf8');
    // 模拟已滚到底部：#passport 的 .scene 已被 sticky 压到 2600px，而 #workshop 静态位置仍在 900px。
    const heading = { getBoundingClientRect:() => ({ bottom: 980 - 2800 }), marginBottom: '20px' };
    const workshop = { getBoundingClientRect:() => ({ top: 900 - 2800 }) };
    const scene0 = { offsetHeight: 700, marginBottom: '100px', top: '60px', scrollMarginTop: '45px',
        getBoundingClientRect:() => ({ top: 2600 - 2800 }) };
    const scene1 = { offsetHeight: 750, marginBottom: '100px', top: '60px', scrollMarginTop: '45px',
        getBoundingClientRect:() => ({ top: 2600 - 2800 }) };
    const scenes = [scene0, scene1];
    const scrolled = [];
    const fnMatch = code.match(/function staticSceneTop[\s\S]*?function scrollToScene[\s\S]*?\n\}/);
    assert.ok(fnMatch);
    const { staticSceneTop, scrollToScene } = runInNewContext(fnMatch[0] + '\n({staticSceneTop, scrollToScene})', {
        $: sel => sel === '#projects' ? heading : sel === '#workshop' ? workshop : null,
        $$: sel => sel === '.scene' ? scenes : [],
        scrollY: 2800,
        document: { documentElement: { scrollPaddingTop: '42px' } },
        getComputedStyle: el => el,
        motionDisabled: () => false,
        scrollTo: opts => scrolled.push(opts)
    });
    assert.equal(staticSceneTop(scene0), 1000);
    assert.equal(staticSceneTop(scene1), 1800);
    scrollToScene(scene0);
    assert.deepEqual({ ...scrolled[0] }, { top: 858, behavior: 'smooth' });
    scrollToScene(scene1);
    assert.deepEqual({ ...scrolled[1] }, { top: 1740, behavior: 'smooth' });
});

test('背景音乐与电台互斥切换，旋转动画不跨 370 度跳变且滑动状态无残留', () => {
    const siteJs = readFileSync(new URL('../public/site.js', import.meta.url), 'utf8');
    const motionCss = readFileSync(new URL('../public/motion.css', import.meta.url), 'utf8');
    const tvJs = readFileSync(new URL('../public/television.js', import.meta.url), 'utf8');
    const arcadeJs = readFileSync(new URL('../public/arcade.js', import.meta.url), 'utf8');
    assert.match(motionCss, /@keyframes spin \{from \{transform:rotate\(0deg\)\} to \{transform:rotate\(360deg\)\}\}/);
    assert.match(motionCss, /@keyframes spin-star \{from \{transform:rotate\(10deg\)\} to \{transform:rotate\(370deg\)\}\}/);
    assert.match(siteJs, /if \(!on\) return stopPlayback\(\);\s*\/\/[^\n]*\n\s*radioOn = false;/);
    assert.match(siteJs, /if \(stationIndex >= 0\) tuning\.valueAsNumber = presets\[stationIndex\];/);
    assert.match(tvJs, /const start = swipe;\s*swipe = undefined;/);
    assert.match(arcadeJs, /let coinRunning = false;/);
});

test('最近在折腾与底部正在折腾统一读取 catalog.recent，支持游戏厅单作与首页精选锚点', () => {
    const catalog = loadCatalog();
    // 发布时 recent 会随项目提交变化，测试显式指定要验证的游戏。
    catalog.recent = 'overcontrol';
    const home = render(catalog).get('index.html');
    assert.match(home, /<a href="games\/#overcontrol"><span class="live"><\/span><strong data-en="Lately">最近在折腾<\/strong><span class="topic" data-en="OVERCONTROL · Tactical roguelite">OVERCONTROL · 战术动作肉鸽<\/span>/);
    assert.match(home, /<dd><a href="games\/#overcontrol" data-en="OVERCONTROL · Tactical roguelite ↗">OVERCONTROL · 战术动作肉鸽 ↗<\/a><\/dd>/);

    catalog.recent = 'xtv';
    const xtvHome = render(catalog).get('index.html');
    assert.match(xtvHome, /<a href="#xtv"><span class="live"><\/span><strong data-en="Lately">最近在折腾<\/strong><span class="topic" data-en="XTV Launcher · Xiaomi TV">XTV 轻桌面 · 小米电视<\/span>/);
    assert.match(xtvHome, /<dd><a href="#xtv" data-en="XTV Launcher · Xiaomi TV ↗">XTV 轻桌面 · 小米电视 ↗<\/a><\/dd>/);

    catalog.recent = 'missing-id';
    assert.throws(() => render(catalog), /最近动态/);

    catalog.recent = 'overcontrol';
    catalog.recentMode = 'invalid';
    assert.throws(() => render(catalog), /recentMode/);
});

test('游戏厅 ARCADE 点阵招牌按 6 个字母独立分组，首页与游戏厅标题互动彩蛋挂载完整', () => {
    const games = render(loadCatalog()).get('games/index.html');
    const signLetters = [...games.matchAll(/class="sign-letter" data-letter="([A-Z])" data-index="(\d)"/g)];
    assert.deepEqual(signLetters.map(([, ch, idx]) => ch + idx), ['A0', 'R1', 'C2', 'A3', 'D4', 'E5']);
    assert.ok(games.includes('class="arcade-sign" role="group"'));
    assert.ok(!games.includes('class="arcade-sign" aria-hidden="true"'));

    const personalityJs = readFileSync(new URL('../public/personality.js', import.meta.url), 'utf8');
    const motionJs = readFileSync(new URL('../public/motion.js', import.meta.url), 'utf8');
    const companionJs = readFileSync(new URL('../public/companion.js', import.meta.url), 'utf8');
    const arcadeJs = readFileSync(new URL('../public/arcade.js', import.meta.url), 'utf8');
    const musicJs = readFileSync(new URL('../public/music.js', import.meta.url), 'utf8');

    assert.match(personalityJs, /Crafter.*Tinker!.*Player1.*Craster/);
    assert.match(personalityJs, /craster-badge-nudge/);
    assert.match(personalityJs, /craster-cat-star/);
    assert.match(motionJs, /craster-badge-nudge/);
    assert.match(companionJs, /craster-cat-star/);
    assert.match(arcadeJs, /renderMatrixMessage\('INSERT COIN'\)/);
    assert.match(arcadeJs, /renderMatrixMessage\('1UP!'\)/);
    assert.match(arcadeJs, /renderMatrixMessage\('PICK\.\.\.'\)/);
    assert.match(musicJs, /function playChime/);
    assert.match(musicJs, /function playArcadeSfx/);
});

test('随机选台复用一块双语灯牌，换台清除旧标记，选中不启动游戏', () => {
    const page = render(loadCatalog()).get('games/index.html');
    assert.equal(page.match(/class="pick-lamp"/g).length, 1);
    assert.match(page, /class="pick-lamp" aria-hidden="true" data-en="PICKED">就这台/);
    assert.match(page, /class="arcade-announcement" role="status"/);

    // 用减少动态效果路径直接完成抽选，正常运行真实的点击和语言切换处理函数。
    function element() {
        const classes = new Set();
        return Object.assign(new EventTarget(), {
            classList:{add:c => classes.add(c), remove:c => classes.delete(c), contains:c => classes.has(c)},
            setAttribute() {},
            append(child) { child.parentElement = this; }
        });
    }
    const games = ['one', 'two'].map(id => Object.assign(element(), {
        id, hasAttribute:() => true,
        querySelector:() => ({textContent:id}),
        getBoundingClientRect:() => ({top:80, bottom:500})
    }));
    const dot = element(), lamp = element(), status = element(), sign = element();
    sign.querySelector = selector => selector === 'svg' ? sign : null;
    sign.querySelectorAll = () => [element()];
    const nodes = {
        '.arcade-sign':sign, '.arcade-heading h1 span':dot, '.recent-game':element(),
        '.pick-lamp':lamp, '.arcade-announcement':status
    };
    const document = element();
    let english = false;
    class Observer { observe() {} }
    runInNewContext(readFileSync(new URL('../public/arcade.js', import.meta.url), 'utf8'), {
        window:element(), document, reduced:element(), prefs:element(), innerHeight:600,
        $:selector => nodes[selector], $$:() => games,
        IntersectionObserver:Observer, MutationObserver:Observer,
        localize:(zh, en) => english ? en : zh, motionDisabled:() => true,
        savedChoice:() => null, showWhenLoaded() {}, setTimeout() {}, clearTimeout() {}
    });
    dot.dispatchEvent(new Event('click'));
    const first = lamp.parentElement;
    assert.ok(first.classList.contains('picked'));
    assert.equal(status.textContent, '随机选中「' + first.id + '」');
    english = true;
    document.dispatchEvent(new Event('site-language'));
    assert.equal(status.textContent, 'Random pick: ' + first.id);
    dot.dispatchEvent(new Event('click'));
    assert.notEqual(lamp.parentElement, first);
    assert.ok(!first.classList.contains('picked'));
    assert.ok(lamp.parentElement.classList.contains('picked'));
    assert.equal(status.textContent, 'Random pick: ' + lamp.parentElement.id);
});

test('首页 Craster 标题微音效在未开启音乐时保持静默，开启后按音高合成短音', () => {
    const code = readFileSync(new URL('../public/music.js', import.meta.url), 'utf8');
    const started = [];
    const ctx = runInNewContext(code + '\n({ playChime, playArcadeSfx, setAudio: v => { audio = v; } })', {
        document: { querySelectorAll: () => [], querySelector: () => null }
    });
    // 未开音频时绝不抛错也不发声
    ctx.playChime(72);
    ctx.playArcadeSfx('1up');
    assert.equal(started.length, 0);

    // 模拟音频上下文 running 后，正常合成短音并自动 stop
    const connect = node => node;
    ctx.setAudio({
        state: 'running',
        currentTime: 1,
        destination: {},
        createOscillator: () => ({
            type: '',
            frequency: { setValueAtTime(v) { started.push(Math.round(v)); }, exponentialRampToValueAtTime() {} },
            connect, start() {}, stop() {}
        }),
        createGain: () => ({
            connect,
            gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }
        })
    });
    ctx.playChime(69);
    assert.deepEqual(started, [440]);
    ctx.playArcadeSfx('1up');
    assert.equal(started.length, 7);
});
