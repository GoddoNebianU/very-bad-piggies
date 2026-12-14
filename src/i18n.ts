export type Locale = "en" | "zh";

const STORAGE_KEY = "piggies-workshop/lang/v1";

const en = {
  "meta.title": "Bad Piggies · Workshop",
  "meta.description":
    "Bad Piggies Workshop: bolt planks, wheels, engines, and rockets into a cart and bounce the green pig over hills to the cake in this browser physics game.",
  "brand.name": "Bad Piggies",
  "brand.sub": "Workshop",
  "logo.main": "Bad Piggies",
  "logo.sub": "Workshop",
  "canvas.aria":
    "Bad Piggies workshop. In build mode, pick a part and tap a cell, or move the cell cursor with the arrow keys and press Enter to place. In a test run, use the left and right arrow keys or the on-screen buttons to control speed, and press Space to fire a rocket.",
  "lang.aria": "Language",

  "menu.label": "Levels",
  "menu.eyebrow": "Build · Test · Crash · Rebuild",
  "menu.lede":
    "A few planks, two wheels, and one pig in a hurry for cake. Bolt the parts into a cart that holds together and send it over the hills and gullies.",
  "menu.buildTerm": "Build",
  "menu.buildDef":
    "Parts come as structure, power, aero, and gadgets. Drop an engine inside a hollow structural cell, clip wheels and rockets to a structural edge, and mount wings, tails, balloons, and umbrellas on top. Press R or the rotate button to turn a part.",
  "menu.runTerm": "Test run",
  "menu.runDef":
    "The engine feeds itself throttle. Use the arrow keys or on-screen buttons to speed up or slow down, and press Space to fire a rocket. The parts button toggles gadgets at any time.",
  "menu.goalTerm": "Goal",
  "menu.goalDef": "Get the pig to the cake. Three stars wait along the way; grab what you can.",
  "menu.deckTitle": "Pick a level",
  "menu.deckNote": "Best results are saved on this device",
  "menu.deckNoteComplete": "Every cake is yours. Tune a cart whenever you like.",
  "menu.footnote":
    "A web remake made for practice, in tribute to Rovio's Bad Piggies. Art and sound are generated in code.",

  "hud.aria": "Level status",
  "hud.goalRun": "Goal: cake · collect stars",
  "hud.goalReady": "Cake · {stars} stars",
  "hud.starsCollected": "Stars collected {got}/3",
  "hud.bestStars": "Best {best}/3 stars",
  "hud.timerAria": "Elapsed time during a test run",
  "hud.timeAria": "Elapsed {time}",

  "build.aria": "Parts box and build actions",
  "build.partsTitle": "Parts box",
  "build.tipDefault": "Pick a part, then tap a cell on the bench",
  "build.rotateAria": "Rotate part direction, currently {deg} degrees",
  "build.rotateTitle": "Rotate part (R)",
  "build.tabsAria": "Part categories",
  "build.inventoryAria": "Available parts",
  "build.clear": "Clear",
  "build.blueprint": "Use blueprint",
  "build.blueprintTitle": "Clear current parts and load the recommended blueprint",
  "build.launch": "Test run",
  "build.tipTakeBack": "Tap a placed part to take it back, or switch categories to keep building.",
  "build.tipPick": "Pick a part, then tap a cell on the bench",
  "build.tipWheel": "Tap a cell next to the outside of a structure to place a wheel.",
  "build.tipEngine": "Tap inside a hollow structure to place {name}. Press R to turn it, now {deg}.",
  "build.tipRocket": "Rockets clip to a frame edge or the top. Press R to turn one, now {deg}.",
  "build.tipBalloon": "Tap the empty cell above a frame to place a balloon. It pulls upward constantly.",
  "build.tipUmbrella": "Tap the empty cell above a frame to place an umbrella. It opens to catch air.",
  "build.tipWing": "Tap the empty cell above a frame to place a wing. Press R to turn it, now {deg}.",
  "build.tipTail": "Tap the empty cell above a frame to place a tail. More speed means more stability.",
  "build.tipTnt": "Clip TNT to a frame edge. It explodes on impact or with the T key.",
  "build.tipSpring": "Mount a spring by its two ends on a frame. Press R to aim it, now {deg}. It conducts torque along its axis.",
  "build.tipDetacher": "Clip a detacher to a frame edge. In a run, C cuts the welds around it.",
  "build.tipRopeFirst": "Tap a placed part to tie the first rope end.",
  "build.tipRopeSecond": "Tap a second part to finish the rope. X cuts it during a run.",
  "build.tipOther": "Tap a placed part to take it back, or switch categories.",
  "build.sheetTitle": "Blueprint",

  "run.aria": "Test run controls",
  "run.driveAria": "Speed controls",
  "run.decel": "Slow down and reverse",
  "run.accel": "Speed up",
  "run.hintDefault": "The cart drives itself. Use the arrow keys or buttons to adjust speed.",
  "run.rocket": "Fire rocket",
  "run.lit": "Rocket lit",
  "run.tnt": "Detonate TNT",
  "run.detacher": "Detach",
  "run.spring": "Fire spring",
  "run.rope": "Cut rope",
  "run.parts": "Parts",
  "run.restart": "Try again",
  "run.workshop": "Back to workshop",
  "run.aero": "Aero data",
  "run.hintRocket": "Arrow keys to adjust speed · Parts can be toggled · Space to fire",
  "run.hintDevices": "T detonates TNT · C detaches · F fires springs · X cuts ropes",
  "run.hintNoRocket": "Arrow keys to adjust speed · Parts can be toggled",

  "parts.title": "Live switches",
  "parts.close": "Close",
  "parts.listAria": "Parts that can be toggled",
  "parts.note": "Number keys 1-9 toggle parts too",
  "noscript": "This game needs JavaScript. The workshop door is stuck.",

  "render.takeBack": "Tap to take back",
  "render.engineInside": "Engine goes inside a structure",
  "render.placeFrame": "Place a structure first",
  "render.notInside": "Won't fit inside a structure",
  "render.clipFrame": "Clip it to a structure",
  "render.mountTop": "Mounts on a structure top",
  "render.needTop": "Needs a structure top",
  "render.ropeAnchor": "Tap a placed part to anchor the rope",
  "render.footer": "Tap a cell to place · R to rotate · Tap again to take back",

  "level.actionLocked": "Pass the previous level",
  "level.actionDone": "Tune it again",
  "level.actionCurrent": "Continue",
  "level.actionOpen": "Open workshop",
  "level.cardAria": "Level {n}, {name}. {blurb} {status}",
  "level.bestStatus": "Best: {stars} stars. {action}",
  "level.lockedStatus": "Locked. Clear the previous level first.",
  "level.announce": "Level {n}, {name}. {hint}",
  "level.start": "Test run started, level {n}, {name}.",
  "level.select": "Level select",
  "level.backWorkshop": "Back to the workshop.",

  "level.mud-run.name": "Mud Run",
  "level.mud-run.blurb": "A gentle slope. Get it rolling.",
  "level.mud-run.hint":
    "Lay three frames, put a wheel on each end, and drop an engine into the middle frame.",
  "level.gap-post.name": "Gap Delivery",
  "level.gap-post.blurb": "The gully floor is drivable; the exit is steep and long",
  "level.gap-post.hint":
    "Charge the exit at full throttle. Put the engine in a frame; mount balloons and a rocket on top. Press R to aim the rocket.",
  "level.summit-cake.name": "Summit Cake",
  "level.summit-cake.blurb": "The last stretch climbs; don't spin out halfway",
  "level.summit-cake.hint":
    "Keep the weight on the wheels. Mount balloons and rockets on top; press R to turn a rocket.",
  "level.flight-slope.name": "Flight Slope",
  "level.flight-slope.blurb": "Launch from the ridge and glide across the valley",
  "level.flight-slope.hint":
    "Put the tail at the back and the wings over the middle. Build speed on the ridge; the big engine and a rocket get you airborne.",
  "level.sky-route.name": "Sky Route",
  "level.sky-route.blurb": "Climb the cloud stair to the cake in the sky",
  "level.sky-route.hint":
    "Glass is light, metal is tough, ballast is heavy. Balloons lift the cart off the first ridge; keep a little weight low so it lands on the cloud shelf.",

  "category.structure": "Structure",
  "category.power": "Power",
  "category.aero": "Aero",
  "category.gear": "Gadgets",
  "category.announce": "{label} parts.",

  "part.frame.name": "Wood frame",
  "part.frame.hint":
    "A hollow chassis frame and a power conductor. Drop an engine inside, clip wheels and rockets to the edges, and mount wings, tails, balloons, and umbrellas on top.",
  "part.metal.name": "Metal frame",
  "part.metal.hint":
    "A steel structural cell and power conductor. Three times the weld strength of wood and hard to blast apart, but it weighs 2.4 kg.",
  "part.ballast.name": "Ballast",
  "part.ballast.hint":
    "A very heavy structural cell and power conductor, 4.6 kg. The strongest welds in the box; put it low to keep the cart planted.",
  "part.glass.name": "Glass pane",
  "part.glass.hint":
    "A light structural cell, 0.55 kg. It insulates: torque cannot cross glass. Weak welds and easy to shatter.",
  "part.wheel.name": "Wheel",
  "part.wheel.hint":
    "Clips beside a structure. Puts down 55% of its torque share and rolls with 0.03 resistance.",
  "part.wheelSmall.name": "Small wheel",
  "part.wheelSmall.hint":
    "A 0.18 m idler with low mass and 0.012 rolling resistance. It rolls freely but never drives.",
  "part.wheelPowered.name": "Powered wheel",
  "part.wheelPowered.hint":
    "A driven metal wheel: 100% of its torque share and high grip. The fastest way to use engine power.",
  "part.engineSmall.name": "Small engine",
  "part.engineSmall.hint":
    "Fits inside a hollow structural cell. Light: 4 N·m, 136 W, 10.2 m/s gear top speed.",
  "part.engine.name": "Engine",
  "part.engine.hint":
    "Fits inside a hollow structural cell. The all-rounder: 8 N·m, 352 W, 13.2 m/s gear top speed.",
  "part.engineBig.name": "Big engine",
  "part.engineBig.hint":
    "Fits inside a hollow structural cell. Heavy and strong: 16 N·m, 896 W, 16.8 m/s gear top speed, best for climbs.",
  "part.balloon.name": "Balloon",
  "part.balloon.hint":
    "Mounts on a rope above a frame. Each envelope carries about 2.5 kg; two lift a light cart.",
  "part.rocket.name": "Rocket",
  "part.rocket.hint":
    "Clips to a frame edge or the top. Its facing sets the thrust direction; one burn gives a short boost.",
  "part.umbrella.name": "Umbrella",
  "part.umbrella.hint": "Mounts on top of a frame. Opens to catch air and slow the fall.",
  "part.wing.name": "Wing",
  "part.wing.hint":
    "Mounts on top of a frame. Lift grows with speed and angle of attack, then stalls past 14°.",
  "part.tail.name": "Tail",
  "part.tail.hint":
    "Mounts on top of a frame. It steadies the nose and trims the climb as speed builds.",
  "part.tnt.name": "TNT",
  "part.tnt.hint": "Clips to a frame edge. Blows up on a hard hit or by hand, pushing everything nearby away.",
  "part.spring.name": "Spring",
  "part.spring.hint":
    "Mounts only by its two ends. Conducts torque along its axis with 15% loss; its latch can throw the cart.",
  "part.detacher.name": "Detacher",
  "part.detacher.hint": "Clips to a frame edge. Splits the cart by cutting every weld around it.",
  "part.rope.name": "Rope",
  "part.rope.hint": "Tie it between two parts. It pulls taut, then snaps past 400 N; cut it by hand.",

  "state.on": "on",
  "state.off": "off",
  "part.switchAria": "{name}, {state}",
  "partsButtonAria": "Live part switches, {count} total",
  "part.toggled": "{name} {state}.",
  "part.noDirection": "{name} has no direction",
  "part.rotateAriaLong": "Rotate {name}, currently {deg}",
  "part.rotateTitle": "Rotate {name} (R)",
  "part.tabAria": "{label}, {count} parts left",
  "part.tileAria": "{name}, {count} left. {hint}",
  "part.usedUp": "{name} is used up. Take a placed part back or pick another.",
  "part.selected": "Selected {name}.",
  "part.removed": "Took back {name}.",
  "part.placed": "Placed {name}. {count} left.",
  "part.putAway": "Part put away.",

  "rotate.pick": "Pick a part first, then adjust its direction",
  "rotate.pickShort": "Pick a part first",
  "rotate.announce": "{name} facing {deg}.",
  "rotate.invalid": "Pick a part before changing direction.",
  "rotate.wheelsBalloons": "Wheels and balloons have no direction.",

  "toast.empty": "The bench is empty. Place a structural cell to start the chassis.",
  "toast.noFrame": "No structure: these parts can't form a cart.",
  "toast.framesConnected": "Structural cells must connect edge to edge into one solid block before a test run.",
  "toast.engineInside": "{name} must sit inside a hollow structural cell.",
  "toast.oneEngine": "One structural cell holds only one engine.",
  "toast.topOutside": "{name} mounts on top of a structure, not inside it.",
  "toast.rocketEdge": "Rockets clip to a structural edge or the top.",
  "toast.wheelEdge": "Wheels clip to a cell next to a structure.",
  "toast.immobile":
    "It can't move: add a normal or powered wheel and a frame (the pig can pedal), or a rocket.",
  "toast.engineBackwards":
    "The engine faces backwards. Turn it forward or straight up/down (R).",
  "toast.exhaustBlocked": "{name}'s exhaust is blocked. Turn the nozzle toward open air.",
  "toast.springSideways":
    "A spring mounts only by its two ends. Turn it so the ends meet the frame (R).",
  "toast.springEnds": "A spring needs a structural cell at one of its two ends.",
  "toast.cellOccupied": "That cell already holds a part.",
  "toast.pickFirst": "Pick a part from the parts box first.",
  "toast.usedUp": "That part is used up. Take one back or pick another.",
  "toast.engineTakeBack": "The engine goes inside a hollow structural cell. Take this part back first.",
  "toast.mustInside": "{name} must sit inside a hollow structural cell.",
  "toast.notInside": "{name} can't go inside a structure; clip it to an edge or the top.",
  "toast.clipOutside": "{name} clips to the outside of a structure.",
  "toast.topNotInside": "{name} mounts on top of a structure, not inside it.",
  "toast.mountTop": "{name} mounts on top of a structure.",
  "toast.blueprintShort": "Not enough parts for the blueprint. Clear the bench and try again.",
  "toast.blueprintDone": "Blueprint laid out. Hit Test run, or tweak it first.",
  "toast.blueprintApplied": "Recommended blueprint applied.",
  "toast.flip": "Flipped over. Press R to retry, or go back and lower the center of mass.",
  "toast.gearEdge": "{name} clips to the outside of a structure.",
  "toast.ropeAnchor": "Ropes tie to two placed parts. Tap one to start.",
  "toast.ropeAnchored": "First rope end tied. Tap another part.",
  "toast.ropeAnchorCleared": "Rope anchor cleared.",
  "toast.ropeTooLong": "Ropes reach at most four cells.",
  "toast.tntLit": "{count} TNT lit.",
  "toast.detached": "{count} detacher fired.",
  "toast.springs": "{count} spring released.",
  "toast.ropesCut": "{count} rope cut.",
  "toast.stuckRocket": "Stuck: press Space to fire the rocket, or hold Right to try again.",
  "toast.stuck": "Stuck: go back and adjust the wheels and weight.",
  "toast.star": "Star collected.",
  "toast.rocketLit": "Rocket lit.",
  "toast.cleared": "All parts returned.",
  "toast.welcome": "Welcome to the workshop. Pick a level to start.",

  "result.starsAria": "Earned {got} stars",
  "result.allDone": "Every cake is yours. The pig in the workshop still wants another version.",
  "result.perfect": "All three stars. The pig says this cart can get wilder.",
  "result.zeroStars": "Cake reached, stars left behind. Back to the workshop for more gear, then run it again.",
  "result.someStars": "Collected {got}/3 stars. {left} still out there; another blueprint can pick them up.",
  "result.loseFall": "The cart fell out of the course. Aim the finish better next time.",
  "result.loseTitle": "The cart missed the cake",
  "result.next": "Next level",
  "result.workshop": "Back to workshop",
  "result.menu": "Level select",
  "result.retry": "Try again",
  "result.winNext": "Cake secured!",
  "result.winLast": "All clear!",
  "result.note": "Star records stay on this device.",
  "result.kicker": "Level {n} · {name}",
  "result.announceWin": "Cake secured, {got} stars.",
  "result.announceLose": "Test run failed. {copy}",

  "sound.on": "Sound: on",
  "sound.off": "Sound: off",
  "sound.mute": "Mute sound",
  "sound.unmute": "Enable sound",
  "sound.announceOn": "Sound on.",
  "sound.announceOff": "Sound off.",

  "stat.aria": "Power analysis. Estimated acceleration {accel} meters per second squared.",
  "stat.source": "Source",
  "stat.pig": "Pig power",
  "stat.noSource": "No power",
  "stat.power": "Power",
  "stat.torque": "Torque",
  "stat.topSpeed": "Top speed",
  "stat.mass": "Mass",
  "stat.driven": "Driven",
  "stat.noWheels": "No wheels",
  "stat.noDrive": "No driven wheel",
  "stat.engineBlocked": "Engine blocked",
  "debug.drive": "Drive",
  "debug.topSpeed": "Ideal top speed",
  "debug.driven": "Driven wheels",
  "debug.slip": "Mean slip",
  "debug.title": "Aero and drive data",
  "debug.speed": "Airspeed",
  "debug.aoa": "Angle of attack",
  "debug.lift": "Lift",
  "debug.drag": "Drag",
  "debug.buoyancy": "Net buoyancy",
  "debug.mass": "Total mass",
  "debug.thrust": "Thrust",
  "debug.on": "Aero data on.",
  "debug.off": "Aero data off.",
} as const;

