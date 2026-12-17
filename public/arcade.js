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

    // 招牌和机台显示结果，独立的朗读区为读屏用户补充游戏名。
    const lamp = $('.pick-lamp');
    const announcement = $('.arcade-announcement');
    const signBox = $('.arcade-sign');
    const signSvg = signBox?.querySelector('svg');
    const signLetters = signSvg ? [...signSvg.querySelectorAll('.sign-letter')] : [];
    const hero = $('.arcade-hero');
    const pickDot = $('.arcade-heading h1 span');
    if (signBox && signSvg && signLetters.length) {
        const FONT = {
            A:[14,17,17,31,17,17,17], C:[15,16,16,16,16,16,15], D:[30,17,17,17,17,17,30],
            E:[31,16,16,30,16,16,31], I:[14,4,4,4,4,4,14], K:[17,18,20,24,20,18,17],
            N:[17,25,21,19,17,17,17], O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
            R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
            U:[17,17,17,17,17,17,14], '1':[4,12,4,4,4,4,14], '!':[4,4,4,4,4,0,4],
            '.':[0,0,0,0,0,0,4], ' ':[0,0,0,0,0,0,0]
        };
        const ns = 'http://www.w3.org/2000/svg';
        let signBusy = false;
        let pickTimer = 0;
        let lastPicked;
        let ambientTimer = 0;

        function renderMatrixMessage(text) {
            signSvg.querySelector('.sign-msg')?.remove();
            if (!text) {
                signSvg.setAttribute('viewBox', '0 0 35 7');
                signBox.classList.remove('showing-msg');
                return;
            }
            const chars = [...text.toUpperCase()];
            let path = '';
            let cursor = 0;
            for (const ch of chars) {
                const glyph = FONT[ch] || FONT[' '];
                const narrow = ch === ' ' || ch === '.' || ch === '!';
                glyph.forEach((row, y) => {
                    for (let x = 0; x < 5; x++) {
                        if (row & (16 >> x)) path += 'M' + (cursor + x) + ' ' + y + 'h1v1h-1Z';
                    }
                });
                cursor += narrow ? 4 : 6;
            }
            const width = Math.max(35, cursor - 1);
            const offset = Math.max(0, Math.floor((35 - (cursor - 1)) / 2));
            const g = document.createElementNS(ns, 'g');
            g.setAttribute('class', 'sign-msg');
            if (offset) g.setAttribute('transform', 'translate(' + offset + ' 0)');
            const p = document.createElementNS(ns, 'path');
            p.setAttribute('d', path);
            g.append(p);
            signSvg.setAttribute('viewBox', '0 0 ' + width + ' 7');
            signSvg.append(g);
            signBox.classList.add('showing-msg');
        }

        function rainHeroCoins(count = 7) {
            if (!hero || motionDisabled()) return;
            for (let i = 0; i < count; i++) {
                setTimeout(() => {
                    if (!hero.isConnected || motionDisabled()) return;
                    const coin = document.createElement('i');
                    coin.className = 'token hero-token';
                    coin.style.left = (10 + Math.random() * 76) + '%';
                    const floor = hero.clientHeight * .82;
                    const drift = (Math.random() - .5) * 90;
                    const frames = [];
                    let y = -28, vy = 0;
                    for (let s = 0; s <= 48; s++) {
                        vy += floor * .0054;
                        y += vy;
                        if (y > floor) { y = floor; vy *= -.48; }
                        frames.push({
                            transform: 'translate3d(' + (drift * s / 48) + 'px,' + y + 'px,0) rotateY(' + (s * 22) + 'deg)',
                            opacity: Math.min(1, (48 - s) / 8)
                        });
                    }
                    hero.append(coin);
                    coin.animate(frames, { duration: 1200 }).onfinish = () => coin.remove();
                }, i * 95);
            }
        }

        function rebootArcadeSign() {
            renderMatrixMessage('INSERT COIN');
            if (typeof playArcadeSfx === 'function') playArcadeSfx('on');
            setTimeout(() => {
                renderMatrixMessage('1UP!');
                if (typeof playArcadeSfx === 'function') playArcadeSfx('1up');
                announcement.textContent = localize('1UP，街机招牌已重启', '1UP! Arcade sign rebooted!');
                rainHeroCoins(7);
            }, 620);
            setTimeout(() => {
                renderMatrixMessage('');
                for (const letter of signLetters) {
                    letter.classList.remove('is-off', 'spark');
                    letter.classList.add('rainbow');
                }
                setTimeout(() => {
                    for (const letter of signLetters) letter.classList.remove('rainbow');
                    signBusy = false;
                }, 980);
            }, 1520);
        }

        function toggleLetter(letter) {
            if (signBusy || pickTimer) return;
            const nowOff = letter.classList.toggle('is-off');
            if (!motionDisabled()) {
                letter.classList.remove('spark');
                void letter.getBoundingClientRect();
                letter.classList.add('spark');
            }
            if (typeof playArcadeSfx === 'function') playArcadeSfx(nowOff ? 'off' : 'on');
            if (signLetters.every(el => el.classList.contains('is-off'))) {
                // 全灭后的停顿也属于重启动画，避免抽选抢占点阵招牌。
                signBusy = true;
                setTimeout(rebootArcadeSign, 240);
            }
        }

        for (const letter of signLetters) {
            letter.addEventListener('click', () => toggleLetter(letter));
            letter.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                toggleLetter(letter);
            });
        }

        // 进页逐字启动闪烁 + 偶尔一笔轻微接触不良，静态模式自动跳过。
        if (!motionDisabled()) {
            signBox.classList.add('booting');
            setTimeout(() => signBox.classList.remove('booting'), 1150);
        }
        function scheduleAmbientFlicker() {
            clearTimeout(ambientTimer);
            ambientTimer = setTimeout(() => {
                if (!motionDisabled() && !document.hidden && !signBusy && !pickTimer) {
                    const lit = signLetters.filter(el => !el.classList.contains('is-off'));
                    if (lit.length) {
                        const target = lit[Math.floor(Math.random() * lit.length)];
                        target.classList.add('flicker');
                        setTimeout(() => target.classList.remove('flicker'), 260);
                    }
                }
                scheduleAmbientFlicker();
            }, 8500 + Math.random() * 6500);
        }
        scheduleAmbientFlicker();

        function announcePick(game) {
            const name = game.querySelector('h2').textContent.trim();
            announcement.textContent = localize('随机选中「' + name + '」', 'Random pick: ' + name);
        }

        // 只移动同一块灯牌，保留语言切换绑定。选中和实际启动分别记录。
        function finishPick(chosen) {
            pickTimer = 0;
            for (const card of games) card.classList.remove('picking');
            chosen.append(lamp);
            chosen.classList.add('picked');
            lastPicked = chosen;
            renderMatrixMessage('');
            if (typeof playArcadeSfx === 'function') playArcadeSfx('pick');
            announcePick(chosen);
            const box = chosen.getBoundingClientRect();
            if (box.top < 40 || box.bottom > innerHeight) {
                chosen.scrollIntoView({ behavior: motionDisabled() ? 'instant' : 'smooth', block: 'center' });
            }
        }

        function pickRandomGame() {
            if (pickTimer || signBusy || !games.length) return;
            lastPicked?.classList.remove('picked');
            announcement.textContent = '';
            const pool = games.length > 1 ? games.filter(card => card !== lastPicked) : games;
            const chosen = pool[Math.floor(Math.random() * pool.length)];
            if (!motionDisabled()) renderMatrixMessage('PICK...');
            const targetIdx = games.indexOf(chosen);
            const totalSteps = games.length * 3 + targetIdx;
            let step = 0;
            function next() {
                if (motionDisabled() || step > totalSteps) return finishPick(chosen);
                const idx = step % games.length;
                games.forEach((card, i) => card.classList.toggle('picking', i === idx));
                if (typeof playArcadeSfx === 'function') playArcadeSfx('tick');
                const progress = step / totalSteps;
                const delay = step === totalSteps ? 160 : Math.round(70 + progress * progress * 240);
                step++;
                pickTimer = setTimeout(next, delay);
            }
            next();
        }

        // 离开页面时取消未完成的抽选，避免返回时被旧计时器滚到另一台机台。
        window.addEventListener('pagehide', () => {
            if (!pickTimer) return;
            clearTimeout(pickTimer);
            pickTimer = 0;
            for (const card of games) card.classList.remove('picking');
            renderMatrixMessage('');
        });
        document.addEventListener('site-language', () => {
            if (lastPicked?.classList.contains('picked')) announcePick(lastPicked);
        });

        signBox.addEventListener('dblclick', event => {
            event.preventDefault();
            if (signBusy || pickTimer) return;
            for (const letter of signLetters) letter.classList.remove('is-off');
            pickRandomGame();
        });
        if (pickDot) {
            pickDot.tabIndex = 0;
            pickDot.setAttribute('role', 'button');
            function syncPickLabel() {
                const label = localize('点一下随机挑一局游戏', 'Pick a random game to play');
                pickDot.title = label;
                pickDot.setAttribute('aria-label', label);
            }
            syncPickLabel();
            document.addEventListener('site-language', syncPickLabel);
            pickDot.addEventListener('click', pickRandomGame);
            pickDot.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                pickRandomGame();
            });
        }
    }
})();
