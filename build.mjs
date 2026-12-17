import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');
// 两页复用公共代码。按脚本的依赖顺序拼接，工牌、透视和穿屏仅随首页下载。
const bundles = {
    'site.js':['music.js','site.js','personality.js'],
    'site.css':['site.css','motion.css'],
    'passport.js':['passport.js','details.js','transitions.js','television.js','motion.js'],
    'passport.css':['passport.css','details.css','television.css'],
    'arcade.css':['arcade.css']
};
const appearance = read('public/appearance.js');
const language = read('public/language.js');
function preview(file) {
    return 'data:image/webp;base64,' + readFileSync(join(root, 'previews', file)).toString('base64');
}
export function bundle(name) {
    const js = name.endsWith('.js');
    const source = bundles[name].map(file => read('public/' + file)).join(js ? '\n;\n' : '\n');
    if (name === 'site.js') {
        // 小猫脚本会被浏览器长期缓存，只在内容变化时更新按需加载的地址。
        const companionVersion = createHash('sha256').update(read('public/companion.js')).digest('hex').slice(0,12);
        return fill(source, {companionVersion});
    }
    if (js) return source;
    // 小图跟随页面到达，浏览器可以在交互脚本加载前绘制完整布局。
    return source.replace(/url\(\.\.\/previews\/([\w-]+\.webp)\)/g, (_, file) => 'url(' + preview(file) + ')')
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n');
}
const commonStyles = bundle('site.css');
const layout = read('templates/layout.html');
const mark = read('public/mark.svg').trim();
const home = read('templates/home.html');
const arcade = read('templates/arcade.html');

// 5 × 7 点阵招牌，无需下载字体。按字母分组，支持霓虹逐字点亮与拍灯彩蛋。
function arcadeSign() {
    const letters = {
        A:[14,17,17,31,17,17,17], R:[30,17,17,30,20,18,17], C:[15,16,16,16,16,16,15],
        D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31]
    };
    const groups = [...'ARCADE'].map((letter, i) => {
        let path = '';
        letters[letter].forEach((row, y) => {
            for (let x = 0; x < 5; x++) {
                if (row & (16 >> x)) path += 'M' + (i * 6 + x) + ' ' + y + 'h1v1h-1Z';
            }
        });
        return '<g class="sign-letter" data-letter="' + letter + '" data-index="' + i +
            '" style="--i:' + i + '" tabindex="0" role="button" aria-label="ARCADE ' + letter + '">' +
            '<rect class="sign-hit" x="' + (i * 6 - .4) + '" y="-1" width="5.8" height="9"/>' +
            '<path d="' + path + '"/></g>';
    }).join('');
    return '<svg viewBox="0 0 35 7" shape-rendering="crispEdges">' + groups + '</svg>';
}
const radio = read('templates/radio.html');
const television = read('templates/tv.html');
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true" class="arrow"><path d="M5 19 19 5M6 5h13v13"/></svg>';
const githubIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" class="github"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.8-.25.8-.56v-2.16c-3.23.7-3.91-1.37-3.91-1.37-.53-1.34-1.3-1.7-1.3-1.7-1.04-.72.09-.71.09-.71 1.16.08 1.78 1.19 1.78 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.58-.29-5.29-1.29-5.29-5.74 0-1.27.46-2.31 1.2-3.12-.12-.3-.52-1.48.12-3.08 0 0 .98-.31 3.19 1.19a11 11 0 0 1 5.81 0c2.22-1.5 3.19-1.19 3.19-1.19.64 1.6.24 2.78.12 3.08a4.5 4.5 0 0 1 1.2 3.12c0 4.46-2.72 5.44-5.31 5.73.42.36.79 1.07.79 2.16v3.19c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z"/></svg>';
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const fill = (html, fields) => html.replace(/{{(\w+)}}/g, (_, key) => {
    if (!Object.hasOwn(fields, key)) throw new Error('模板缺少字段 ' + key);
    return fields[key];
});
// 英文为可选文案。未翻译的作品沿用中文，避免增加作品时卡住发布。
const english = (text, attr = '') => text ? ' data-en' + attr + '="' + esc(text) + '"' : '';
const number = i => String(i + 1).padStart(2, '0');

