# 捣蛋猪 · 造车记

[English](README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![planck.js](https://img.shields.io/badge/planck.js-1.5-4B5563)](https://piqnt.com/planck.js/)
[![Canvas 2D](https://img.shields.io/badge/Canvas-2D-E34F26)](https://developer.mozilla.org/docs/Web/API/Canvas_API)

一个用 Bun 构建的 Bad Piggies 网页复刻：在 8×6 的工作台上把结构格、轮子、引擎、气球、火箭、机翼拼成一辆车，试跑时靠物理引擎把它颠过土坡、沟壑和山顶，把绿皮猪送到蛋糕前。24 个关卡分成三个区域，每关三颗星，画面与音效全部由代码生成。界面默认英文，右上角 EN / 中文 开关可随时切换，选择会保存在本机。

![战役地图](screenshots/campaign.png)

## 功能

- **24 关、三个区域的战役** — 泥滩教车架、引擎、传动与动力布线；锈铁深沟加入配重、铁架、弹簧和装置；云上阶梯转向气球、机翼、火箭和猪力。地图按区域显示星星，通关解锁下一关。
- **三颗星、三个目标** — 到达蛋糕一颗星，收齐三个星星箱一颗星，在时间限制或建造限制（质量、零件数）内完成一颗星。结算弹窗逐条列出目标，最好星级按关保存。
- **推荐图纸与自动存档** — 每关自带可跑通的图纸和手动操作提示（「沟前按空格」「弹簧桥上按 F」）。「套用图纸」一键铺好；自己改的布局会随编辑写入 `localStorage`。
- **十九种零件、四类零件箱** — 结构、动力、飞行、装置。木框、铁框、配重块和玻璃框在质量、焊缝强度和爆炸抗性之间取舍；引擎必须塞进空心结构格，三种轮子贴在结构边，气球、雨伞、机翼、尾翼装在结构顶；朝向按 90° 旋转。
- **三种性格分明的引擎和真实传动** — 小引擎轻、转速低；中引擎均衡；大引擎重，扭矩翻倍。堆叠引擎会叠加扭矩和功率，而最慢的档位决定极速。建造面板实时显示动力来源、功率、扭矩、极速、质量和驱动轮数量。
- **动力必须走通** — 木框、铁框、配重块传扭矩；玻璃绝缘；空气断链；绳索和装置不传动力；弹簧只沿两端传动力，损耗 15%。普通轮只能落实 55% 的扭矩份额，动力轮 100%，小轮是从动轮。车上没有驱动引擎时，猪自己蹬。
- **方向性安装** — 引擎不能朝后，弹簧只能按两端安装，火箭不能把喷口顶进实心格；错误安装会给出原因并拒绝，合法格子显示绿色。
- **真实刚体物理** — planck.js（Box2D 移植）以固定 60Hz 步进：引擎扭矩经传动网络驱动车轮，轮胎摩擦限制抓地，滚阻让车慢下来，气球持续上拽，火箭短时推进，机翼随速度产生升力与阻力，雨伞兜风减速，尾翼稳定车头。整车质量、重心和轮距都会改变结果。
- **星星箱** — 每关路上有三个箱子，车辆或猪靠近即可收集；收齐三个是三星目标之一。
- **试跑中的部件开关** — 数字键 `1`–`9` 或「Parts / 组件」面板随时开关火箭、气球、机翼、雨伞等装置。
- **会解释自己的车间** — 悬停格子显示绿色或红色和具体原因，驱动轮带绿圈，动力条随每次放置即时更新。选中零件会显示质量、扭矩、档位、驱动份额、焊缝或浮力。
- **猪的笔记与紧凑目标** — 可折叠的提示卡显示关卡提示和两条教学短句；HUD 把三颗星缩成「蛋糕 · 3 个星星箱 · 第三条件」。
- **默认英文，中文完整可用** — 顶栏和结算弹窗都有 EN / 中文 开关；切换会立刻更新所有文案、写入 `localStorage`，并同步 `document.documentElement.lang`，无需刷新。区域名、关卡简介、目标、教学和零件数据都有中文。
- **全程序化美术与音效** — Canvas 2D 绘制纸张、墨线、苔绿与番茄红；WebAudio 合成引擎声、火箭、星星和胜负音效。没有贴图、序列帧或音频文件。
- **键盘、鼠标与触屏** — 建造可点选格子，也可用方向键移动光标；试跑时方向键、屏幕按钮都能控制车速。战役地图和车间能从 390×844 自适应到桌面。
- **轻量静态构建** — 无前端框架。Vite 以相对路径产出资源，可直接部署在 GitHub Pages 的项目子路径下。
- **无障碍细节** — 中英文 `aria-label`、`aria-live` 状态播报，并遵循 `prefers-reduced-motion`。

![车间](screenshots/workshop.png)

![火箭跳沟](screenshots/solution-rocket.png)

![气球吊桥](screenshots/solution-balloon.png)

## 战役

每个区域一次只加一个概念，再要求把它和上一区组合起来。

| 区域 | 关卡 | 教学重点 |
| --- | --- | --- |
| 1 · 泥滩 | 推一把、引擎下锅、动力轮对、小轮快跑、双引擎、玻璃顶棚、弹簧连杆、泥滩决赛 | 猪力、引擎进空心格、动力轮/普通轮/小轮、扭矩堆叠、玻璃绝缘、弹簧传动、综合布线 |
| 2 · 锈铁深沟 | 配重爬坡、铁脊、分离下坡、炸药走廊、弹簧弹射、传动列车、轻装上路、锈沟决赛 | 配重、铁架焊缝、分离器、炸药、弹簧弹射、双引擎传动、零件预算 |
| 3 · 云上阶梯 | 气球吊桥、机翼笔记、雨伞降落、火箭跳沟、云梯、空中航线、猪猪滑翔、云端决赛 | 气球、机翼与尾翼、雨伞、火箭、台阶、混合材料、纯猪力飞行 |

星级规则参考原作：蛋糕一颗、三个星星箱一颗、时间或建造目标一颗，具体条件显示在关卡卡片上。

## 操作

### 建造

| 输入 | 功能 |
| --- | --- |
| 点击零件，再点格子 | 放置零件；点已放置的零件可收回 |
| 方向键 / `W` `A` `S` `D` | 移动格子光标 |
| `Enter` / `Space` | 在光标处放置 |
| `R` 或「旋转」按钮 | 零件朝向旋转 90° |
| `Esc` | 取消当前选中的零件 |
| 清空 / 套用图纸 / 试跑 | 清空工作台 / 铺推荐蓝图 / 开始试跑 |

### 试跑

| 输入 | 功能 |
| --- | --- |
| `→` / `D` 或屏幕右箭头 | 加速（默认 62% 油门，按下给满） |
| `←` / `A` 或屏幕左箭头 | 减速 / 倒车（-58% 油门） |
| `Space` | 点燃火箭 |
| `1`–`9` | 开关对应组件 |
| `R` | 重新试跑当前车辆 |
| `Esc` | 收起组件面板；再按回车间 |
| 组件 / 再试一次 / 回车间 | 打开部件开关 / 重跑 / 回建造模式 |

试跑开始后引擎自动给油。车辆到达关卡终点 `goalX` 即获胜；掉到最低地形以下 12 米判负。

![试跑](screenshots/run.png)

## 技术栈

| 层次 | 选择 |
| --- | --- |
| 运行时 | [Bun](https://bun.sh) 1.4（`vite build`、`Bun.serve`） |
| 语言 | TypeScript 5.7（`strict`、`noUnusedLocals`、`noUnusedParameters`） |
| 物理 | [planck.js](https://piqnt.com/planck.js/) 1.5，固定 1/60s 步长 |
| 渲染 | 原生 Canvas 2D，全程序化绘制 |
| 音频 | WebAudio 振荡器与噪声合成 |
| 样式 | 原生 CSS 设计令牌（纸、墨、苔绿、番茄红） |
| 字体 | Fredoka woff2，构建时作为资源输出 |
| 存储 | `localStorage`（星级进度、音效、语言） |
| 构建 | [Vite](https://vite.dev) 8.4，`base: './'` |
| 部署 | GitHub Actions → GitHub Pages |
| 前端框架 | 无 |

## 快速开始

环境要求：**Bun 1.4+**，无需 Node.js。

```bash
bun install
bun run dev
```

打开 <http://localhost:4173>。`dev` 会先用 Vite 构建再启动静态服务器；`bun run serve` 行为相同。只构建不启动：

```bash
bun run build   # 输出到 dist/
```

端口可用 `PORT` 覆盖（默认 4173）。`server.js` 只读取 `dist/`，没有 API，也不做 SPA 回退。

### GitHub Pages

推送到 `main` 会触发 `.github/workflows/pages.yml`：安装依赖、运行类型检查与 Vite 构建、上传 `dist/`，再用 `actions/deploy-pages` 发布。Vite 的 `base: './'` 让所有资源使用相对路径，因此应用可直接运行在 `https://goddoNebianu.github.io/very-bad-piggies/` 子路径下。Pages 已设置为 `build_type=workflow`，也可通过 `workflow_dispatch` 手动触发。

## 验证

```bash
bun run check   # tsc --noEmit
bun run build   # vite build
```

最近一次实测：

- `bun run check`：通过，无 TypeScript 错误。
- `bun test`：7 个文件共 54 项通过，覆盖动力路径、安装规则、引擎差异、气动、战役数据和推荐解实测。关卡测试会在固定步长物理里跑通每张推荐图纸，并断言到达终点、收齐三个星星箱、满足第三颗星条件。
- `bun run build`：16 个模块；JS 386.60 kB（gzip 100.75 kB）、CSS 24.62 kB（gzip 5.84 kB）、HTML 11.24 kB（gzip 3.21 kB）、Fredoka woff2 29.73 kB。
- 在 Chromium 1280×720 与 390×844 手动验证语言开关：战役地图、车间、HUD、猪的笔记和结算弹窗都能 EN ↔ 中文 即时切换；刷新后保持选择，`document.documentElement.lang` 同步更新。
- 战役地图、车间和两个解法都在构建后的 `dist/` 里以 Chromium 1280×720 实跑；移动端地图和车间在 390×844 实跑。`screenshots/campaign.png`、`campaign-mobile.png`、`workshop.png`、`workshop-mobile.png`、`run.png`、`solution-rocket.png`、`solution-balloon.png` 都是这些实机截图。

## 项目结构

```text
.
├── index.html          # 菜单、HUD、零件箱、试跑面板与结果弹窗
├── src/
│   ├── main.ts         # 状态机、建造校验、输入、关卡流程、存档
│   ├── i18n.ts         # 中英文字典、语言持久化、静态 DOM 翻译
│   ├── aero.ts         # 空气密度、气球、翼型、阻力与推力常量
│   ├── physics.ts      # planck.js 世界、地形采样、车辆装配与每步推进
│   ├── render.ts       # Canvas 2D 场景、车辆、地形、粒子与建造视图
│   ├── levels.ts       # 三个区域 24 关：地形、星星箱、目标、教学与推荐图纸
│   ├── parts.ts        # 零件定义、分类、质量、轮子与引擎参数、图标
│   ├── power.ts        # 动力网络：传导、路径损耗、轮子份额与统计
│   ├── build-rules.ts  # 悬停、点击和试跑校验共用的安装规则
│   ├── audio.ts        # WebAudio 合成音效与引擎声
│   └── style.css       # 设计令牌、布局、响应式与动效
├── AERO-DESIGN.md      # 浮力、机翼/尾翼、阻力与推力设计及验收矩阵
├── STAGE-A-REPORT.md   # 引擎、传动、轮子与安装设计，来源和实测
├── tests/              # bun test：物理、动力、安装与气动测试
├── assets/fonts/       # Fredoka woff2
├── screenshots/        # README 用的实际运行截图
├── server.js           # dist/ 静态服务器
├── vite.config.ts      # base: './'，适配项目子路径
├── .github/workflows/pages.yml
└── dist/               # 构建产物（已 gitignore）
```

## 实现细节

- 建造网格 8×6，格边长 0.62m；重力 15.5m/s²；车辆由 planck.js 刚体与轮轴 RevoluteJoint 组成。
- 车辆世界以固定 1/60s 累积步进，渲染帧只做插值式相机跟随，物理结果不随刷新率变化。
- 引擎额定 4/8/16 N·m、136/352/896 W、34/44/56 rad/s。扭矩在驱动轮之间分配，随转速受功率曲线限制，并受轮胎摩擦限制。轮子动力份额：普通 0.55、动力轮 1.0、小轮 0（从动）；滚阻 0.03 / 0.025 / 0.012。螺旋桨推力 10 / 22 / 40，垂直推力 34 / 58 / 92。气球是系在 1.15 米绳上的独立浮体（浮力 43.3 N，净升力 38.6 N/只）；机翼面积 0.75 m²、14° 失速，尾翼面积 0.90 m²，火箭推力 55 N。气动模型见 `AERO-DESIGN.md`，动力规则见 `STAGE-A-REPORT.md`。
- 关卡数据是纯 TypeScript：`terrain` 为控制点，`Terrain.height()` 用 Catmull-Rom 式三次插值采样，渲染与碰撞共用同一条曲线。
- 关卡按顺序解锁：通过上一关即可（不要求星级），0 星通关也会写入进度。进度键为 `piggies-workshop/progress/v1`，语言键为 `piggies-workshop/lang/v1`，每关布局键为 `piggies-workshop/builds/v1`。
- 每关声明三个 `goals`：到达终点、收齐星星箱，以及第三种 `time`（秒）、`mass`（公斤）或 `parts`（零件数）。第三颗星按试跑计时或当前车辆判定，质量和零件预算在试跑前就显示。
- `RECOMMENDED_PRESSES` 保存推荐解法需要的手动按键（火箭、弹簧、分离器、炸药）；可玩性测试会重放这些按键，关卡提示也告诉玩家同样的键位。

## 许可证

[MIT](./LICENSE) © 2026 GoddoNebianU

这是致敬 Rovio《Bad Piggies》的非商业练习作品，与 Rovio 无关；画面、音效和关卡均为本项目原创。
