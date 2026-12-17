'use strict';

(() => {
    const tv = $('.tv-art .tv-screen');
    if (!tv) return;
    const frame = tv.closest('.tv-art');
    const menuPanel = tv.querySelector('.tv-menu');
    const apps = tv.querySelector('.tv-apps');
    const back = tv.querySelector('.tv-exit');
    const clock = tv.querySelector('.tv-time');
    const power = frame.querySelector('[data-key=power]');
    const toggle = frame.querySelector('[data-key=menu]');
    const hint = frame.querySelector('.tv-hint');
    let wallpaper = tv.querySelector('.wallpaper');
    let pending, hintMotion;
    const backgrounds = ['dusk.webp', 'day.webp', 'sunset.webp', 'night.webp'];
    let background = 0;
    let mode = 'home';
    let selected = 0, menuIndex = 0;
    let visible = false, interval;
    const seconds = menuPanel.querySelector('[data-app=seconds]');

    function tick() {
        const time = new Date().toTimeString();
        clock.textContent = time.slice(0, seconds.ariaPressed === 'true' ? 8 : 5);
    }
    function syncClock() {
        clearInterval(interval);
        if (visible && mode !== 'off' && !document.hidden) {
            tick();
            interval = setInterval(tick, 1000);
        }
    }
    function render() {
        const inMenu = mode === 'menu';
        tv.dataset.mode = mode;
        tv.inert = mode === 'off';
        power.setAttribute('aria-pressed', String(!tv.inert));
        toggle.setAttribute('aria-expanded', String(inMenu));
        // 退出时立即移出键盘焦点顺序，CSS 负责完成退场，也允许操作中途反向切换。
        menuPanel.inert = !inMenu;
        apps.inert = mode !== 'home';
        back.inert = !['photo','clock'].includes(mode);
        const buttons = inMenu ? menuPanel.querySelectorAll('button') : apps.children;
        const active = inMenu ? menuIndex : selected;
        for (let i = 0; i < buttons.length; i++) buttons[i].classList.toggle('focused', i === active);
        const tips = {
            home:localize('左右选择 · 按 OK 打开', 'Select with arrows · OK to open'),
            menu:localize('左右选择 · 菜单键返回', 'Select with arrows · Menu to exit'),
            clock:localize('按 OK 返回桌面', 'Press OK to return'),
            photo:localize('左右换图 · 按 OK 返回', 'Browse with arrows · OK to return'),
            off:localize('轻点电源开机', 'Press power to turn on')
        };
        const text = tips[mode] + (inMenu || mode === 'home' ? '  /  ' + buttons[active].textContent.trim() : '');
        if (hint.textContent !== text) {
            hint.textContent = text;
            hintMotion?.cancel();
            if (visible && !motionDisabled()) hintMotion = hint.animate(
                [{transform:'translateY(5px)'}, {transform:'none'}], {duration:180,easing:'ease-out'});
        }
        syncClock();
    }
    async function changePicture(delta) {
        background = (background + delta + backgrounds.length) % backgrounds.length;
        const next = new Image();
        next.className = 'wallpaper';
        next.alt = '';
        next.src = 'images/' + backgrounds[background];
        pending = next;
        // 快速翻页时只显示最后一次选择。新图解码完再叠在原图上，避免露出黑底。
        try {
            await next.decode();
        } catch (error) {
            if (pending !== next) return;
            console.warn('电视壁纸加载失败',next.src,error);
            notify(localize('壁纸加载失败，已保留原图', 'Could not load wallpaper'));
            return;
        }
        if (pending !== next || wallpaper.src === next.src) return;
        const previous = wallpaper;
        previous.after(next);
        wallpaper = next;
        if (motionDisabled() || mode === 'off' || !visible) return previous.remove();
        const fade = next.animate([{opacity:0,transform:'scale(1.05)'}, {opacity:1,transform:'none'}],
            {duration:320,easing:'ease-out'});
        fade.onfinish = fade.oncancel = () => previous.remove();
    }
    function openApp(button) {
        const action = button.dataset.app;
        if (mode === 'home') selected = [...apps.children].indexOf(button);
        else menuIndex = [...menuPanel.querySelectorAll('button')].indexOf(button);
        if (action === 'games') {
            const games = $('#games');
            if (games?.closest('.scene')) {
                scrollToScene(games.closest('.scene'));
            } else if (games) games.scrollIntoView();
            else location.assign('games/');
        } else if (action === 'seconds') {
            seconds.ariaPressed = String(seconds.ariaPressed !== 'true');
        } else if (action === 'wallpaper') changePicture(1);
        else mode = action;
        render();
    }
    function command(key) {
        if (key === 'power') mode = mode === 'off' ? 'home' : 'off';
        else if (mode === 'off') return;
        else if (key === 'menu') mode = mode === 'home' ? 'menu' : 'home';
        else if (key === 'ok') {
            if (mode === 'home' || mode === 'menu') return openApp((mode === 'home' ? apps : menuPanel).querySelector('.focused'));
            mode = 'home';
        } else {
            const delta = key === 'left' ? -1 : 1;
            if (mode === 'photo') changePicture(delta);
            if (mode === 'home') selected = (selected + apps.children.length + delta) % apps.children.length;
            if (mode === 'menu') {
                const count = menuPanel.querySelectorAll('button').length;
                menuIndex = (menuIndex + count + delta) % count;
            }
        }
        render();
    }
    frame.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || (event.detail && swiped && tv.contains(button))) return;
        if (button.dataset.key) command(button.dataset.key);
        else if (button === back) command('menu');
        else openApp(button);
        if (button.closest('[inert]')) toggle.focus({preventScroll:true});
    });
    frame.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !['off','home'].includes(mode)) {
            event.preventDefault();
            command('menu');
            if (event.target.closest('[inert]')) toggle.focus({preventScroll:true});
        }
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        command(['ArrowLeft','ArrowUp'].includes(event.key) ? 'left' : 'right');
        if (mode === 'home' || mode === 'menu') {
            (mode === 'home' ? apps : menuPanel).querySelector('.focused').focus({preventScroll:true});
        }
    });
    let swipe, swiped;
    tv.addEventListener('pointerdown', event => { swipe = event.clientX; swiped = false; });
    tv.addEventListener('pointercancel', () => { swipe = undefined; });
    tv.addEventListener('pointerup', event => {
        const start = swipe;
        swipe = undefined;
        if (start !== undefined && Math.abs(event.clientX - start) > 32) {
            swiped = true;
            command(event.clientX < start ? 'left' : 'right');
        }
    });
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) tv.classList.add('powered');
        syncClock();
    }).observe(tv);
    document.addEventListener('visibilitychange', syncClock);
    document.addEventListener('site-language', render);
    render();
})();
