# 原版《Bad Piggies》装置考据与 planck.js 物理复刻设计

> 目标仓库：`very-bad-piggies`（web 复刻，planck.js 1.5.1）。
> 本文只定义数据、公式与验收标准，不要求改渲染层；所有力都以 SI 单位（m、kg、s、N、N·m）给出。
> 参考实现现状：`CELL = 0.62 m`、`GRAVITY = 15.5 m/s²`、`AIR_DENSITY = 2.8 kg/m³`（见 §1.3）。
> 证据分级贯穿全文：**【官方】** Rovio/商店页；**【Wiki】** Fandom；**【攻略】** 攻略站/玩家整理；**【视频】** 以视频逐帧分析为依据的第三方记录；**【推断】** 本文为可玩性做的标定，原版没有公开数值。

---

## 0. 结论摘要

- 原版可建造对象约 **42 个**（官方商店页原文：“42 objects ... motors, wings, fans, bottle rockets, umbrellas, balloons, and much more”）。按机制去重后为 **36 类**，本文逐类编号 `D01–D36`。
- 复刻范围：**must 25 类、should 7 组（6 机械 + 1 乘员/收集物组）、cut 4 组**。must+should 覆盖 36 类中的 32 类（**88.9%**）；只算“机械装置”（排除猪/蛋/糖果等乘员与收集物）时 must+should 覆盖 **31/31 = 100%**，must 单独覆盖 **25/31 = 80.6%**。
- 核心结论：现有“整车一个 chassis + 轮子/气球独立 body”的结构**无法表达分离器、TNT 破坏、绳索**。必须先做 **“每格一个 body + WeldJoint 焊缝图”** 的重构（§4.0），否则 D18/D26/D27 只能做成视觉特效。
- 最可靠的模型：气球浮力、机翼/尾翼、轮式传动、汽水瓶冲量、TNT 径向冲量。最不可靠：旋翼（原版无数值，只能按动量理论标定）、吸盘/拳套（原版行为依赖 3D 与动画，2D 只能近似）、电伞（来源互相矛盾）。
- 所有力都有公式与作用点；所有“标定常数”都在 §4.1 的校准目标表里给出依据，不允许再出现 `BALLOON_LIFT = 55` 这类无来源的力。

---

## 1. 方法与尺度

### 1.1 原版引擎与尺度

| 项目 | 结论 | 证据 |
| --- | --- | --- |
| 引擎 | Unity；物理表现为 Box2D 风格的 2D 刚体（3D 渲染、2D 平面） | 【Wiki】Giant Bomb 概念页列 “Unity Engine”；萌娘百科写 “Unity、Box2D” |
| 网格 | 1 格 ≈ 1 m（由 TNT 爆炸抛体的竖直加速度反推，σ≈0.92） | 【视频】WIRED 2012，用 Tracker 逐帧测得 1 unit ≈ 0.98–1.02 m |
| 重力 | 原版观感约 9.6–10 units/s²；本项目取 15.5 m/s² | 【视频】WIRED 2012；【代码】`GRAVITY = 15.5` |
| 质量单位 | 1 “box-kg”≈1 木框；风扇 1、引擎 1.5、轮 1.25 | 【视频】WIRED 2016 的加速度-质量实验 |
| 风扇力 | 62.4 bN（box-Newton，特定马达+风扇） | 【视频】WIRED 2016 |
| 摩擦减速 | 约 0.82 m/s²（木箱车在平地的滚动减速） | 【视频】WIRED 2016 |

**尺度换算。** 本项目格宽 `CELL = 0.62 m`，重力 `g = 15.5`。若把原版 1 格视为 1 m，则长度缩放 `λ = 0.62`、重力缩放 `g/g₀ = 1.58`，时间缩放 `√(λ/(g/g₀)) = 0.63`，速度缩放 `√(λ·g/g₀) ≈ 0.99`。**结论：同样的 m/s 数值在两张地图上手感接近，但水平射程只有原版的 0.62 倍；所有“飞多远”的关卡目标必须按 0.62 折算。** 这是 §7 组合测试里距离阈值的来源。

### 1.2 现有代码里可以复用的东西

参考区 `src/parts.ts`（工作树）当前只有 10 种：`frame, wheel, engineSmall, engine, engineBig, balloon, rocket, umbrella, wing, tail`。质量与参数：

| 现有 kind | 质量 kg | 参数 |
| --- | --- | --- |
| frame | 0.9 | 0.58×0.58 碰撞盒 |
| wheel | 0.6 | r = 0.30 |
| engineSmall | 0.55 | τ=3 N·m，prop 10 N，vertical 34 N |
| engine | 0.85 | τ=5，prop 22，vertical 58 |
| engineBig | 1.25 | τ=8.2，prop 40，vertical 92 |
| balloon | 0.14 | R=0.55，氦 0.1157 kg，绳 0.78 m |
| rocket | 0.5 | `ROCKET_THRUST=55`，无燃烧计时 |
| umbrella | 0.3 | `UMBRELLA_DRAG_CDA=1.0` |
| wing | 0.35 | S=0.75，CL0=0.20，CLα=5.0，失速 14° |
| tail | 0.25 | S=0.55，CL0=−0.28，CLα=3.4，失速 16° |

`src/physics.ts` 当前把所有非轮/非气球部件焊进**一个 chassis body**，轮子用 `RevoluteJoint`，气球用刚性 `DistanceJoint`，引擎用“所有轮关节共享总扭矩”的方式驱动，火箭是持续推力。本文保留已调好的气动数值（`src/aero.ts` 与 `AERO-DESIGN.md`），只扩展装置与拓扑。

### 1.3 全局常量（本文统一使用）

| 符号 | 值 | 单位 | 说明 |
| --- | --- | --- | --- |
| `CELL` | 0.62 | m | 建造格 |
| `g` | 15.5 | m/s² | 重力加速度 |
| `ρ` | 2.8 | kg/m³ | 调校后的大气密度（见 AERO-DESIGN §1） |
| `ρ_He` | 0.166 | kg/m³ | 氦气 |
| `Δt` | 1/60 | s | 固定步长，`world.step(Δt, 8, 3)` |
| `v_max` | 46 | m/s | 速度钳制（现有代码） |
| `ω_wheel` | 40 | rad/s | 轮端目标角速度，r=0.30 → 12 m/s |

---

## 2. 原版装置总表

分类：**框架 / 轮子 / 动力 / 升力 / 控制 / 工具 / 乘员·收集物**。
“解锁”列给出**首次可建造的章节**；括号内是已核实的具体关卡，`~` 表示只核实到章节。
颜色/材质变体不单列，按同一 `D` 编号处理。

