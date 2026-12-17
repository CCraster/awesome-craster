'use strict';

// 页头仍然可以返回首页。已经在首页顶部时，连续点三次会唤出像素猫。
(() => {
    const brand = $('.brand');
    const face = brand.querySelector('svg');
    const eyes = face.querySelector('.cat-eyes');
    let bounds, nap, previous = 0, taps = 0, active;
    function wake() {
        brand.classList.remove('asleep');
        clearTimeout(nap);
        if (motionDisabled()) active?.cancel();
        if (document.documentElement.dataset.light === 'night' && !motionDisabled()) {
            nap = setTimeout(() => brand.classList.add('asleep'), 14000);
        }
    }
    wake();
    new MutationObserver(wake).observe(document.documentElement, {attributeFilter:['data-light','data-still']});
    reduced.addEventListener('change', wake);
    brand.addEventListener('pointerenter', () => {
        bounds = face.getBoundingClientRect();
        wake();
    });
    brand.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || motionDisabled() || !bounds) return;
        const dx = Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1);
        const dy = (event.clientY - bounds.top) / bounds.height * 2 - 1;
        eyes.style.translate = Math.round(dx * 5) + 'px ' + Math.round(dy * 4) + 'px';
    });
    brand.addEventListener('pointerleave', () => { eyes.style.translate = ''; });
    // 只在当前标签页跟随访客切换首页和游戏厅，仍保留游戏厅标志的返回链接。
    const companion = new URL('companion.js', document.currentScript.src).href;
    const key = 'craster.companion';
    let visit, loading = false;
    function remember(open) {
        try {
            if (open) sessionStorage.setItem(key, 'open');
            else sessionStorage.removeItem(key);
        } catch (error) {
            console.warn('无法记录小猫的跨页状态', error);
        }
    }
    function summon(restore) {
        if (visit) return visit(restore);
        if (loading) return;
        loading = true;
        const script = document.createElement('script');
        script.src = companion;
        script.onload = () => {
            visit = createCatVisitor(remember, companion);
            visit(restore);
        };
        script.onerror = () => {
            loading = false;
            script.remove();
            notify(localize('小猫没赶上，再试一次吧', 'Tap three times to try again'));
        };
        document.head.append(script);
    }
    window.addEventListener('pageshow', () => {
        let open;
        try {
            open = sessionStorage.getItem(key) === 'open';
        } catch (error) {
            console.warn('无法读取小猫的跨页状态', error);
        }
        if (open) summon(true);
    });
    brand.addEventListener('click', event => {
        if (!badge || scrollY > 5 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        wake();
        taps = performance.now() - previous < 600 ? taps + 1 : 1;
        previous = performance.now();
        const beat = taps;
        if (beat === 3) {
            taps = 0;
            summon(false);
        }
        if (motionDisabled()) return;
        // 歪头、抬起、缩身探头，连点时从上一拍的实际姿态接着动。
        const start = getComputedStyle(face).transform;
        const poses = ['rotate(-18deg) scale(1.08)', 'translateY(-5px) rotate(13deg)', 'translateY(3px) scale(.92,.75)'];
        active?.cancel();
        active = face.animate([{transform:start}, {transform:poses[beat-1],offset:.32},
            {transform:beat === 3 ? 'translateY(2px) scale(.96,.9)' : 'none',offset:.65},
            {transform:'none'}], {duration:340, easing:'ease-out'});
    });
})();

// 用 SVG 描边表示当前页的真实滚动进度。只在布局变化时读取文档高度。
(() => {
    const ring = $('.scroll-ring circle');
    let range;
    function paint() {
        ring.style.strokeDashoffset = 1 - Math.min(1, Math.max(0, scrollY / range));
    }
    function measure() {
        range = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        paint();
    }
    new ResizeObserver(measure).observe(document.body);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', paint, {passive:true});
    measure();
})();

