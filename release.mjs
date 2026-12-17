import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const dist = new URL('dist/', root);

// 完整站验收前，即使预览源码已合入，也只发布临时页和两项明确选定的资源。
// 通过验收后移除 launch 目录，同一个 EdgeOne 构建入口即可改为构建完整站。
if (existsSync(new URL('launch/', root))) {
    const launch = new URL('launch/', root);
    const html = readFileSync(new URL('index.html', launch), 'utf8');
    for (const path of ['/mark.svg', '/rooftop.webp', 'https://irogue.craster.top/', 'https://tuibiji.craster.top/']) {
        if (!html.includes('href="' + path + '"')) throw new Error('临时页缺少链接 ' + path);
    }
    rmSync(dist, { recursive: true, force: true });
    mkdirSync(dist);
    for (const name of ['index.html', 'mark.svg', 'rooftop.webp']) {
        copyFileSync(new URL(name, launch), new URL(name, dist));
    }
    console.log('临时主页已生成');
} else {
    for (const script of ['check', 'build:pages']) {
        execFileSync('npm', ['run', script], { cwd: fileURLToPath(root), stdio: 'inherit' });
    }
    for (const page of ['index.html', 'games/index.html']) {
        if (!existsSync(new URL(page, dist))) throw new Error('完整站缺少页面 ' + page);
    }
}
