# Stage 1 报告：每格刚体拓扑与 D18 / D19 / D26 / D27

日期：2026-12-13 · 仓库：`very-bad-piggies` · 只做 Stage 1，没有实现其余 20 多个装置。

## 1. 拓扑数据结构

`src/physics.ts` 从“整车一个 chassis body”改为“每格一个 body + 焊缝图”：

```ts
interface LocalPart {
  kind: PartKind; col, row: number; nodeId: number;
  ox, oy: number;              // 相对初始质心的网格偏移，渲染/座位兼容用
  quarter: number; active: boolean;
  attached: boolean;           // 是否与 root 同一岛
  destroyed: boolean;          // TNT 本体、回收碎片
  body?: Body;                 // 普通格/框架/弹簧底座
  wheelBody?, balloonBody?;
  cupBody?: Body;              // 弹簧顶盘
  spring?: SpringState;
}

interface WeldEdge { id; joint: WeldJoint; a, b: LocalPart; aBody, bBody; breakImpulse; broken; }
interface RopeLink { part; joint: RopeJoint; aBody, bBody; localA, localB; maxLength; cut; }
interface VehicleGraph { nodes: LocalPart[]; welds: WeldEdge[]; root: Body; envelopeBodies: Body[]; }
```

装配规则：

- 每个非轮、非气球、非绳索格生成一个动态 body；Box 半宽按 `PARTS[kind].hx/hy`，密度 = `m / (4·hx·hy)`，由 planck `resetMassData` 自然得到质量与惯量。
- 四邻格之间建 `WeldJoint`：`frequencyHz: 0`、`dampingRatio: 0`、`collideConnected: false`。同格零件（引擎塞进框架）在格心补一条焊缝。
- 轮子独立 Circle body，用 `RevoluteJoint` 锚在轮心，连接到相邻优先框架。
- 气球独立 envelope body，用刚性 `DistanceJoint`（length 1.15 m）挂在最近结构格；找不到相邻格时回退到最近结构 body（旧测试允许气球不在框正上方）。
- 弹簧是 base + cup 两个 body，`PrismaticJoint` 轴由 `quarter` 决定，位移限制 `[-0.12, 0]`；朝向方向上的邻居焊到 cup，其余邻居焊到 base。
- 绳索不占格、无 body：建造时选两个已有零件格，装配成 `RopeJoint`（local anchors + `maxLength = span + 0.02 m`）。
- root = 质量最大的框架 body；`vehicle.x/y/angle/vx/vy` 从 root 读取。`Vehicle` 原有字段全部保留，新增 `welds/ropes/springs/tnts/detachers/debris/graph/broken`。
- 遥测新增 `bodyCount / weldCount / broken / debrisCount`，原气动字段不变。

## 2. 破坏与分离统一入口

所有破坏都只入队，在 `world.step()` 之后处理：

- `queueBreak`：接触法向冲量超过零件 `weldBreak`（木框 12 N·s）时断掉该格全部焊缝。
- `queueDetonate`：`triggerTnt()` 或 `post-solve` 接触冲量 > 3 N·s；延迟 0.05 s 链式引爆。
- `queueDetach`：`engageDetachers()` 断掉分离器四周全部焊缝。
- `queueCutRope`：`cutRopes()` 手动割断；每步读取 `RopeJoint.getReactionForce(60)`，> 400 N 自动断。

处理顺序固定：先 `destroyJoint`，再 `destroyBody`，最后 BFS 重建 root 岛、总质量、附着状态与碎片表。`post-solve` 只记录冲量，不做销毁；planck 1.5.1 用 `world.on("post-solve", …)` 事件而不是 listener 对象。

## 3. 四个装置

### D18 TNT（`tnt`，0.80 kg）