export function loadCatalog() {
    return JSON.parse(read('catalog.json'));
}

// 清单决定公开的路由和外链。未发布条目只能显示进度，避免生成误导性的跳转按钮。
function validate({ projects, featured, recent, recentMode }) {
    if (!Array.isArray(projects) || !Array.isArray(featured)) throw new Error('作品和精选列表必须是数组');
    if (recentMode !== undefined && !['auto', 'manual'].includes(recentMode)) {
        throw new Error('无效的 recentMode: ' + recentMode);
    }
    const ids = new Set(['home','workshop','about','images','projects','preferences','navigation','bio','name','music','station','tuning','still']);
    const recentTargets = new Map();
    function check(item, top, groupId) {
        const { id, entries, url, repo, status, cover, foreground } = item;
        if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id)) throw new Error('重复或无效的作品 ID ' + id);
        ids.add(id);
        for (const field of ['title', 'tag', 'description']) {
            if (typeof item[field] !== 'string' || !item[field].trim()) throw new Error(id + ' 缺少 ' + field);
        }
        for (const field of ['alt', 'heading', 'action', 'recentLabel']) {
            if (field in item && (typeof item[field] !== 'string' || !item[field].trim())) throw new Error(id + ' 无效字段 ' + field);
        }
        if (item.en !== undefined) {
            if (!item.en || typeof item.en !== 'object' || Array.isArray(item.en)) throw new Error(id + ' 英文配置无效');
            for (const [field, value] of Object.entries(item.en)) {
                if (!['title','tag','description','alt','heading','action','recentLabel'].includes(field) ||
                    typeof value !== 'string' || !value.trim()) throw new Error(id + ' 无效英文文案 ' + field);
            }
        }
        for (const img of [cover, foreground]) {
            if (img === undefined) continue;
            if (!/^[\w-]+\.(webp|png|jpg|avif)$/.test(img) || !existsSync(join(root,'public/images',img))) throw new Error(id + ' 缺少图片 ' + img);
        }
        if (foreground && !cover) throw new Error(id + ' 前景图需要搭配封面');
        if (item.folotoyPlayId !== undefined && (!top || status !== 'live' ||
            !Number.isSafeInteger(item.folotoyPlayId) || item.folotoyPlayId < 1)) {
            throw new Error(id + ' 需要有效的 FoloToy 玩法编号和已发布的作品链接');
        }
        if (repo !== undefined && (typeof repo !== 'string' || !repo.startsWith('https://') || !URL.canParse(repo))) {
            throw new Error(id + ' 需要正式 HTTPS 源码仓库地址');
        }
        if (entries !== undefined) {
            if (!top || !Array.isArray(entries) || !entries.length || status || url) throw new Error(id + ' 板块配置无效');
            for (const child of entries) check(child, false, id);
        } else if (status === 'live') {
            if (typeof url !== 'string' || !url.startsWith('https://') || !URL.canParse(url)) throw new Error(id + ' 需要正式 HTTPS 地址');
        } else if (!['developing','showcase'].includes(status) || url !== undefined) {
            throw new Error(id + ' 状态与链接不匹配');
        }
        if (top && featured.includes(id)) recentTargets.set(id, { item, href: '#' + id });
        else if (!top && groupId) recentTargets.set(id, { item, href: groupId + '/#' + id });
    }
    for (const item of projects) check(item, true, null);
    const items = new Map(projects.map(item => [item.id, item]));
    if (new Set(featured).size !== featured.length || featured.some(id => !items.has(id)) || !recentTargets.has(recent)) {
        throw new Error('精选与最近动态需要指向有效的首页作品或板块条目');
    }
    return { items, recentTarget: recentTargets.get(recent) };
}

function coverArt(item, prefix) {
    if (!item.cover) return '<div class="cover placeholder" aria-hidden="true">✳</div>';
    const image = file => {
        const small = file === 'rooftop.webp' ? 'night.webp' : file;
        const path = prefix + 'images/' + file;
        const source = existsSync(join(root, 'previews', small))
            ? 'src="' + preview(small) + '" data-full="' + path + '"'
            : 'loading="lazy" src="' + path + '"';
        return '<img ' + source + ' alt="' + esc(item.alt || '') + '"' + english(item.en?.alt, '-alt') + '>';
    };
    return '<div class="cover">' + image(item.cover) + (item.foreground ? image(item.foreground) : '') + '</div>';
}

