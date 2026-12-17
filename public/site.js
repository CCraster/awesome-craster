'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const prefs = $('#preferences');
const music = $('#music');
const motion = $('#still');
const menu = $('.menu');
const nav = $('nav');
const badge = $('.device');
const soundButton = $('.sound');
let noticeTimer;

// 首屏图片沿用固定大小的预览，原图加载成功才交给浏览器显示。
function showWhenLoaded(image) {
    const loaded = () => image.classList.add('loaded');
    if (image.complete && image.naturalWidth) loaded();
    else image.addEventListener('load', loaded, {once:true});
}

// 作品幕在桌面端使用 sticky、移动端使用 scroll-pin，直接跳原生锚点会读到吸顶后的偏移位置。
// 统一按无吸顶、无位移的静态文档流坐标计算各幕目标滚动位置。
function staticSceneTop(scene) {
    const heading = $('#projects');
    const scenes = [...$$('.scene')];
    const index = scenes.indexOf(scene);
    if (!heading || index < 0) return scene.getBoundingClientRect().top + scrollY;
    let y = heading.getBoundingClientRect().bottom + scrollY +
        parseFloat(getComputedStyle(heading).marginBottom);
    for (let i = 0; i < index; i++) {
        y += scenes[i].offsetHeight + parseFloat(getComputedStyle(scenes[i]).marginBottom);
    }
    return y;
}
function sceneAnchorOffset(scene) {
    const style = getComputedStyle(scene);
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    return parseFloat(style.top) || parseFloat(style.scrollMarginTop) || pad;
}
function scrollToScene(scene, behavior) {
    const scenes = [...$$('.scene')];
    const workshop = $('#workshop');
    let top;
    if (workshop && scenes[0] === scene) {
        // 首幕与「造物间」共用同一落点：保留标题、完整展示电台卡片并恰好结束工牌飞行转场。
        const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        top = workshop.getBoundingClientRect().top + scrollY - pad;
    } else {
        top = staticSceneTop(scene) - sceneAnchorOffset(scene);
    }
    scrollTo({ top: Math.max(0, Math.round(top)), behavior: behavior ?? (motionDisabled() ? 'instant' : 'smooth') });
}
function sceneTargetForHash(hash) {
    if (!hash || hash.length < 2) return null;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    return target?.closest('.scene') ?? null;
}

document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    const scene = sceneTargetForHash(hash);
    if (!scene) return;
    event.preventDefault();
    if (location.hash !== hash) history.pushState(null, '', hash);
    scrollToScene(scene);
});
window.addEventListener('hashchange', () => {
    const scene = sceneTargetForHash(location.hash);
    if (scene) scrollToScene(scene, 'instant');
});

// 刷新 #workshop 时以造物间为准。浏览器还会尝试恢复上次的阅读位置，
// 因此仅在这次加载期间接管滚动，后退、前进和普通锚点跳转仍交给浏览器。
if (location.hash === '#workshop' && $('#workshop') && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    const restoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    document.addEventListener('DOMContentLoaded', () => {
        $('#workshop').scrollIntoView({block:'start', behavior:'instant'});
    }, {once:true});
    window.addEventListener('pageshow', () => {
        requestAnimationFrame(() => { history.scrollRestoration = restoration; });
    }, {once:true});
}

// 直接双击构建产物时没有静态服务器替目录加载首页，仅在本地文件模式补齐文件名。
if (location.protocol === 'file:') {
    for (const link of $$('a[href]')) {
        const url = new URL(link.href);
        if (url.protocol === 'file:' && url.pathname.endsWith('/')) {
            url.pathname += 'index.html';
            link.href = url.href;
        }
    }
}

// 浏览器仅保存选项标识，读回时与当前页面的候选集匹配。
function savedChoice(key, choices) {
    try {
        const saved = localStorage.getItem(key);
        return choices.find(item => item.id === saved);
    } catch (error) {
        console.warn('无法读取本地选择', key, error);
    }
}
function saveChoice(key, value) {
    try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
    } catch (error) {
        console.warn('无法保存本地选择', key, error);
    }
}

function notify(message) {
    const notice = $('.notice');
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.classList.add('show');
    noticeTimer = setTimeout(() => notice.classList.remove('show'), 1800);
}

