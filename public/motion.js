'use strict';

(() => {
    const root = document.documentElement;
    const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n));
    const { sin, cos, PI } = Math;

    passport.mount(badge);
    const radioDock = $('.dock');
    if (radioDock) passport.mount(radioDock);
    // 离屏的提示、呼吸灯和流星也会触发绘制。保留可见区域，停滚后只恢复仍在屏幕内的动画。
    const visibleAreas = new Set();
    let scrollTimer = 0;
    const decorations = new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
            if (isIntersecting) visibleAreas.add(target);
            else visibleAreas.delete(target);
            target.classList.toggle('motion-paused', !isIntersecting || !!scrollTimer);
        }
    });
    for (const area of $$('.header,.hero,.ticker,.radio-demo,.games-teaser')) decorations.observe(area);
    mountScenes();
    const lens = mountLens();
    const stage = $('.stage');
    const ribbon = $('.ribbon');
    const canvas = $('.waves');
    const ctx = canvas.getContext('2d');
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const particles = Array.from({length: 82}, () => ({
        x: Math.random(), y: Math.random(), phase: Math.random() * PI * 2,
        radius: .4 + Math.random() * 1.1
    }));
    const colors = {
        day: ['#8759d8', '#ad8de9', '#9775ed', '#8053d7'],
        sunset: ['#b672f9', '#e59dff', '#ff84c7', '#d7a8ff'],
        night: ['#585aff', '#8e81ff', '#a8d4ff', '#7874ff']
    };
    let width, height, mobile, cardWidth, strap, gradient, sparks;
    let frame = 0, last = 0, lastPaint = 0, time = 0, visible = true;
    // CSS 独立完成入场。弹簧只负责悬挂和手势，始终从静止位置开始。
    let drag = null, moved = false, angle = -9, speed = 0;
    let kick = 0, level = 0;
    let yaw = 0, rotationSpeed = 0;
    // 横向位移以工牌宽度为单位，纵向伸长以挂带长度为单位。
    let x = 0, vx = 0, stretch = 0, vy = 0;

    function measure() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        mobile = width <= 760;
        cardWidth = badge.offsetWidth;
        strap = ribbon.offsetHeight;
        if (ctx) {
            const ratio = Math.min(devicePixelRatio, 1.5, 2100 / width);
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            setPalette();
            if (motionDisabled()) paint();
        }
    }

    function setPalette() {
        const palette = colors[root.dataset.light];
        sparks = palette[2];
        gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, palette[0]);
        gradient.addColorStop(.44, palette[1]);
        gradient.addColorStop(.70, palette[2]);
        gradient.addColorStop(1, palette[3]);
    }

    // 由同一条空间曲线计算光丝和移动光点，指针和低音只改变曲线，避免两层错位。
    function wave(u, lane, group) {
        const phase = time * .84 + group * 2.2;
        const arch = sin((u - .33) * 5.2 + .65 * cos(phase * .58));
        const twist = cos(8 * u - phase * .68 + lane * 1.6);
        const heightShift = pointer.y * .085 + x * .09;
        if (mobile) {
            return .78 - u * .14 + .096 * sin(5.7 * u + phase * .6 + lane * .82)
                + .045 * lane * twist + .08 * group + heightShift * .45 + .12 * level * arch;
        }
        return .89 - .49 * u + .11 * group
            + (.115 + .06 * level) * sin(8 * u + phase * .71 + lane * .45 + pointer.x * .42)
            + lane * .135 * twist + (heightShift - .13 * arch) * u + .045 * cos(phase + u * 4);
    }

    function paint() {
        ctx.clearRect(0, 0, width, height);
        const day = root.dataset.light === 'day';
        const count = mobile ? 20 : 34;
        const steps = Math.round(width / 12);
        const power = (day ? .73 : 1) * (motionDisabled() ? 1 : Math.min(1, time * 1.6) * (1 + .75 * level + kick));
        ctx.strokeStyle = gradient;
        ctx.fillStyle = sparks;
        ctx.globalCompositeOperation = day ? 'source-over' : 'lighter';
        for (let group = 0; group < 2; group++) {
            for (let row = 0; row <= count; row++) {
                const lane = 2 * row / count - 1;
                const intensity = (1 - lane * lane) * (group ? .58 : 1);
                ctx.globalAlpha = Math.min(.7, (.07 + .25 * intensity) * power);
                ctx.lineWidth = row === count / 2 ? 1.55 : .72;
                ctx.beginPath();
                for (let i = 0; i <= steps; i++) {
                    const u = i / steps;
                    ctx.lineTo(u * width, wave(u, lane, group) * height);
                }
                ctx.stroke();
                if (row % 3) continue;
                const u = (time * (.12 + row * .001) + row * .618 + group * .41) % 1;
                const py = wave(u, lane, group) * height;
                ctx.globalAlpha = Math.min(1, power * (.4 + intensity));
                ctx.beginPath();
                ctx.arc(u * width, py, 1 + intensity * 1.4, 0, PI * 2);
                ctx.fill();
                ctx.globalAlpha *= .15;
                ctx.beginPath();
                ctx.arc(u * width, py, 4 + intensity * 3, 0, PI * 2);
                ctx.fill();
            }
        }
        for (const star of particles) {
            const alpha = .5 + .5 * sin(star.phase + time * 1.8);
            ctx.globalAlpha = Math.min(1, (.16 + .7 * alpha) * power);
            const px = (star.x * width + time * 5 * star.radius) % width + pointer.x * 20;
            const py = star.y * height + 17 * sin(star.phase + time * .8) + pointer.y * 17;
            ctx.fillRect(px, py, star.radius, star.radius);
            if (alpha > .83 && star.radius > 1.18) {
                const ray = (alpha - .83) * 34;
                ctx.fillRect(px - ray, py, 2 * ray, 1);
                ctx.fillRect(px, py - ray, 1, 2 * ray);
            }
        }
    }

    // 弹簧分步积分，限制单步时长。挂带绕顶端摆动，工牌绕自己的挂孔摆动。
    function advance(dt) {
        const pulling = drag && moved && !drag.peeking;
        const targetX = pulling ? drag.x : .042 * sin(time * 1.5) + pointer.x * .045;
        const targetY = pulling ? drag.y : .012 * sin(time * 2.5);
        const targetAngle = -8 - 20 * x + 3.8 * sin(2.1 * time) + 3 * pointer.x;
        // 放手时取距离最近的正面角度，拖过背面后继续转回，不会反向多绕一圈。
        const restYaw = -16 + 8 * pointer.x + 3.5 * sin(time * 1.17);
        const targetYaw = pulling ? drag.yaw : restYaw + 360 * Math.round((yaw - restYaw) / 360);
        const steps = Math.ceil(dt * 120);
        const h = dt / steps;
        for (let i = 0; i < steps; i++) {
            vx += ((targetX - x) * (pulling ? 800 : 95) - vx * (pulling ? 43 : 5.4)) * h;
            vy += ((targetY - stretch) * (pulling ? 800 : 134) - vy * (pulling ? 43 : 11)) * h;
            speed += ((targetAngle - angle) * 68 - 6.4 * speed - vx * 44) * h;
            rotationSpeed += ((targetYaw - yaw) * (pulling ? 1000 : 98) - rotationSpeed * (pulling ? 58 : 13)) * h;
            yaw += rotationSpeed * h;
            x += vx * h;
            stretch += vy * h;
            angle += speed * h;
        }
        const dx = x * cardWidth;
        const dy = stretch * strap - (dx * dx) / (2 * strap);
        // 长带下端连接短环上半部，摆动时连接点绕工牌的旋转中心一起移动。
        const rise = cardWidth * passport.ribbonRise;
        const roll = angle * PI / 180;
        const endX = dx + rise * sin(roll);
        const endY = dy - rise * cos(roll);
        const length = Math.max(1, strap + endY);
        ribbon.style.transform = 'translate(' + endX + 'px,' + endY + 'px) rotate(' + -Math.atan2(endX, length) +
            'rad) scaleY(' + Math.hypot(endX,length) / strap + ')';
        const pitch = clamp(3 - 6 * pointer.y + 3 * vy, 15);
        badge.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) rotate(' + angle + 'deg)';
        passport.turn(badge, yaw, pitch);
        stage.style.setProperty('--shadow-x', dx - (angle + 9) * 2.6 + 'px');
        stage.style.setProperty('--shadow-scale', 1 + .5 * clamp(stretch,.5));
    }

    function animate(now) {
        const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
        last = now;
        time += dt;
        const follow = 1 - Math.exp(-10 * dt);
        pointer.x += (pointer.tx - pointer.x) * follow;
        pointer.y += (pointer.ty - pointer.y) * follow;
        level += (bassLevel() - level) * follow;
        kick *= Math.exp(-dt * 3);
        // 滚动转场已接管画面时，原工牌仍在首屏画布内，只绘制可见的光带。
        if (badge.style.opacity !== '0') advance(dt);
        // 大面积背景以 30 帧绘制，独立保留工牌拖拽的屏幕刷新率。
        if (ctx && now - lastPaint >= 32) {
            paint();
            lastPaint = now;
        }
        frame = requestAnimationFrame(animate);
    }

    function sync() {
        if (scrollTimer || motionDisabled() || !visible || document.hidden || $('dialog[open]')) {
            cancelAnimationFrame(frame);
            last = frame = 0;
            if (motionDisabled()) {
                badge.style.removeProperty('transform');
                stage.style.removeProperty('--shadow-x');
                stage.style.removeProperty('--shadow-scale');
                x = vx = vy = stretch = speed = 0;
                angle = -9;
                cancelGesture();
                yaw = -16;
                rotationSpeed = 0;
                passport.turn(badge, yaw, 3);
            }
        } else if (!frame) {
            frame = requestAnimationFrame(animate);
        }
    }

    measure();
    new ResizeObserver(measure).observe(stage);
    new ResizeObserver(measure).observe(canvas);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
    }).observe(canvas);
    new MutationObserver(() => {
        if (ctx) {
            setPalette();
            if (motionDisabled()) paint();
        }
        sync();
    }).observe(root, {attributes:true, attributeFilter:['data-light','data-still']});
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    const dialogObserver = new MutationObserver(sync);
    for (const dialog of $$('dialog')) dialogObserver.observe(dialog, {attributeFilter:['open']});
    sync();

    document.addEventListener('pointermove', event => {
        if (!visible || motionDisabled()) return;
        pointer.tx = clamp(2 * event.clientX / innerWidth - 1, 1);
        pointer.ty = clamp(2 * event.clientY / innerHeight - 1, 1);
    }, {passive:true});
    document.documentElement.addEventListener('pointerleave', () => {
        pointer.tx = pointer.ty = 0;
    });

    // 短按选图，先移动则旋转，停留 420 ms 后切换到透视。三种手势共用一次指针捕获。
    badge.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        passport.loadBack(badge);
        moved = false;
        badge.setPointerCapture(event.pointerId);
        drag = { id:event.pointerId, startX:event.clientX, startY:event.clientY, x0:x, y0:stretch, yaw0:yaw };
        drag.timer = setTimeout(() => {
            drag.peeking = moved = true;
            drag.point = {x:drag.startX, y:drag.startY};
            lens.show(drag.point);
        }, 420);
    });
    // 浏览器会在手势开始时确定能否滚动。只在已进入透视的单指拖动中接管默认行为，
    // 直接从工牌起手的上下滑动仍交给页面，双指缩放也保持可用。
    badge.addEventListener('touchmove', event => {
        if (drag?.peeking && event.touches.length === 1 && event.cancelable) event.preventDefault();
    }, {passive:false});
    badge.addEventListener('pointermove', event => {
        if (event.pointerId !== drag?.id) return;
        if (drag.peeking) {
            drag.point.x = event.clientX;
            drag.point.y = event.clientY;
            return;
        }
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (!moved && Math.hypot(dx, dy) < 7) return;
        clearTimeout(drag.timer);
        moved = true;
        if (motionDisabled()) return;
        drag.x = clamp(drag.x0 + dx * .36 / cardWidth, mobile ? .18 : .28);
        drag.yaw = drag.yaw0 + 270 * dx / cardWidth;
        drag.y = clamp(drag.y0 + dy / strap, .24);
    });
    function cancelGesture() {
        clearTimeout(drag?.timer);
        lens.close();
        drag = null;
    }
    function release(event) {
        if (event.pointerId !== drag?.id) return;
        if (moved && !drag.peeking) kick = .9;
        cancelGesture();
    }
    badge.addEventListener('contextmenu', event => { if (drag) event.preventDefault(); });
    window.addEventListener('scroll', () => {
        if (drag || badge.classList.contains('peeking')) cancelGesture();
        // 滑动时保留上一帧光带与波纹，把绘制时间留给跟手转场。停下后从原相位继续。
        if (!mobile && badge.style.opacity !== '0') return;
        if (!scrollTimer) {
            if (!frame && !visibleAreas.size) return;
            for (const area of visibleAreas) area.classList.add('motion-paused');
            cancelAnimationFrame(frame);
            last = frame = 0;
        }
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            scrollTimer = 0;
            for (const area of visibleAreas) area.classList.remove('motion-paused');
            sync();
        }, 90);
    }, {passive:true});
    window.addEventListener('blur', cancelGesture);
    document.addEventListener('visibilitychange', cancelGesture);
    badge.addEventListener('pointerup', release);
    badge.addEventListener('lostpointercapture', release);
    badge.addEventListener('pointercancel', release);
    const openPicker = mountScreenPicker();
    badge.addEventListener('click', event => {
        // 拖动和长按结束时也可能合成 click，保留键盘和辅助技术的点击。
        if (moved && event.detail) return;
        openPicker();
    });
    // 允许首页标题绿点彩蛋给悬挂工牌施加真实弹簧撞击动量。
    badge.addEventListener('craster-badge-nudge', event => {
        if (motionDisabled() || drag) return;
        const { dx = 1, dy = -.22, spin = 1.2 } = event.detail || {};
        vx += clamp(dx, 1.6) * 1.5;
        vy += clamp(dy, 1) * .42;
        speed += clamp(dx, 1.6) * 30;
        rotationSpeed += clamp(spin, 2) * 340;
        kick = Math.min(1.4, kick + .9);
        if (!frame && visible) sync();
    });
})();

