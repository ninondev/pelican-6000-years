# 鹈鹕骑车六千年 · 六千年灵感悬案

**The Pelican Butterfly Effect: 6,000 Years of Pelican Cycling (4000 BCE – 2026 CE)**

> 48 秒 · `1920×1080` @ `60fps` · 零外部素材 · 纯代码确定性程序化动画短片（Canvas2D + OfflineAudioContext）  
> 由 **Qwen4-35B-A3B**（总参数 35B，每 token 仅激活 **3B** 稀疏专家参数）在 Claude Desktop 中历时近 5 小时、拉起 **17 个子代理**全自主手搓完成。

![七联博物馆沙龙墙剧照](media/salon-wall.jpg)

![拱窗破晓终章剧照](media/dawn-window.jpg)

---

## 这是什么？ / Overview

“画一只骑自行车的鹈鹕（Pelican riding a bicycle）”是开源大模型界最经典的视觉编码试金石。本项目把这道单图测试题推向极端：不嵌一张外部贴图、不用一段预录音频、不调任何生视频模型，让一个每次推理仅激活 **3B 参数**的稀疏 MoE 模型（`Qwen/Qwen4-35B-A3B`）纯靠数学曲线、程序化笔触引擎、反向动力学（2-bone IK）与离线合成器，从零写出一部 48 秒、120 BPM 音画咬合的 1080p60 动画短片。

剧本设定为一场横跨六千年艺术与科技史的**历史蝴蝶效应悬案**：从撒哈拉岩画里的第一只轮子，到东汉张衡地动仪吐出的铜丸、八大山人翻向天空的白眼、葛饰北斋掀起的巨浪、梵高夜空旋转的厚涂星涡，再到 1950 年代示波器上的利萨如结与 2026 年的稀疏专家路由，人类文明史上的七桩名场面，幕后肇事者竟然都是同一只路过的骑车鹈鹕。

*A 48-second, 1080p60 deterministic procedural animated film written 100% in JavaScript (Canvas2D + Web Audio synthesis) with zero external images, fonts, or audio samples. Every brushstroke, paper fiber, kinematic joint, and musical voice was authored by **Qwen4-35B-A3B** (35B total / 3B active parameters per token) running inside Claude Desktop across ~5 hours and 17 subagent invocations.*

---

## 剧照预览 / Stills

| 冷开场：三枚跨纪元残片与 `R = 62.0` 卡尺 | 132 年：东汉拓片与张衡候风地动仪 |
| :---: | :---: |
| ![考古残片冷开场](media/intro-relics.jpg) | ![东汉张衡地动仪](media/han-seismoscope.jpg) |

![时间轴接触印相检视表](media/contact-sheet.jpg)

---

## 六千年七幕时间轴 / Timeline & Butterfly-Effect Acts

全片时长 `48.0s`（`120 BPM`，每拍 `0.5s`），每一帧完全由纯函数 `window.renderAt(t)` 确定性计算生成，任意乱序跳转帧渲染的 RGBA8 像素 `SHA-1` 哈希与顺序播放 **100% 逐字节一致**。

