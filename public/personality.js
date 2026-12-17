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
