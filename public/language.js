'use strict';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const motionDisabled = () => reduced.matches || appearance.still;

function localize(zh, en) {
    return document.documentElement.lang === 'en' ? en : zh;
}

(() => {
    const key = 'craster.language';
    const root = document.documentElement;
    const group = document.querySelector('.language');
    const choices = group.querySelectorAll('button');
    const bindings = [];

    // 保留静态中文页面，只更新指定的文字节点和属性，避免重建工牌、播放器或滑块。
    for (const el of document.querySelectorAll('[data-en]')) {
        const text = [...el.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
        if (!text) throw new Error('双语文案缺少中文文本 ' + el.outerHTML);
        const zh = text.data;
        bindings.push(() => { text.data = localize(zh, el.dataset.en); });
    }
    for (const attr of ['aria-label', 'alt', 'title', 'content', 'src', 'href']) {
        const name = 'data-en-' + attr;
        for (const el of document.querySelectorAll('[' + name + ']')) {
            if (attr === 'src' && el.dataset.file) continue;
            const zh = el.getAttribute(attr);
            const en = el.getAttribute(name);
            bindings.push(() => el.setAttribute(attr, localize(zh, en)));
        }
    }

    function apply(lang) {
        root.lang = lang;
        for (const update of bindings) update();
        for (const button of choices) button.setAttribute('aria-pressed', String(button.lang === lang));
        document.dispatchEvent(new Event('site-language'));
    }

    // 语言与主题分开保存。未选择语言或无法使用本地存储时保留中文。
    function restore() {
        let saved;
        try {
            saved = localStorage.getItem(key);
        } catch (error) {
            console.warn('无法读取语言偏好', error);
            return;
        }
        const lang = saved === 'en' ? 'en' : 'zh-CN';
        if (root.lang !== lang) apply(lang);
    }
    restore();
    // 从游戏厅后退时，浏览器可能直接恢复缓存中的首页。
    window.addEventListener('pageshow', event => {
        if (event.persisted) restore();
    });
    // 只让可见的双语文字翻动，保留工牌、光带和播放器的状态。
    const textBlocks = document.querySelectorAll(
        'nav a, .intro h2, .intro .description, .intro .actions, .hint span, .ticker a, ' +
        '.library .back, .library h1, .library .game-copy, .section-title, .scene .copy > *, .about > div'
    );
    let switching;
    async function switchLanguage(lang) {
        switching?.forEach(animation => animation.cancel());
        switching = null;
        if (root.lang === lang) return;
        if (motionDisabled()) return apply(lang);
        const visible = [...textBlocks].filter(el => {
            const rect = el.getBoundingClientRect();
            return rect.width && rect.bottom > 0 && rect.top < innerHeight;
        });
        const direction = lang === 'en' ? 1 : -1;
        const leaving = visible.map(el => el.animate([
            {opacity:1, transform:'none'},
            {opacity:0, transform:'translateY(' + -direction * 7 + 'px) rotateX(' + direction * 45 + 'deg)'}
        ], {duration:95, easing:'ease-in', fill:'forwards'}));
        switching = leaving;
        await Promise.allSettled(leaving.map(animation => animation.finished));
        // 快速点回原语言时，旧的动画不能再写入文案。
        if (switching !== leaving) return;
        leaving.forEach(animation => animation.cancel());
        apply(lang);
        if (motionDisabled()) {
            switching = null;
            return;
        }
        const entering = visible.map((el, i) => el.animate([
            {opacity:0, transform:'translateY(' + direction * 10 + 'px) rotateX(' + -direction * 52 + 'deg)'},
            {opacity:1, transform:'none'}
        ], {duration:280, delay:Math.min(i, 5) * 24, fill:'backwards', easing:'cubic-bezier(.18,.8,.26,1)'}));
        switching = entering;
        await Promise.allSettled(entering.map(animation => animation.finished));
        if (switching === entering) switching = null;
    }
    for (const button of choices) {
        button.addEventListener('click', () => {
            if (button.getAttribute('aria-pressed') === 'true') return;
            for (const item of choices) item.setAttribute('aria-pressed', String(item === button));
            switchLanguage(button.lang);
            try {
                // 离场结束才会更新文档语言，跨页偏好应立即保存用户选中的语言。
                localStorage.setItem(key, button.lang);
            } catch (error) {
                console.warn('当前页面已切换语言，浏览器无法保存偏好', error);
            }
        });
    }
    group.hidden = false;
})();