function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? localize('收起导航', 'Close menu') : localize('展开导航', 'Open menu'));
}

menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !menu.contains(event.target)) setMenu(false);
});
matchMedia('(max-width:760px)').addEventListener('change', () => setMenu(false));
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
        event.preventDefault();
        setMenu(false);
        menu.focus();
    }
});
// 保留原生对话框的焦点和遮罩，等退场结束后再关闭。减少动态效果时直接关闭。
async function closeDialog(dialog) {
    if (!dialog.open || dialog.classList.contains('closing')) return;
    dialog.classList.add('closing');
    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    dialog.close();
    dialog.classList.remove('closing');
}

for (const dialog of $$('dialog')) {
    dialog.querySelector('.close').addEventListener('click', () => closeDialog(dialog));
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        closeDialog(dialog);
    });
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (dialog.id === 'screen-picker' || event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) closeDialog(dialog);
    });
}
$('.settings').addEventListener('click', () => prefs.showModal());

// 只在首屏离开或重新进入视口时更新按钮，滚动转场期间无需逐帧测量。
const backToTop = $('.back-to-top');
new IntersectionObserver(([entry]) => {
    backToTop.classList.toggle('visible', entry.boundingClientRect.bottom <= 0);
}).observe($('.hero, .library h1'));

function syncSettings() {
    $('input[value="' + appearance.light + '"]').checked = true;
    motion.checked = reduced.matches || appearance.still;
    motion.disabled = reduced.matches;
    // 用户从静态模式恢复动画时，首屏已经显示完毕。
    if (motion.checked) {
        document.documentElement.classList.add('entered');
        for (const el of $$('.show-work')) el.classList.remove('show-work');
    }
}

// 页面底色直接切到目标色。旧底色只留在扩散层里，移除时无需再切换一次页面背景。
const paper = document.createElement('div');
paper.className = 'light-ripple';
paper.setAttribute('aria-hidden', 'true');
function clearLightTransition() {
    paper.remove();
    paper.replaceChildren();
}
for (const input of $$('input[name=light]')) {
    input.addEventListener('change', () => {
        const root = document.documentElement;
        const previous = root.dataset.light;
        const color = getComputedStyle(root).backgroundColor;
        appearance.save(input.value, appearance.still);
        syncSettings();
        if (motionDisabled() || previous === root.dataset.light) return;
        const box = input.parentElement.getBoundingClientRect();
        const x = box.left + box.width / 2, y = box.top + box.height / 2;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const center = ' at ' + x + 'px ' + y + 'px)';
        if (!paper.isConnected) {
            paper.style.backgroundColor = color;
            document.body.prepend(paper);
        }
        // 连续点按时新圆从当前画面扩散。每一层保留点击时的颜色，结束后只清理自己。
        const circle = document.createElement('div');
        circle.style.backgroundColor = getComputedStyle(root).getPropertyValue('--paper');
        paper.append(circle);
        const reveal = circle.animate([
            {clipPath:'circle(0px' + center}, {clipPath:'circle(' + radius + 'px' + center}
        ], {duration:460, easing:'cubic-bezier(.22,.72,.31,1)', fill:'forwards'});
        reveal.onfinish = () => {
            if (!circle.isConnected) return;
            paper.style.backgroundColor = circle.style.backgroundColor;
            circle.remove();
            if (!paper.childElementCount) paper.remove();
        };
    });
}
reduced.addEventListener('change', clearLightTransition);
motion.addEventListener('change', clearLightTransition);
$('.reset').addEventListener('click', clearLightTransition);
motion.addEventListener('change', () => {
    appearance.save(appearance.light, motion.checked);
    syncSettings();
});
reduced.addEventListener('change', syncSettings);
syncSettings();