- 径向冲量 `J(r) = 26·e^(−r/0.9)`，`r ≤ 2.5 m`；对每个动态 body 夹取爆炸中心到其 AABB 的最近点，`applyLinearImpulse`，单 body `Δv ≤ 30 m/s`。
- 实测：`J(0.3)=18.63`、`J(0.4)=16.67`、`J(0.62)=13.06`、`J(1.24)=6.56 N·s`；0.9 kg 框架在 1.24 m 处分到 7.29 m/s。
- 破坏：递送冲量 > 木框 8 N·s → 断焊缝，碎片保留为 debris；TNT 本体删除。邻近 TNT 0.05 s 后链式爆炸。
- 接触引爆：`post-solve` 冲量 > 3 N·s；静止接触约 0.2 N·s 不会误爆。

### D19 弹簧（`spring`，0.35 kg）

- 两段刚度：`k1 = 1500 N/m` 在 `0..0.04 m`，`k2 = 9000 N/m` 在 `0.04..0.12 m`；阻尼 `c = 15 N·s/m`；行程 0.12 m。
- 力与能量采用“基础弹簧在 0.04 m 触底 + bump stop”：

  ```text
  F(δ) = k1·min(δ,0.04) + k2·max(0,δ−0.04) + c·δ̇
  E(δ) = ½k1·min(δ,0.04)² + ½k2·max(0,δ−0.04)²
  ```

  `F(0.04)=60 N`，`F(0.12)=780 N`，`E(0.12)=30 J`，2 kg 负载释放速度 `5.477 m/s`。
- 锁扣释放：按两侧连通岛质量算约化质量，施加等大反向冲量 `J = √(2·E·m_red)`；释放后 0.7 s 冷却，再压缩即可重复使用。
- 模拟中 0.9 kg 上框静态压缩约 0.010 m；测试验证压缩、释放方向与有限性。

### D26 分离器（`detacher`，0.12 kg）

- 激活时断掉与它相连的全部焊缝（最多 4 条），两侧各加 0.5 N·s 分离冲量；本体随后成为自由 debris。
- 一次使用；root 留在质量最大的新岛。
- 与设计偏差：设计文字说“本体仍留在原侧”，但 §7 T28 要求激活后 joint 数减少 4。本阶段按 T28 实现“全断”，报告第 6 节记录。

### D27 绳索（`rope`，0.08 kg）

- 建造为两个零件格之间的边：第一次点击系第一端，第二次点击完成；跨度 ≤ 4 格。
- `RopeJoint.maxLength = 两端装配距离 + 0.02 m`；只限制最大距离，松弛不施力。
- 张力 > 400 N 自动断；`X` / 按钮手动割断。
- 测试：1.5 m/s 对拉 20 步后距离 ≤ maxLength+1 cm；20 m/s 对拉 1 步内断裂；手动割断后 joint 消失。

## 4. 测试与验收

最终结果：

```text
bun run check   ✅ tsc --noEmit
bun test        ✅ 22 pass / 0 fail / 5800 expect() calls
bun run build   ✅ vite build 127–243 ms
```

- 原有 9 个气动/飞行测试全部保留并通过。
- 新增 `tests/devices.test.ts`：8 个 describe、13 个测试，覆盖焊缝连接与断开、逐格质量/惯量、TNT 冲量方向与量级、TNT 破坏/链式/接触引爆、弹簧能量与释放、分离器只断目标焊缝、绳索长度上限/超张力断裂/手动割断、碎片上限与步进性能。
- 四关推荐蓝图：`tests/flight.test.ts` 与 `tests/devices.test.ts` 均重新跑过；飞行蓝图仍起飞并越过 45 m。
- 浏览器：`bun run dev` 的 4173 端口被另一个项目占用，因此用 `bun run build` + `PORT=4174 bun run server.js` 提供同一 `dist/`；managed Chromium，1440×960（截图 1800×1200，DPR 1.25），画布非空，console 无错误。
- 性能（本机）：Level 4（13 动态 body）**0.119 ms/step**；30 框 + 8 TNT 爆炸后（38→18 body、17 debris）**0.166 ms/step**，远低于 60 Hz 预算。debris 上限 24，14 s 回收。

## 5. 截图