// 首页大字 Craster. 微交互：字母琴键弹跳、双击/长按机械翻牌改默认值、绿点踩字与飞撞 3D 工牌。
(() => {
    const title = $('#name');
    if (!title) return;
    const letters = [...title.querySelectorAll('b')];
    const dot = title.querySelector('span');
    if (!letters.length || !dot) return;
    const baseChars = letters.map(el => el.textContent);
    // 7 个字母对应 C 大调五声上行音阶，仅在页面音频已开启时发声。
    const notes = [72, 74, 76, 79, 81, 84, 86];
    const lastHover = new WeakMap();
    const flipWords = ['Crafter', 'Tinker!', 'Player1', 'Craster'];
    let flipping = false;
    let flipTimers = [];
    let dotBusy = false;
    let dotMode = '';
    let dotRunId = 0;
    let activeBall = null;
    let dotTaps = 0;
    let lastDotTap = 0;
    let dotDrag = null;
    let dotMoved = false;
    let pressTimer = 0;
    let suppressClick = false;

    function abortDotMotion() {
        dotRunId++;
        if (activeBall) {
            for (const anim of activeBall.getAnimations()) anim.cancel();
            activeBall.remove();
            activeBall = null;
        }
        dot.classList.remove('dot-away');
        dotBusy = false;
        dotMode = '';
    }

    dot.tabIndex = 0;
    dot.setAttribute('role', 'button');
    function syncDotLabel() {
        const label = localize('轻点让绿点跳上名字，连点三次或拖动撞向工牌', 'Tap to bounce the dot, triple-tap or drag it into the badge');
        dot.title = label;
        dot.setAttribute('aria-label', label);
    }
    syncDotLabel();
    document.addEventListener('site-language', syncDotLabel);

    function bounceLetter(index, strong = false) {
        if (motionDisabled()) return;
        const target = letters[index];
        if (!target) return;
        const lift = strong ? -.18 : -.12;
        const tilt = (index % 2 ? 1 : -1) * (strong ? 5 : 3);
        target.animate([
            { transform: 'none' },
            { transform: 'translateY(' + lift + 'em) scale(.94,1.11) rotate(' + tilt + 'deg)', offset: .32 },
            { transform: 'translateY(.03em) scale(1.06,.93) rotate(' + (-tilt * .4) + 'deg)', offset: .68 },
            { transform: 'none' }
        ], { duration: strong ? 420 : 340, easing: 'cubic-bezier(.22,.82,.34,1)' });
        // 邻近字母轻微共振，保持手感的连贯性。
        for (const offset of [-1, 1]) {
            const neighbor = letters[index + offset];
            if (!neighbor) continue;
            neighbor.animate([
                { transform: 'none' },
                { transform: 'translateY(' + (lift * .36) + 'em)', offset: .38 },
                { transform: 'none' }
            ], { duration: 280, easing: 'ease-out' });
        }
        if (typeof playChime === 'function') {
            playChime(notes[index % notes.length], { gain: strong ? .06 : .036, duration: strong ? .26 : .19 });
        }
    }

    function squashLetter(index) {
        if (motionDisabled()) return;
        const target = letters[index];
        if (!target) return;
        target.animate([
            { transform: 'none' },
            { transform: 'translateY(.05em) scale(1.16,.82)', offset: .3 },
            { transform: 'translateY(-.04em) scale(.96,1.06)', offset: .68 },
            { transform: 'none' }
        ], { duration: 240, easing: 'ease-out' });
        if (typeof playChime === 'function') {
            playChime(notes[index % notes.length], { gain: .048, duration: .18 });
        }
    }

    function resetFlip() {
        for (const id of flipTimers) clearTimeout(id);
        flipTimers = [];
        letters.forEach((el, i) => {
            el.textContent = baseChars[i];
            el.classList.remove('is-alt');
        });
        flipping = false;
    }

    function triggerFlip() {
        if (flipping || dotBusy) return;
        if (motionDisabled()) {
            notify(localize('Crafter · Tinker · Player · Craster', 'Crafter · Tinker · Player · Craster'));
            return;
        }
        flipping = true;
        const stepDelay = 680;
        flipWords.forEach((word, step) => {
            const id = setTimeout(() => {
                const chars = [...word];
                chars.forEach((ch, i) => {
                    const el = letters[i];
                    if (!el || el.textContent === ch) return;
                    const t = setTimeout(() => {
                        el.animate([
                            { transform: 'perspective(360px) rotateX(0deg)' },
                            { transform: 'perspective(360px) rotateX(-86deg)', offset: .48 },
                            { transform: 'perspective(360px) rotateX(12deg)', offset: .82 },
                            { transform: 'none' }
                        ], { duration: 280, easing: 'ease-out' });
                        const swap = setTimeout(() => {
                            el.textContent = ch;
                            el.classList.toggle('is-alt', ch !== baseChars[i]);
                        }, 130);
                        flipTimers.push(swap);
                        if (typeof playChime === 'function') {
                            playChime(notes[i % notes.length] - 12, { gain: .028, duration: .11, type: 'sine' });
                        }
                    }, i * 32);
                    flipTimers.push(t);
                });
                if (step === flipWords.length - 1) {
                    const done = setTimeout(() => { flipping = false; flipTimers = []; }, letters.length * 32 + 320);
                    flipTimers.push(done);
                }
            }, step * stepDelay);
            flipTimers.push(id);
        });
    }

    function spawnDotBall(rect) {
        const ball = document.createElement('span');
        ball.className = 'dot-ball';
        ball.setAttribute('aria-hidden', 'true');
        ball.style.width = rect.width + 'px';
        ball.style.height = rect.height + 'px';
        ball.style.left = rect.left + 'px';
        ball.style.top = rect.top + 'px';
        document.body.append(ball);
        return ball;
    }

    // 绿点轻跳：从右向左逐一踩过 Craster 每个字母顶部，再弧线落回原位。
    async function hopAcrossLetters() {
        if (dotBusy || flipping) return;
        if (motionDisabled()) {
            notify(localize('开启完整动态后，绿点可以跳上字母并撞击工牌', 'Enable full motion to bounce the dot into the badge'));
            return;
        }
        const runId = ++dotRunId;
        dotBusy = true;
        dotMode = 'hop';
        const origin = dot.getBoundingClientRect();
        const ball = spawnDotBall(origin);
        activeBall = ball;
        dot.classList.add('dot-away');
        try {
            let x0 = origin.left, y0 = origin.top;
            const order = [6, 5, 4, 3, 2, 1, 0];
            for (const i of order) {
                if (runId !== dotRunId || motionDisabled() || document.hidden) break;
                const box = letters[i].getBoundingClientRect();
                const x1 = box.left + box.width * .5 - origin.width / 2;
                const y1 = box.top + box.height * .06 - origin.height * .72;
                const peak = Math.min(y0, y1) - Math.max(24, origin.height * 1.4);
                const frames = [];
                for (let s = 0; s <= 12; s++) {
                    const t = s / 12;
                    const x = x0 + (x1 - x0) * t;
                    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * peak + t * t * y1;
                    const stretch = s === 6 ? ' scale(.92,1.1)' : s === 12 ? ' scale(1.22,.76)' : '';
                    frames.push({ transform: 'translate3d(' + (x - origin.left) + 'px,' + (y - origin.top) + 'px,0)' + stretch });
                }
                await ball.animate(frames, { duration: 155, easing: 'linear', fill: 'forwards' }).finished;
                if (runId !== dotRunId) return;
                squashLetter(i);
                x0 = x1;
                y0 = y1;
            }
            if (runId !== dotRunId) return;
            // 跳过最后一个字母后，划一条轻盈大弧线落回原点。
            const backPeak = Math.min(y0, origin.top) - Math.max(42, origin.height * 2.2);
            const returnFrames = [];
            for (let s = 0; s <= 18; s++) {
                const t = s / 18;
                const x = x0 + (origin.left - x0) * t;
                const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * backPeak + t * t * origin.top;
                returnFrames.push({ transform: 'translate3d(' + (x - origin.left) + 'px,' + (y - origin.top) + 'px,0)' });
            }
            await ball.animate(returnFrames, { duration: 320, easing: 'ease-out', fill: 'forwards' }).finished;
            if (runId === dotRunId && typeof playChime === 'function') playChime(88, { gain: .048, duration: .22 });
        } catch {
            // 动画被中断时静默还原节点
        } finally {
            if (runId === dotRunId) {
                ball.remove();
                if (activeBall === ball) activeBall = null;
                dot.classList.remove('dot-away');
                dotBusy = false;
                dotMode = '';
            }
        }
    }

    // 绿点发射：三连点或拖拽松手后，抛物线撞向 3D 悬挂工牌并触发弹簧晃动与小猫追星联动。
    async function launchIntoBadge(offsetX = 0, offsetY = 0) {
        if (flipping) return;
        if (dotMode === 'launch') return;
        if (dotBusy) abortDotMotion();
        if (motionDisabled()) return;
        const target = badge && badge.style.opacity !== '0' ? badge.getBoundingClientRect() : null;
        if (!target || target.width < 20) return hopAcrossLetters();
        const runId = ++dotRunId;
        dotBusy = true;
        dotMode = 'launch';
        const origin = dot.getBoundingClientRect();
        const ball = spawnDotBall(origin);
        activeBall = ball;
        dot.classList.add('dot-away');
        try {
            const startX = origin.left + offsetX;
            const startY = origin.top + offsetY;
            const hitX = target.left + target.width * .42 - origin.width / 2;
            const hitY = target.top + target.height * .46 - origin.height / 2;
            const peakY = Math.min(startY, hitY) - Math.max(48, Math.abs(hitX - startX) * .16);
            const outFrames = [];
            for (let s = 0; s <= 20; s++) {
                const t = s / 20;
                const x = startX + (hitX - startX) * t;
                const y = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * peakY + t * t * hitY;
                outFrames.push({ transform: 'translate3d(' + (x - origin.left) + 'px,' + (y - origin.top) + 'px,0) scale(' + (1 + .12 * Math.sin(t * Math.PI)) + ')' });
            }
            await ball.animate(outFrames, { duration: 350, easing: 'cubic-bezier(.2,.72,.35,1)', fill: 'forwards' }).finished;
            if (runId !== dotRunId) return;

            // 命中瞬间：向 3D 工牌注入物理冲量、播撞击光环、并给已出场小猫丢出星星。
            const dirX = Math.sign(hitX - startX) || 1;
            badge.dispatchEvent(new CustomEvent('craster-badge-nudge', {
                detail: { dx: dirX * 1.15, dy: -.22, spin: dirX * 1.25 }
            }));
            document.dispatchEvent(new CustomEvent('craster-cat-star', {
                detail: { clientX: hitX + origin.width / 2, clientY: hitY + origin.height / 2 }
            }));
            if (typeof playChime === 'function') {
                playChime(79, { gain: .072, duration: .26 });
                playChime(86, { gain: .052, duration: .24, delay: .045 });
            }
            const ring = document.createElement('span');
            ring.className = 'dot-impact';
            ring.setAttribute('aria-hidden', 'true');
            ring.style.left = (hitX + origin.width / 2) + 'px';
            ring.style.top = (hitY + origin.height / 2) + 'px';
            document.body.append(ring);
            ring.animate([
                { transform: 'translate(-50%,-50%) scale(.3)', opacity: .95 },
                { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }
            ], { duration: 420, easing: 'ease-out' }).onfinish = () => ring.remove();

            // 反弹落回 Craster 末尾并做一次落点压扁回弹。
            const backPeakY = Math.min(hitY, origin.top) - 54;
            const backFrames = [];
            for (let s = 0; s <= 22; s++) {
                const t = s / 22;
                const x = hitX + (origin.left - hitX) * t;
                const y = (1 - t) * (1 - t) * hitY + 2 * (1 - t) * t * backPeakY + t * t * origin.top;
                backFrames.push({ transform: 'translate3d(' + (x - origin.left) + 'px,' + (y - origin.top) + 'px,0)' });
            }
            await ball.animate(backFrames, { duration: 420, easing: 'cubic-bezier(.22,.78,.34,1)', fill: 'forwards' }).finished;
            if (runId !== dotRunId) return;
            dot.animate([
                { transform: 'scale(1.3,.68)' },
                { transform: 'scale(.9,1.14)', offset: .52 },
                { transform: 'none' }
            ], { duration: 280, easing: 'ease-out' });
        } catch {
            // 动画中断时保证绿点可见
        } finally {
            if (runId === dotRunId) {
                ball.remove();
                if (activeBall === ball) activeBall = null;
                dot.classList.remove('dot-away');
                dotBusy = false;
                dotMode = '';
            }
        }
    }

    letters.forEach((el, index) => {
        el.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' || flipping) return;
            const now = performance.now();
            if (now - (lastHover.get(el) || 0) < 90) return;
            lastHover.set(el, now);
            bounceLetter(index, false);
        });
        el.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0) return;
            clearTimeout(pressTimer);
            pressTimer = setTimeout(() => {
                pressTimer = 0;
                suppressClick = true;
                triggerFlip();
            }, 480);
        });
        const cancelPress = () => { clearTimeout(pressTimer); pressTimer = 0; };
        el.addEventListener('pointerup', cancelPress);
        el.addEventListener('pointercancel', cancelPress);
        el.addEventListener('pointerleave', cancelPress);
        el.addEventListener('click', () => {
            if (suppressClick) { suppressClick = false; return; }
            bounceLetter(index, true);
        });
    });

    title.addEventListener('dblclick', event => {
        if (event.target === dot) return;
        triggerFlip();
    });

    dot.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || dotBusy) return;
        dotMoved = false;
        dotDrag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 };
        dot.setPointerCapture(event.pointerId);
    });
    dot.addEventListener('pointermove', event => {
        if (dotDrag?.id !== event.pointerId || motionDisabled()) return;
        const rawX = event.clientX - dotDrag.startX;
        const rawY = event.clientY - dotDrag.startY;
        if (!dotMoved && Math.hypot(rawX, rawY) < 10) return;
        dotMoved = true;
        dotDrag.dx = Math.max(-56, Math.min(68, rawX * .62));
        dotDrag.dy = Math.max(-48, Math.min(48, rawY * .62));
        dot.style.transform = 'translate3d(' + dotDrag.dx + 'px,' + dotDrag.dy + 'px,0) scale(1.12)';
    });
    function releaseDot(event) {
        if (dotDrag?.id !== event.pointerId) return;
        const { dx, dy } = dotDrag;
        const wasDragged = dotMoved;
        dotDrag = null;
        dot.style.removeProperty('transform');
        if (wasDragged) {
            suppressClick = true;
            launchIntoBadge(dx, dy);
        }
    }
    dot.addEventListener('pointerup', releaseDot);
    dot.addEventListener('lostpointercapture', releaseDot);
    dot.addEventListener('pointercancel', releaseDot);

    function activateDot() {
        if (dotMode === 'launch') return;
        const now = performance.now();
        dotTaps = now - lastDotTap < 760 ? dotTaps + 1 : 1;
        lastDotTap = now;
        if (dotTaps >= 3) {
            dotTaps = 0;
            launchIntoBadge(0, 0);
        } else if (!dotBusy) {
            hopAcrossLetters();
        }
    }
    dot.addEventListener('click', () => {
        if (suppressClick) { suppressClick = false; return; }
        activateDot();
    });
    dot.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        activateDot();
    });

    const onStillChange = () => { if (motionDisabled()) { resetFlip(); abortDotMotion(); } };
    reduced.addEventListener('change', onStillChange);
    new MutationObserver(onStillChange).observe(document.documentElement, { attributeFilter: ['data-still'] });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { resetFlip(); abortDotMotion(); } });
})();