// 站点时钟固定显示北京时间，光线则由访客的本地时间决定。
if (badge) {
    const time = $('time');
    const fmt = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', timeStyle: 'medium', hourCycle: 'h23' });
    const tick = () => { time.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
}

// 背景音乐是跨页偏好，电台只在当前作品中试听。共用一路输出，避免两首乐曲叠播。
function updateMusicLabel() {
    const running = audio?.state === 'running' && Boolean(player);
    const playing = appearance.music && running;
    music.checked = appearance.music;
    soundButton.classList.toggle('waiting', appearance.music && !running);
    soundButton.setAttribute('aria-pressed', String(playing));
    soundButton.title = playing ? localize('关闭背景音乐', 'Turn off background music') :
        appearance.music ? localize('继续播放背景音乐', 'Resume background music') : localize('开启背景音乐', 'Play background music');
    soundButton.setAttribute('aria-label', soundButton.title);
    const speaker = $('.speaker');
    if (speaker) {
        const listening = radioOn && running;
        speaker.setAttribute('aria-pressed', String(listening));
        speaker.title = listening ? localize('关闭城市电台', 'Turn off City Radio') : localize('收听城市电台', 'Play City Radio');
        speaker.setAttribute('aria-label', speaker.title);
        updateSpectrum();
    }
}

function stopPlayback() {
    radioOn = false;
    if (audio) {
        audio.onstatechange = null;
        player?.stop();
        audio.close().catch(error => console.warn('无法关闭音频上下文', error));
        audio = player = analyser = null;
    }
    updateMusicLabel();
}

function audioStateChanged() {
    if (audio?.state === 'running') {
        player ??= createLoop(audio);
        player.tune(radioOn ? stationIndex : backgroundTrack);
    }
    updateMusicLabel();
}

// 刷新时浏览器可能让音频保持暂停。等实际点击后再请求恢复，避免在加载时合成静音曲目。
async function startPlayback(userGesture) {
    let context = audio;
    try {
        if (!context) {
            context = new AudioContext();
            audio = context;
            audio.onstatechange = audioStateChanged;
        }
        if (userGesture && context.state !== 'running') await context.resume();
    } catch (error) {
        if (context !== audio) return;
        console.warn('浏览器未能启动音乐', error);
        notify(localize('轻点播放按钮重试', 'Tap play to retry'));
        return;
    }
    if (context === audio) audioStateChanged();
}

function canPlayAudio() {
    if (!window.AudioContext) {
        updateMusicLabel();
        notify(localize('当前浏览器无法播放音乐', 'Audio is unavailable in this browser'));
        return false;
    }
    return true;
}
function setMusic(on) {
    if (on && !canPlayAudio()) return;
    if (appearance.music !== on) appearance.save(appearance.light, appearance.still, on);
    if (!on) return stopPlayback();
    // 主动开启背景音乐时退出电台试听，避免图标变绿却继续播放电台；关闭时直接停播。
    radioOn = false;
    updateMusicLabel();
    startPlayback(true);
}
function setRadio(on) {
    if (on && !canPlayAudio()) return;
    radioOn = on;
    if (on) return startPlayback(true);
    if (!appearance.music) return stopPlayback();
    audioStateChanged();
}
soundButton.addEventListener('click', () => setMusic(!appearance.music || audio?.state !== 'running'));
music.addEventListener('change', () => setMusic(music.checked));
function resumeOnInteraction(event) {
    if (!event.isTrusted || !audio || audio.state === 'running') return;
    if (event.target.closest('.sound, .speaker, .toggle, .reset')) return;
    startPlayback(true);
}
// 移动版 WebKit 轻点普通文字时只有 pointerup，没有 click。
document.addEventListener('pointerup', resumeOnInteraction, true);
document.addEventListener('keydown', event => {
    if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) resumeOnInteraction(event);
}, true);
// 离开页面只释放播放资源。前进、后退时另一页可能已经更新了偏好。
window.addEventListener('pagehide', stopPlayback);
window.addEventListener('pageshow', event => {
    if (event.persisted) {
        appearance.restore();
        syncSettings();
    }
    updateMusicLabel();
    if (appearance.music && window.AudioContext && window === window.top) startPlayback(false);
});
$('.reset').addEventListener('click', () => {
    appearance.save('auto', false, false);
    saveChoice('craster.screen', null);
    saveChoice('craster.catMuted', null);
    stopPlayback();
    syncSettings();
    closeDialog(prefs);
    notify(localize('已恢复默认值', 'Preferences reset'));
});