function projectLabel(item, i) {
    return number(i) + ' / <span' + english(item.en?.tag) + '>' + esc(item.tag) + '</span>';
}

function projectAction(item, linked = false) {
    if (item.status === 'developing') return '<span class="more pending" data-en="In development">开发中</span>';
    if (!item.entries && !item.url) return '';
    const title = item.action || (item.entries ? '进入' + item.title : '查看作品');
    const en = item.en?.action || (item.entries ? 'Enter ' + (item.en?.title || item.title) : 'View project');
    const tag = linked ? 'a' : 'span';
    const href = linked ? ' href="' + esc(item.url) + '"' : '';
    return '<' + tag + ' class="more"' + href + english(en) + '>' + esc(title) + ' ' + arrow + '</' + tag + '>';
}

function card(item, i, prefix) {
    const href = item.entries ? item.id + '/' : item.url;
    if (href && item.repo) {
        const playAction = projectAction(item, true).replace('class="more"', 'class="more play"');
        return `<article class="game has-play" id="${item.id}" data-play-href="${esc(href)}">
        <a class="cover-link" href="${esc(href)}" tabindex="-1" aria-hidden="true">${coverArt(item, prefix)}</a>
        <div class="game-copy">
            <div class="label">${projectLabel(item, i)}</div>
            <h2${english(item.en?.title)}>${esc(item.title)}</h2>
            <p${english(item.en?.description)}>${esc(item.description)}</p>
            <div class="game-actions">
                ${playAction}
                <a class="repo-link" href="${esc(item.repo)}" target="_blank" rel="noopener" data-en="GitHub source">${githubIcon}GitHub 源码 ${arrow}</a>
            </div>
        </div>
    </article>`;
    }
    const start = href ? '<a href="' + esc(href) + '"' : '<article';
    const action = projectAction(item);
    return `${start} class="game" id="${item.id}">
        ${coverArt(item, prefix)}
        <div class="game-copy">
            <div class="label">${projectLabel(item, i)}</div>
            <h2${english(item.en?.title)}>${esc(item.title)}</h2>
            <p${english(item.en?.description)}>${esc(item.description)}</p>
            ${action}
        </div>
    </${href ? 'a' : 'article'}>`;
}

function feature(item, i) {
    const collection = Boolean(item.entries);
    const opening = collection ? '<a class="project games-teaser" href="' + item.id + '/"' : '<article class="project"';
    let action = projectAction(item, Boolean(item.url));
    if (item.folotoyPlayId) {
        const path = 'plays/' + item.folotoyPlayId + '/';
        action = `<div class="firmware-links">
                <a class="more" href="https://ai-passport.folotoy.cn/${path}" data-en-href="https://ai-passport.folotoy.cn/en/${path}" data-en="On FoloToy">官网介绍 ${arrow}</a>
                ${action}
            </div>`;
    }
    let visual = coverArt(item, '');
    if (item.demo === 'radio') visual = radio;
    if (item.id === 'xtv') visual = fill(television, {dusk:preview('dusk.webp')});
    return `${opening} id="${item.id}">
        <div class="copy">
            <p class="label">${projectLabel(item, i)}</p>
            <h3${english(item.en?.heading || item.en?.title)}>${esc(item.heading || item.title)}</h3>
            <p${english(item.en?.description)}>${esc(item.description)}</p>
            ${action}
        </div>
        ${visual}
    </${collection ? 'a' : 'article'}>`;
}

