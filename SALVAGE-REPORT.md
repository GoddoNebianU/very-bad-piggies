# Stage A 报告：结构材料与第 5 关「空中航线」

日期：2026-12-13 · 仓库：`very-bad-piggies`（worktree `very-bad-piggies-salvage`，分支 `salvage`）
源仓库：`bad-piggies`（只读，未改动）

本阶段只迁入三种结构材料与第 5 关。`bad-piggies` 的 UI、资源、轮系与其余装置均未复制。

## 1. 材料映射

`bad-piggies/src/parts.ts` 的 `metal`、`ballast`、`glass` 是带 `hp` / `friction` 的独立 `PartDef`。canonical 没有这两项，因此按 `DEVICES-DESIGN.md` 的 weld/blast 语义映射为：

| 源 | canonical `PartKind` | mass kg | hx / hy m | weldBreak N·s | blastBreak N·s | 木框倍数 |
|---|---|---:|---|---:|---:|---|
| `wood` | `frame` | 0.90 | 0.29 / 0.29 | 12.0 | 8 | 1× |
| `metal` | `metal` | 2.40 | 0.29 / 0.29 | 36.0 | 18 | 3× 焊缝 |
| `ballast` | `ballast` | 4.60 | 0.29 / 0.29 | 48.0 | 24 | 4× 焊缝 |
| `glass` | `glass` | 0.55 | 0.29 / 0.29 | 4.2 | 3 | 0.35× 焊缝 |

常量集中在 `src/devices.ts`：`WELD_BREAK_METAL/BALLAST/GLASS` 与 `BLAST_BREAK_METAL/BALLAST/GLASS`；`PARTS` 直接引用，无第二套数值。

## 2. 「结构格」抽象

新增：

```ts
export type StructureKind = "frame" | "metal" | "ballast" | "glass";
export const isStructureKind = (kind: PartKind): kind is StructureKind => …;
export const isDeviceKind = (kind) => !isStructureKind(kind) && kind !== "wheel";
```

原先所有把 `kind === "frame"` 当唯一结构的判断都改为 `isStructureKind`：

- `src/main.ts`：`structureAt`、`adjacentStructure`、`structureBelow`、蓝图归一化、放置/收回、悬停合法性、建造校验、座位。
- `src/physics.ts`：`findSeat`、每格主零件 `primaryInCell`、轮/气球挂点、同格焊缝、root 选择、爆炸后 root 替换、结构格摩擦。
- `src/render.ts`：建造网格悬停、相邻/顶部判定、绘制排序、运行中排序。
- `src/parts.ts`：零件顺序、分类、图标；`DeviceKind` 排除全部结构格。

轮子、引擎、火箭、TNT/弹簧/分离器、气球/雨伞/机翼/尾翼的挂接规则不变：引擎进结构格，轮子和边缘装置贴结构格四邻，顶部零件装在结构格上方。材料格与木框在这些规则中等价。

## 3. 第 5 关「空中航线 / Sky Route」

源关卡 `bad-piggies` level 5 的目标是 `(26, 22.4)` 的云台；canonical 的 `Level` 只有 `goalX`，没有纵向终点。为不重写胜利判定，关卡按 canonical 的 x 轴终点格式适配：

| 字段 | 源 level 5 | canonical `sky-route` |
|---|---|---|
| `goalX` | 26（x），y 22.4 | 56 |
| `spawnX` | 6 | 1.4（与其余 canonical 关卡一致） |
| terrain | 0–22 地面 0.8，22–52 低地 0，云台 26/21.9 | 连续高坡：0.8 → 8.3，末段平台 54–68 |
| stars | 3 颗，x 12 / 19 / 24，高度 8–20.2 | 3 颗，x 14 / 30 / 44，离地 1.45–1.5 |
| blueprint | 3 wood + 2 动力轮 + 4 balloon + propeller + rocket + umbrella | 4 frame + metal + glass + ballast + 2 wheel + engine + engineBig |

蓝图包含 `metal`、`glass` 与 `ballast`，让建造网格、库存、图纸与试跑四个界面都能看到三种新材料。库存：

`frame 6, metal 3, ballast 2, glass 3, wheel 2, engineSmall 1, engine 1, engineBig 1, balloon 4, rocket 1, umbrella 1, wing 2, tail 1, tnt 1, spring 1, detacher 1, rope 1`

canonical 原本没有沙盒关卡（4 个关卡后直接是车间），因此新关卡排在 `LEVELS[4]`，仍是关卡列表最后一项；车间/沙盒入口保持原样。

参考蓝图在 canonical 物理下 5.30 s 到达 `goalX = 56`，14.45 kg、10 条焊缝、0 断裂，测试中收集 3 星。

## 4. 视觉

纸张 + 墨线风格内新增三种可区分材质，无外部素材：

- 铁框：冷灰钢板 + 内嵌钢板 + 四角铆钉。
- 配重块：深褐铸铁 + 斜向排线 + 四角锁块。
- 玻璃框：浅青玻璃 + 白色高光 + 细框。
- 库存图标与建造/运行绘制使用同一套语言；蓝图、悬停虚影、运行中同款。
- 窄屏库存标签改为可换行，避免 `Ballast block` 等长名称溢出（`src/style.css`）。

i18n：`part.metal/ballast/glass.name/hint` 与 `level.sky-route.name/blurb/hint` 均有 EN + ZH；把所有旧的「frame」说明改为「structure / 结构格」。

## 5. 测试与验收

新增 `tests/materials.test.ts`：

- 四种结构格分类，`isDeviceKind` 边界。
- 质量、`hx/hy`、焊缝/爆炸阈值与木框倍数表。
- 混合结构行质量求和，以及每条焊缝取两端较弱值。
- 同一爆炸在 0.62 m 处炸裂玻璃、保留铁框。
- 轮子/火箭挂到铁框的装配结果。
- 第 5 关顺序、库存、蓝图坐标、库存数量、结构连通性、引擎在结构格内、轮子相邻。

结果：

```text
bun run check   tsc --noEmit                          PASS
bun test        29 pass, 0 fail (原 22 + 新增 7)      PASS
bun run build   vite build                            PASS
```

浏览器验证（Chromium，1280×800 与 390×844）：

- 第 5 关加载、蓝图铺开、试跑、通关（3 星）均正常，console 无错误。
- 手动放置 metal / glass / ballast、引擎塞进铁框、轮子贴配重块相邻格均成功。
- 窄屏无横向溢出；中英文材料名与提示均正确。
- 截图：`screenshots/materials.png`、`screenshots/sky-route.png`。

## 6. Stage B 清单

未迁入，留给下一阶段：

- `wheelMotor`：动力轮，`motorSpeed` / `motorTorque`。
- `tread`：大半径履带轮。
- `soda`：瞬时脉冲推进。
- `propeller`：可开关持续推力。
- `bellows`：脉冲推进。
- 源仓库的 `pig` 独立零件、`decoupler` 与 canonical `detacher` 的合并评估。
- 源关卡的纵向终点（`goalY`）与云台平台系统；本阶段用高坡 + x 终点适配。
- 破坏耐久 `hp`、冲击阈值 `impactThreshold`、摩擦差异 `friction`：canonical 仍只有 weld/blast 阈值，材料差异只体现在质量与两项破坏强度。

## 7. 边界

- 未修改 `bad-piggies`。
- 未复制源仓库的 UI 框架、资源或关卡代码；只读取参数与关卡意图。
- 未重写气动、拓扑或胜利判定；未使用 force-push。
