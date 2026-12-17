'use strict';

// 正视图四周留有透明边距。以图中的壳体宽度为 60 mm，沿 Z 轴挤出 8.5 mm。
const passport = (() => {
    const width = 605;
    // 使用较长的焦距，减轻近侧边框的透视放大；厚度保持产品标称值。
    const camera = 5600, pivot = 931 * (.5 - .07);
    const body = { left:28, top:24, right:577, bottom:907, radius:66 };
    const unitsPerMM = (body.right - body.left) / 60;
    const thickness = 8.5 * unitsPerMM;
    const heightScale = 95 * unitsPerMM / (body.bottom - body.top);
    const slot = { left:232, top:53, right:374, bottom:86, radius:16 };
    // 织带从正面绕过机身顶边，在挂孔中部折回，正反面各留 6 个模型单位的带厚。
    const loopRadius = thickness / 2 + 6;
    const loopCenter = (slot.top + slot.bottom) / 2 - loopRadius;
    const ribbonRise = ((931 / 2 - loopCenter) * heightScale - pivot) / width;

    function part(name) {
        const el = document.createElement('span');
        el.className = name;
        return el;
    }

    // 侧壁的明暗只与切片法线有关。建模时算好金属渐变，滚动和旋转时复用同一组颜色。
    const metal = [
        [0,166,170,177], [8,88,97,110], [28,55,63,72],
        [78,32,38,48], [94,82,90,98], [100,174,180,186]
    ];
    function rimGradient(brightness) {
        const stops = metal.map(([position, ...rgb]) => {
            const color = rgb.map(value => Math.round(value * brightness)).join(',');
            return 'rgb(' + color + ') ' + position + '%';
        });
        return 'linear-gradient(90deg,' + stops.join(',') + ')';
    }

    // 同一套轮廓生成外壳和挂孔。直边与圆角切片垂直于正面，挂孔的法线指向孔内。
    function extrude(bounds, inside = false) {
        const {left, top, right, bottom, radius} = bounds;
        const corners = [
            [right - radius, top + radius], [right - radius, bottom - radius],
            [left + radius, bottom - radius], [left + radius, top + radius]
        ];
        const sides = ['right', 'bottom', 'left', 'top'];
        const steps = inside ? 3 : 6;
        const points = [];
        corners.forEach(([cx, cy], index) => {
            for (let i = 0; i <= steps; ++i) {
                const a = (index - 1 + i / steps) * Math.PI / 2;
                points.push({x:cx + radius * Math.cos(a), y:cy + radius * Math.sin(a),
                    edge:i === steps ? sides[index] : ''});
            }
        });
        return points.map(({x,y,edge}, i) => {
            const next = points[(i + 1) % points.length];
            const dx = next.x - x, dy = next.y - y;
            const length = Math.hypot(dx,dy);
            const normal = Math.atan2(-dx,dy);
            const panel = part(inside ? 'rim slot-wall' : 'rim ' + (edge || 'corner'));
            panel.style.height = length + 1.7 + 'px';
            const midX = x + dx/2 - width/2;
            const midY = y + dy/2 - 931/2;
            const sign = inside ? -1 : 1;
            panel.style.setProperty('--plane', 'translate3d(' + midX + 'px,' + midY +
                'px,0) rotateZ(' + normal + 'rad) rotateY(' + sign * 90 + 'deg)');
            let brightness = 1;
            if (inside) brightness = .52;
            else if (edge === 'top') brightness = 1.38;
            else if (edge === 'bottom') brightness = .74;
            else if (!edge) {
                const light = Math.cos(normal + 1.2);
                brightness = .85 + .24 * light + .44 * Math.pow(Math.abs(light), 16);
            }
            panel.style.backgroundImage = rimGradient(brightness);
            // 依据机身两侧的开孔布置触键和插口。左侧局部 Y 轴向上。
            if (!inside && edge === 'right') {
                panel.append(part('key key-up'), part('key key-down'), part('key key-ok'));
            } else if (!inside && edge === 'left') {
                panel.append(part('key key-power'), part('port'), part('indicator'));
            }
            const nx = sign * dy / length, ny = -sign * dx / length;
            return {panel, nx, ny, distance:nx * midX + ny * midY};
        });
    }

    // 挂孔在壳体内部，侧看时由外侧壁遮挡。
    const surfaces = [...extrude(slot, true), ...extrude(body)];
    const components = new WeakMap();

    // 穿孔的一段排在壳体后面，只有透过孔口才可见。外露的织带随各自朝向投影。
    function mountLoop(model) {
        function face(name, rotation) {
            const panel = part('strap-loop ' + name);
            panel.style.setProperty('--plane', 'translateY(' + (loopCenter - 931 / 2) +
                'px) ' + rotation + ' translateZ(' + loopRadius + 'px)');
            return panel;
        }
        model.prepend(face('fold', 'rotateX(-90deg)'), face('binding', 'rotateY(-90deg)'),
            face('binding', 'rotateY(90deg)'));
        model.append(face('fold', 'rotateX(90deg)'), face('webbing', 'rotateY(0deg)'), face('webbing', 'rotateY(180deg)'));
    }

    function mount(node) {
        const scene = part('passport-scene');
        const model = part('passport-body');
        const front = part('passport-front');
        const back = document.createElement('img');
        back.className = 'passport-back';
        back.alt = '';
        scene.style.setProperty('--depth', thickness + 'px');
        scene.style.setProperty('--camera', camera + 'px');
        scene.style.setProperty('--pivot', pivot + 'px');
        scene.style.setProperty('--height-scale', heightScale);
        scene.setAttribute('aria-hidden', 'true');
        const shell = node.querySelector('img');
        shell.classList.add('shell');
        front.append(...node.children);
        model.append(...surfaces.map(({panel}) => panel.cloneNode(true)), front, back);
        if (node === badge) mountLoop(model);
        scene.append(model);
        node.append(scene);
        resize(node, node.offsetWidth);
        if (node === badge) {
            // 从预览的正视角平滑转入悬挂角度，原图解码前一直保留预览。
            turn(node,0,0);
            reveal(shell);
        } else {
            turn(node,18,-4);
            showWhenLoaded(shell);
        }
        new ResizeObserver(([entry]) => resize(node, entry.contentRect.width)).observe(node);
    }

    // 网络慢或解码失败时保留内嵌小图，不让空白帧参与淡入。
    async function reveal(image) {
        try {
            await image.decode();
            image.classList.add('loaded');
        } catch (error) {
            console.warn('工牌图片解码失败，保留预览', image.dataset.file || image.src, error);
        }
    }

    function resize(node, pixels) {
        node.style.setProperty('--model-scale', pixels / width);
    }

    // 正面静置时看不到背板。手指按下或开始滚动拆解时再加载，底图保留到纹理就绪。
    function loadBack(node) {
        const back = node.querySelector('.passport-back');
        if (back.hasAttribute('src')) return;
        back.src = 'images/passport-back.webp';
        showWhenLoaded(back);
    }

    function turn(node, yaw, pitch) {
        let faces = components.get(node);
        if (!faces) {
            faces = {
                loop:node.querySelectorAll('.strap-loop'),
                panels:node.querySelectorAll('.rim'),
                front:node.querySelector('.passport-front'),
                back:node.querySelector('.passport-back')
            };
            components.set(node, faces);
        }
        // 每个面各自完成透视投影。将相机变换到机身坐标，剔除背向相机的面。
        // 这样即使浏览器把嵌套的 3D 图层压平，正面、背板和侧壁也能正确遮挡。
        const angle = yaw * Math.PI / 180;
        const elevation = pitch * Math.PI / 180;
        const depth = camera * Math.cos(elevation) - pivot * Math.sin(elevation);
        const cameraX = -depth * Math.sin(angle);
        const cameraY = (camera * Math.sin(elevation) + pivot * (Math.cos(elevation) - 1)) / heightScale;
        const cameraZ = depth * Math.cos(angle);
        show(faces.front, cameraZ > thickness / 2);
        show(faces.back, cameraZ < -thickness / 2);
        if (faces.loop.length) {
            const [fold, left, right, top, front, back] = faces.loop;
            const relativeY = cameraY - (loopCenter - 931 / 2);
            show(fold, relativeY > loopRadius);
            show(top, relativeY < -loopRadius);
            show(left, cameraX < -loopRadius);
            show(right, cameraX > loopRadius);
            show(front, cameraZ > loopRadius);
            show(back, cameraZ < -loopRadius);
        }
        surfaces.forEach(({nx, ny, distance}, i) => {
            show(faces.panels[i], nx * cameraX + ny * cameraY > distance);
        });
        node.style.setProperty('--yaw', yaw + 'deg');
        node.style.setProperty('--pitch', pitch + 'deg');
        node.style.setProperty('--shine', (50 + 64 * Math.sin(angle)) + '%');
    }
    function show(face, visible) {
        const value = visible ? 'visible' : 'hidden';
        if (face.style.visibility !== value) face.style.visibility = value;
    }
    // 拆解时后盖露出朝内的安装面。整机背面照片只用于外侧。
    function prepareLayers(node) {
        const front = node.querySelector('.passport-front');
        const tray = part('rear-tray');
        const panel = part('lcd');
        const glass = part('lcd-glass');
        const board = document.createElement('img');
        board.alt = '';
        board.src = 'images/passport-interior.svg';
        tray.append(board);
        panel.append(glass);
        front.before(tray, panel);

        let previous = 0;
        return amount => {
            if (amount === previous) return;
            previous = amount;
            if (amount > 0) {
                if (!node.classList.contains('separated')) {
                    panel.append(front.querySelector('.display'));
                    node.classList.add('separated');
                }
                node.style.setProperty('--gap', amount * 408 + 'px');
                node.style.setProperty('--open', amount);
            } else if (node.classList.contains('separated')) {
                front.append(panel.querySelector('.display'));
                node.classList.remove('separated');
                node.style.removeProperty('--gap');
                node.style.removeProperty('--open');
            }
        };
    }
    return { width, ribbonRise, mount, resize, turn, prepareLayers, loadBack, reveal };
})();