| 时间段 | 纪元 | 源码模块 | 蝴蝶效应场面与程序化技法 |
| :--- | :--- | :--- | :--- |
| `0.0 – 3.5s` | **冷开场** | `src/intro.js` | 暗房展台上并置撒哈拉赭石、明末宣纸、1950 示波器三枚残片，黄铜卡尺锁死神秘曲率 `R = 62.0`。 |
| `3.5 – 9.0s` | **前 4000 年 · 撒哈拉岩画** | `src/scenes/00a-sahara.js`<br>`sahara-handprint.js` | 赭石砂岩与负片吹喷手印纹理；鹈鹕硬蹬方形石轮，把四角生生磕崩成人类第一只圆轮。 |
| `9.0 – 14.5s` | **132 年 · 东汉石刻拓片** | `src/scenes/00b-han.js` | 墨拓宣纸肌理与朱砂印章；骑车鹈鹕压过减速坎震动地面，害得张衡候风地动仪当场吐出铜丸落入蟾蜍口中。 |
| `14.5 – 20.0s` | **1690 年 · 八大山人水墨** | `src/scenes/01-bada.js` | 干湿浓淡飞白水墨笔刷；孤石上的水墨小鸟原本安安静静，被横穿画面的骑车鹈鹕气出流传千古的“白眼”。 |
| `20.0 – 25.5s` | **1831 年 · 葛饰北斋浮世绘** | `src/scenes/02-ukiyoe.js`<br>`ukiyoe-waves.js` | 普鲁士蓝渐变套版（Bokashi）与木版套色微错位；鹈鹕俯冲破浪，硬生生带起神奈川式的鹰爪浪头。 |
| `25.5 – 31.0s` | **1889 年 · 梵高厚涂星空** | `src/scenes/03-impasto.js`<br>`impasto-*.js` | 带高光刀脊方向场的厚涂油彩笔触；鹈鹕下坡双蹼离踏撒欢滑行，尾流把普罗旺斯夜空搅成旋转星涡。 |
| `31.0 – 36.5s` | **1950 年 · 模拟计算机示波器** | `src/scenes/03b-scope.js` | P1 绿磷 CRT 辉光与刻度栅格；飞转的前后车轮相位锁定，在屏幕上拧出利萨如 8 字结。 |
| `36.5 – 42.0s` | **2026 年 · 稀疏混合专家 MoE** | `src/scenes/04-sparse-moe.js`<br>`moe-*.js` | 幽暗参数云中仅点亮琥珀色 `top-k` 稀疏激活丝线（致敬 `35B-A3B` 架构），实时编织成运动学鹈鹕骨架。 |
| `42.0 – 48.0s` | **终章 · 沙龙墙与破晓海窗** | `src/finale.js` | 镜头拉远显露 `4+3` 七联博物馆沙龙墙，随后右移推向晨光海岸拱窗，窗外真正的鹈鹕正迎着朝阳骑车掠过海平线。 |

---

## 多智能体工程管线 / Multi-Agent Harness for a 3B-Active Model

为了让每 token 仅激活 3B 参数的轻量模型稳定产出长周期复杂视听工程，仓库完整保留了本次实战打磨的 **Claude Code Harness**：

- **总控与刚性不变量（`CLAUDE.md` + `.claude/skills/qwen4-mastercraft/SKILL.md`）**：强制约定单文件 220 行软上限、禁止隐式全局随机数（全量走 `mulberry32` 确定性种子）、离屏纹理烘焙缓存（`src/kit/bake.js`）以及双骨骼精确反向动力学脚踏闭环（`src/rig/pelican.js`）。
- **无头像素与确定性审计（`tools/inspect.mjs`）**：启动无头 Chrome 截取关键帧接触印相表（Contact Sheet），自动核验 **顺序渲染 vs 洗牌乱序渲染** 的逐像素 `SHA-1` 一致性、`3×3` 边缘密度分布、色彩熵与 DOM 裁切溢出，生成 SQLite 与 JSON 体检报告。
- **确定性门禁钩子（`.claude/settings.json` + `tools/gatekeeper.mjs`）**：拦截源码编辑动作，守护核心模块边界与语法完整性。
- **冷启动毒舌视觉评审官（`.claude/agents/ruthless-visual-critic.md`）**：独立子代理零上下文冷启动，仅凭渲染出的接触印相图与量化指标打分挑刺，倒逼主代理修补穿模、构图空洞或时代质感失真。
- **生产实况统计**：两轮会话累计运行约 **4 小时 54 分钟**，主代理共调度 **17 个子代理**（7 个并行场景/音频构建子代理 + 10 轮独立视觉评审子代理），最终通过全部确定性校验并获评 `9.2 / 10`。

---

