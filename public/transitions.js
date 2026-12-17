'use strict';

// 进度只取决于自然滚动位置，向上滚动时严格沿原轨迹返回。
function fraction(value, start, end) {
    const n = Math.min(1, Math.max(0, (value - start) / (end - start)));
    return n * n * (3 - 2 * n);
}

function getAssemblyPose(t) {
    // 翻到背面换页，转回约 55 度时分离零件。合拢后再朝向观察者。
    const open = fraction(t, .50, .665) * (1 - fraction(t, .735, .91));
    const yaw = -16 + 196 * fraction(t, 0, .325) +
        124 * fraction(t, .325, .55) + 74 * fraction(t, .84, 1);
    return {open, yaw};
}

// 穿屏终点和遥控器跳转共用目标位置。小屏按自然滚动布局留出上边距。
function sceneTop(scene) {
    const style = getComputedStyle(scene);
    return parseFloat(style.top) || parseFloat(style.scrollMarginTop) || 0;
}

// 首尾位置以文档坐标计算。手机端由浏览器把位移绑定到根滚动条，卡片内部仍能独立翻转。
function pinOnScroll(card, start, end, incoming = false) {
    const enabled = end > start && CSS.supports('animation-timeline: scroll(root)') &&
        CSS.supports('animation-range: 1px 2px');
    card.classList.toggle('scroll-pin', enabled);
    if (!enabled) return false;
    card.style.setProperty('--pin-start', start + 'px');
    card.style.setProperty('--pin-end', end + 'px');
    card.style.setProperty('--pin-from', (incoming ? start-end : 0) + 'px');
    card.style.setProperty('--pin-to', (incoming ? 0 : end-start) + 'px');
    return true;
}

// 横图从电视内的完整画面推近到竖屏构图。按可见窗口等比缩放，右侧两人始终在同一焦点附近。
function frameRooftop({w, nextH, imageWidth, imageHeight, focus}, [top, right, bottom, left]) {
    const width = w - left - right;
    const height = nextH - top - bottom;
    return {
        x:left * (1-focus) - right * focus,
        y:Math.max(0, top-1),
        scale:Math.min(1, Math.max((width+2)/imageWidth, (height+2)/imageHeight))
    };
}

