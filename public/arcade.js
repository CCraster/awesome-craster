'use strict';

(() => {
    showWhenLoaded($('.arcade-hero img'));
    const games = [...$$('.arcade .game[href], .arcade .game[data-play-href]')];
    const recent = $('.recent-game');
    const boot = $('.boot');
    const key = 'craster.lastGame';
    const gameHref = game => game.getAttribute('href') || game.dataset.playHref;
    let opening, reveal;
    function showRecent() {
        const game = savedChoice(key, games);
        recent.hidden = !game;
        if (game) {
            recent.href = gameHref(game);
            recent.querySelector('strong').textContent = game.querySelector('h2').textContent;
        }
    }
    function reset() {
        clearTimeout(opening);
        reveal?.cancel();
        reveal = null;
        boot.hidden = true;
        showRecent();
    }
    window.addEventListener('pageshow', reset);
    window.addEventListener('pagehide', () => clearTimeout(opening));
    document.addEventListener('site-language', showRecent);
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || boot.hidden) return;
        event.preventDefault();
        clearTimeout(opening);
        if (!reveal || motionDisabled()) return reset();
        // 取消跳转立即生效，从当前帧倒放，连按 Esc 也只收起一次。
        if (reveal.playbackRate > 0) {
            reveal.onfinish = reset;
            reveal.reverse();
        }
    });
    // 只对本页普通跳转展示开机动画。新标签、快捷键和无脚本模式保留原生链接；源码外链不触发开机动画。
    const playLinks = games.flatMap(game => game.hasAttribute('href')
        ? [{ link: game, game }]
        : [...game.querySelectorAll('.cover-link, .more.play')].map(link => ({ link, game })));
    for (const { link, game } of [...playLinks, { link: recent, game: null }]) {
        link.addEventListener('click', event => {
            if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const target = game ?? games.find(item => gameHref(item) === recent.getAttribute('href'));
            if (!target) return;
            const destination = gameHref(target);
            if (motionDisabled()) {
                saveChoice(key, target.id);
                return;
            }
            event.preventDefault();
            if (!boot.hidden) return;
            boot.querySelector('strong').textContent = target.querySelector('h2').textContent;
            const rect = link.getBoundingClientRect();
            boot.style.transformOrigin = (rect.left+rect.width/2)+'px '+(rect.top+rect.height/2)+'px';
            boot.hidden = false;
            reveal = boot.animate([
                {opacity:0,transform:'scale(.56,.02)'},
                {opacity:1,transform:'scale(1,.04)',offset:.3},
                {opacity:1,transform:'none'}
            ],{duration:225,easing:'cubic-bezier(.18,.72,.27,1)'});
            opening = setTimeout(() => {
                saveChoice(key, target.id);
                location.assign(destination);
            }, 500);
        });
    }
    showRecent();

    // 按封面宽高模拟重力、碰撞与能量损失，关键帧交给浏览器插值。
    function dropCoin(cover) {
        const coin = document.createElement('i');
        coin.className = 'token';
        const floor = cover.clientHeight * .76;
        const velocity = cover.clientWidth * (Math.random() - .5) * .6;
        const frames = [];
        let y = -floor * .25, vy = 0;
        for (let i = 0; i <= 54; i++) {
            vy += floor * .0046;
            y += vy;
            if (y > floor) {
                y = floor;
                vy *= -.47;
            }
            frames.push({
                transform:'translate3d(' + velocity*i/54 + 'px,' + y + 'px,0) rotateY(' + (i*18) + 'deg)',
                opacity:Math.min(1, (54-i)/7)
            });
        }
        cover.append(coin);
        const fall = coin.animate(frames, {duration:1250});
        fall.onfinish = () => coin.remove();
    }
    let timer;
    let coinRunning = false;
    const visible = new Set();
    function sync() {
        const playing = !motionDisabled() && !document.hidden && !prefs.open;
        for (const card of games) card.classList.toggle('in-view', playing && visible.has(card));
        const cover = $('#tuibiji.in-view .cover');
        if (cover) {
            if (!coinRunning) {
                coinRunning = true;
                dropCoin(cover);
                timer = setInterval(() => dropCoin(cover), 2600);
            }
        } else if (coinRunning) {
            coinRunning = false;
            clearInterval(timer);
            timer = undefined;
            for (const coin of $$('.token')) coin.remove();
        }
    }
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
        }
        sync();
    });
    for (const card of games) observer.observe(card);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    const settings = new MutationObserver(sync);
    settings.observe(prefs, {attributeFilter:['open']});
    settings.observe(document.documentElement, {attributeFilter:['data-still']});
})();