// 六张图各自保留一个投影面。固定的左、中、右热区不会跟着翻转中的图片移动。
function mountScreenPicker() {
    const dialog = $('#screen-picker');
    const stage = $('.projection-stage');
    const viewer = $('.screen-viewer');
    const deck = $('.projection-cards');
    const caption = $('.screen-caption');
    const tip = $('.screen-tip');
    const center = $('.screen-viewer .apply');
    const album = badge.querySelector('.photo');
    const images = [...badge.querySelectorAll('.display img')];
    const screenKey = 'craster.screen';
    const choices = images.map(image => ({id:image.dataset.file, image}));
    let selected;
    let pending;
    let index;
    const cards = images.map(() => {
        const card = document.createElement('span');
        const step = document.createElement('i');
        card.className = 'prism';
        deck.append(card);
        $('.screen-steps').append(step);
        return {card, step};
    });

    function request(image) {
        const path = localize(image.dataset.file, image.dataset.enSrc || image.dataset.file);
        if (image.getAttribute('src') === path) return;
        image.src = path;
        if (album.contains(image)) passport.reveal(image);
    }
    function currentScreen() {
        return selected || album.querySelector('.' + document.documentElement.dataset.light);
    }
    // 打开时只定位。翻页时记录想选的图，即使先收起，也只让最后一张成功解码的目标生效。
    function updateScreen() {
        const image = images[index];
        const state = cards[index].card.dataset.state;
        if (state === 'ready' && pending === image) select(image);
        if (state === 'failed') {
            pending = null;
            caption.textContent = localize('图片加载失败', 'Image unavailable');
            tip.textContent = localize('轻点中间重试', 'Tap the center to retry');
            center.setAttribute('aria-label', localize('重新加载', 'Retry'));
            return;
        }
        caption.textContent = state === 'loading' ? localize('正在加载…', 'Loading…') :
            (index + 1) + ' / ' + images.length + '　' + image.alt;
        if (pending) tip.textContent = localize('加载后自动选用', 'Selecting when ready');
        else if (selected) tip.textContent = localize('已选用 · 左右滑动切换', 'Selected · Swipe to change');
        else tip.textContent = localize('随页面光线 · 切换即选用', 'Follows lighting · Swipe to select');
        center.setAttribute('aria-label', selected === image ? localize('收起选图', 'Close gallery') : localize('使用这张并收起', 'Use and close'));
    }

    // 投影和实机画面都解码完成才允许选用。重试或切换语言后丢弃旧请求。
    async function load(i) {
        const {card} = cards[i];
        const image = images[i];
        request(image);
        if (image.complete && !image.naturalWidth) image.src = image.getAttribute('src');
        const copy = image.cloneNode();
        copy.hidden = false;
        card.dataset.state = 'loading';
        card.replaceChildren(copy);
        try {
            await Promise.all([image.decode(), copy.decode()]);
            if (card.firstChild !== copy) return;
            card.dataset.state = 'ready';
        } catch (error) {
            if (card.firstChild !== copy) return;
            card.dataset.state = 'failed';
            console.warn('工牌画面加载失败', image.src, error);
        }
        if (i === index) updateScreen();
    }

    let captionMotion;
    function show(next, switching = true) {
        if (dialog.classList.contains('closing')) return;
        const count = cards.length;
        const direction = index === undefined ? 0 : Math.sign(next-index);
        index = (next + count) % count;
        pending = switching ? images[index] : null;
        cards.forEach(({card, step}, i) => {
            const offset = (i - index + count) % count;
            const slot = offset > count / 2 ? offset - count : offset;
            card.dataset.slot = slot;
            step.classList.toggle('current', i === index);
            if (Math.abs(slot) > 1) return;
            if (!card.firstChild || card.firstChild.src !== images[i].src ||
                (card.dataset.state === 'failed' && !dialog.classList.contains('spread'))) load(i);
        });
        updateScreen();
        captionMotion?.cancel();
        if (direction && dialog.classList.contains('spread') && !motionDisabled()) {
            captionMotion = caption.animate([{opacity:.42, transform:'translateX('+14*direction+'px)'}, {opacity:1,transform:'none'}],
                {duration:230,easing:'ease-out'});
        }
    }

    function display(image) {
        pending = null;
        selected = image;
        request(currentScreen());
        album.hidden = !!image && !album.contains(image);
        album.classList.toggle('fixed', album.contains(image));
        for (const item of images) {
            if (album.contains(item)) item.classList.toggle('chosen', item === image);
            else item.hidden = item !== image;
        }
    }
    function select(image) {
        display(image);
        saveChoice(screenKey, image?.dataset.file);
    }
    async function choose(image) {
        if (!dialog.open || dialog.classList.contains('closing')) return;
        if (image !== selected || pending) select(image);
        await closeDialog(dialog);
        // 投影收回后，只在工牌屏幕内确认选择，保持旋转和滚动所用的测量值不变。
        if (!motionDisabled()) currentScreen().animate(
            [{transform:'scale(1.1)',filter:'brightness(1.35)'}, {transform:'none',filter:'none'}],
            {duration:340,easing:'ease-out'});
    }
    const restore = () => display(savedChoice(screenKey, choices)?.image);
    restore();
    window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    $('.reset').addEventListener('click', () => display(null));
    // 网络异常时仍展示当前时段插图，下次访问继续尝试已保存的画面。
    for (const image of images) {
        image.addEventListener('error', () => {
            image.removeAttribute('src');
            if (selected === image) display(null);
        });
    }
    document.addEventListener('site-language', () => {
        for (const image of images) if (image.hasAttribute('src')) request(image);
    });
    new MutationObserver(() => request(currentScreen())).observe(document.documentElement, {attributeFilter:['data-light']});

    // 只有预览时间或打开选图时才需要其余画面，避免与首屏争抢带宽。
    const preloadAlbum = () => album.querySelectorAll('img').forEach(request);
    $('.scrub').addEventListener('pointerdown', preloadAlbum);
    $('.scrub').addEventListener('keydown', preloadAlbum);
    function apply() {
        const state = cards[index].card.dataset.state;
        if (state === 'ready') choose(images[index]);
        else if (state === 'failed') {
            pending = images[index];
            load(index);
            updateScreen();
        }
    }

    $('.projection .follow').addEventListener('click', () => choose(null));
    dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            show(index + (event.key === 'ArrowLeft' ? -1 : 1));
        }
    });
    function activate(target) {
        const button = target.closest('button');
        if (button?.classList.contains('previous')) show(index - 1);
        else if (button?.classList.contains('next')) show(index + 1);
        else if (button?.classList.contains('apply')) apply();
    }
    // 滑动后浏览器可能吞掉下一次触摸的 click。在同一个 pointerup 中区分轻点和翻页。
    let start;
    viewer.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        start = {x:event.clientX, y:event.clientY, id:event.pointerId};
        (event.target.closest('button') || viewer).setPointerCapture(event.pointerId);
    });
    viewer.addEventListener('pointermove', event => {
        if (event.pointerId !== start?.id || motionDisabled()) return;
        const dx = Math.max(-90, Math.min(90, event.clientX - start.x));
        deck.style.transform = 'translateX(' + dx * .45 + 'px) rotate(' + dx * .035 + 'deg)';
    });
    viewer.addEventListener('pointerup', event => {
        if (event.pointerId !== start?.id) return;
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
        else if (Math.hypot(dx,dy) < 12) activate(event.target);
    });
    viewer.addEventListener('lostpointercapture', event => {
        if (start?.id !== event.pointerId) return;
        start = null;
        deck.style.removeProperty('transform');
    });
    viewer.addEventListener('click', event => {
        if (event.detail === 0) activate(event.target);
    });
    dialog.addEventListener('close', () => {
        dialog.classList.remove('spread');
        deck.style.removeProperty('transform');
    });

    return () => {
        const screen = badge.querySelector('.display').getBoundingClientRect();
        const x = screen.left + screen.width / 2, y = screen.top + screen.height / 2;
        stage.style.setProperty('--x', x + 'px');
        stage.style.setProperty('--y', y + 'px');
        dialog.showModal();
        show(images.indexOf(pending || currentScreen()), !!pending);
        // 对齐真实屏幕与夹在安全区域内的投影中心，只在展开前测量一次。
        stage.style.setProperty('--fold-scale', screen.width / stage.offsetWidth);
        dialog.classList.add('spread');
    };
}

