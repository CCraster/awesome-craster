// 在首次绘制之前读取偏好，避免夜晚模式闪白。
const appearance = (() => {
    const modes = ['auto', 'day', 'sunset', 'night'];
    const root = document.documentElement;
    const key = 'craster.home.v1';
    let light = 'auto';
    let still = false;
    let music = false;
    let temporaryLight;
    function restore() {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            light = modes.includes(saved?.light) ? saved.light : 'auto';
            still = saved?.still === true;
            // 旧版没有这个字段，只有明确开启过的访客才恢复音乐。
            music = saved?.music === true;
        } catch (error) {
            console.warn('无法读取本地偏好，保留当前设置', error);
        }
        temporaryLight = undefined;
        render();
    }

    function render() {
        const hour = new Date().getHours();
        const ambient = hour < 6 || hour >= 20 ? 'night' : hour >= 17 ? 'sunset' : 'day';
        const selected = temporaryLight ?? (light === 'auto' ? ambient : light);
        if (root.dataset.light !== selected) root.dataset.light = selected;
        root.toggleAttribute('data-still', still);
        document.querySelector('meta[name=theme-color]').content = {
            day: '#f8f8fa', sunset: '#1b142b', night: '#0a0c13'
        }[root.dataset.light];
    }

    // 拖动时间仅改变预览，松手后重新计算当时的本地时间，保留手动偏好。
    function preview(mode) {
        temporaryLight = mode;
        render();
    }
    function save(nextLight, nextStill, nextMusic = music) {
        temporaryLight = undefined;
        light = nextLight;
        still = nextStill;
        music = nextMusic;
        render();
        try {
            localStorage.setItem(key, JSON.stringify({ light, still, music }));
        } catch (error) {
            console.warn('本地存储不可用，偏好仅在当前页面生效', error);
        }
    }
    restore();
    setInterval(render, 60000);
    return {
        get light() { return light; },
        get still() { return still; },
        get music() { return music; },
        save, restore, preview
    };
})();