export type StringKey = keyof typeof en;

const zh: Record<StringKey, string> = {
  "meta.title": "捣蛋猪 · 造车记",
  "meta.description": "捣蛋猪造车记：拼木板、装轮子、点火箭，把绿皮猪送到蛋糕前的网页物理小游戏。",
  "brand.name": "捣蛋猪",
  "brand.sub": "造车记",
  "logo.main": "捣蛋猪",
  "logo.sub": "造车记",
  "canvas.aria":
    "捣蛋猪造车场。建造时可以点零件再点格子，也可以选中零件后用方向键移动格子光标、回车放置。试跑时用左右方向键或屏幕按钮控制车速，空格点燃火箭。",
  "lang.aria": "语言",

  "menu.label": "关卡选择",
  "menu.eyebrow": "拼装 · 试跑 · 翻车 · 再改一版",
  "menu.lede":
    "几块木板，两个轮子，一只急着吃蛋糕的绿皮猪。把零件拼成一辆不会散架的车，冲过土坡和沟壑。",
  "menu.buildTerm": "建造",
  "menu.buildDef":
    "零件分结构、动力、飞行、装置。引擎塞进空心结构格，轮子和火箭贴结构边，机翼、尾翼、气球和雨伞装结构顶。按 R 或转向按钮调整朝向。",
  "menu.runTerm": "试跑",
  "menu.runDef":
    "发动机自动给油。方向键或按钮加减速，空格点火。组件按钮可以随时开关部件。",
  "menu.goalTerm": "目标",
  "menu.goalDef": "把猪送到蛋糕前。路上三颗星，能捡就捡。",
  "menu.deckTitle": "挑一关开工",
  "menu.deckNote": "最好成绩记在这台设备里",
  "menu.deckNoteComplete": "所有蛋糕都到手了，想改车随时开工。",
  "menu.footnote": "网页复刻练习，致敬 Rovio 的 Bad Piggies。画面与音效均由代码生成。",

  "hud.aria": "关卡状态",
  "hud.goalRun": "目标：蛋糕 · 捡星",
  "hud.goalReady": "送到蛋糕 · {stars} 颗星",
  "hud.starsCollected": "已捡 {got}/3 颗星",
  "hud.bestStars": "最好成绩 {best}/3 颗星",
  "hud.timerAria": "试跑时显示用时",
  "hud.timeAria": "已用时 {time}",

  "build.aria": "零件箱与建造操作",
  "build.partsTitle": "零件箱",
  "build.tipDefault": "先选零件，再点工作台上的格子",
  "build.rotateAria": "旋转零件朝向，当前 {deg} 度",
  "build.rotateTitle": "旋转零件朝向（R）",
  "build.tabsAria": "零件分类",
  "build.inventoryAria": "可用零件",
  "build.clear": "清空",
  "build.blueprint": "套用图纸",
  "build.blueprintTitle": "清空现有零件，换成推荐图纸",
  "build.launch": "试跑",
  "build.tipTakeBack": "点已放零件收回，或者切换分类继续装。",
  "build.tipPick": "先选零件，再点工作台上的格子",
  "build.tipWheel": "点结构格外侧相邻格放轮子。",
  "build.tipEngine": "点空心结构格放 {name}。按 R 转向，当前 {deg}。",
  "build.tipRocket": "火箭贴框边或框顶。按 R 转向，当前 {deg}。",
  "build.tipBalloon": "点木框顶上的空格放气球。它一直向上拽。",
  "build.tipUmbrella": "点木框顶上的空格放雨伞。张开后兜住空气。",
  "build.tipWing": "点木框顶上的空格放机翼。按 R 转向，当前 {deg}。",
  "build.tipTail": "点木框顶上的空格放尾翼。速度越快越稳。",
  "build.tipTnt": "炸药箱贴在木框外侧。被撞或按 T 会爆炸。",
  "build.tipSpring": "弹簧只能按两端接在车架上。按 R 调整朝向，现在 {deg}。沿轴传扭矩，也能弹射。",
  "build.tipDetacher": "分离器贴在木框外侧。试跑时按 C 切断它周围的焊缝。",
  "build.tipRopeFirst": "点一个已放置的零件，系第一端绳子。",
  "build.tipRopeSecond": "点第二个零件完成绳索。试跑时按 X 割断。",
  "build.tipOther": "点已放置的零件收回，或切换分类。",
  "build.sheetTitle": "图纸",

  "run.aria": "试跑操作",
  "run.driveAria": "车速控制",
  "run.decel": "减速和倒车",
  "run.accel": "加速",
  "run.hintDefault": "车辆自己会走。方向键或屏幕按钮加减速。",
  "run.rocket": "点燃火箭",
  "run.lit": "火箭已点燃",
  "run.tnt": "引爆炸药",
  "run.detacher": "分离",
  "run.spring": "弹射弹簧",
  "run.rope": "割断绳索",
  "run.parts": "零件",
  "run.restart": "再试一次",
  "run.workshop": "回车间",
  "run.aero": "气动数据",
  "run.hintRocket": "方向键加减速 · 组件可开关 · 空格点火",
  "run.hintDevices": "T 引爆炸药 · C 分离 · F 弹射弹簧 · X 割断绳索",
  "run.hintNoRocket": "方向键加减速 · 组件可开关",

  "parts.title": "运行中开关",
  "parts.close": "收起",
  "parts.listAria": "可开关组件",
  "parts.note": "数字键 1-9 也可以开关组件",
  "noscript": "这个游戏需要启用 JavaScript。工作台暂时开不了门。",

  "render.takeBack": "点按收回",
  "render.engineInside": "引擎装结构里",
  "render.placeFrame": "先放结构格",
  "render.notInside": "不能塞进结构里",
  "render.clipFrame": "要贴结构格",
  "render.mountTop": "装在结构顶",
  "render.needTop": "要装结构顶",
  "render.ropeAnchor": "点一个已放置的零件作为绳端",
  "render.footer": "点格子放置 · R 旋转 · 再点收回",

  "level.actionLocked": "先过上一关",
  "level.actionDone": "再改一版",
  "level.actionCurrent": "接着开工",
  "level.actionOpen": "进车间",
  "level.cardAria": "第 {n} 关，{name}。{blurb} {status}",
  "level.bestStatus": "最好成绩 {stars} 颗星。{action}",
  "level.lockedStatus": "尚未解锁，先通过上一关。",
  "level.announce": "第 {n} 关，{name}。{hint}",
  "level.start": "开始试跑，第 {n} 关，{name}。",
  "level.select": "关卡选择",
  "level.backWorkshop": "回到车间。",

  "level.mud-run.name": "泥地试车",
  "level.mud-run.blurb": "一条缓坡，先让它跑起来",
  "level.mud-run.hint": "先铺三格木框，两端各装一个轮子，引擎塞进中间的木框。",
  "level.gap-post.name": "深沟快递",
  "level.gap-post.blurb": "沟底能开，出口又陡又长",
  "level.gap-post.hint": "全油门冲上出口。引擎塞进木框，气球和火箭装在框顶。按 R 调整火箭朝向。",
  "level.summit-cake.name": "山顶蛋糕",
  "level.summit-cake.blurb": "最后一段是上坡，别在半路打转",
  "level.summit-cake.hint": "把重量压在轮子上。气球和火箭装在框顶，按 R 可以转向火箭。",
  "level.flight-slope.name": "试飞坡",
  "level.flight-slope.blurb": "从坡顶起飞，滑过整个山谷",
  "level.flight-slope.hint":
    "尾翼装在后头，机翼架在车身中间。先在山脊上加速，大引擎和火箭负责起飞。",
  "level.sky-route.name": "空中航线",
  "level.sky-route.blurb": "沿着云梯往上，把蛋糕从天上摘下来",
  "level.sky-route.hint":
    "玻璃轻，铁框硬，配重块最沉。气球能把车从第一道山脊拎起来；底下留一点重量，落到云台上才稳。",

  "category.structure": "结构",
  "category.power": "动力",
  "category.aero": "飞行",
  "category.gear": "装置",
  "category.announce": "{label}分类。",

  "part.frame.name": "木框",
  "part.frame.hint":
    "空心车身骨架。引擎塞进框里，轮子和火箭贴在框边，机翼、尾翼、气球和雨伞装在框顶。",
  "part.metal.name": "铁框",
  "part.metal.hint":
    "铁制结构格。焊缝强度约是木框的三倍，也更能扛爆炸，但重达 2.4 公斤。",
  "part.ballast.name": "配重块",
  "part.ballast.hint":
    "沉甸甸的结构格，4.6 公斤。焊缝最结实；压在底下能让车抓地。",
  "part.glass.name": "玻璃框",
  "part.glass.hint":
    "轻质结构格，0.55 公斤。焊缝脆、容易炸碎，但几乎不给气球添负担。",
  "part.wheel.name": "轮子",
  "part.wheel.hint": "贴在结构格旁边。只能发挥 55% 的扭矩份额，滚阻 0.03。",
  "part.wheelSmall.name": "小轮",
  "part.wheelSmall.hint": "半径 0.18 米的从动轮，轻、滚阻 0.012。滚得轻快，但不驱动。",
  "part.wheelPowered.name": "动力轮",
  "part.wheelPowered.hint": "金属驱动轮：能发挥 100% 的扭矩份额，抓地也强，是引擎动力最直接的出口。",
  "part.engineSmall.name": "小引擎",
  "part.engineSmall.hint":
    "塞进空心结构格。轻：4 N·m、136 W，档位极速 10.2 m/s。",
  "part.engine.name": "引擎",
  "part.engine.hint":
    "塞进空心结构格。通用动力：8 N·m、352 W，档位极速 13.2 m/s。",
  "part.engineBig.name": "大引擎",
  "part.engineBig.hint":
    "塞进空心结构格。重、有劲：16 N·m、896 W，档位极速 16.8 m/s，爬坡最有劲。",
  "part.balloon.name": "气球",
  "part.balloon.hint": "用绳子挂在木框顶上。每只约能提起 2.5 公斤，两只就能拎起轻车。",
  "part.rocket.name": "火箭",
  "part.rocket.hint": "贴在木框边或框顶。朝向决定冲的方向，点燃后飞一小段。",
  "part.umbrella.name": "雨伞",
  "part.umbrella.hint": "装在木框顶上。张开后兜住空气，让车掉得慢一些。",
  "part.wing.name": "机翼",
  "part.wing.hint": "装在木框顶上。升力随速度和迎角增大，超过 14° 就会失速。",
  "part.tail.name": "尾翼",
  "part.tail.hint": "装在木框顶上。速度起来后能稳住机头，并把爬升角配平。",
  "part.tnt.name": "炸药箱",
  "part.tnt.hint": "贴在木框外侧。被撞击或手动引爆，把周围零件炸开。",
  "part.spring.name": "弹簧",
  "part.spring.hint": "只能靠两端安装。沿轴传递扭矩，损耗 15%；松开锁扣能把车弹起来。",
  "part.detacher.name": "分离器",
  "part.detacher.hint": "贴在木框外侧。激活时切断它周围的全部焊缝。",
  "part.rope.name": "绳索",
  "part.rope.hint": "系在两个零件之间。拉直后限制距离，超过 400 N 会断，也可手动割断。",

  "state.on": "开",
  "state.off": "关",
  "part.switchAria": "{name}，{state}",
  "partsButtonAria": "运行中开关组件，共 {count} 个",
  "part.toggled": "{name}{state}。",
  "part.noDirection": "{name} 不用朝向",
  "part.rotateAriaLong": "旋转 {name} 的朝向，当前 {deg}",
  "part.rotateTitle": "旋转 {name}（R）",
  "part.tabAria": "{label}，剩余 {count} 个零件",
  "part.tileAria": "{name}，还剩 {count} 个。{hint}",
  "part.usedUp": "{name} 用完了。点已放零件收回，或者换一个。",
  "part.selected": "选中 {name}。",
  "part.removed": "收回 {name}。",
  "part.placed": "放下 {name}。还剩 {count} 个。",
  "part.putAway": "收起了零件。",

  "rotate.pick": "先选一个零件，再调整朝向",
  "rotate.pickShort": "先选零件",
  "rotate.announce": "{name} 朝 {deg}。",
  "rotate.invalid": "先选一个零件，再调整朝向。",
  "rotate.wheelsBalloons": "轮子和气球不用朝向。",

  "toast.empty": "工作台是空的。先放一块结构格当车身。",
  "toast.noFrame": "没有结构格，这堆零件连不成车。",
  "toast.framesConnected": "结构格要边对边连成一整块，再试跑。",
  "toast.engineInside": "{name} 必须塞进空心结构格。",
  "toast.oneEngine": "一个结构格只能塞一个引擎。",
  "toast.topOutside": "{name} 要装在结构顶上，不能塞进结构里。",
  "toast.rocketEdge": "火箭要贴在结构边或结构顶。",
  "toast.wheelEdge": "轮子要贴在结构格外侧相邻格。",
  "toast.immobile": "它动不了：装普通轮或动力轮加车架（猪也能蹬），或者装个火箭。",
  "toast.engineBackwards": "引擎朝后了。把它转到朝前或朝上/下（R）。",
  "toast.exhaustBlocked": "{name}的排气口被挡住了。把喷口转向空处。",
  "toast.springSideways": "弹簧只能靠两端连接。转一下，让两端对着车架（R）。",
  "toast.springEnds": "弹簧的一端要接在结构格上。",
  "toast.cellOccupied": "这个格子已经有零件了。",
  "toast.pickFirst": "先在零件箱里挑一个零件。",
  "toast.usedUp": "这种零件用完了。先收回一个，或者换别的。",
  "toast.engineTakeBack": "引擎要塞进空心结构格，先收回这个部件。",
  "toast.mustInside": "{name} 必须塞进空心结构格。",
  "toast.notInside": "{name} 不能塞进结构，贴在结构边或结构顶。",
  "toast.clipOutside": "{name} 要贴在结构格外侧。",
  "toast.topNotInside": "{name} 要装在结构顶上，不能塞进结构里。",
  "toast.mountTop": "{name} 要装在结构顶上。",
  "toast.blueprintShort": "图纸需要的零件不够，先清空再试。",
  "toast.blueprintDone": "图纸铺好了。点试跑，或者先改两笔。",
  "toast.blueprintApplied": "已套用推荐图纸。",
  "toast.flip": "翻车了。按 R 重来，或者回车间把重心调低。",
  "toast.gearEdge": "{name} 要贴在结构格外侧。",
  "toast.ropeAnchor": "绳索要系在两个已放置的零件上。先点一个。",
  "toast.ropeAnchored": "第一端已系好，再点另一个零件。",
  "toast.ropeAnchorCleared": "已取消绳端。",
  "toast.ropeTooLong": "绳索最长跨四格。",
  "toast.tntLit": "点燃 {count} 个炸药箱。",
  "toast.detached": "触发 {count} 个分离器。",
  "toast.springs": "释放 {count} 个弹簧。",
  "toast.ropesCut": "割断 {count} 根绳索。",
  "toast.stuckRocket": "卡住了：按空格点燃火箭，或者按住右方向键再试。",
  "toast.stuck": "卡住了：回车间改改轮子和重心。",
  "toast.star": "捡到一颗星。",
  "toast.rocketLit": "火箭点火。",
  "toast.cleared": "零件全部收回。",
  "toast.welcome": "欢迎来到造车车间。挑一关开工。",

  "result.starsAria": "获得 {got} 颗星",
  "result.allDone": "所有关卡的蛋糕都到手了。车间里的猪还想再折腾一版。",
  "result.perfect": "三颗星全捡到了。猪表示这辆车还能再野一点。",
  "result.zeroStars": "蛋糕到了，星星还在半路。回车间补点装备，再跑一趟。",
  "result.someStars": "捡到 {got}/3 颗星。还有 {left} 颗落在半路，换套图纸可以再捡。",
  "result.loseFall": "车掉出了场地。下一次把终点方向看准一点。",
  "result.loseTitle": "车没到蛋糕",
  "result.next": "下一关",
  "result.workshop": "回车间",
  "result.menu": "回关卡",
  "result.retry": "再试一次",
  "result.winNext": "蛋糕到手！",
  "result.winLast": "全部通关！",
  "result.note": "星星记录会留在这台设备上。",
  "result.kicker": "第 {n} 关 · {name}",
  "result.announceWin": "蛋糕到手，获得 {got} 颗星。",
  "result.announceLose": "试跑失败。{copy}",

  "sound.on": "音效：开",
  "sound.off": "音效：关",
  "sound.mute": "关闭音效",
  "sound.unmute": "开启音效",
  "sound.announceOn": "音效已开启。",
  "sound.announceOff": "音效已关闭。",

  "stat.aria": "动力分析。估算加速度 {accel} 米每二次方秒。",
  "stat.source": "动力",
  "stat.pig": "猪力驱动",
  "stat.noSource": "无动力",
  "stat.power": "功率",
  "stat.torque": "扭矩",
  "stat.topSpeed": "极速",
  "stat.mass": "质量",
  "stat.driven": "驱动轮",
  "stat.noWheels": "没有轮子",
  "stat.noDrive": "没有驱动轮",
  "stat.engineBlocked": "引擎未接通",
  "debug.drive": "驱动",
  "debug.topSpeed": "理想极速",
  "debug.driven": "驱动轮",
  "debug.slip": "平均打滑",
  "debug.title": "气动与驱动数据",
  "debug.speed": "空速",
  "debug.aoa": "迎角",
  "debug.lift": "升力",
  "debug.drag": "阻力",
  "debug.buoyancy": "净浮力",
  "debug.mass": "总质量",
  "debug.thrust": "推力",
  "debug.on": "气动数据已打开。",
  "debug.off": "气动数据已关闭。",
};