/** 滚动只提供位移。通过相邻两幕的可见位置计算转场，键盘、触摸和反向滚动共用同一进度。 */
function mountScenes() {
    const scenes = [...document.querySelectorAll('.scene')];
    const dock = document.querySelector('.dock');
    const first = scenes[0];
    const heroStage = document.querySelector('.stage');
    const hanger = document.querySelector('.hanger');
    const heading = document.querySelector('#projects');
    const ticker = document.querySelector('.ticker');
    if (!first) return;
    const canFly = first.contains(dock);
    const flight = dock?.cloneNode(true);
    if (flight) {
        flight.className = 'flight';
        // 克隆的工牌有独立的图片加载事件，弱网下原件此时也可能还在下载。
        showWhenLoaded(flight.querySelector('.shell'));
        flight.style.width = passport.width + 'px';
        passport.resize(flight, passport.width);
    }
    const separate = canFly ? passport.prepareLayers(flight) : null;
    const portal = createTelevisionTransition(scenes);
    const contents = scenes.map(el => ({
        card:el.firstElementChild, copy:el.querySelector('.copy'),
        tv:el.querySelector('.tv-art .cover'), vista:el.querySelector('.games-teaser .cover img')
    }));
    let requested = false;
    let active = false;
    let showingRadio = null;
    let distance = 0;
    let path;
    let mobileFade = 0;
    const limit = t => Math.max(0, Math.min(1,t));
    const soften = t => t*t*(3-2*t);

    function resetFlight() {
        flight?.remove();
        if (dock) dock.style.removeProperty('opacity');
        badge.style.removeProperty('opacity');
        heroStage.style.removeProperty('opacity');
        heading.style.removeProperty('opacity');
        ticker.style.removeProperty('opacity');
        ticker.style.removeProperty('visibility');
        showingRadio = null;
        mobileFade = 0;
    }

    // 从布局坐标测量两端挂孔。作品在滚动时有透视和吸顶，不能拿变换后的矩形当作落点。
    function measurePath() {
        const firstTop = heading.getBoundingClientRect().bottom + scrollY +
            parseFloat(getComputedStyle(heading).marginBottom);
        const source = heroStage.getBoundingClientRect();
        const target = dock.parentElement;
        const card = first.firstElementChild;
        // 浏览器按 scroll-padding 定位「造物间」，工牌在同一位置结束转场。
        distance = document.querySelector('#workshop').getBoundingClientRect().top + scrollY -
            parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        const start = distance * .13;
        const mobile = innerWidth <= 760;
        const pinTop = Math.min(sceneTop(first), innerHeight - card.offsetHeight);
        const pinStart = firstTop - pinTop;
        path = {
            mobile, start, landingTop:firstTop - distance, pinTop,
            // 电台整幕一起平移，透视中心随卡片移动，退场时顶部不会被透视缩放带偏。
            pinned:pinOnScroll(first, pinStart, mobile ? pinStart + card.offsetHeight : pinStart),
            startWidth:hanger.offsetWidth, endWidth:dock.offsetWidth,
            startX:source.left + hanger.offsetLeft + hanger.offsetWidth / 2,
            startY:source.top + scrollY - start + hanger.offsetTop + hanger.offsetHeight * .07,
            endX:first.offsetLeft + card.clientLeft + target.offsetLeft + dock.offsetLeft + dock.offsetWidth / 2,
            endY:firstTop - distance + card.clientTop + target.offsetTop + dock.offsetTop + dock.offsetHeight * .07
        };
    }

    function travel(width, height, scroll) {
        if (!canFly) return;
        const {mobile, start, startWidth, endWidth, startX, startY, endX, endY} = path;
        const t = limit((scroll - start) / (distance - start));
        // WebKit 可能把带小数的锚点向下取整，最后一像素直接交给电台里的工牌。
        if (t <= .003 || scroll >= distance - 1) {
            if (flight.isConnected) resetFlight();
            return;
        }
        const s = soften(t);
        const curve = Math.sin(t * Math.PI);
        const travelWidth = (startWidth + (endWidth - startWidth) * s) *
            (mobile ? 1 - curve * .38 : 1);
        const split = getAssemblyPose(t);
        // 手机上文案与工牌在同一列，等工牌离开文字区域再显示文案。
        mobileFade = mobile ? fraction(t, .45, .6) * (1 - fraction(t, .87, 1)) : 0;
        heading.style.opacity = 1 - mobileFade;
        const crossing = mobile ? fraction(t, .02, .18) * (1 - fraction(t, .50, .65)) : 0;
        ticker.style.opacity = 1 - crossing;
        ticker.style.visibility = crossing === 1 ? 'hidden' : '';
        // 窄屏需要把拆解视图移到画面中央，重新合拢后再落向电台。
        const focus = mobile ? split.open : split.open * .65;
        const modelWidth = mobile ? Math.min(width * .475, height * .36) :
            Math.min(width * .225, height * .4, 365);
        const size = travelWidth + (modelWidth - travelWidth) * focus;
        const center = startX + (endX - startX) * s;
        // 旋转中心在挂孔，机身下端还会向右摆动，窄屏要给右下角留出空间。
        const arc = mobile ? Math.min(width * .21, width - center - size * .92) : -size * .31;
        const mid = center + curve * arc;
        const top = startY + (endY - startY) * s - size * .07 * 931 / passport.width - curve * size * .18;
        const x = mid + ((mobile ? .46 : .68) * width - mid) * focus - size / 2;
        const y = top + ((mobile ? .38 : .22) * height - top) * focus;
        const radioSide = t >= .325;
        if (showingRadio !== radioSide) {
            const sourceScreen = radioSide ? dock : badge;
            flight.querySelector('.display').replaceWith(sourceScreen.querySelector('.display').cloneNode(true));
            showingRadio = radioSide;
        }
        if (!flight.isConnected) {
            passport.loadBack(flight);
            document.body.append(flight);
            badge.style.opacity = '0';
            dock.style.opacity = '0';
        }
        separate(split.open);
        // 外层只移动和缩放，内层保持原始尺寸，绕挂孔旋转。
        const angle = -8 + 21*s - curve*14 - split.open*2;
        // 用文档坐标移动工牌，避免把 605 × 931 的模型注册为覆盖视口的固定层。
        flight.style.transform = 'translate3d(' + x + 'px,' + (scroll + y) + 'px,0) scale(' + size / passport.width +
            ') translate(50%,7%) rotateZ(' + angle + 'deg) translate(-50%,-7%)';
        passport.turn(flight, split.yaw, 3 - 7 * s + curve * 6 + 8 * split.open);
        heroStage.style.opacity = 1 - limit(t * 4);
    }

    function draw() {
        requested = false;
        if (!active) return;
        const height = innerHeight;
        const tops = scenes.map(el => el.getBoundingClientRect().top / height);
        travel(innerWidth, height, scrollY);
        const throughScreen = portal?.draw(tops, height);
        contents.forEach((scene, i) => {
            if (throughScreen && (i === portal.index || i === portal.index + 1)) {
                scene.pose = null;
                return;
            }
            const {card, copy, tv, vista, pose} = scene;
            // 跳到作品锚点时标题仍在首张卡片上方，此时正文也应完全显示。
            const rest = i === 0 && path ? (path.landingTop + 1) / height : .12;
            const entering = soften(limit((tops[i] - rest) / (.98 - rest)));
            const leaving = soften(limit(1 - (tops[i+1] ?? 2)));
            const opacity = 1 - soften(limit(leaving * 1.12));
            // 卡片吸顶后即使已被下一幕完全盖住，面板仍会与视口相交。
            if (radioOn && i === 0 && canFly && !opacity) setRadio(false);
            // 电台底部进入视口后再停住。工具栏收起时按可用高度计算，避免跨越高度断点突跳。
            const hold = i === 0 && path?.mobile && !path.pinned && opacity ? Math.max(0, path.pinTop - tops[i] * height) : 0;
            // 进出场范围外的卡片维持原样。穿屏和静态模式会另外写入样式，退出后重新计算。
            const fade = i === 0 ? mobileFade : 0;
            if (pose && pose.entering === entering && pose.leaving === leaving && pose.hold === hold && pose.fade === fade) return;
            scene.pose = {entering, leaving, hold, fade};
            card.style.transform = 'translate3d(0,' + hold + 'px,' + (-270*leaving) + 'px) rotateX(' +
                (entering * -7 + leaving * 11) + 'deg) scale(' + (1 - .08*entering) + ')';
            card.style.opacity = opacity * (1 - .86 * fade);
            copy.style.transform = 'translate3d(0,' + (entering*95 - leaving*50) + 'px,0)';
            copy.style.opacity = (1 - entering) * (1 - fade);
            if (tv) {
                tv.style.transform = 'rotateY(' + (-11 - 60 * entering + 18 * leaving) +
                    'deg) rotateX(' + (3 + 12 * entering) + 'deg) translateX(' + 28 * entering + '%)';
                tv.style.setProperty('--gloss', (-100 + 200 * entering) + '%');
            }
            if (vista) {
                vista.style.transformOrigin = '74% 46%';
                vista.style.transform = 'scale(' + (1 + .6*entering) + ')';
            }
        });
    }
    function schedule() {
        if (requested || !active) return;
        requested = true;
        requestAnimationFrame(draw);
    }
    function update() {
        active = !motionDisabled();
        document.documentElement.classList.toggle('rolling', active);
        portal?.measure(active);
        if (!active) {
            resetFlight();
            first.classList.remove('scroll-pin');
            for (const scene of contents) scene.pose = null;
            for (const el of document.querySelectorAll('.scene .project, .scene .copy, .scene .tv-art .cover, .scene .games-teaser .cover img')) {
                for (const prop of ['transform','opacity','--gloss']) el.style.removeProperty(prop);
            }
            return;
        }
        if (canFly) measurePath();
        schedule();
    }
    window.addEventListener('scroll',schedule,{passive:true});
    document.addEventListener('site-language', () => {
        resetFlight();
        update();
    });
    window.addEventListener('resize',update);
    reduced.addEventListener('change',update);
    new MutationObserver(update).observe(document.documentElement, {attributes:true,attributeFilter:['data-still']});
    update();
}
