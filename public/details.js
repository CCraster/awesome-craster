'use strict';

// 时间滑块以三个时段的天台图为关键帧，页面色彩和屏幕画面一起变化。
(() => {
    const control = $('.scrub');
    const root = document.documentElement;
    const modes = ['day','sunset','night'];
    const stops = [8,17.5,23];
    const keys = ['--paper','--ink','--dim'];
    const sky = [[8,'#faf9fc'],[12,'#f7f6fa'],[15,'#e9d9ed'],[16.5,'#d8a7bd'],[17,'#985b8d'],
        [17.5,'#4c2355'],[19.5,'#1b142b'],[23,'#0a0c13']];
    const readout = document.createElement('output');
    readout.className = 'readout';
    readout.setAttribute('aria-hidden','true');
    control.append(readout);
    let timer, start, hour;
    const clamp = (a,lo=0,hi=1) => Math.max(lo, Math.min(hi,a));

    function label() {
        const minutes = Math.round(hour * 60);
        const time = String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
        control.style.setProperty('--pos', (6 + 88 * (hour - 8) / 15) + '%');
        control.setAttribute('aria-valuenow', hour.toFixed(2));
        control.setAttribute('aria-valuetext',time);
        control.setAttribute('aria-label',localize('预览不同时段的光线','Preview the light at different times'));
        control.title=localize('拖动预览一天的光线，轻点切换时段','Drag to preview the day, tap for the next scene');
        readout.textContent = (hour < 15 ? '☀  ' : hour < 19.5 ? '◒  ' : '☾  ') + time;
    }
    function resetClock() {
        if (!root.classList.contains('previewing')) hour = stops[modes.indexOf(root.dataset.light)];
        label();
    }
    function preview(next) {
        clearTimeout(timer);
        root.classList.add('previewing');
        hour = Math.round(clamp(next,8,23) * 60) / 60;
        const phase = hour <= stops[1] ? 0 : 1;
        const portion = (hour - stops[phase]) / (stops[phase+1] - stops[phase]);
        const mode = hour < 17 ? 'day' : hour < 20 ? 'sunset' : 'night';
        appearance.preview(mode);
        // 前景对比度单独切换，避免中间时刻字色和背景一起变灰。
        const i = sky.findIndex(([t]) => t > hour);
        const [t0,a]=sky[i===-1 ? sky.length-2 : i-1], [t1,b]=sky[i===-1 ? sky.length-1 : i];
        root.style.setProperty('--paper', 'color-mix(in oklab,' + a + ' ' + ((t1-hour)/(t1-t0)*100) + '%,' + b + ')');
        const darkText = mode === 'day';
        root.style.setProperty('--ink',darkText ? '#12121b' : '#ffffff');
        root.style.setProperty('--dim',darkText ? '#363343' : '#f7edff');
        root.style.setProperty('--dusk-layer',phase === 0 ? portion : 1);
        root.style.setProperty('--night-layer',phase === 1 ? portion : 0);
        control.classList.add('changing');
        label();
    }
    function restore() {
        if (!root.classList.contains('previewing')) return;
        clearTimeout(timer);
        appearance.preview();
        control.classList.remove('changing');
        root.classList.remove('previewing');
        for(const key of [...keys,'--dusk-layer','--night-layer']) root.style.removeProperty(key);
        resetClock();
    }
    function settle(){
        timer=setTimeout(restore,4600);
    }
    resetClock();
    new MutationObserver(resetClock).observe(root,{attributeFilter:['data-light']});
    document.addEventListener('site-language',label);
    control.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        clearTimeout(timer);
        control.setPointerCapture(e.pointerId);
        start={x:e.clientX, w:control.getBoundingClientRect(), moved:false, id:e.pointerId};
    });
    control.addEventListener('pointermove',e=>{
        if(e.pointerId!==start?.id)return;
        if(!start.moved&&Math.abs(e.clientX-start.x)<4)return;
        start.moved=true;
        preview(8+15*((e.clientX-start.w.left)/start.w.width-.06)/.88);
    });
    control.addEventListener('pointerup',e=>{
        if(e.pointerId!==start?.id)return;
        if(!start.moved)preview(stops[(modes.indexOf(root.dataset.light)+1)%3]);
        start=null;
        settle();
    });
    control.addEventListener('pointercancel',()=>{start=null;restore()});
    control.addEventListener('keydown',e=>{
        const map={ArrowLeft:hour-.5,ArrowRight:hour+.5,ArrowUp:hour+.5,ArrowDown:hour-.5,Home:8,End:23,Enter:stops[(modes.indexOf(root.dataset.light)+1)%3]};
        if(e.key==='Escape')restore();
        if(!Object.hasOwn(map,e.key))return;
        e.preventDefault();
        preview(map[e.key]);
        settle();
    });
    $('.settings').addEventListener('click',restore);
    window.addEventListener('scroll',restore,{passive:true});
    window.addEventListener('pagehide',restore);
})();

// 读取三个随工牌一起投影的定位点，将指针坐标还原到正面的局部坐标。
function mountLens() {
    const face=$('.device .passport-front');
    const glass=document.createElement('span');
    glass.className='sense';
    glass.innerHTML='<span class="scan-part"><img alt="" src="images/passport-interior.svg"></span><span class="scan-ring"></span>';
    face.append(glass);
    const marks=[[0,0],[100,0],[0,100]].map(([left,top])=>{
        const mark=document.createElement('i');
        mark.className='registration';
        mark.style.cssText='left:'+left+'%;top:'+top+'%';
        face.append(mark);
        return mark;
    });

    let position, frame;
    function draw() {
        const [p,r,d]=marks.map(el=>el.getBoundingClientRect());
        const dx=position.x-p.x,dy=position.y-p.y;
        const a=r.x-p.x,b=r.y-p.y,c=d.x-p.x,f=d.y-p.y;
        const det=a*f-b*c;
        if(Math.abs(det)>1){
            const u=Math.min(.82,Math.max(.18,(dx*f-dy*c)/det));
            const v=Math.min(.86,Math.max(.14,(dy*a-dx*b)/det));
            glass.style.setProperty('--px',u*100+'%');
            glass.style.setProperty('--py',v*100+'%');
        }
        frame = requestAnimationFrame(draw);
    }
    function show(point) {
        position = point;
        badge.classList.add('peeking');
        if (!frame) draw();
    }
    function close() {
        cancelAnimationFrame(frame);
        frame = 0;
        badge.classList.remove('peeking');
    }
    badge.addEventListener('keydown', event => {
        if (event.key.toLowerCase() !== 'x' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        const box = badge.getBoundingClientRect();
        show({ x:box.left + box.width / 2, y:box.top + box.height / 2 });
    });
    badge.addEventListener('keyup', event => {
        if (event.key.toLowerCase() === 'x') close();
    });
    badge.addEventListener('blur', close);
    return { show, close };
}