## 本地运行与复现导出 / Quick Start

### 环境要求 / Prerequisites
- **Node.js** `>= 22.5.0`（`tools/inspect.mjs` 使用内置 `node:sqlite`）
- **Google Chrome**（用于无头帧渲染；默认查找 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`，其他系统可通过环境变量 `CHROME_PATH` 指定路径）
- **ffmpeg**（含 `libx264` 与 `aac` 编码器，仅导出 `.mp4` 成片时需要）

### 1. 安装依赖与浏览器实时预览 / Live Preview

```bash
npm install
npm run serve
```

终端会输出本地服务地址（如 `http://127.0.0.1:xxxx/index.html`），在浏览器打开即可实时播放整部短片与程序化合成配乐，支持空格键暂停及拖动进度条逐帧检视。

### 2. 运行确定性与视觉体检 / Headless Audit & Contact Sheet

```bash
npm run inspect
```

自动校验 10 个跨纪元关键时间点的乱序确定性哈希，并在 `work/audit/` 下生成 `contact-sheet.png`、`report.json` 与 `audit.sqlite`。

### 3. 导出 1080p60 成片视频 / Render Lossless-Grade MP4

```bash
npm run export
```

并行拉起 4 个无头渲染 Worker 逐帧渲染 `2,880` 帧 `1920×1080` 画面，同时将 `window.exportAudioWav()` 离线合成的双声道音轨混流编码至 `work/pelican-6000-years.mp4`。若 Chrome 安装在非默认路径，可传入 `CHROME_PATH=/path/to/chrome npm run export`。

---

## 目录结构 / Project Structure

```text
.
├── CLAUDE.md                        # Qwen4-35B-A3B 工程宪法与架构契约
├── .claude/
│   ├── agents/ruthless-visual-critic.md  # 独立冷启动视觉评审子代理定义
│   ├── skills/qwen4-mastercraft/         # 程序化笔触、IK 与离线音频技能规范
│   └── settings.json                     # Claude Code 自动化门禁配置
├── index.html                       # 舞台入口与交互播放控制器
├── src/
│   ├── main.js                      # 48s 全局渲染调度器与 window.renderAt(t)
│   ├── intro.js                     # 0.0-3.5s 考古残片与卡尺冷开场
│   ├── finale.js                    # 42.0-48.0s 博物馆七联沙龙墙与破晓海窗终章
│   ├── beat/timeline.js             # 120 BPM 节拍映射与七大纪元速度积分表
│   ├── kit/                         # 确定性数学库、离屏烘焙、宣纸/岩壁基底与笔刷引擎
│   ├── rig/                         # 鹈鹕双骨骼 IK 骑行骨架与跨风格渲染器
│   ├── scenes/                      # 七大历史纪元场景模块（前 4000 年 -> 2026 年）
│   └── audio/                       # Web Audio 离线合成器、跨时代配器与总谱
├── tools/
│   ├── serve.mjs                    # 零依赖本地静态服务器
│   ├── inspect.mjs                  # 无头截帧、乱序 SHA-1 确定性核验与边缘密度体检
│   ├── export-mp4.mjs               # 多进程并行 PNG 管道 + ffmpeg 1080p60 混流器
│   └── gatekeeper.mjs               # 代码体积与质量守门脚本
└── media/                           # 剧照与接触印相预览图
```

---

## 致谢与灵感来源 / Credits & Inspiration

本项目的纯函数逐帧渲染协议（`window.renderAt(t)`）与无头接触印相检视思路受以下两个开源项目启发（全片剧本、视觉引擎、角色骨骼、合成配乐及 Harness 代码均为从零原创编写，未复用原仓库代码或素材）：

- [RoyceBella-commits/The-Pelican-Test](https://github.com/RoyceBella-commits/The-Pelican-Test)
- [Tunai-0511/meme67-art-history](https://github.com/Tunai-0511/meme67-art-history)

## License

[MIT](LICENSE)