| ID | 中文名 | English | 类别 | 解锁 | 原版效果（证据） | 堆叠/旋转/开关 | 来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D01 | 木框 | Wooden Frame | 框架 | 1 (~1-1) | 主结构；可放猪/引擎/TNT；轻、易碎【攻略】 | 四向拼接；不可旋转（对称）；受击可碎 | [GiantBomb](https://giantbomb.com/wiki/Games/Bad_Piggies)、[Wiki Frame](https://badpiggies.fandom.com/wiki/Frame)、[Beginners](https://www.angrybirdsnest.com/forums/topic/bad-piggies-for-beginners-2/) |
| D02 | 铁框 | Metal Frame | 框架 | 1 | 同木框，重、结实、抗爆炸【攻略】 | 同上 | [Beginners](https://www.angrybirdsnest.com/forums/topic/bad-piggies-for-beginners-2/)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D03 | 木轮 | Wooden Wheel | 轮子 | 1 | 轻，抓地一般【Wiki/攻略】 | 装于框下；不旋转；可被引擎驱动 | [Wiki Wheel](https://badpiggies.fandom.com/wiki/Wheel)、[GiantBomb](https://giantbomb.com/wiki/Games/Bad_Piggies) |
| D04 | 铁轮 | Metal Wheel | 轮子 | 1 (~1-8) | 重，耐久、抓地更好【Wiki】 | 同上 | [Wiki Wheel](https://badpiggies.fandom.com/wiki/Wheel)、[Item List](https://badpiggies.fandom.com/wiki/Item_List) |
| D05 | 小轮 | Tiny Wheel | 轮子 | 1~ | 半径小、最轻；通过性差【攻略】 | 同上 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D06 | 动力轮 | Powered Wheel | 轮子 | 2~ | 自带马达，需引擎供能；能爬更陡的坡【攻略】 | 同上；受换向器影响 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D07 | 吸盘轮 | Suction Wheel | 轮子 | 2 (~2-1/2-9) | 极大摩擦，能贴墙爬【攻略】 | 同上 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D08 | V2 电机（绿） | V2 Engine (Electric Motor) | 动力 | 1 | 最弱引擎；给风扇/轮/旋翼供能【Wiki/攻略】 | 单个；可被点击或底部按钮开关 | [Wiki Engine](https://badpiggies.fandom.com/wiki/Engine)、[Beginners](https://www.angrybirdsnest.com/forums/topic/bad-piggies-for-beginners-2/) |
| D09 | V4 变速箱电机（灰） | V4 / Gearbox Engine | 动力 | 1 | 中档引擎【Wiki】 | 同上 | [Wiki Engine](https://badpiggies.fandom.com/wiki/Engine) |
| D10 | V8 发动机（红） | V8 Engine | 动力 | 1 | 最强引擎【Wiki/攻略】 | 同上 | [Wiki V8](https://badpiggies.fandom.com/wiki/V8_Engine) |
| D11 | 换向器 | Gearbox Switch | 控制 | 6 (~6-2..6-4) | 反转车轮转向【攻略】 | 常开；不可调比例 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D12 | 电风扇 | Fan | 动力 | 1 (~1-5/1-I) | 持续推力；可整体或单独开关；把地图吹碎（过场）【Wiki/攻略】 | 可旋转 4 向；需要供能 | [Wiki Fan](https://badpiggies.fandom.com/wiki/Fan)、[GiantBomb](https://giantbomb.com/wiki/Games/Bad_Piggies)、[Item List](https://badpiggies.fandom.com/wiki/Item_List) |
| D13 | 小旋翼 | Little Rotor | 升力 | 3 (~3-V) | 第二强升力，耗能少；无引擎也能勉强带猪【攻略】 | 可旋转；需要供能 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D14 | 直升机旋翼 | Helicopter Rotor | 升力 | 3 (~3-25) | 最强升力；引擎越强升力越大【Wiki/攻略】 | 可旋转；需要供能 | [Wiki Rotor](https://badpiggies.fandom.com/wiki/Helicopter_Rotor)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D15 | 风箱 | Bellows | 动力 | 1 | 短的、中等推力脉冲；蓝色按钮触发；可重复【Wiki/攻略】 | 可旋转；无需引擎；冷却 | [Wiki Bellow](https://badpiggies.fandom.com/wiki/Bellow)、[Gamezebo](https://www.gamezebo.com/walkthroughs/bad-piggies-walkthrough) |
| D16 | 汽水瓶 | Soda Bottle | 动力 | 1 (~1-9/1-10) | 短时强推力；绿/黑仅用于分批点火，力度相同【攻略/问答】 | 可旋转；无需引擎；一次性 | [Arqade](https://gaming.stackexchange.com/questions/117306/is-there-a-difference-between-the-two-soda-bottles-in-bad-piggies)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[JayIsGames](https://jayisgames.com/review/bad-piggies.php) |
| D17 | 火箭 | Rocket | 动力 | 3 (~3-29) | 比瓶子强得多；烧完脱落；红/蓝相同；TNT 变体会在烧完后爆炸【攻略】 | 可旋转；无需引擎；一次性 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[Wiki Rocket](https://badpiggies.fandom.com/wiki/Rocket) |
| D18 | 炸药箱 | TNT | 工具 | 1（除第 2 章外每章都有） | 可手动引爆，也可被撞击引爆；把车/猪炸飞，能穿墙【攻略】 | 不需要旋转；一次性；可放在框内 | [GiantBomb](https://giantbomb.com/wiki/Games/Bad_Piggies)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[Wiki TNT](https://badpiggies.fandom.com/wiki/TNT) |
| D19 | 弹簧 | Spring | 工具 | 1 (~1-19/1-II) | 可当悬挂吸收冲击，也可压缩后弹射；猪可坐在里面【Wiki/攻略】 | 可旋转（180° 让弹簧口朝上）；可重复 | [Wiki Spring](https://badpiggies.fandom.com/wiki/Spring)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D20 | 气球 | Balloon | 升力 | 2（2/4/6 章出现） | 浮力；单/双/三球各算 1 个零件；撞地形会破；可主动放气【Wiki/攻略】 | 叠放线性；可旋转；无需引擎 | [Wiki Balloons](https://badpiggies.fandom.com/wiki/Balloons)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[Gamezebo](https://www.gamezebo.com/walkthroughs/bad-piggies-walkthrough) |
| D21 | 沙袋 | Sandbag | 控制 | 2 | 配重；可抛下以减重/让气球上升【攻略】 | 可堆叠；可释放 | [Wiki Sandbag](https://badpiggies.fandom.com/wiki/Sandbag)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D22 | 黑伞 | Umbrella (Black) | 升力 | 1 (~1-17) | 打开后增大空气阻力，减速落地并把车翻正；手动【Wiki/攻略】 | 可旋转；可开/关；无需引擎 | [Wiki Umbrella](https://badpiggies.fandom.com/wiki/Umbrella)、[GiantBomb](https://giantbomb.com/wiki/Games/Bad_Piggies) |
| D23 | 电伞（黄） | Electric Umbrella | 升力 | 1 (~1-22) | 需供能；比小旋翼强、比直升机旋翼弱；方向略偏【攻略】 | 可旋转；需要供能 | [Wiki Umbrella](https://badpiggies.fandom.com/wiki/Umbrella)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D24 | 机翼 | Wing | 升力 | 3 | 产生升力；木/铁两种材质只影响质量与耐久【攻略】 | 可旋转；可叠放；无需引擎 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[Wiki Wing](https://badpiggies.fandom.com/wiki/Wing) |
| D25 | 尾翼 | Tail | 升力 | 3 | 纵向稳定；木/铁两种材质【攻略】 | 可旋转；可叠放 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv)、[Wiki Tail](https://badpiggies.fandom.com/wiki/Tail) |
| D26 | 分离器 | Detacher | 工具 | 4（推断：与绳索同章） | 连接最多 4 个部件，激活时脱开；可用来按住按钮【攻略】 | 一次性；无需引擎 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D27 | 绳索 | Rope | 工具 | 4 (~4-13/4-16) | 连接两段，可被拉长，张力过大断裂；可主动割断【攻略】 | 无需引擎；单段连接 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D28 | 探照灯 | Spotlight | 工具 | 6 (~6-18..6-20) | 照亮黑暗；可触发按钮；无引擎需求【攻略】 | 可旋转；常开/手动 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D29 | 车灯 | Light | 工具 | 6 | 需供能的照明；不如探照灯实用【攻略】 | 需要供能 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D30 | 拳套 | Boxing Glove | 工具 | 2（2/6 章） | 反复出拳推动车/猪；可无限次使用【攻略】 | 可旋转；无需引擎；有冷却 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D31 | 吸盘 | Suction Cup | 工具 | 2（2/6 章） | 吸附并拉近目标，太近会弹开；无限次【攻略】 | 可旋转；无需引擎 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D32 | 猪（Ross） | Ross / Pig | 乘员 | 1 (~1-1) | 必须送到终点；Wiki 把猪列在引擎类型，但本项目不供能【Wiki/攻略】 | 占 1 格；可坐在框/弹簧里 | [Wiki Engine](https://badpiggies.fandom.com/wiki/Engine)、[Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D33 | 国王猪 | King Pig | 乘员 | 1 (~1-25) | 3×2 格、约 3 倍猪重；部分关卡必须【攻略】 | 占 3×2 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D34 | 金猪 | Golden Pig | 收集物 | 6 (~6-16/6-28) | 很重（约 5 倍猪重）；部分关卡必须【攻略】 | 占 1 格 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D35 | 蛋 | Egg | 收集物 | 4 | 需送到终点；比猪轻；不对称【攻略】 | 占 1 格 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |
| D36 | 糖果 | Candy | 收集物 | 5 | 同蛋；对称【攻略】 | 占 1 格 | [Speedrun](https://www.speedrun.com/b_p/guides/oj7gv) |

> 说明：上表的“章节”是**出现章节**，不是严格的解锁表；原版解锁由关卡进度与星星共同控制，Wiki 的 Item List 按章节列“first appeared level”。个别首发关卡在 Wiki 上有两种记法（如风扇 1-5 或 1-I、弹簧 1-19 或 1-II），表中保留其一并标注 `~`。

### 2.1 与原版“42 objects”的对应

42 = 上表 36 类 + 材质/颜色变体（木/铁框、木/铁/小/动力/吸盘轮、绿/灰/红引擎、黑/黄伞、红/蓝火箭、单/双/三球、绿/黑瓶、木/铁机翼与尾翼等）的重复计数，再减去 Wiki 把“猪/蛋/糖果”这类非机械对象也计入的差异。**本文按机制去重，不按皮肤计数。**

---

## 3. 复刻范围

### 3.1 must / should / cut

| 级别 | ID | 数量 | 理由 |
| --- | --- | --- | --- |
| **must** | D01 D02 D03 D04 D05 D06 D08 D09 D10 D11 D12 D13 D14 D15 D16 D17 D18 D19 D20 D21 D22 D24 D25 D26 D27 | **25** | 原版每一章的核心玩法都由这些组成：结构/轮/引擎、瓶/箭/风箱、气球/沙袋/伞、机翼/尾翼、TNT/弹簧/分离/绳。缺任何一类都会让对应章节的关卡无法复刻。 |
| **should** | D07 D23 D28 D29 D30 D31 + 乘员/收集物 D32–D36 | **7 组**（6 机械 + 1 组乘员/收集物） | 吸盘轮、电伞、探照灯、车灯、拳套、吸盘是后期/奖励关卡机制；乘员与收集物是胜负条件，不是力学装置。可在 must 稳定后补。 |
| **cut** | 皮肤/外星/节日变体；战利品箱与金币；蛋糕竞赛多人模式；夜视仪/机械猪等一次性 power-up；BP2 专属件（抓钩等） | **4 组** | 不影响原版主线物理；皮肤不复制受版权保护的美术（本文只复刻机制，美术继续代码绘制）。 |

**覆盖率。** 36 类中 must 25 + should 7 = 32（88.9%）；机械装置 31 类中 must+should = 31（100%），must = 25（80.6%）。达到“≥85% 主要装置”的目标（按 must+should 计）。

### 3.2 取舍说明

1. **D06/D07 放入 must/should 的边界**：动力轮是第 2 章之后的常见件，但现有 10 件里没有；没有它，“陡坡”关卡只能用引擎直接驱动普通轮，手感偏差大。因此 D06 进 must，D07（吸盘轮，贴墙）进 should。
2. **D13/D14 都进 must**：第 3 章“When Pigs Fly”的飞行关大量使用旋翼；只做机翼无法复刻悬停类关卡。
3. **D23 电伞进 should**：来源对它的力学解释不一致（Wiki 说“增加空气阻力”，攻略说“比小旋翼强”），必须先做黑伞 + 旋翼，再决定电伞是“阻力 + 升力”还是纯升力。
4. **D28/D29 照明进 should**：纯渲染/可见性，不影响物理测试；但第 6 章黑暗关需要它才能可玩。
5. **猪不供能不供扭矩**：Wiki 把 Ross 列在“引擎类型”下，攻略也说“需要引擎的部件只有在猪或引擎在车上时才工作”。但现有项目的关卡设计假定“无引擎的车不动”，把猪当 1 N·m 动力源会破坏既有 4 关。**决定：猪只作为乘员；需要引擎的部件必须有真正的引擎。** 在 §6 差距中记录。

---

## 4. 每个装置的物理模型

本章按装置逐条给出质量、关节、力公式、作用点、参数与 planck 用法。§4.0 是前置拓扑，§4.1 是全局参数与校准目标，§4.2 起是具体装置。

## 4.0 拓扑前置：从“单 chassis”到“每格一个 body + 焊缝图”

这是全部 must 装置的前置条件，必须最先做。

### 4.0.1 数据结构

```ts
// 仅示意，不要求照抄命名
interface PartNode {
  id: number;
  kind: PartKind;
  col: number; row: number;
  rot: 0 | 1 | 2 | 3;
  body: Body;              // 每个放置格一个刚体
  welds: WeldJoint[];      // 与四邻的焊缝
  device?: DeviceState;    // 瓶/箭/伞/弹簧/分离器的运行时状态
}

interface WeldEdge {
  a: number; b: number;     // 相邻格
  joint: WeldJoint;
  breakImpulse: number;     // 木/铁不同
}

interface VehicleGraph {
  nodes: Map<number, PartNode>;
  welds: WeldEdge[];
  joints: Joint[];          // 轮 Revolute、气球 Rope、弹簧 Prismatic、绳 Rope
  root: Body;               // 质量最大的框，作为位姿/遥测参考
  envelopeBodies: Body[];   // 气球本体（不在网格里）
}
```

### 4.0.2 建造规则

- 每个放置格对应一个动态 body；非轮方块用 `Box(0.29, 0.29)`（0.58 m 边长，留 0.04 m 缝），密度 = `m / 0.3364` kg/m²；轮格直接生成轮 body，密度 = `m / (πr²)`，不再生成额外的格 body。
- 四邻相邻的两格之间建 `WeldJoint`：`frequencyHz: 0`（刚性）、`dampingRatio: 0`、`collideConnected: false`。**不要用默认的软焊缝**，否则 10:1 质量比会“橡皮车”。
- 轮子不是焊缝：轮 body 与相邻框 body（同格或上方框）用 `RevoluteJoint`，锚点在轮心。
- 气球不是焊缝：见 §4.5。
- 弹簧不是焊缝：见 §4.9。
- 绳不是焊缝：见 §4.10。
- 分离器不是焊缝本身：它拥有相邻的焊缝集合，激活时销毁这些 `WeldJoint`。

### 4.0.3 破坏/分离的统一入口

```ts
queueBreak(edge)         // 碰撞冲量超阈值
queueDetonate(node)      // TNT
queueDetach(node)        // 分离器
queueCutRope(joint)      // 绳
```

所有队列在 `world.step()` **之后**统一处理；绝不能在 `post-solve` 回调里 `destroyBody`/`destroyJoint`（planck.js 会在迭代中访问已释放对象，直接崩）。处理顺序固定为：先销毁 joint，再销毁 body，最后重建 root 与总质量。

### 4.0.4 遥测

- `root` = 框架中质量最大者；`pose = root.getPosition()/getAngle()`。
- `totalMass = Σ 部件 body.getMass()（不含气球）+ Σ 气球 body.getMass()`。
- `airspeed` 用 root 的速度；气动力按每个面自己的 `getLinearVelocityFromWorldPoint` 采样。
- 现有 `Vehicle.telemetry` 字段不变，新增 `graph` 与 `broken` 计数，避免渲染层大改。

### 4.0.5 planck.js 坑（拓扑层）

| 坑 | 现象 | 处理 |
| --- | --- | --- |
| 在回调里销毁 body | 崩溃/NaN | 只入队，step 后处理 |
| `WeldJoint` 默认软 | 车体拉伸、轮距漂移 | `frequencyHz: 0`；8 次速度迭代；质量比 ≤10:1 |
| `world.destroyBody` 连带销毁 joint | 悬空引用 | 先收集 `body.getJointList()`，逐个置空引用 |
| 逐帧 `new Vec2` | GC 抖动 | 复用临时向量；planck 的 `applyForce` 立即读取，不保留引用 |
| 相邻 fixture 相互碰撞 | 抖动/自挤 | 焊缝 `collideConnected: false`；不要用负 `filterGroupIndex`（分离后的碎片会互穿） |
| 质量更新 | 拆件后 `getMass()` 不变 | 销毁 body 后重新汇总；不要对已建 fixture 调 `setMassData` 再改 fixture |

```mermaid
flowchart LR
  F1[Frame body] -- WeldJoint --> F2[Frame body]
  F2 -- WeldJoint --> E[Engine body]
  F2 -- WeldJoint --> T[TNT body]
  F2 -- RevoluteJoint --> W[Wheel body]
  F1 -- RopeJoint --> B[Balloon body]
  F2 -- PrismaticJoint --> S[Spring seat body]
  F1 -. Detacher cuts edges .-> F2
```

---

## 4.1 标定目标与参数总表

所有“原版没有公开数值”的常数，都按下面的可玩性目标反推；修改任何常数必须重跑 §7 对应测试。

| 目标 | 数值 | 用途 |
| --- | --- | --- |
| 单个气球净升力 | `26.28 N`（1.696 kg） | 气球数量规则：`n ≥ m/1.696` |
| 最小三轮车质量 | `4.45 kg`（3 框+2 轮+V2） | 3 个气球能吊起 |
| 飞机在 16 m 跑道内起飞 | 推力 `67.3 N`，离地 `≈9.4–9.9 m/s`，滑跑 `≈5–6 m`（不含/含猪） | D08–D10/D24 |
| 滑翔比 | ≥ 3:1（目标 6–9） | D24/D25 |
| 汽水瓶 | 对 4.45 kg 车 `Δv = 4.5 m/s` | D16 |
| 火箭 | 对 4.4 kg 车 `Δv ≈ 16.9 m/s` | D17 |
| TNT | 1 kg 猪在 0.3 m 处 `Δv ≈ 18.6 m/s`；3 kg 车在 0.4 m 处 `Δv ≈ 5.6 m/s` | D18 |
| 弹簧 | 2 kg 负载、压缩 0.12 m → `v = 5.48 m/s`，储能 `30 J` | D19 |
| 伞 | 3 kg 车终端速度 `5.76 m/s` | D22 |
| 风扇 | `24 N` | D12 |
| 直升机旋翼 | V8 时 `134 N`；V2 时 `68 N` | D14 |

### 4.1.1 质量、尺寸、惯量

| ID | m (kg) | 几何 | 惯量 I (kg·m²) | 摩擦/阻尼 |
| --- | --- | --- | --- | --- |
| D01 | 0.90 | Box 0.58×0.58 | `m(0.58²+0.58²)/12 = 0.0505` | μ=0.82，e=0.01 |
| D02 | 2.20 | Box 0.58×0.58 | 0.1234 | μ=0.82，e=0.01 |
| D03 | 0.60 | Circle r=0.30 | `½mr² = 0.0270` | μ=1.15，e=0.03 |
| D04 | 1.05 | r=0.30 | 0.0473 | μ=1.35 |
| D05 | 0.35 | r=0.19 | 0.0063 | μ=1.05 |
| D06 | 0.95 | r=0.30 | 0.0428 | μ=1.30，τ=2.4 |
| D07 | 1.15 | r=0.30 | 0.0518 | μ=2.20，τ=2.0 |
| D08 | 0.55 | Box 0.46×0.46 | 0.0194 | — |
| D09 | 0.85 | 0.46×0.46 | 0.0300 | — |
| D10 | 1.25 | 0.46×0.46 | 0.0441 | — |
| D11 | 0.15 | 0.40×0.40 | 0.0040 | — |
| D12 | 0.50 | 0.46×0.46 | 0.0176 | 风盘 A=0.283 |
| D13 | 0.35 | 0.40×0.40 | 0.0093 | A=0.503 |
| D14 | 0.90 | 0.60×0.60 | 0.0540 | A=2.545 |
| D15 | 0.40 | 0.46×0.46 | 0.0141 | — |
| D16 | 0.35 | 0.26×0.46 | 0.0081 | — |
| D17 | 0.50 | 0.26×0.46 | 0.0116 | — |
| D18 | 0.80 | Box 0.58×0.58 | 0.0449 | — |
| D19 | 0.35 | 0.46×0.46 | 0.0123 | k 见 §4.9 |
| D20 | 0.14 + 0.1157 | Sphere r=0.55（2D circle） | `0.4mR² = 0.0310` | CdA=0.447 |
| D21 | 2.00 | 0.40×0.50 | 0.068 | CdA=0.25 |
| D22 | 0.30 | 0.50×0.50 | 0.0125 | CdA 1.0/0.12 |
| D23 | 0.35 | 0.50×0.50 | 0.0146 | A=0.785 |
| D24 | 0.35 | 0.60×0.20 | 0.0117 | S=0.75 |
| D25 | 0.25 | 0.50×0.20 | 0.0060 | S=0.55 |
| D26 | 0.12 | 0.30×0.30 | 0.0018 | — |
| D27 | 0.08 | 无碰撞盒 | — | — |
| D28 | 0.25 | 0.30×0.30 | 0.0038 | — |
| D29 | 0.20 | 0.30×0.30 | 0.0030 | — |
| D30 | 0.50 | 0.40×0.40 | 0.0133 | 行程 0.35 |
| D31 | 0.40 | 0.40×0.40 | 0.0107 | 范围 1.2 |
| D32 | 1.00 | 0.50×0.50 | 0.0417 | — |
| D33 | 3.00 | 1.86×1.24 | ≈1.25 | — |
| D34 | 5.00 | 0.50×0.50 | 0.208 | — |
| D35 | 0.30 | 0.40×0.50 | 0.0103 | — |
| D36 | 0.25 | 0.40×0.40 | 0.0067 | — |

> 表格里的惯量是**均匀刚体近似**；实现时直接给 fixture 设密度并 `resetMassData()`，让 planck 计算，别手填 `setMassData`（除非要抵消重心偏移）。

---

## 4.2 框架与轮子

### D01/D02 木框 / 铁框

- **质量**：0.9 / 2.2 kg；尺寸 0.58×0.58×（2D 无厚度）。
- **焊缝**：四邻 WeldJoint；木框 `breakImpulse = 12 N·s`，铁框 `40 N·s`。
- **破坏规则**：接触法向冲量（`post-solve` 的 `Σ normalImpulses`）超过阈值，或 TNT 递送冲量超过 `8 / 30 N·s` → 移除该格 body 与所有相连焊缝；碎片按当前速度飞出（不额外加力）。
- **与原版**：木/铁只差质量与耐久（【攻略】原话：“如果车太重选木，如果太脆选铁”）。
- **planck**：`WeldJoint` 的 `referenceAngle` 要按两 body 初始角度差设置；否则第一帧会“弹正”。`body.getJointList()` 返回的是 `JointEdge`，取 `jointEdge.joint`。

### D03/D04/D05 木轮 / 铁轮 / 小轮

- **几何**：r = 0.30 / 0.30 / 0.19；质量 0.60 / 1.05 / 0.35；摩擦 1.15 / 1.35 / 1.05。
- **关节**：`RevoluteJoint`（`collideConnected:false`），锚点 = 轮心；轮 body 的 `angularDamping = 0.07`。
- **驱动**：见 §4.3 的扭矩分配。轮子本身不产生力，靠关节马达；地面摩擦把扭矩变成牵引力。
- **最大牵引**：`F_max = μ N`；`N` 由法向接触自动给出。3 kg 车、μ=1.15 → 53.5 N，远大于引擎的 27 N，所以正常路面不打滑；冰面（μ<0.15）会打滑。
- **滚动阻力**：用 `wheelBody.setAngularDamping(0.07)` + 车体 `linearDamping=0.035`（现有值）；不要额外加“魔法摩擦力”。
- **planck 坑**：轮半径 0.30 略小于半格 0.31，轮底比框底高约 0.01 m；`minBottom` 要按“框 0.29 / 轮 0.30”分别计算，否则出生时穿地或悬空 1 cm。

### D06 动力轮 / D07 吸盘轮

- **质量/半径**：0.95 / 1.15 kg，r=0.30。
- **驱动扭矩**：2.4 / 2.0 N·m（**每轮上限**），仍需引擎供能；不供能时是普通轮（可自由滚动）。
- **摩擦**：1.30 / 2.20。吸盘轮的“贴墙”在 2D 里只能表现为“可爬很陡的斜坡”：可稳定爬升的最大坡度 `tanθ = μ` → 52° / 65°；真正的 90° 墙做不到（链式地形在竖直段会失去法向支撑）。这是 §6 的已知差距。
- **planck**：马达扭矩是 `setMaxMotorTorque(N·m)`；目标速度 `setMotorSpeed(ω)`，符号决定方向。**不要**用 `applyForce` 直接推轮子，否则轮子不转、视觉穿帮。

---

## 4.3 引擎与传动（D08–D11）

### D08/D09/D10 三档引擎

| 引擎 | 原版名 | m (kg) | 轮端扭矩 τ (N·m) | 螺旋桨推力 (N) | 垂直涵道推力 (N) |
| --- | --- | --- | --- | --- | --- |
| D08 | V2 / Electric Motor / 绿 | 0.55 | 3.0 | 10 | 34 |
| D09 | V4 / Gearbox Engine / 灰 | 0.85 | 5.0 | 22 | 58 |
| D10 | V8 / 红 | 1.25 | 8.2 | 40 | 92 |

**公式。**

- 螺旋桨推力（涵道/螺旋桨统一写法）：
  `T_prop = 2 ρ A_p v_i²`，`A_p = 0.10 m²`，`v_i = 4.2 / 6.3 / 8.5 m/s` → 9.9 / 22.2 / 40.5 N（与现有 `10/22/40` 对齐）。
  作用点 = 引擎格中心，方向 = 引擎朝向（`quarter` 0/2 为 ±x）。
- 垂直涵道（引擎旋转 90°/270°）：
  `T_vert = 2 ρ A_v v_i²`，`A_v = 0.10 / 0.17 / 0.27 m²`，`v_i = 7.8 m/s` → 34.1 / 57.9 / 92.0 N（与现有 `34/58/92` 对齐）。
  作用点 = 引擎格中心，方向 ±y。
- 引擎本身不产生“车体推力”，只给轮关节提供扭矩、给螺旋桨/涵道提供推力。**不要**再同时给车体加一个前进力（现有代码对 quarter 0/2 会既驱动轮又加 prop 力，这是对的；但对 90/270 只加垂直力，不驱动轮，也对）。

**传动（必须改的部分）。**

现有代码：每个轮关节的 `maxMotorTorque = Σ引擎扭矩`，即**轮子越多总推力越大**（不守恒）。改为：

```
τ_group = Σ engines τ                             // 猪不供能，见 §3.2
n_drive = 被驱动轮数（普通轮 + 动力轮 + 吸盘轮，且该组有引擎）
τ_wheel = τ_group / n_drive                       // 平均分配
joint.setMaxMotorTorque(min(τ_wheel, wheel.τ_max))
joint.setMotorSpeed(-40 * throttle * sign)        // rad/s；sign 由 D11 决定
```

- 线速度上限：`v_max_wheel = 40 × 0.30 = 12 m/s`；超过后马达反拖（自然的“电子限速”）。
- 扭矩分配后，4 框+V8+2 轮的飞机总轮推力从 `2×8.2/0.3 = 54.7 N` 降到 `27.3 N`；加上螺旋桨 40 N，总推力 67.3 N，推重比 0.51–0.58，滑跑约 5–6 m 离地（§5.2），仍在 16 m 跑道内。**这是一个有意的修正**：原版不会因为多装一个轮子就多一份功率。
- 引擎开关：`engineOn` 布尔；关闭时 `maxMotorTorque=0`、螺旋桨 0。

### D11 换向器 Gearbox Switch

- 质量 0.15 kg；无扭矩。
- 效果：`sign = -sign`，作用于同组所有被驱动轮；纯逻辑件，不建关节。
- 原版“不能阻止它反向”（【攻略】），即开关是 toggle，不是按住。
- **不是变速箱**：原版没有齿比选择；D09 的 “Gearbox Engine” 只是中档引擎的名字，不要实现多档传动。

**planck 坑。**

- `RevoluteJoint.setMotorSpeed` 的单位是 rad/s，正负号与 bodyA→bodyB 的相对角速度方向有关；用测试固定“前进 = 负号”（现有代码就是 `-ENGINE_WHEEL_SPEED`）。
- 同一帧里对同一 joint 多次 `setMaxMotorTorque` 以最后一次为准；把所有轮的设置集中在 `applyForces` 末尾。
- 马达在 `world.step` 内求解；不要在 `post-solve` 里改马达参数。

---

## 4.4 推进装置（D12–D17）

### D12 电风扇 Fan

- 质量 0.50 kg；风盘面积 `A_f = 0.283 m²`（R=0.30）；效率 `η_f = 0.95`；诱导速度 `v_i = 4.0 m/s`。
- 公式：`T_fan = η_f · 2 ρ A_f v_i² = 0.95 × 2 × 2.8 × 0.283 × 16 = 24.1 N`。
- 作用点 = 风扇格中心，方向 = 朝向；`quarter` 决定 ±x/±y。
- 开关：全局 `fanOn` 或单件；需要引擎在组内（原版“需要引擎的部件只有在猪或引擎在车上时才工作”【攻略】；本项目按 §3.2 决定，猪不算动力源）。关闭时 `T=0`，仍有 `CdA=0.12` 的阻力（风扇壳体）。
- 反作用扭矩：风扇不产生明显扭矩，忽略；不要给车体加角冲量（原版风扇不会让车自转）。
- **planck**：每帧 `applyForce`，不要用冲量；`applyForce` 在下一次 `step` 后清零，所以每个子步都要加（现有代码的结构正确）。

### D13 小旋翼 / D14 直升机旋翼 / D23 电伞

统一用**动量理论**，只有盘面积、效率和轴功率不同：

```
P   = τ_engine · ω_rotor                 // W，轴功率
T   = (2 ρ A η P²)^(1/3)                 // N，理想悬停拉力
```

| 装置 | R (m) | A (m²) | η | ω (rad/s) | V2 (τ=3) | V4 (τ=5) | V8 (τ=8.2) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D13 小旋翼 | 0.40 | 0.503 | 0.60 | 50 | 28.4 N | 39.9 N | 55.4 N |
| D23 电伞 | 0.50 | 0.785 | 0.95 | 50 | 44.7 N | 62.8 N | 87.4 N |
| D14 直升机旋翼 | 0.90 | 2.545 | 1.00 | 50 | 68.4 N | 96.2 N | 133.8 N |

- 作用点 = 旋翼格中心；方向 = 旋翼轴（默认 +y，可旋转）。
- 反作用扭矩：`τ_reaction = 0.25 · τ_engine`，方向与旋翼转向相反；用 `body.applyAngularImpulse(τ_reaction·Δt)` 或 `applyTorque`。0.25 是“尾桨/支架分担”的标定值，不是原版数据。
- 供能：无引擎时 `T=0`；D23 的“黄伞”在无供能时仍可当黑伞用（打开 → `CdA=1.0` 阻力），这是对来源矛盾（Wiki 说阻力、攻略说升力）的折中。
- 倾斜：旋翼/电伞的推力方向跟随 `quarter`，因此可用 90° 旋翼做“侧推”；不做周期变距。
- 与机翼的交互：旋翼的滑流不加速机翼（2D 无下洗场），只叠加力；在 §6 记录。
- **与攻略的差异**：攻略称小旋翼“无引擎也能勉强带猪”，本文统一要求引擎供能（无引擎 `T=0`），以保持“引擎依赖件”规则一致；在 §6 记录。

**planck 坑。**

- 旋翼不应是 `isSensor`，否则撞地形不反馈；给一个小圆 fixture（r=0.05）或直接无碰撞盒，避免与框重叠。
- `applyTorque` 同样每步清零；每子步施加。
- 大推力 + 轻 body 会让 CCD 抖动；旋翼格 body 质量 ≥0.35 kg，`isBullet=false`。

### D15 风箱 Bellows

- 质量 0.40 kg；单次冲量 `J_b = 6 N·s`；时间常数 `τ_b = 0.25 s`；峰值 `F0 = J/τ = 24 N`。
- 力曲线：`F(t) = (J/τ) e^{-t/τ}`，当 `F < 1 N` 结束（约 0.8 s）；冷却 0.4 s；可重复。
- 作用点 = 风箱格中心，方向 = 朝向；不需要引擎（【Wiki】“短的、中等推力脉冲”）。
- 与原版：原版是“蓝色按钮”触发（【Wiki】/【攻略】），这里用同一激活通道。
- **planck**：用 `applyForce` 跑曲线，不要一次性 `applyLinearImpulse`，否则没有“吹”的过程；冲量总量仍可用 `∫F dt = J` 验证。

### D16 汽水瓶 Soda Bottle

- 质量 0.35 kg；总冲量 `J_s = 20 N·s`；`τ_s = 0.22 s`；`F0 = 90.9 N`；当 `F < 3 N` 截止（约 0.78 s）。
- 公式：`F(t) = (J_s/τ_s) e^{-t/τ_s}`；`Δv = J_s / m`（沿瓶口方向）。对 4.45 kg 车：`4.5 m/s`；两瓶：`9.0 m/s`。
- 物理来源：冷气体推进 `J = m_gas · v_e`；20 N·s 相当于 0.12 kg 气体以 167 m/s 喷出（游戏化取值，见 §4.1 校准）。
- 作用点 = 瓶口格中心；方向 = `quarter`；**可旋转**（【攻略】“瓶子和火箭可以点按旋转”）。
- 绿/黑：**完全同参数**，只是激活分组不同（【Arqade】“no functional difference ... separate blasts”；【攻略】“green and black have the same properties”）。
- 一次性：激活后 `spent=true`，不再产生力；视觉上保留空瓶。
- **planck**：瓶体仍是焊缝的一部分；冲量作用在瓶体上（等于作用在整车上）。不要用 `applyLinearImpulse` 一次性加，否则与“短时推力”的观感不符；用 `F(t)` 每子步加。

### D17 火箭 Rocket

- 质量 0.50 kg；推力 `T_r = 55 N`（现有）；燃烧 `t_burn = 1.35 s`；总冲量 `J_r = 74.25 N·s`。
- 作用点 = 火箭格中心，方向 = 朝向；一次性。
- 燃烧结束：**脱落**——销毁与箭体相连的 WeldJoint（不是销毁 body），给箭体一个 `0.2 N·s` 的沿推力方向的小冲量，让它飞走；整车质量减少 0.5 kg。
- TNT 变体：燃烧结束后按 D18 的 `0.6 × J0` 爆一次（【攻略】“TNT-variant ... explodes after firing ... similar to TNT but weaker”）。
- 红/蓝相同（【攻略】明确“there are no differences between the red and blue rocket”）。
- **planck**：35 个子步的 `applyForce` 累计冲量应为 74.25 ±5%；脱落发生在第 81 步（1.35×60）之后、同一帧的力清零前；不要在燃烧中销毁 body。

---

## 4.5 浮力与配重（D20/D21）

### D20 气球 Balloon

沿用 `AERO-DESIGN.md` §2 的数值，不重复推导：

```
V      = 4/3 π R³ = 0.697 m³
F_buoy = ρ V g = 30.25 N          （向上，作用于球心）
m_He   = 0.166 V = 0.1157 kg
m_env  = 0.14 kg
F_net  = F_buoy − (m_He + m_env) g = 26.28 N   （每球净升力，1.696 kg）
F_drag = ½ ρ C_d A |v| v, C_d=0.47, A=πR²=0.950, CdA=0.447
```

- **连接**：`RopeJoint`（最大长度 0.78 m），不是刚性 `DistanceJoint`。原版气球是“绳+球”，会摆、会滞后；现有可能被改坏的一点是绳长固定导致球像焊在车上。`RopeJoint` 只限制最大距离，松弛时不施力，正好表达“绳子”。
- **堆叠**：单/双/三球是**一个零件**（【攻略】“single, double and triple balloon each count as 1 part”），物理上是 1/2/3 个 envelope body，各自有浮力、阻力、绳。三球 = 3 × 26.28 = 78.8 N 净升力。
- **破裂**：气球是 sensor（不与地形碰撞），每步检查 `balloonBody.y − R ≤ terrain.height(balloonBody.x) + 0.02`，或与地形接触（如果给非 sensor），满足则 `pop`：销毁该 envelope 与其 RopeJoint，整车质量减少 `m_He + m_env`。原版“撞地形会破”（【Wiki】）。
- **主动放气**：点击气球 → 同 `pop`，但不产生爆炸；用于精确着陆。
- **交互**：气球不驱动轮；气球数量只通过总质量/浮力影响加速度。多个气球在不同格 → 不同力臂，产生真实力矩（现有 AERO §2.1 已论证）。
- **沙袋**：见 D21。
- **planck 坑**：
  - sensor 不产生 contact；不要用 `begin-contact` 判破裂，直接做地形高度检查（`Terrain.height(x)` 已有）。
  - `RopeJoint` 的 `maxLength` 必须 > `linearSlop`（默认 0.005），0.78 没问题；运行中不要改 `maxLength`（planck 文档明确会非物理）。
  - 气球 body 的质量用 `setMassData` 设 `m_env + m_He`，惯量 `0.4 m R²`；不要给 fixture 设密度（sensor 不参与质量时容易漏）。
  - 气球绳的锚点用 `localAnchorA/B`；当前 `DistanceJoint` 的 5 参构造可用，但 `RopeJoint` 建议用 def 对象。

### D21 沙袋 Sandbag

- 质量 2.0 kg；尺寸 0.40×0.50；`CdA=0.25`。
- 安装：焊在框下（或挂在气球绳上）；**释放**：销毁焊缝/绳，给一个小分离冲量 `0.3 N·s`，变成自由 body（继续受重力/阻力）。
- 用途：`2.0 kg × g = 31 N`，略大于一个气球的净升力 26.28 N；所以“一袋沙袋 ≈ 抵消 1.2 个气球”。两袋沙袋能压住两个气球。
- 原版“沙袋是气球的反面”（【攻略】），可无限堆叠，释放后不回收。
- **planck**：释放后的沙袋要保留在原 collision group；不要设 sensor，否则会穿过地形。

---

## 4.6 伞（D22/D23）

### D22 黑伞

- 质量 0.30 kg；打开 `CdA_open = 1.0`（现有 `UMBRELLA_DRAG_CDA`），关闭 `CdA_closed = 0.12`。
- 力：`F_d = ½ ρ CdA |v| v`，作用点 = 伞格中心；因为伞在车顶，力臂会产生“翻正”力矩（原版“把车翻正”【GiantBomb】）。
- 开伞时间 0.15 s（线性插值 CdA），避免瞬时冲击。
- 终端速度（3 kg 车）：`v_t = √(2mg/(ρCdA)) = 5.76 m/s`；5 kg 车：7.44 m/s。原版伞能让人从高处安全落地，这个量级吻合。
- 手动：点击/按钮；不需要引擎。耐久：`|F_d| > 600 N` 时撕裂（可剪掉，先不做）。
- **planck**：`applyForce` 在 `body.getWorldPoint(伞格)`，不要 `applyForceToCenter`；否则没有翻正力矩。

### D23 电伞（黄）

- 质量 0.35 kg；`CdA=1.0`；额外升力用 §4.4 的旋翼公式：R=0.50、A=0.785、η=0.95、ω=50 → 44.7/62.8/87.4 N（V2/V4/V8）。
- 供能：需要引擎；关闭时等价黑伞（可开伞减速），但无升力。
- 来源矛盾处理：Wiki 说“增加空气阻力”，攻略说“比小旋翼强、比直升机旋翼弱”。本文取**两者兼有**：阻力 + 升力；这是唯一能同时满足两条来源的模型。实现时把升力系数设为可调 `eUmbrellaThrustScale=1.0`，便于按测试调。
- **与原版差距**：原版电伞有“方向略偏”的不对称，2D 不做随机偏移；用固定 2° 安装偏角代替。

---

## 4.7 机翼与尾翼（D24/D25）

完全沿用 `src/aero.ts` 的 2D 条带模型（`AERO-DESIGN.md` §4）：

```
w = −v_surface
α = atan2(w·n, |w·c|)                  // c=弦向，n=法向
C_L = C_L0 + C_Lα α                   (|α| ≤ α_stall)
C_D = C_D0 + k C_L²
L = ½ ρ |w|² S C_L
D = ½ ρ |w|² S C_D
F = L·liftDir + D·ŵ
```

| 参数 | D24 机翼 | D25 尾翼 |
| --- | --- | --- |
| S (m²) | 0.75 | 0.55 |
| C_L0 | +0.20 | −0.28 |
| C_Lα (/rad) | 5.0 | 3.4 |
| α_stall | 14° | 16° |
| C_D0 | 0.022 | 0.030 |
| k | 0.055 | 0.050 |
| 安装角 | +5° | 0° |
| 质量 | 0.35 | 0.25 |

- 作用点 = 翼格中心；`getLinearVelocityFromWorldPoint` 采样（含俯仰率 → 自然俯仰阻尼）。
- 多翼线性叠加；不做翼间干扰/下洗。
- 材质（木/铁）：只改质量（0.35/0.65）与破坏阈值，不改气动。
- 尾翼的负 `C_L0` 是“固定下压升降舵”，提供纵向静稳定；不要额外加“自动回正力矩”。
- **planck 坑**：`airfoilForces` 的 `chordAngle` 必须包含 `body.getAngle() + quarter·π/2 + incidence`；漏掉 incidence 会让配平点偏 5°。失速后的 `flatPlate` 项要保留，否则大迎角升力无限增长。

---

## 4.8 TNT（D18）

- 质量 0.80 kg；尺寸 0.58×0.58。
- **触发**：手动按钮；或接触法向冲量 `Σ|J_n| > 3 N·s`（坑洼撞击）。TNT 自身不因普通落地爆炸（原版“撞到坎会炸”【GiantBomb】）。
- **爆破模型**（径向冲量，不是“力”）：

```
r   = |p_body − p_TNT|
J(r)= J0 · e^(−r/λ),   J0 = 26 N·s, λ = 0.9 m, r ≤ 2.5 m
Δv  = J(r)/m_body
方向 = normalize(p_body − p_TNT)
```

- 数值：1 kg 猪在 0.3 m → `J=18.6 N·s`，`Δv=18.6 m/s`；3 kg 车在 0.4 m → `J=16.7`，`Δv=5.6 m/s`；4.45 kg 车 → `3.7 m/s`。与 WIRED 的视频量级（木箱碎片 ~15 m/s）同阶。
- **作用点与力矩**：把爆破中心**夹取到该 body 的 AABB**（`fixture.getAABB(0)`），得到最近点 `q`；`applyLinearImpulse(J·dir, q)`。这样 `r×J` 自然产生翻滚，而不是随机角冲量。
- **破坏**：递送冲量 `J(r)` 超过阈值 → 木框 8 N·s、铁框 30 N·s；TNT 自身销毁；相邻 TNT 链式引爆（延迟 0.05 s，避免同帧递归）。
- **速度钳制**：`|Δv| ≤ 30 m/s`，防止数值爆炸；planck 的 `v_max=46` 是全局兜底，TNT 不应依赖它。
- **planck 坑**：
  - `world.queryAABB` 的回调对每个 fixture 调用一次；同一 body 多 fixture 会重复，用 `Set<Body>` 去重。
  - 爆炸必须**入队**，在 `world.step` 之后执行；在 `post-solve` 里直接销毁会导致 use-after-free。
  - `ContactImpulse.getNormalImpulses()` 是数组，长度 = 流形点数；求和，不要取 `[0]`。
  - 爆破后要重算 `totalMass` 与 `root`；否则遥测里的 T/W 会失真。

---

## 4.9 弹簧（D19）

弹簧同时是**悬挂**和**弹射器**，用两段刚度 + 一个锁存器表达。

- 质量 0.35 kg；行程 `δ ∈ [0, 0.12] m`；静止长度 `L0 = 0.34 m`。
- 刚度：
  - 第一阶段（乘坐/悬挂）：`k1 = 1500 N/m`，`0 ≤ δ ≤ 0.04`；
  - 第二阶段（bump stop/弹射）：`k2 = 9000 N/m`，`0.04 < δ ≤ 0.12`。
- 阻尼：`c = 15 N·s/m`（临界阻尼附近，避免永久抖动）。
- 力：`F_s = k(δ)·δ + c·δ̇`，沿弹簧轴，作用在两个锚点（对座为 −、对底座为 +，等大反向）。
- 静态下沉：2.35 kg 负载 → `δ = mg/k1 = 0.024 m`（24 mm），有可见悬挂行程。
- 释放：锁存器打开后，弹簧从当前 δ 自然伸直到 0；储能
  `E = ½k1·min(δ,0.04)² + ½k2·max(0,δ−0.04)²`。
  δ=0.12 时 `E = 0.5·1500·0.04² + 0.5·9000·0.08² = 1.2 + 28.8 = 30 J`。
- 对 2 kg 负载：`v = √(2E/m) = 5.48 m/s`，跳高 `v²/2g = 0.97 m`；对 3.35 kg 弹簧车：`v=4.23 m/s`，跳高 0.58 m。符合“弹簧跳跳车”的观感。
- 安装：`PrismaticJoint` 限制轴向，`lowerTranslation=-0.12, upperTranslation=0`；弹簧力手动加（不要用马达模拟弹簧，马达是恒速/恒力，不是胡克定律）。
- 旋转 180°：让弹簧口朝上，猪可以坐在里面（【攻略】）。
- **planck 坑**：
  - `PrismaticJoint` 的轴是 bodyA 的局部轴；锚点/轴必须用局部坐标。
  - `maxMotorForce` 是 prismatic 的字段名（不是 torque）；本文不用马达。
  - 两段刚度在 δ=0.04 处不连续，用 5 mm 线性过渡，避免求解器抖动。
  - 弹簧两端如果都是同一整车的一部分，PrismaticJoint 会让它们不能相对转动；这是想要的（弹簧只沿轴动）。

---

## 4.10 分离器与绳索（D26/D27）

### D26 分离器 Detacher

- 质量 0.12 kg；无碰撞盒（或 0.30×0.30）。
- 建造：连接最多 4 个相邻部件（【攻略】“detacher can connect 4 parts”）。
- 激活：销毁该格与相邻格之间的所有 `WeldJoint`；对两侧各加 `0.5 N·s` 的分离冲量（沿分离法线），避免碎片重叠。
- 一次性；可用来“按住按钮不放”（【攻略】），因此激活后本体仍留在原侧，按钮保持按下。
- **planck**：分离后两侧可能是多 body 的组；不要重建 body，只删 joint。删完要立即重算 `root`（如果 root 被分到另一侧，选质量最大的新组）。

### D27 绳索 Rope

- 质量 0.08 kg；无碰撞盒；`RopeJoint`，`maxLength = CELL × span`，`span` = 两锚点相隔的格数（相邻两格 = 0.62 m，跨 n 格 = n×CELL）。
- 行为：只限制最大距离，松弛不施力；张力 `T = |getReactionForce(1/Δt)|`，`T > 400 N` 自动断裂；也可手动割断。
- 连接：两端各接一个 body/格；如果两端在同一个焊缝组里，绳是冗余的（允许，但没效果）。
- 用途：把拖车/气球/配重柔性连接；原版“可拉长，张力过大断裂”（【攻略】）。
- **planck**：`RopeJoint` 的 `maxLength` 运行中不可改（文档警告非物理）；要“收绳”就销毁重建 joint，且 new length ≥ 当前距离 − 0.05，避免瞬移。

---

## 4.11 工具与乘员（D28–D36）

| ID | 模型 | 参数/公式 | 备注 |
| --- | --- | --- | --- |
| D28 探照灯 | 无物理；渲染光锥 | 角度 50°，距离 12 m | 可触发按钮：进入触发器半径 0.4 m 即按下 |
| D29 车灯 | 无物理；需供能 | 同上，距离 8 m | 引擎关闭则灭 |
| D30 拳套 | `PrismaticJoint` + 力曲线 | 行程 0.35 m，`J=8 N·s`，`τ=0.08 s`，冷却 0.5 s | 力作用在拳套端；反作用在车身；无限次 |
| D31 吸盘 | 距离力 + 焊接 | `F=min(80, 120(r−0.15)) N`，范围 1.2 m；`r<0.15` 时 WeldJoint | 目标可为地形或其它 body；松开时删 joint |
| D32 猪 | 刚体 | m=1.0，0.50×0.50 | 不供能、不供扭矩（见 §3.2 决定） |
| D33 国王猪 | 刚体 | m=3.0，1.86×1.24 | 质量大，重心高，容易翻 |
| D34 金猪 | 刚体 | m=5.0 | 极重；用于压舱/配平关 |
| D35 蛋 | 刚体 | m=0.30 | 不对称，滚动阻力略大 |
| D36 糖果 | 刚体 | m=0.25 | 对称，可滚 |

- 拳套的力曲线与风箱同形：`F(t)=(J/τ)e^{-t/τ}`；`∫F dt = J`。
- 吸盘的力必须夹取，否则 1.2 m 外仍有 126 N，会把车猛拽；`r<r0` 时改为排斥（原版“太近会弹开”【攻略】），`F = −k(r0−r)`，上限 80 N。
- 所有乘员/收集物都参与总质量与碰撞，不参与驱动。

---

## 5. 组合原型

图例：`F` 木框，`M` 铁框，`w` 木轮，`W` 铁轮，`t` 小轮，`E` 引擎（V2/V4/V8 按编号），`B` 气球（单球），`b` 汽水瓶，`R` 火箭，`T` TNT，`S` 弹簧，`U` 黑伞，`Y` 电伞，`G` 机翼，`A` 尾翼，`D` 分离器，`P` 猪。行从上到下，列从左到右；`.` 为空。引擎可以放在框内同格（`E` 覆盖该框，框仍计入质量与焊缝）；`P` 坐在框内，不额外占格。

### 5.1 轮式车（D01/D03/D08）

```
........
.FEF....
.w.w....
```

（`P` 坐在任一框内，不额外占格；下表按含猪计算。）

- 图中 `E` 与第 3 格框同格，框仍计入；共 3 框。
- 质量：`3×0.9 + 2×0.6 + 0.55 + 1.0(P) = 5.45 kg`（不含猪 4.45）。
- 轮端：`τ=3/2=1.5 N·m` → 每轮 `5 N`，总 `10 N`；含猪 `a = 10/5.45 = 1.83 m/s²`（不含猪 2.25）。
- 极速：`40×0.30 = 12 m/s`。
- 预期：平路 1 s 内到 1.8 m/s，能上 10° 坡（`μ=1.15 > tan10°`）。
- 验收：`x(2s) > 3.5 m`；无翻车（`|angle| < 20°`）。

### 5.2 螺旋桨飞机（D10/D24/D25/D17）

```
.AGG....
.FFEFR..
.w..w...
```

- 质量：`4×0.9 + 1.25 + 2×0.6 + 2×0.35 + 0.25 + 0.5 + 1.0(P) = 8.5 kg`；不含猪 7.5。
- 轮推力：`8.2/2/0.30 ×2 = 27.3 N`；螺旋桨 `40 N`；总 `67.3 N`。
- `T/W = 67.3/(7.5×15.5) = 0.58`（不含猪）/ `67.3/(8.5×15.5) = 0.51`（含猪）；滑跑加速度 `≈8.9 / 7.9 m/s²`；离地速度 `≈9.4 / 9.9 m/s`；滑跑 `≈5.0 / 6.2 m`。
- 升力：10 m/s、5° 时两翼 `133.6 N` > 不含猪重量 `116.2 N`；含猪需约 `9.9 m/s`（`131.7 N`）。
- 预期：16 m 内离地，爬升率 > 1 m/s；尾翼把配平角稳定在 4–7°。
- 验收：`v_y > 0.5 m/s` 且 `y > 0.5 m` 在 40 m 内；无失速（α < 14°）。

### 5.3 滑翔机（D24/D25/D05）

```
.AGG....
.FFF....
.t.t....
```

- 质量：`3×0.9 + 2 机翼 0.70 + 2 小轮 0.70 + 0.25 = 4.35 kg`（含猪 5.35）。
- 12 m/s 时 `C_L = 2mg/(ρSv²) = 0.223`，`C_D = 0.0247`，`L/D = 9.0`；计入尾翼/机身阻力，目标 ≥6。
- 预期：从 20 m 高、12 m/s 投放，水平飞 60 m 以上才落地（滑翔比 ≥3 的最低要求是 20 m 水平掉 ≤6.7 m）。
- 验收：`Δy/Δx ≤ 1/3`；`α` 在 2–8°；不进入深失速。

### 5.4 气球吊车（D20/D21/D01）

```
.B.B....
FFFF....
.w.w....
```

（沙袋挂在 col3 框下，图中不画；此图的每个 `B` 代表一个**三球件**，不是单球。）

- 两个**三球**零件 = 6 个 envelope；净升力 `6×26.28 = 157.7 N`。
- 质量：`4×0.9 + 2×0.6 + 1×2.0(沙袋) + 6×0.2557 = 8.33 kg`；重量 `129.1 N`。
- 净加速度：`(157.7−129.1)/8.33 = 3.4 m/s²` 向上。
- 抛沙袋后：质量 6.33 kg，重量 98.1 N → `9.4 m/s²` 向上（很快）。
- 若载猪（+1 kg）：`a=(157.7−144.6)/9.33 = 1.4 m/s²`，仍上升；要更快就再加一个三球。
- 预期：能吊起 2 kg 沙袋 + 整车；抛袋后明显加速上升。
- 验收：初始 `a_y > 2 m/s²`；抛袋后 `a_y` 增加 > 3 m/s²。

### 5.5 火箭车（D17/D16）

```
.b.R....
FFFF....
.w.w....
```

- 质量：`4×0.9 + 2×0.6 + 0.35 + 0.5 = 5.65 kg`（含猪 6.65）。
- 汽水瓶：`Δv=20/5.65=3.5 m/s`；火箭：`Δv=74.25/5.65=13.1 m/s`。
- 预期：先点瓶获得初速，再点火箭；空中火箭脱落，车继续滑翔/翻滚。
- 验收：2 s 内水平位移 > 15 m；火箭在 1.35 s 后从车上消失（body 数 −1）。

### 5.6 弹簧跳跳车（D19/D05/D01）

```
.P......
FSF.....
t.t.....
```

- 质量：`2×0.9 + 0.35 + 2×0.35 + 1.0(P) = 3.85 kg`。
- 弹簧储能 30 J；若弹簧只承载猪（1.35 kg 的座+猪），`v=√(60/1.35)=6.7 m/s`，跳高 `1.44 m`。
- 预期：落地压缩 → 点按释放 → 整车/座弹起；连续弹跳不衰减到 0（每次落地重新压缩）。
- 验收：单次释放的 `ΔKE` 与 `E=30 J` 误差 ≤10%；2 kg 负载 `v=5.48±10%`。

### 5.7 TNT 爆破（D18/D02/D32）

```
........
MTP.....
........
```

- 质量：`2.2 + 0.8 + 1.0 = 4.0 kg`。
- 猪距 TNT 0.3 m：`J=18.6 N·s` → `Δv=18.6 m/s`；铁框距 0.5 m：`J=14.9` → `Δv=6.8 m/s`，铁框阈值 30 N·s 不碎。
- 预期：TNT 消失，猪飞出，铁框保留。
- 验收：TNT body 数 −1；猪 `|v| > 12 m/s`；铁框完好；木框版本碎裂。

### 5.8 空中分离（D26/D20/D24）

```
.BB.....
.FFDFF..
.w...w..
```

- 质量：`4×0.9 + 2×0.6 + 2×0.2557 + 0.12 = 5.43 kg`。
- 在 8 m/s、10 m 高时激活分离器：两半各自保留速度，气球半继续上升，机翼半滑翔。
- 预期：分离后两组的 `getPosition()` 距离在 1 s 内 > 1.5 m；两组都有限、都不 NaN。
- 验收：`joints` 数量减少 = 分离器相邻焊缝数；两半速度差 > 0.5 m/s。

---

## 6. 与原版的差距

### 6.1 尺度与时间

- **原版 1 格 ≈ 1 m，本项目 0.62 m**；同一速度下射程只有 0.62 倍。关卡目标必须按 §1.1 折算，不能直接抄原版“飞 50 m”。
- **重力 15.5 vs 原版 ~9.8**：下落更快、滞空更短；气动密度 2.8 是为补偿玩具尺度而调校的（AERO §1）。因此“相同质量/面积”的终端速度与原版不同，验收只认本项目公式，不认原版视频数值。
- 时间步固定 1/60；原版可能 1/50 或可变。所有计时（火箭 1.35 s、伞 0.15 s）按本项目步数取整。

### 6.2 2D 限制

| 原版 | 2D 近似 | 近似程度 |
| --- | --- | --- |
| 3D 车体、左右轮距 | 单排轮，侧向无翻车 | 无法复刻“侧翻”；只能前后翻 |
| 3D 气球体积/尾翼面积 | 圆/条带模型 | 升力/阻力同阶，细节丢失 |
| 吸盘轮贴墙 | 高摩擦爬陡坡 | 不能真上 90° 墙（§4.2） |
| 拳套/吸盘的 3D 碰撞 | 距离力 + 焊接 | 行为近似，观感差 |
| 电伞方向偏移 | 固定 2° 偏角 | 无随机性 |
| 建筑网格高度 | 6 行（现有） | 原版沙盒 5×7，接近 |
| 猪/蛋/糖果的滚动 | 刚体多边形 | 同阶 |
| 火焰/烟雾/碎片 | 只做物理碎片，不做粒子 | 视觉差距，不影响验收 |

### 6.3 物理模型差异（有意为之）

1. **猪不供能不供扭矩**（§3.2）：原版 Wiki 把猪列为引擎类型，攻略也说“猪或引擎”可让部件工作；但本项目 4 个现有关卡按“无引擎不动”设计，改掉会破坏关卡。折中：猪只作为乘员，需要引擎的部件必须有真正的引擎。
2. **引擎功率在轮间均分**（§4.3）：现有代码每个轮都吃满总扭矩，等于轮子越多越有劲；本文改为均分，飞机总推力从 95 N 降到 67.3 N，仍能在 5–6 m 内起飞。
3. **TNT 是径向冲量，不是爆炸力场**：原版是 3D 爆炸 + 碎片；2D 用 `J(r)` 冲量，省略破片与火焰。
4. **气球是 sensor**：不碰地形/车体，靠高度检查破裂；否则会被链式地形勾住（AERO §9 已有同样结论）。
5. **绳索用 RopeJoint**：只能拉不能推；原版绳子可能还有碰撞/缠绕，2D 不做。
6. **分离器只切焊缝**：不重建 body；如果未来要做“切成任意形状”，需要改成连通分量重建，成本更高。
7. **弹簧两段刚度**：原版是单个可见弹簧，行为包含悬挂 + 弹射；两段刚度是数值上的折中，参数在 §4.9。
8. **旋翼用动量理论**：原版没有公开推力曲线；本文用 `T=(2ρAηP²)^(1/3)`，由引擎扭矩决定升力，满足“引擎越强升力越大”的定性记载。
9. **没有燃料**：引擎无限工作；只有火箭/瓶子是一次性。原版也没有可见油箱。
10. **破坏阈值是游戏化的**：木/铁框的 `12/40 N·s` 不是材料常数，是为了“TNT 炸木框、铁框扛住、普通落地不碎”标定的。
11. **小旋翼/电伞统一要求引擎**：攻略称小旋翼“无引擎也能勉强带猪”，本文为保持“引擎依赖件”规则一致，令无引擎时 `T=0`（§4.4）。

### 6.4 与现有项目常量的关系

- `CELL = 0.62`、`GRAVITY = 15.5`、`AIR_DENSITY = 2.8`、`WHEEL_RADIUS = 0.30`、`ROCKET_THRUST = 55`、`UMBRELLA_DRAG_CDA = 1.0` 全部保留。
- 现有 `PARTS` 的 10 个 kind 全部保留，新增 kind 用新 ID；`engineSmall/engine/engineBig` 分别映射 D08/D09/D10，不改名称以免破坏存档/关卡。
- 现有 `assembleVehicle` 的“单 chassis”被 §4.0 替换；`Vehicle` 的公开字段（x/y/angle/vx/vy/mass/parts/wheels/...）保留为 `root` 的聚合视图，减少 `render.ts`/`main.ts` 改动。
- 现有 `AERO-DESIGN.md` §5 的 `10/22/40 N` 螺旋桨推力与本文一致；其 §5.1 的“两个轮关节各 8.2 N·m”与本文的“均分”不同，按本文修正后滑跑 5–6 m（其原文估 6–9 m），仍满足 16 m 跑道。

---

## 7. 验收矩阵

### 7.1 测试环境

- 运行：`bun test tests/devices.test.ts`（新增文件；不依赖 DOM、不启动 Vite）。
- 组装：测试直接调用物理层 `assembleFromBlueprint(blueprint, terrain)`，不走 `main.ts`。
- 步进：`for (let i=0;i<n;i++) step(1/60)`；所有断言在 `world.step` 之后读取 body。
- 地形：平地 `y=0`，或 `Terrain` 的简单两点链；不使用渲染。
- 容差：数值积分误差用 ±5%（简单力）或 ±10%（碰撞/爆炸/弹簧）；时间用 ±0.02 s（1 步）。
- 所有测试都必须检查 `Number.isFinite`，防止 NaN 假通过。

### 7.2 单装置测试（must 全覆盖）

| # | 装置 | 输入 | 期望 | 容差 |
| --- | --- | --- | --- | --- |
| T01 | D01 木框 | 2 框焊接，侧向 20 N 作用 1 s | 相对位移 < 2 mm；joint 数 = 1 | 硬阈值 |
| T02 | D02 铁框 | TNT 在 0.4 m 引爆 | 铁框 body 仍在；木框对照碎裂 | 硬阈值 |
| T03 | D03 木轮 | 10° 斜坡自由滚 2 s | `a = g sinθ/(1+I/(mr²))`，误差 | ±5% |
| T04 | D04 铁轮 | 1 N·m 扭矩，空载 | 角加速度 `τ/I`：铁轮 21.1、木轮 37.0 rad/s²；打滑阈值 `τ=μmg r` | ±5% |
| T05 | D05 小轮 | 相同扭矩 | 角加速度 `τ/I`，I=½mr² | ±5% |
| T06 | D06 动力轮 | 引擎开/关 | 开：`F=τ/r`；关：0 | ±5% |
| T07 | D08 V2 | 螺旋桨全油门 | 推力 10 N；轮端总扭矩 3 N·m | ±5% |
| T08 | D09 V4 | 同上 | 22 N / 5 N·m | ±5% |
| T09 | D10 V8 | 同上 | 40 N / 8.2 N·m | ±5% |
| T10 | D11 换向器 | 切换一次 | 轮马达 `ω` 符号反转 | 硬阈值 |
| T11 | D12 风扇 | 全开 1 s | 推力 24.1 N；无引擎时 0 | ±5% |
| T12 | D13 小旋翼 | V2 供能 | 28.4 N；V8 55.4 N | ±5% |
| T13 | D14 直升机旋翼 | V2/V4/V8 | 68.4 / 96.2 / 133.8 N | ±5% |
| T14 | D15 风箱 | 单次触发 | `∫F dt = 6 N·s`；冷却后可再用 | ±5% |
| T15 | D16 汽水瓶 | 单瓶，4.45 kg 车 | `Δv = 4.50 m/s`；绿/黑相同 | ±5% |
| T16 | D17 火箭 | 单箭，4.4 kg 车 | 冲量 74.25 N·s；1.35 s 后 body 消失 | ±5% / ±1 步 |
| T17 | D18 TNT | 1 kg 猪距 0.3 m | `Δv = 18.6 m/s`；TNT 消失 | ±10% |
| T18 | D18 破坏 | 木/铁框距 0.4 m | 木碎，铁存 | 硬阈值 |
| T19 | D19 弹簧 | 2 kg 负载，δ=0.12 m | `E=30 J`；`v=5.48 m/s` | ±10% |
| T20 | D20 气球 | 单球净升力 | `F_net=26.28 N`；3 球吊 4.45 kg 车 `a>0` | ±3% |
| T21 | D20 力矩 | 球装在车尾偏 0.62 m | 角加速度符号 = `r×F` | 符号 |
| T22 | D20 破裂 | 球降到地形高度 | 球 body 消失，总质量减 0.2557 kg | 硬阈值 |
| T23 | D21 沙袋 | 释放前/后 | 质量减 2.0 kg；按 `a=F/m−g` 重算，增量 ≈6 m/s² | ±5% |
| T24 | D22 黑伞 | 3 kg 车自由落体 | 终端速度 5.76 m/s | ±8% |
| T25 | D24 机翼 | 10 m/s、5° | 升力 `½ρv²SC_L`，CL=0.636 | ±5% |
| T26 | D24 失速 | 30° 迎角 | `C_L` < 线性外推的 50% | 硬阈值 |
| T27 | D25 尾翼 | 静稳定投放 | 配平角 2–8°；`dM/dα<0` | ±2° |
| T28 | D26 分离器 | 4 邻接焊缝 | 激活后 joint 数减少 4；两半速度分离 | 硬阈值 |
| T29 | D27 绳索 | 两端拉开 | 长度 ≤ maxLength+1 cm；张力 >400 N 断裂 | ±1 cm |

### 7.3 组合测试

| # | 场景 | 输入 | 期望 | 容差 |
| --- | --- | --- | --- | --- |
| C01 | 轮式车 | §5.1 蓝图，全油门 2 s | `x>3.5 m`，`\|angle\|<20°` | 硬阈值 |
| C02 | 螺旋桨飞机 | §5.2 蓝图，跑道 16 m | 40 m 内 `y>0.5 m` 且 `v_y>0.5` | 硬阈值 |
| C03 | 滑翔机 | §5.3 蓝图，12 m/s、20 m 高 | 水平 20 m 内掉高 <6.7 m（比 ≥3） | 硬阈值 |
| C04 | 气球吊车 | §5.4 蓝图 | 初始 `a_y>2`；抛袋后 `a_y` 增 >3 | ±10% |
| C05 | 火箭车 | §5.5 蓝图 | 2 s 内 `x>15 m`；火箭消失 | 硬阈值 |
| C06 | 弹簧跳跳车 | §5.6 蓝图 | 单次弹跳高度 >0.5 m；能量误差 ≤10% | ±10% |
| C07 | TNT 爆破 | §5.7 蓝图 | 猪 `\|v\|>12 m/s`；铁框完好 | 硬阈值 |
| C08 | 空中分离 | §5.8 蓝图 | 1 s 内两组距离 >1.5 m；都有限 | 硬阈值 |
| C09 | 气球净升力 > 车重 | 3 球 + 4.45 kg 车 | `a_y > 0` | 硬阈值 |
| C10 | 起飞推重比 | 飞机总推力/重量 | ≥0.5（滑跑）且 11 m/s 升力/重量 ≥1.1 | 硬阈值 |

### 7.4 回归保护（现有 4 关）

- 现有 4 个 blueprint 必须仍能组装、step 600 次、无 NaN、仍能移动。
- 现有 `AERO-DESIGN.md` §8 的 7 条测试必须继续通过；本文的“扭矩均分”会改变第 4 关的起飞距离，需把其阈值从“<40 m”保持（新值约 5 m，仍通过）。
- 渲染层只读 `Vehicle` 聚合字段；拓扑重构后字段语义不变。

---

## 8. 实施顺序

### P0 — 拓扑与遥测（必须先做）

1. 每格一个 body + WeldJoint 焊缝图；轮 Revolute、气球 Rope、弹簧 Prismatic、绳 Rope。
2. `queueBreak/queueDetonate/queueDetach/queueCutRope` 与 step 后统一处理。
3. `root` 聚合、质量重算、遥测字段兼容。
4. 验收：T01、T20–T22、C01、现有 4 关回归。

### P1 — 关节、传动、浮力

1. D01–D05 框架/轮；D08–D11 引擎/换向器/扭矩均分。
2. D20/D21 气球/沙袋；D27 绳。
3. 验收：T02–T10、T20–T23、T29、C04、C09。

### P2 — 推进与升力

1. D12 风扇、D13/D14 旋翼、D15 风箱、D16 瓶、D17 火箭（燃烧计时 + 脱落）。
2. D22 黑伞、D24/D25 机翼/尾翼（沿用 aero）。
3. 验收：T11–T16、T24–T27、C02/C03/C05/C10。

### P3 — 爆炸、分离、弹簧

1. D18 TNT（查询、冲量、破坏、链式）。
2. D19 弹簧（两段刚度、锁存）。
3. D26 分离器、绳割断。
4. 验收：T17–T19、T28、C06–C08。

### P4 — 沙盒/奖励件

1. D06/D07 动力/吸盘轮；D23 电伞；D28/D29 照明；D30/D31 拳套/吸盘。
2. 验收：T06 已有；新增 should 测试（不阻塞 must）。

### 每阶段的工程约束

- 每阶段结束跑 `bunx tsc --noEmit` + 该阶段测试；不得把多阶段混在一个 commit。
- 物理参数只放在 `src/parts.ts` / 新 `src/devices.ts` 的导出常量里；渲染层不得出现第二套数字。
- 新增常量必须带单位注释；禁止 `applyForce(Vec2(0, 55))` 这类无来源写法。
- 性能预算：≤40 body、8/3 迭代、60 Hz；每帧物理耗时在开发机上 <2 ms。超过时先减 fixture 数，不要降迭代。

---

## 9. 来源清单

> 访问日期：2026-12-13。Fandom 页面在本机网络下无法直接打开，内容通过搜索索引与页面摘要交叉核对；关键数值另有 WIRED/攻略/问答来源。所有 URL 均为公开页面。

### 官方

1. Rovio 官方游戏页：<https://www.rovio.com/games/bad-piggies>
2. App Store（美区）：<https://apps.apple.com/us/app/bad-piggies/id533451786> — 官方描述：“OiNk! Build makeshift contraptions from a huge collection of parts…”、“42 objects ... motors, wings, fans, bottle rockets, umbrellas, balloons”。
3. iTunes Lookup API（同一描述的结构化数据）：<https://itunes.apple.com/lookup?id=533451786&country=us>
4. Google Play：<https://play.google.com/store/apps/details?id=com.rovio.BadPiggies>

### Wiki（Fandom）

5. Item List：<https://badpiggies.fandom.com/wiki/Item_List> — 按章节列首现关卡；“Ground Hog Day 19 basic items”。
6. Game Physics：<https://badpiggies.fandom.com/wiki/Game_Physics> — 重力/空气阻力/柔性/速度/摩擦/升力小节。
7. Frame：<https://badpiggies.fandom.com/wiki/Frame>
8. Wheel：<https://badpiggies.fandom.com/wiki/Wheel>
9. Engine / Motors：<https://badpiggies.fandom.com/wiki/Engine> — V2（Electric Motor, Green）、V4（Gearbox Engine）、V8；Ross 列在引擎类型。
10. V8 Engine：<https://badpiggies.fandom.com/wiki/V8_Engine>
11. Bellow：<https://badpiggies.fandom.com/wiki/Bellow> — “short, moderate burst of movement”；蓝色按钮；Ground Hog Day 首发。
12. Fan：<https://badpiggies.fandom.com/wiki/Fan>
13. Helicopter Rotor：<https://badpiggies.fandom.com/wiki/Helicopter_Rotor> — “introduced in level 3-25”。
14. Soda Bottle：<https://badpiggies.fandom.com/wiki/Soda_Bottle> — 绿/黑两色。
15. Rocket：<https://badpiggies.fandom.com/wiki/Rocket> — 星级变体；TNT 变体。
16. TNT：<https://badpiggies.fandom.com/wiki/TNT>
17. Spring：<https://badpiggies.fandom.com/wiki/Spring>
18. Balloons：<https://badpiggies.fandom.com/wiki/Balloons> — 单/双/三；撞地形破。
19. Sandbag：<https://badpiggies.fandom.com/wiki/Sandbag>
20. Umbrella：<https://badpiggies.fandom.com/wiki/Umbrella> — 黑伞 1-17、黄伞 1-22；可旋转；黄伞 Boost Strength。
21. Wing：<https://badpiggies.fandom.com/wiki/Wing>
22. Tail：<https://badpiggies.fandom.com/wiki/Tail>

### 攻略 / 玩家整理 / 视频分析

23. Speedrun.com 最小零件指南（玩家的完整零件目录：TNT/瓶/气球/火箭/弹簧/绳/分离器/风箱/伞/探照灯/沙袋/引擎/旋翼/拳套/吸盘/动力轮/吸盘轮）：<https://www.speedrun.com/b_p/guides/oj7gv>
24. Giant Bomb Wiki（Building Blocks：Crate/Fan/Wheel/Engine/Balloon/Umbrella/TNT/Soda 的逐件说明）：<https://giantbomb.com/wiki/Games/Bad_Piggies>
25. JayIsGames 评测与攻略（瓶子/火箭可旋转、伞减速、风扇持续点击、黑瓶/绿瓶、TNT 远投）：<https://jayisgames.com/review/bad-piggies.php>
26. Arqade：绿/黑汽水瓶无功能差异，仅分批点火：<https://gaming.stackexchange.com/questions/117306/is-there-a-difference-between-the-two-soda-bottles-in-bad-piggies>
27. AngryBirdsNest 新手帖（木/铁框、木/铁/小/动力轮、绿/灰/红引擎）：<https://www.angrybirdsnest.com/forums/topic/bad-piggies-for-beginners-2/>
28. LDPlayer 技巧（黑/黄伞差异）：<https://www.ldplayer.net/blog/bad-piggies-tips-and-tricks-for-a-best-goal-with-ldplayer-9.html>
29. Gamezebo 攻略（Bellow、气球可点破、伞双用途、瓶向下可短暂飞行）：<https://www.gamezebo.com/walkthroughs/bad-piggies-walkthrough>
30. Pocket Gamer 攻略（1-1..1-12，含 1-I/1-II/1-III）：<https://www.pocketgamer.com/bad-piggies/bad-piggies-3-star-level-guide-ground-hog-day-levels-1-1-to-1-12>
31. WIRED 2012（用 TNT 抛体反推 1 格 ≈ 1 m、TNT 能量下限）：<https://www.wired.com/2012/11/a-better-estimate-for-the-size-of-bad-piggies/>
32. WIRED 2016（风扇 62.4 bN、木框/风扇/引擎/轮的质量比、摩擦减速 0.82）：<https://www.wired.com/2016/09/bad-piggies-best-science-game-didnt-know-science/>
33. Wikipedia（玩法概述、章节与关卡数）：<https://en.wikipedia.org/wiki/Bad_Piggies>
34. 萌娘百科（Unity/Box2D、章节与猪的定位，中文二手资料）：<https://zh.moegirl.org.cn/捣蛋猪>

### 本项目内部依据

35. `AERO-DESIGN.md`（参考区工作树）：气动、浮力、机翼/尾翼、螺旋桨/火箭、验收矩阵。
36. `src/aero.ts`（参考区工作树）：`GRAVITY=15.5`、`AIR_DENSITY=2.8`、气球/机翼/尾翼常量。
37. `src/physics.ts`（参考区工作树）：`CELL=0.62`、`WHEEL_RADIUS=0.30`、`ENGINE_WHEEL_SPEED=40`、`ROCKET_THRUST=55`、单 chassis 结构。
38. `src/parts.ts`（参考区工作树）：10 个现有 kind 的质量/扭矩/推力。

---

## 10. 自检清单（提交前）

- [x] 总表 36 类，每类在 §4 有对应小节或 §4.11 表项。
- [x] must 25 类在 §7.2 至少 1 条测试；组合场景覆盖 8 个原型。
- [x] 每个力都有公式、作用点、单位；每个标定常数都在 §4.1 有目标。
- [x] 气球净升力 > 常见车重（3 球吊 4.45 kg）；飞机推重比 0.51–0.58、11 m/s 升力/重量 1.23，6 m 内起飞；滑翔比目标 ≥6。
- [x] 与 `CELL/GRAVITY/AIR_DENSITY` 及现有 10 个 kind 的关系明确；未修改参考区。
- [x] 所有来源可点开（公开 URL）；官方/Wiki/攻略/视频/推断已分级标注。