| 文件 | 内容 |
| --- | --- |
| `screenshots/stage1-build.png` | 11 件多格车：4 框、2 轮、引擎、TNT、弹簧、分离器、跨 4 格绳索 |
| `screenshots/stage1-tnt.png` | TNT 爆炸后：TNT 消失，6 条焊缝断，7 块碎片，猪被抛飞 |
| `screenshots/stage1-detacher-rope.png` | 分离器切断 3 条焊缝后左右两半分开，绳索仍连接 |
| `screenshots/stage1-spring.png` | 弹簧释放后的车体姿态 |

## 6. 与 DEVICES-DESIGN.md 的偏差

1. **轮端目标速度保持 48 rad/s，不采用 §4.3 的 40 rad/s。** 扭矩仍按设计均分（8.2/2 = 4.1 N·m/轮）。40 rad/s → 12 m/s 时 Level 4 升力约 100 N，小于 9.3 kg 车重 144 N，飞行蓝图无法起飞；48 rad/s → 14.4 m/s 时升力越过车重，测试在平地约 21 m 处离地。设计预估 5–6 m，未达到，但满足现有 `<40 m` 验收。这是为保留现有飞行玩法做的有意取舍。
2. **弹簧能量口径。** 设计同时给出 `F = k(δ)·δ` 和 `E = ½k1·min(δ,0.04)² + ½k2·max(0,δ−0.04)² = 30 J`，两者不一致：前者在 0.12 m 积分约 58.8 J。实现采用“基础弹簧 0.04 m 触底 + bump stop”，力连续且能量恰好 30 J；若后续要改回纯 `kδ`，必须同时改 §4.1 目标值。
3. **分离器全断焊缝**，而不是“本体留在原侧”；依据 T28。
4. **绳索是边而不是格。** 无 body、无碰撞、不占格；`maxLength` 用实际锚点距离 + 2 cm，而不是纯 `CELL × span`，避免相邻锚点初始就过约束。
5. **碎片保留为 debris body**，而不是立即 `destroyBody`：视觉上能看到炸飞的木框；上限 24、14 s 回收。TNT 本体仍按设计删除。
6. **气球挂点回退。** 若气球不在任何结构格四邻（旧测试/自由摆放），挂到最近结构 body，而不是没有关节。
7. **建造连接校验改为“结构件连通”**：框架、引擎、火箭、TNT、弹簧、分离器都算结构节点；否则中间放分离器的两段车会被 `isConnected(frames)` 误判为断开。`isConnected` 同时支持同格多零件。
8. **测试适配。** 气动俯仰测试的两框改为边相邻（原 col0/col4 在新拓扑下是两个独立刚体，不再有旧“单 chassis”含义）；滑翔测试把 12 m/s 初速度设到所有动态 body，而不是只设 root。
9. **接触冲量读取**用 `world.on("post-solve")`。planck 1.5.1 的 `ManifoldPoint.normalImpulse` 在 step 后已被重置，直接读会得到静息重量级冲量；这是实现期发现并修正的坑。

## 7. Stage 2 建议

1. 先补 D02 铁框与 D04–D07 轮系，加入 `WELD_BREAK_METAL=40` / `BLAST_BREAK_METAL=30` 的对照测试；目前金属常量已定义但没有金属零件。
2. 把“打断焊缝”从接触冲量扩展到 joint reaction 超限（例如轮轴/气球绳），并给碎片加真正的回收池，而不是按时间删除。
3. 弹簧锁扣目前是“释放即给冲量”，建议改成真正的缓存-释放状态机，并加入着陆压缩可视化与音效。
4. 绳索建造加悬停预览、端点高亮和“同一焊缝组内冗余”提示；支持收绳/放绳（重建 joint）。
5. 分离器考虑保留一侧（按 `quarter` 指定），再做旧设计文字的“按住按钮”用例；需要先决定与 T28 的取舍。
6. D20–D25（气球、沙袋、伞、机翼、尾翼）继续用现有 aero；每加一类都跑四关回归与 40-body 性能门槛。
7. UI：把设备状态（焊缝数、碎片数、弹簧压缩、绳张力）放进现有 aero debug 面板，便于调参。