// 演示刻度和固件一样以 0.1 MHz 计数。拖动时连续调频，放手后吸附到最近的预设台。
const tuning = $('#tuning');
if (tuning) {
    const panel = $('.radio-panel');
    const cities = [...panel.querySelectorAll('.cities button')];
    const presets = cities.map(button => Number(button.dataset.frequency));
    const station = $('#station');
    const dial = $('.dial');
    const min = Number(tuning.min), span = Number(tuning.max) - min;

    function tune() {
        const value = tuning.valueAsNumber;
        const ratio = (value - min) / span;
        const frequency = (value / 10).toFixed(1);
        const index = presets.indexOf(value);
        const city = index < 0 ? localize('调频中', 'Tuning') : cities[index].textContent;
        panel.style.setProperty('--position', ratio * 100 + '%');
        panel.style.setProperty('--angle', (ratio - .5) * 270 + 'deg');
        $('.frequency').textContent = frequency;
        $('.dock .radio-frequency').textContent = frequency;
        tuning.setAttribute('aria-valuetext', frequency + ' MHz · ' + city);
        if (stationIndex === index && station.value === city) return;
        panel.classList.toggle('searching', index < 0);
        station.value = city;
        $('.dock .radio-city').textContent = city;
        $('.dock .radio-preset').textContent = index < 0 ? 'FM' : 'FM　0' + (index + 1) + ' / 0' + cities.length;
        cities.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
        if (stationIndex !== undefined && index >= 0 && stationIndex !== index && !motionDisabled()) {
            $('.frequency').animate([{opacity:.55,transform:'translateY(-4px)'}, {opacity:1,transform:'none'}],
                {duration:180,easing:'ease-out'});
            station.animate([{opacity:0, transform:'translateY(7px)'}, {opacity:1, transform:'none'}],
                {duration:220, easing:'ease-out'});
            for (const [i, bar] of $$('.meter i').entries()) {
                bar.animate([{scale:'1 .18'}, {scale:'1 1.3'}, {scale:'1 1'}],
                    {duration:380, delay:i * 42, easing:'ease-out'});
            }
        }
        stationIndex = index;
    }
    // 仅手动调台触发试听，初始化、语言切换和页面滚动保持静音。
    function tuneByUser() {
        const previous = stationIndex;
        tune();
        if (!radioOn || audio?.state !== 'running') setRadio(true);
        else if (stationIndex !== previous) player?.tune(stationIndex);
    }
    function select(i) {
        tuning.valueAsNumber = presets[(i + presets.length) % presets.length];
        tuneByUser();
    }
    $('.speaker').addEventListener('click', () => setRadio(!radioOn || audio?.state !== 'running'));
    function snap() {
        const distance = n => Math.abs(n - tuning.valueAsNumber);
        select(presets.indexOf(presets.reduce((a,b) => distance(a) <= distance(b) ? a : b)));
    }
    // 原生滑块在手指落下时就会发 input。等横拖或轻点确认调频意图，纵向翻页保留原台。
    let touch;
    tuning.addEventListener('touchstart', event => { touch = event.touches[0]; }, {passive:true});
    tuning.addEventListener('touchmove', event => {
        if (!touch) return;
        const finger = event.touches[0];
        const dx = Math.abs(finger.clientX - touch.clientX);
        if (dx > Math.max(6, Math.abs(finger.clientY - touch.clientY))) {
            touch = null;
            tuneByUser();
        }
    }, {passive:true});
    tuning.addEventListener('input', () => { if (!touch) tuneByUser(); });
    tuning.addEventListener('change', () => { if (!touch && stationIndex < 0) snap(); });
    // WebKit 点按刻度时可能没有 change，直接在松手时吸附。
    function finishTouch(event) {
        if (touch && (event.type === 'touchcancel' || Math.abs(event.changedTouches[0].clientY - touch.clientY) > 6)) {
            if (stationIndex >= 0) tuning.valueAsNumber = presets[stationIndex];
            else snap();
        } else snap();
        touch = null;
    }
    tuning.addEventListener('touchend', finishTouch, {passive:true});
    tuning.addEventListener('touchcancel', finishTouch, {passive:true});
    function step(event) {
        if (event.key.startsWith('Arrow')) {
            event.preventDefault();
            select(stationIndex + (['ArrowUp','ArrowRight'].includes(event.key) ? 1 : -1));
        }
    }
    tuning.addEventListener('keydown', step);
    dial.addEventListener('keydown', step);
    cities.forEach((button,i) => button.addEventListener('click', () => select(i)));
    // 连续旋转跨过正上方时取最短角差。轻点切台，拖动松手后吸附。
    let turn;
    let moved = false;
    dial.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        const box = dial.getBoundingClientRect();
        const angle = e => Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
        turn = {id:event.pointerId, angle, last:angle(event), startX:event.clientX, startY:event.clientY};
        moved = false;
        dial.setPointerCapture(event.pointerId);
    });
    dial.addEventListener('pointermove', event => {
        if (turn?.id !== event.pointerId) return;
        if (!moved && Math.hypot(event.clientX - turn.startX, event.clientY - turn.startY) < 5) return;
        moved = true;
        const angle = turn.angle(event);
        const delta = angle - turn.last;
        turn.last = angle;
        tuning.valueAsNumber += Math.atan2(Math.sin(delta), Math.cos(delta)) * span / (Math.PI * 1.5);
        tuneByUser();
    });
    dial.addEventListener('lostpointercapture', event => {
        if (turn?.id !== event.pointerId) return;
        turn = null;
        if (moved) snap();
    });
    dial.addEventListener('click', event => {
        if (!moved || event.detail === 0) select(stationIndex + 1);
    });
    document.addEventListener('site-language', tune);
    tune();
}