const STRINGS: Record<Locale, Record<StringKey, string>> = { en, zh };

const readLocale = (): Locale => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "zh" ? "zh" : "en";
  } catch {
    return "en";
  }
};

export let locale: Locale = readLocale();

export const getLocale = (): Locale => locale;

export const setLocale = (next: Locale): void => {
  locale = next;
  document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // storage can be unavailable in private modes; the choice still applies for this session
  }
};

export const t = (key: StringKey, vars?: Record<string, string | number>): string => {
  const template = STRINGS[locale][key] ?? STRINGS.en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
};

export const staticKey = (key: string): StringKey => key as StringKey;

export const applyStaticI18n = (root: ParentNode = document): void => {
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((element) => {
    element.textContent = t(staticKey(element.dataset.i18n ?? ""));
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach((element) => {
    element.setAttribute("aria-label", t(staticKey(element.dataset.i18nAria ?? "")));
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-title]").forEach((element) => {
    element.setAttribute("title", t(staticKey(element.dataset.i18nTitle ?? "")));
  });
  root.querySelectorAll<HTMLMetaElement>("meta[data-i18n-content]").forEach((element) => {
    element.setAttribute("content", t(staticKey(element.dataset.i18nContent ?? "")));
  });
  const title = document.querySelector<HTMLTitleElement>("title");
  if (title) title.textContent = t("meta.title");
  document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
};
