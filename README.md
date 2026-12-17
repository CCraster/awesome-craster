<div align="center">

# Awesome Craster · 个人主页、造物间与游戏厅

*喜欢给生活改几个默认值——零第三方运行时依赖的纯原生前端创意交互主页。*

[![Live Site](https://img.shields.io/badge/访问主页-craster.top-20e47c?style=for-the-badge)](https://craster.top/)
[![Arcade](https://img.shields.io/badge/在线游戏厅-craster.top%2Fgames-a855f7?style=for-the-badge)](https://craster.top/games/)
[![Zero Deps](https://img.shields.io/badge/Runtime%20Deps-0%20Dependencies-1f2937?style=for-the-badge)](#技术特点)
[![License](https://img.shields.io/badge/Code-MIT-3b82f6?style=for-the-badge)](LICENSE)

[**访问 craster.top**](https://craster.top/) · [**去游戏厅玩一局**](https://craster.top/games/) · [**查看作品清单**](catalog.json)

<br>

<img src="docs/demo.webp" alt="Craster 个人主页实机交互演示" width="760"><br>
<sub><b>实机交互演示</b> · 标题绿点飞撞 3D 工牌 → X 光电路透视 → 滚动拆解落入城市电台调频 → 电视轻桌面 → 穿屏进入游戏厅</sub>

<br><br>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="public/images/share-home.jpg" width="390" alt="Craster 个人主页预览"><br>
      <sub><b>首页 & 造物间</b> · 立体工牌、城市电台与电视轻桌面演示</sub>
    </td>
    <td align="center" width="50%">
      <img src="public/images/share-arcade.jpg" width="390" alt="Craster 游戏厅预览"><br>
      <sub><b>游戏厅 /games/</b> · 街机机台、开机动画与源码直达</sub>
    </td>
  </tr>
</table>

</div>

---

## 交互细节与彩蛋

- **CSS 3D 悬挂工牌**：弹簧物理悬挂、横向拖动 360° 翻转看侧壁与背板、长按 420ms（或按住 `X`）局部 X 光透视内部结构、轻点展开六图投影选图，下滚时前盖/屏幕/后盖分层拆解并落入造物间电台。
- **Web Audio 原创合成城市电台**：拖动刻度、旋转调频旋钮或点选城市（成都 / 南京 / 汉中 / 南昌），纯浏览器实时合成各城四小节原创乐曲、调频白噪与机械刻度声，驱动五段实时频谱。
- **交互式电视轻桌面 & 穿屏转场**：遥控器方向键/触控/键盘操作相册、切壁纸、时钟屏保与快捷菜单；继续下滚触发画面穿屏放大进入游戏厅入口。
- **时间光线与天台三景**：自动跟随访客当地时间切换白天（雾白）/ 黄昏（暮紫）/ 夜晚（深墨蓝），拖动标题里的「默认值」即可连续预览 08:00–23:00 的全天光线与天台画面混合。
- **大字标题与街机招牌彩蛋**：首页 `Craster.` 支持字母琴键弹跳（开声音时奏出五声音阶）、双击/长按机械翻牌（`Crafter.` / `Tinker!` / `Player1`）及绿点踩字与飞撞 3D 工牌；游戏厅 `ARCADE` 点阵招牌支持逐字拍灯开关、全灭触发 `1UP!` 金币雨重启，点「游戏厅.」绿点或双击招牌可随机挑一局游戏。
- **像素猫陪伴彩蛋**：页头像素猫会眨眼、追随鼠标、夜晚打盹；在首页顶部连点三次标志即可唤出可摸头、戳尾巴、追星星的互动像素小猫，并在首页与游戏厅之间跨页跟随。
- **零依赖双语静态站**：全站无 React / Vite / 打包框架，仅靠 Node.js 22 内置模块完成模板渲染、内联微缩占位图与自动化测试；页头一键切换中 / EN 并保持所有交互状态。

### 三时段天台画面

<table>
  <tr>
    <td align="center" width="33%">
      <img src="public/images/day.webp" width="230" alt="日光天台"><br>
      <sub><b>白天 · 06:00+</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="public/images/sunset.webp" width="230" alt="黄昏天台"><br>
      <sub><b>黄昏 · 17:00+</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="public/images/night.webp" width="230" alt="夜景天台"><br>
      <sub><b>夜晚 · 20:00+</b></sub>
    </td>
  </tr>
</table>

---

## 快速开始

环境要求：**Node.js 20+**（推荐 Node.js 22），**无需 `npm install`**。

```bash
# 运行全部语法校验与单元测试（32 项）
npm run check

# 校验并构建完整静态站点（输出至 dist/）
node release.mjs

# 本地启动静态预览服务器
python3 -m http.server 4178 --bind 127.0.0.1 --directory dist
# 浏览器打开 http://127.0.0.1:4178/
```

---

## 作品清单与扩展方式

全站作品、游戏厅机台与中英文文案集中声明在 [catalog.json](catalog.json)：

- `status: "live"` + `url`：渲染线上直达入口；可选附带 `repo` 在机台卡片下方展示 GitHub 源码链接；
- `status: "showcase"` / `"developing"`：用于展示无需外链或开发中的作品；
- `entries`：自动生成独立子板块页面（如 `/games/`），并支持按需加入主导航。

---

## 目录结构

```text
.
├── catalog.json        # 全站作品、游戏与双语文案数据事实源
├── build.mjs           # 零依赖静态页面生成器与资源内联打包器
├── release.mjs         # 发布校验与构建总入口
├── templates/          # layout / home / arcade / radio / tv 页面模板
├── public/             # 原生 JS 交互脚本、CSS 样式、WebP 图片与 CC0 音效
├── previews/           # 随 HTML 内联的极小 WebP 弱网占位图
├── test/               # Node 内置 test runner 自动化单测（覆盖渲染、光线、音频、锚点与小猫）
└── edgeone.json        # 目录规范化 301 重定向配置
```

---

## 许可证

- **源代码**：采用 [MIT License](LICENSE) 开源。
- **原创素材**：原创天台插图、视觉与合成音乐版权归 **Craster** 所有；像素猫叫声源自 Freesound [Kitten meows](https://freesound.org/people/Luke100000/sounds/476918/)（CC0 1.0）。详见 [LICENSE](LICENSE)。