function createTelevisionTransition(scenes) {
    const index = scenes.findIndex(scene => scene.firstElementChild.id === 'xtv');
    const next = scenes[index + 1];
    // 目录允许改变精选顺序。只有连续展示电视和游戏厅时，才把它们作为同一段转场。
    if (index < 0 || next?.firstElementChild.id !== 'games') return null;
    const stage = scenes[index];
    const tv = stage.firstElementChild;
    const games = next.firstElementChild;
    const screen = tv.querySelector('.tv-art .cover');
    const sky = games.querySelector('.cover img');
    if (!screen || !sky) return null;
    const frame = screen.parentElement;
    const tvCopy = tv.querySelector('.copy');
    const gameCopy = games.querySelector('.copy');
    let geometry;
    let showing = false;

    function clear() {
        if (!showing) return;
        showing = false;
        games.classList.remove('through-screen');
        games.style.removeProperty('clip-path');
        games.style.removeProperty('--text-shade');
        games.style.removeProperty('pointer-events');
        frame.style.removeProperty('--remote');
        frame.inert = false;
        screen.style.removeProperty('--scan');
        screen.style.removeProperty('will-change');
        screen.style.removeProperty('opacity');
        screen.style.removeProperty('visibility');
        sky.style.removeProperty('transform-origin');
    }

    // 读未变换的布局尺寸，避开上一次缩放和透视对坐标的影响。
    function measure(active) {
        stage.classList.toggle('tv-stage', active);
        if (!active) {
            clear();
            tv.classList.remove('scroll-pin');
            games.classList.remove('scroll-pin');
            stage.style.removeProperty('top');
            geometry = null;
            return;
        }
        const w = tv.offsetWidth, h = tv.offsetHeight;
        const sw = screen.offsetWidth, sh = screen.offsetHeight;
        const mobile = innerWidth <= 760;
        // 手机地址栏伸缩会改变 innerHeight。起止位置共用 CSS 中稳定的 7svh。
        const end = sceneTop(next);
        const top = mobile ? end : Math.min(innerHeight * .07, innerHeight * .97 - h);
        // 移动浏览器收放工具栏也会触发 resize，保留当前裁剪直到下一帧按新尺寸重绘。
        stage.style.top = mobile ? '' : top + 'px';
        const start = top + h + parseFloat(getComputedStyle(stage).marginBottom);
        const finish = mobile ? next.getBoundingClientRect().top + scrollY - end : 0;
        const begin = mobile ? finish - (start-end) : 0;
        const pinned = pinOnScroll(tv, begin, finish);
        pinOnScroll(games, begin, finish, true);
        geometry = {
            top, h, w, sw, sh, nextH:games.offsetHeight, mobile, pinned, start, end,
            imageWidth:sky.offsetWidth, imageHeight:sky.offsetHeight,
            focus:mobile ? parseFloat(getComputedStyle(sky).getPropertyValue('--focus-x')) / 100 : .5,
            x:tv.clientLeft + frame.offsetLeft + screen.offsetLeft + sw / 2,
            y:tv.clientTop + frame.offsetTop + screen.offsetTop + sh / 2,
            border:screen.clientLeft
        };
    }

    function draw(tops, height) {
        if (!geometry) return;
        const nextY = tops[index + 1] * height;
        const {start, end, top, x, y, w, h, nextH, sw, sh, border, mobile, pinned} = geometry;
        const p = (start - nextY) / (start - end);
        // 吸顶位置可能包含不足一像素的布局舍入误差。
        if (nextY >= start - 1 || nextY <= end + 1) return clear();

        // 先转正电视，让天台出现在屏幕以内。随后让屏框与游戏厅共用一组边界。
        // 只在穿屏期间保留电视画面的合成层，避免放大时按每一帧的尺寸重新栅格化。
        if (!showing) {
            screen.style.willChange = 'transform';
            games.classList.add('through-screen');
            showing = true;
        }
        if (frame.inert !== (p > .16)) frame.inert = p > .16;
        frame.style.setProperty('--remote', 1 - fraction(p, .01, .19));
        const level = fraction(p, 0, .28);
        const center = fraction(p, .08, .68);
        const zoom = fraction(p, .24, .91);
        const reveal = fraction(p, .24, .43);
        const maxScale = Math.max(w / (sw - 2 * border), nextH / (sh - 2 * border)) * 1.055;
        const scale = Math.pow(maxScale, zoom);
        const dx = (w / 2 - x) * center;
        const dy = (h / 2 - y) * center;
        const anchorY = top + (end - top) * center;

        tv.style.transform = pinned ? 'none' : 'translateY(' + (anchorY - tops[index] * height) + 'px)';
        tv.style.opacity = 1 - fraction(p, .89, .99);
        tvCopy.style.opacity = 1 - fraction(p, .04, .37);
        tvCopy.style.transform = 'translateX(' + (-120 * center) + 'px)';
        // 画面盖住电视后只扩大天台的可见范围。避免连同菜单、投影和壁纸一起放大到数倍屏宽。
        const covered = p >= .48;
        screen.style.visibility = covered ? 'hidden' : '';
        screen.style.opacity = 1 - fraction(p, .42, .48);
        if (!covered) {
            screen.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotateY(' +
                (-11 * (1 - level)) + 'deg) rotateX(' + (3 * (1 - level)) + 'deg) scale(' + scale + ')';
            screen.style.setProperty('--gloss', (-100 + level * 200) + '%');
            screen.style.setProperty('--scan', 4 * reveal * (1 - reveal));
        }

        // 穿屏前半段只有电视在转动。反向退出时也先隐藏天台，保留已加载的图片。
        games.style.opacity = reveal;
        if (!reveal) {
            games.style.pointerEvents = 'none';
            return true;
        }
        const text = fraction(p, .76, 1);
        const halfW = (sw / 2 - border) * scale;
        const halfH = (sh / 2 - border) * scale;
        const cx = x + dx;
        // 短屏上两张卡片高度不同。覆盖屏框后逐渐对齐顶边，避免落到游戏厅时突跳。
        const align = (h - nextH) / 2 * (1 - fraction(p, .48, .91));
        const cy = y + dy - align;
        const inset = [cy - halfH, w - cx - halfW, nextH - cy - halfH, cx - halfW]
            .map(n => Math.max(0, n));
        games.style.pointerEvents = text < .3 ? 'none' : 'auto';
        const shift = pinned ? 0 : anchorY - nextY;
        games.style.transform = 'translateY(' + (shift + align) + 'px)';
        games.style.clipPath = 'inset(' + inset.join('px ') + 'px round ' + 5 * (1 - zoom) + 'px)';
        games.style.setProperty('--text-shade', mobile ? fraction(p,.48,.7) : fraction(p,.55,.97));
        if (mobile) {
            const view = frameRooftop(geometry, inset);
            sky.style.transformOrigin = 'var(--focus-x) 0';
            // WebKit 在裁剪窗口里单独合成整幅横图的开销很高，这里只需要二维变换。
            sky.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')';
        } else {
            const viewScale = Math.min(1, Math.max(halfW * 2 / w, halfH * 2 / nextH));
            const size = viewScale + (1 - viewScale) * zoom;
            sky.style.transformOrigin = '50% 50%';
            sky.style.transform = 'translate(' + ((cx-w/2)*(1-zoom)) + 'px,' + ((cy-nextH/2)*(1-zoom)) + 'px) scale(' + size + ')';
        }
        gameCopy.style.opacity = text;
        gameCopy.style.transform = 'translateY(' + ((1 - text) * 48) + 'px)';
        return true;
    }

    return {index, measure, draw};
}