function refreshControls() {
    setMenu(nav.classList.contains('open'));
    updateMusicLabel();
    $('.notice').classList.remove('show');
}
document.addEventListener('site-language', refreshControls);
refreshControls();

// 按卡片的布局位置加载，避免移动浏览器在弱网下把几屏之外的 lazy 图片也提前下载。
// 小图与正文一起到达，大图解码后替换同一个节点，保留滚动转场绑定的尺寸和变换。
{
    const hero = $('.arcade-hero img');
    // 机台只露出一条边时先显示预览，首页穿屏需要提前准备下一幕。
    const threshold = hero ? .1 : 0;
    const images = new IntersectionObserver(entries => {
        for (const {target, isIntersecting, intersectionRatio} of entries) {
            if (!isIntersecting || intersectionRatio < threshold) continue;
            images.unobserve(target);
            for (const image of target.querySelectorAll('img[data-full]')) upgrade(image);
        }
    }, {threshold, rootMargin:hero ? '0px' : '0px 0px 480px'});
    function upgrade(image) {
        const preview = image.src;
        image.addEventListener('error', () => {
            console.warn('大图加载失败，继续显示预览', image.src);
            image.src = preview;
        }, {once:true});
        image.decoding = 'async';
        if (image.closest('.game')) image.fetchPriority = 'low';
        image.src = image.dataset.full;
        image.removeAttribute('data-full');
    }
    function observeCovers() {
        for (const card of $$('.scene, .game .cover')) {
            if (card.querySelector('img[data-full]')) images.observe(card);
        }
    }
    if (hero && !hero.complete) {
        // 优先加载游戏厅横幅。访客已经往下滚动或横幅加载失败时，立即让可见机台加载。
        const waiting = new AbortController();
        const start = () => {
            waiting.abort();
            observeCovers();
        };
        const {signal} = waiting;
        hero.addEventListener('load', start, {signal});
        hero.addEventListener('error', start, {signal});
        window.addEventListener('scroll', start, {signal, passive:true});
    } else {
        observeCovers();
    }
}

{
    // 作品卡片按阅读顺序进入。保持原本的可见状态，直接打开锚点也能立即阅读。
    const reveals = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            if (!motionDisabled()) target.classList.add('show-work');
            reveals.unobserve(target);
        }
    }, { threshold: .08 });
    if (badge) reveals.observe(document.querySelector('.about'));
    for (const card of $$('.project, .game')) {
        card.addEventListener('pointermove', event => {
            if (motionDisabled() || event.pointerType !== 'mouse') return;
            const box = card.getBoundingClientRect();
            card.style.setProperty('--spot-x', event.clientX - box.left + 'px');
            card.style.setProperty('--spot-y', event.clientY - box.top + 'px');
        });
        card.addEventListener('pointerleave', () => {
            card.style.removeProperty('--spot-x');
            card.style.removeProperty('--spot-y');
        });
    }
}