// 从一份作品清单生成首页、子页面和导航。完整输出静态 HTML，关闭脚本也能进入游戏。
export function render(catalog) {
    const { items, recentTarget } = validate(catalog);
    const featured = catalog.featured.map(id => items.get(id));
    const rest = catalog.projects.filter(p => !catalog.featured.includes(p.id));
    const groups = catalog.projects.filter(p => p.entries);
    const recentItem = recentTarget.item;
    const recentZh = recentItem.recentLabel || recentItem.title;
    const recentEn = recentItem.en?.recentLabel || recentItem.en?.title;
    const pages = new Map();
    function wrap(content, group) {
        const base = group ? '../' : '';
        const start = group ? '../' : '#home';
        const links = [[start, '首页', 'Home', !group], [base + '#workshop', '造物间', 'Workshop']];
        for (const item of groups.filter(entry => entry.id === 'games' || entry.nav)) {
            links.push([base + item.id + '/', item.title, item.en?.title, item === group]);
        }
        links.push([base + '#about', '关于我', 'About me']);
        const navigation = links.map(([path, title, en, active]) =>
            '<a href="' + path + '"' + english(en) + (active ? ' aria-current="page"' : '') + '>' + esc(title) + '</a>').join('\n');
        return fill(layout, {
            content, base, home: start, navigation, mark, appearance, language, commonStyles,
            sharePath:group ? group.id + '/' : '',
            previewImage:group?.id === 'games' ? 'arcade' : 'home',
            pageAssets:!group ? `<style>${bundle('passport.css')}</style>
    <script src="passport.js" defer fetchpriority="high"></script>` :
                group.id === 'games' ? `<style>${bundle('arcade.css')}</style>
    <script src="../arcade.js" defer></script>` : '',
            title: group ? esc(group.title) + ' — Craster' : 'Craster — 喜欢给生活改几个默认值',
            description: group ? esc(group.description) : '我是 Craster。这里有我的 FoloToy AI Passport 固件、电视桌面和网页游戏。',
            englishTitle: group ? esc(group.en?.title || group.title) + ' — Craster' : 'Craster — I like tweaking life’s defaults',
            englishDescription: group ? esc(group.en?.description || group.description) :
                'I’m Craster. Explore my FoloToy AI Passport firmware, TV launcher and browser games.',
            help: '随时间模式使用当地时间。音乐开启后，刷新页面可能需要轻点一下才能继续播放。'
        });
    }
    const extras = rest.length ? '<details><summary data-en="More projects (' + rest.length + ')">更多作品（' + rest.length + '）</summary><div class="games">' +
        rest.map((item, i) => card(item, featured.length + i, '')).join('\n') + '</div></details>' : '';
    pages.set('index.html', wrap(fill(home, {
        recent: `<a href="${esc(recentTarget.href)}"><span class="live"></span><strong data-en="Lately">最近在折腾</strong><span class="topic"${english(recentEn)}>${esc(recentZh)}</span>${arrow}</a>`,
        workbenchRecent: `<a href="${esc(recentTarget.href)}"${english(recentEn ? recentEn + ' ↗' : '')}>${esc(recentZh)} ↗</a>`,
        works: featured.map((item, i) => '<div class="scene">' + feature(item, i) + '</div>').join('\n') + extras
    })));
    for (const group of groups) {
        const cards = group.entries.map((item, i) => card(item, i, '../')).join('\n');
        const body = group.id === 'games' ? fill(arcade, {mark, cards, sign:arcadeSign()}) : `<main class="wrap library">
            <a class="back" href="../" data-en="← Back home">← 返回主页</a>
            <h1 class="section-title"${english(group.en?.title)}>${esc(group.title)}<span>.</span></h1>
            <div class="games">${cards}</div>
        </main>`;
        pages.set(group.id + '/index.html', wrap(body, group));
    }
    return pages;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const pages = render(loadCatalog());
    const output = join(root, 'dist');
    rmSync(output, { recursive: true, force: true });
    const sources = new Set(['appearance.js','language.js', ...Object.values(bundles).flat()]);
    const assets = join(root, 'public');
    cpSync(assets, output, {
        recursive:true, filter:file => !sources.has(relative(assets, file))
    });
    for (const name of Object.keys(bundles)) {
        if (name.endsWith('.js')) writeFileSync(join(output, name), bundle(name));
    }
    for (const [name, html] of pages) {
        mkdirSync(join(output, name, '..'), { recursive: true });
        writeFileSync(join(output, name), html);
    }
    console.log('生成静态页面', [...pages.keys()].join(', '));
}
