import type { StringKey } from "./i18n";
import { isDeviceKind, isStructureKind, PART_ORDER, type PartKind } from "./parts";
import type { ProgramStep } from "./program";
import type { FuelPodSpec, HazardSpec } from "./scene";
import { worldById, type WorldId, type WorldRules } from "./worlds";

export interface PlacedPart {
  kind: PartKind;
  col: number;
  row: number;
  /** quarter turns, clockwise in screen space: 0, 1, 2, 3 */
  rot?: number;
  /** Control group, 1..6. */
  group?: number;
  /** Rope only: the second anchor cell. */
  linkCol?: number;
  linkRow?: number;
}

export interface StarSpec {
  x: number;
  y?: number;
  h?: number;
}

export type ChapterId =
  | "earthworks"
  | "ironworks"
  | "moonbase"
  | "mars-outpost"
  | "heavens-gate"
  | "inferno";

export type Focus =
  | "pig"
  | "engine"
  | "power"
  | "routing"
  | "spring"
  | "ballast"
  | "metal"
  | "devices"
  | "balloon"
  | "wing"
  | "umbrella"
  | "rocket"
  | "fuel"
  | "program"
  | "aero"
  | "groups"
  | "hazards"
  | "bio"
  | "mix";

export type GoalKind = "finish" | "crates" | "time" | "mass" | "parts";

/** One of a level's three stars. `finish` is always first. */
export interface StarGoal {
  kind: GoalKind;
  /** Seconds for `time`, kilograms for `mass`, part count for `parts`. */
  value?: number;
}

export interface Chapter {
  id: ChapterId;
  world: WorldId;
  nameKey: StringKey;
  blurbKey: StringKey;
  badgeKey: StringKey;
  levelIds: string[];
}

export interface Level {
  id: string;
  focus: Focus;
  nameKey: StringKey;
  blurbKey: StringKey;
  hintKey: StringKey;
  tutorial: StringKey[];
  goalX: number;
  spawnX: number;
  inventory: Partial<Record<PartKind, number>>;
  terrain: Array<[number, number]>;
  stars: StarSpec[];
  goals: StarGoal[];
  blueprint: PlacedPart[];
  /** Hazards placed independently of the terrain. */
  hazards?: HazardSpec[];
  /** Fuel depots that refill attached tanks once. */
  fuelPods?: FuelPodSpec[];
  /** Default flight program for missile and booster levels. */
  program?: ProgramStep[];
}

export const GRID_COLS = 8;
export const GRID_ROWS = 6;

export const CHAPTERS: Chapter[] = [
  {
    id: "earthworks",
    world: "earth",
    nameKey: "chapter.earthworks.name",
    blurbKey: "chapter.earthworks.blurb",
    badgeKey: "chapter.earthworks.badge",
    levelIds: ["push-off", "engine-drop", "powered-pair", "idler-run"],
  },
  {
    id: "ironworks",
    world: "earth",
    nameKey: "chapter.ironworks.name",
    blurbKey: "chapter.ironworks.blurb",
    badgeKey: "chapter.ironworks.badge",
    levelIds: ["twin-torque", "glass-ceiling", "spring-link", "mud-flat-finale"],
  },
  {
    id: "moonbase",
    world: "moon",
    nameKey: "chapter.moonbase.name",
    blurbKey: "chapter.moonbase.blurb",
    badgeKey: "chapter.moonbase.badge",
    levelIds: ["ballast-climb", "metal-ridge", "detacher-drop", "tnt-tunnel"],
  },
  {
    id: "mars-outpost",
    world: "mars",
    nameKey: "chapter.mars-outpost.name",
    blurbKey: "chapter.mars-outpost.blurb",
    badgeKey: "chapter.mars-outpost.badge",
    levelIds: ["spring-launch", "gear-train", "weight-limit", "rust-finale"],
  },
  {
    id: "heavens-gate",
    world: "heaven",
    nameKey: "chapter.heavens-gate.name",
    blurbKey: "chapter.heavens-gate.blurb",
    badgeKey: "chapter.heavens-gate.badge",
    levelIds: ["balloon-lift", "wing-note", "pig-glide", "rocket-hop"],
  },
  {
    id: "inferno",
    world: "hell",
    nameKey: "chapter.inferno.name",
    blurbKey: "chapter.inferno.blurb",
    badgeKey: "chapter.inferno.badge",
    levelIds: ["cloud-stairs", "sky-route", "umbrella-drop", "sky-finale"],
  },
];

const CHAPTER_OF_LEVEL = new Map<string, Chapter>(
  CHAPTERS.flatMap((chapter) => chapter.levelIds.map((id) => [id, chapter] as const)),
);

export const chapterOfLevel = (level: Level): Chapter =>
  CHAPTER_OF_LEVEL.get(level.id) ?? CHAPTERS[0];

export const worldOfLevel = (level: Level): WorldRules =>
  worldById(chapterOfLevel(level).world);

export const FOCUS_KEYS: Record<Focus, StringKey> = {
  pig: "focus.pig",
  engine: "focus.engine",
  power: "focus.power",
  routing: "focus.routing",
  spring: "focus.spring",
  ballast: "focus.ballast",
  metal: "focus.metal",
  devices: "focus.devices",
  balloon: "focus.balloon",
  wing: "focus.wing",
  umbrella: "focus.umbrella",
  rocket: "focus.rocket",
  fuel: "focus.fuel",
  program: "focus.program",
  aero: "focus.aero",
  groups: "focus.groups",
  hazards: "focus.hazards",
  bio: "focus.bio",
  mix: "focus.mix",
};

const goals = (time: number, third?: StarGoal): StarGoal[] => [
  { kind: "finish" },
  { kind: "crates" },
  third ?? { kind: "time", value: time },
];

const definitions: Level[] = [
  // ---------- Chapter 1 · Earthworks ----------
  {
    id: "push-off",
    focus: "pig",
    nameKey: "level.push-off.name",
    blurbKey: "level.push-off.blurb",
    hintKey: "level.push-off.hint",
    tutorial: ["tutorial.pig", "tutorial.basics"],
    goalX: 19,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, wheelSmall: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.1],
      [20, 0.45],
      [28, 0.15],
      [36, 0.5],
      [44, 0.8],
      [52, 1.0],
      [60, 1.15],
    ],
    stars: [
      { x: 5, h: 1.3 },
      { x: 10, h: 1.3 },
      { x: 15, h: 1.3 },
    ],
    goals: goals(14),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
    ],
  },
  {
    id: "engine-drop",
    focus: "engine",
    nameKey: "level.engine-drop.name",
    blurbKey: "level.engine-drop.blurb",
    hintKey: "level.engine-drop.hint",
    tutorial: ["tutorial.engine", "tutorial.mounting"],
    goalX: 50,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, engineSmall: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.05],
      [14, 0.5],
      [20, 0.2],
      [26, 0.6],
      [32, 1.0],
      [38, 1.15],
      [46, 1.35],
      [54, 1.45],
    ],
    stars: [
      { x: 14, h: 1.3 },
      { x: 28, h: 1.3 },
      { x: 42, h: 1.3 },
    ],
    goals: goals(12),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
      { kind: "engineSmall", col: 3, row: 2 },
    ],
  },
  {
    id: "powered-pair",
    focus: "power",
    nameKey: "level.powered-pair.name",
    blurbKey: "level.powered-pair.blurb",
    hintKey: "level.powered-pair.hint",
    tutorial: ["tutorial.powered", "tutorial.mounting"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 4, wheel: 1, wheelPowered: 1, engine: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.15],
      [16, 0.8],
      [22, 1.15],
      [28, 0.7],
      [34, 1.2],
      [40, 1.9],
      [48, 2.5],
      [56, 2.85],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 28, h: 1.35 },
      { x: 44, h: 1.35 },
    ],
    goals: goals(10),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheel", col: 5, row: 3 },
      { kind: "engine", col: 3, row: 2 },
    ],
  },
  {
    id: "idler-run",
    focus: "power",
    nameKey: "level.idler-run.name",
    blurbKey: "level.idler-run.blurb",
    hintKey: "level.idler-run.hint",
    tutorial: ["tutorial.idler", "tutorial.powered"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 1, wheelSmall: 1, engineSmall: 1 },
    terrain: [
      [-12, 0.2],
      [0, 0.2],
      [8, 0.1],
      [14, 0.5],
      [20, 0.9],
      [26, 1.4],
      [32, 1.2],
      [38, 0.7],
      [44, 0.4],
      [50, 0.6],
      [58, 0.8],
    ],
    stars: [
      { x: 14, h: 1.3 },
      { x: 30, h: 1.3 },
      { x: 46, h: 1.3 },
    ],
    goals: goals(12),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheelSmall", col: 4, row: 3 },
      { kind: "engineSmall", col: 3, row: 2 },
    ],
  },
  {
    id: "twin-torque",
    focus: "power",
    nameKey: "level.twin-torque.name",
    blurbKey: "level.twin-torque.blurb",
    hintKey: "level.twin-torque.hint",
    tutorial: ["tutorial.stack", "tutorial.powered"],
    goalX: 54,
    spawnX: 1.4,
    inventory: { frame: 4, wheelPowered: 2, engineSmall: 2 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.05],
      [14, 0.4],
      [20, 1.1],
      [26, 1.6],
      [32, 1.9],
      [38, 1.5],
      [44, 2.0],
      [50, 2.6],
      [58, 3.0],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.35 },
      { x: 46, h: 1.35 },
    ],
    goals: goals(11),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "engineSmall", col: 2, row: 2 },
      { kind: "engineSmall", col: 4, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 5, row: 3 },
    ],
  },
  {
    id: "glass-ceiling",
    focus: "routing",
    nameKey: "level.glass-ceiling.name",
    blurbKey: "level.glass-ceiling.blurb",
    hintKey: "level.glass-ceiling.hint",
    tutorial: ["tutorial.glass", "tutorial.routing"],
    goalX: 50,
    spawnX: 1.4,
    inventory: { frame: 4, glass: 2, wheel: 1, wheelPowered: 1, engine: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.2],
      [16, 0.1],
      [22, 0.7],
      [28, 1.0],
      [34, 0.6],
      [40, 1.1],
      [46, 1.6],
      [54, 1.85],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 28, h: 1.35 },
      { x: 44, h: 1.35 },
    ],
    goals: goals(10),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "glass", col: 2, row: 1 },
      { kind: "glass", col: 3, row: 1 },
      { kind: "engine", col: 1, row: 2 },
      { kind: "wheelPowered", col: 1, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
    ],
  },
  {
    id: "spring-link",
    focus: "spring",
    nameKey: "level.spring-link.name",
    blurbKey: "level.spring-link.blurb",
    hintKey: "level.spring-link.hint",
    tutorial: ["tutorial.spring", "tutorial.routing"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, engineSmall: 1, spring: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.15],
      [14, 0.7],
      [20, 1.0],
      [26, 0.6],
      [32, 1.2],
      [38, 1.7],
      [44, 1.4],
      [50, 1.9],
      [58, 2.15],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.35 },
      { x: 46, h: 1.35 },
    ],
    goals: goals(13),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "spring", col: 3, row: 2, rot: 1 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engineSmall", col: 2, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
    ],
  },
  {
    id: "mud-flat-finale",
    focus: "mix",
    nameKey: "level.mud-flat-finale.name",
    blurbKey: "level.mud-flat-finale.blurb",
    hintKey: "level.mud-flat-finale.hint",
    tutorial: ["tutorial.routing", "tutorial.stack"],
    goalX: 56,
    spawnX: 1.4,
    inventory: {
      frame: 7,
      glass: 2,
      wheelPowered: 2,
      engineSmall: 2,
      engine: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.1],
      [14, 0.6],
      [20, 1.2],
      [26, 0.8],
      [32, 1.4],
      [38, 2.0],
      [44, 1.6],
      [50, 2.2],
      [56, 2.8],
      [64, 3.1],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.35 },
      { x: 46, h: 1.35 },
    ],
    goals: goals(11),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "glass", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "frame", col: 2, row: 1 },
      { kind: "frame", col: 3, row: 1 },
      { kind: "frame", col: 4, row: 1 },
      { kind: "engineSmall", col: 1, row: 2 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 5, row: 3 },
    ],
  },

  // ---------- Chapter 2 · Ironworks ----------
  {
    id: "ballast-climb",
    focus: "ballast",
    nameKey: "level.ballast-climb.name",
    blurbKey: "level.ballast-climb.blurb",
    hintKey: "level.ballast-climb.hint",
    tutorial: ["tutorial.booster", "tutorial.ballast"],
    goalX: 54,
    spawnX: 1.4,
    inventory: { frame: 3, ballast: 1, wheelPowered: 2, engineBig: 1, booster: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.2],
      [14, 0.9],
      [20, 1.8],
      [26, 2.6],
      [32, 2.2],
      [38, 3.0],
      [44, 3.8],
      [50, 4.4],
      [58, 4.75],
    ],
    stars: [
      { x: 14, y: 2.7 },
      { x: 30, y: 6.2 },
      { x: 46, y: 9.6 },
    ],
    goals: goals(9, { kind: "mass", value: 12 }),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "ballast", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engineBig", col: 2, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 4, row: 3 },
      { kind: "booster", col: 4, row: 1 },
    ],
    program: [
      { action: "thrust", duration: 2, power: 1 },
      { action: "coast", duration: 8 },
    ],
  },
  {
    id: "metal-ridge",
    focus: "metal",
    nameKey: "level.metal-ridge.name",
    blurbKey: "level.metal-ridge.blurb",
    hintKey: "level.metal-ridge.hint",
    tutorial: ["tutorial.metal", "tutorial.mounting"],
    goalX: 56,
    spawnX: 1.4,
    inventory: { frame: 2, metal: 3, wheelPowered: 2, engine: 1, engineSmall: 1 },
    terrain: [
      [-12, 0.5],
      [0, 0.5],
      [10, 0.3],
      [16, 0.9],
      [22, 0.5],
      [28, 1.2],
      [34, 0.8],
      [40, 0.2],
      [46, 0.8],
      [52, 1.4],
      [60, 1.75],
    ],
    stars: [
      { x: 14, h: 1.3 },
      { x: 32, h: 1.3 },
      { x: 48, h: 1.3 },
    ],
    goals: goals(11),
    blueprint: [
      { kind: "metal", col: 2, row: 2 },
      { kind: "metal", col: 3, row: 2 },
      { kind: "metal", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "engineSmall", col: 2, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 5, row: 3 },
    ],
  },
  {
    id: "detacher-drop",
    focus: "devices",
    nameKey: "level.detacher-drop.name",
    blurbKey: "level.detacher-drop.blurb",
    hintKey: "level.detacher-drop.hint",
    tutorial: ["tutorial.detacher", "tutorial.parts"],
    goalX: 54,
    spawnX: 1.4,
    inventory: { frame: 4, ballast: 1, wheel: 2, engine: 1, detacher: 1 },
    terrain: [
      [-12, 0.8],
      [0, 0.8],
      [8, 0.9],
      [14, 1.6],
      [20, 2.2],
      [26, 1.4],
      [32, 0.6],
      [38, 1.2],
      [44, 1.9],
      [50, 2.4],
      [58, 2.75],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.35 },
      { x: 46, h: 1.35 },
    ],
    goals: goals(12),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "ballast", col: 5, row: 2 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 5, row: 3 },
      { kind: "detacher", col: 6, row: 2 },
    ],
  },
  {
    id: "tnt-tunnel",
    focus: "devices",
    nameKey: "level.tnt-tunnel.name",
    blurbKey: "level.tnt-tunnel.blurb",
    hintKey: "level.tnt-tunnel.hint",
    tutorial: ["tutorial.tnt", "tutorial.metal"],
    goalX: 58,
    spawnX: 1.4,
    inventory: { frame: 4, metal: 1, wheelPowered: 2, engine: 1, tnt: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.2],
      [14, 0.8],
      [20, 1.5],
      [26, 1.0],
      [32, 1.7],
      [38, 2.4],
      [44, 1.8],
      [50, 2.5],
      [56, 3.0],
      [64, 3.35],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 32, h: 1.35 },
      { x: 48, h: 1.35 },
    ],
    goals: goals(11, { kind: "parts", value: 8 }),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "metal", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 4, row: 3 },
      { kind: "tnt", col: 4, row: 1 },
    ],
  },
  {
    id: "spring-launch",
    focus: "spring",
    nameKey: "level.spring-launch.name",
    blurbKey: "level.spring-launch.blurb",
    hintKey: "level.spring-launch.hint",
    tutorial: ["tutorial.fuel", "tutorial.spring"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 4, wheel: 2, engineSmall: 1, spring: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.1],
      [12, 0.1],
      [16, -1.2],
      [20, -1.8],
      [24, -1.0],
      [28, 0.4],
      [34, 1.2],
      [40, 1.8],
      [48, 2.25],
      [58, 2.5],
    ],
    stars: [
      { x: 12, h: 1.3 },
      { x: 21, y: -0.7 },
      { x: 36, h: 1.3 },
    ],
    goals: goals(19),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "spring", col: 3, row: 2, rot: 1 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engineSmall", col: 2, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
    ],
  },
  {
    id: "gear-train",
    focus: "routing",
    nameKey: "level.gear-train.name",
    blurbKey: "level.gear-train.blurb",
    hintKey: "level.gear-train.hint",
    tutorial: ["tutorial.gearTrain", "tutorial.routing"],
    goalX: 56,
    spawnX: 1.4,
    inventory: {
      frame: 5,
      glass: 2,
      wheelPowered: 2,
      engineBig: 1,
      spring: 1,
      engine: 1,
      tankLiquid: 1,
      jet: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.3],
      [16, 1.0],
      [22, 1.8],
      [28, 1.4],
      [34, 2.2],
      [40, 3.0],
      [46, 3.6],
      [52, 3.9],
      [60, 4.1],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.35 },
      { x: 46, h: 1.35 },
    ],
    goals: goals(10),
    blueprint: [
      { kind: "frame", col: 0, row: 2 },
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "spring", col: 3, row: 2, rot: 1 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "glass", col: 1, row: 1 },
      { kind: "glass", col: 2, row: 1 },
      { kind: "engineBig", col: 0, row: 2 },
      { kind: "wheelPowered", col: 0, row: 3 },
      { kind: "wheelPowered", col: 5, row: 3 },
      { kind: "tankLiquid", col: 0, row: 1 },
      { kind: "jet", col: 5, row: 1 },
    ],
    fuelPods: [{ x: 10, y: 0.5, radius: 1.6, liquid: 3 }],
    program: [
      { action: "thrust", duration: 2, power: 1 },
      { action: "coast", duration: 20 },
    ],
  },
  {
    id: "weight-limit",
    focus: "engine",
    nameKey: "level.weight-limit.name",
    blurbKey: "level.weight-limit.blurb",
    hintKey: "level.weight-limit.hint",
    tutorial: ["tutorial.weight", "tutorial.stack"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 1, wheelPowered: 1, engine: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.1],
      [16, 0.8],
      [22, 1.6],
      [28, 2.2],
      [34, 2.8],
      [40, 3.2],
      [48, 3.55],
      [58, 3.8],
    ],
    stars: [
      { x: 14, h: 1.3 },
      { x: 30, h: 1.3 },
      { x: 46, h: 1.3 },
    ],
    goals: goals(10, { kind: "parts", value: 6 }),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
    ],
  },
  {
    id: "rust-finale",
    focus: "mix",
    nameKey: "level.rust-finale.name",
    blurbKey: "level.rust-finale.blurb",
    hintKey: "level.rust-finale.hint",
    tutorial: ["tutorial.routing", "tutorial.ballast"],
    goalX: 58,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      metal: 2,
      ballast: 1,
      glass: 2,
      wheelPowered: 2,
      engineBig: 1,
      engine: 1,
      spring: 1,
      booster: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.2],
      [14, 0.9],
      [20, 1.8],
      [26, 2.5],
      [32, 2.0],
      [38, 3.0],
      [44, 4.0],
      [50, 4.6],
      [56, 5.0],
      [64, 5.35],
    ],
    stars: [
      { x: 14, h: 1.35 },
      { x: 30, h: 1.4 },
      { x: 48, h: 1.4 },
    ],
    goals: goals(11),
    blueprint: [
      { kind: "frame", col: 0, row: 2 },
      { kind: "metal", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "spring", col: 3, row: 2, rot: 1 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "ballast", col: 5, row: 2 },
      { kind: "glass", col: 1, row: 1 },
      { kind: "glass", col: 2, row: 1 },
      { kind: "engineBig", col: 0, row: 2 },
      { kind: "engine", col: 1, row: 2 },
      { kind: "wheelPowered", col: 0, row: 3 },
      { kind: "wheelPowered", col: 5, row: 3 },
      { kind: "booster", col: 4, row: 1 },
    ],
    program: [
      { action: "thrust", duration: 1.5, power: 1 },
      { action: "coast", duration: 10 },
    ],
  },

  // ---------- Chapter 5 · Heaven ----------
  {
    id: "balloon-lift",
    focus: "balloon",
    nameKey: "level.balloon-lift.name",
    blurbKey: "level.balloon-lift.blurb",
    hintKey: "level.balloon-lift.hint",
    tutorial: ["tutorial.balloon", "tutorial.rotor"],
    goalX: 54,
    spawnX: 1.4,
    inventory: { frame: 4, wheel: 2, engineSmall: 1, balloon: 3, rotor: 1 },
    terrain: [
      [-12, 6],
      [0, 6],
      [10, 6],
      [16, 6.2],
      [20, 5.5],
      [24, 1.0],
      [28, -2.5],
      [34, -2.5],
      [38, 0.5],
      [42, 2.2],
      [48, 3.2],
      [54, 3.8],
      [62, 4.0],
    ],
    stars: [
      { x: 14, y: 11.7 },
      { x: 28, y: 16.7 },
      { x: 44, y: 22.2 },
    ],
    goals: goals(38),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "engineSmall", col: 3, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 5, row: 3 },
      { kind: "balloon", col: 2, row: 1 },
      { kind: "balloon", col: 4, row: 1 },
    ],
  },
  {
    id: "wing-note",
    focus: "wing",
    nameKey: "level.wing-note.name",
    blurbKey: "level.wing-note.blurb",
    hintKey: "level.wing-note.hint",
    tutorial: ["tutorial.propeller", "tutorial.wing"],
    goalX: 58,
    spawnX: 1.4,
    inventory: {
      frame: 4,
      wheelPowered: 2,
      engineBig: 1,
      wing: 2,
      tail: 1,
      rocket: 1,
      propeller: 1,
    },
    terrain: [
      [-12, 9],
      [0, 9],
      [8, 9],
      [10, 9.15],
      [14, 9.8],
      [16, 9.8],
      [18, 7.6],
      [24, 6.3],
      [30, 4.8],
      [36, 3.2],
      [42, 1.8],
      [50, 1.1],
      [58, 1.0],
      [68, 1.0],
    ],
    stars: [
      { x: 14, y: 10.9 },
      { x: 26, y: 15.9 },
      { x: 48, y: 21.2 },
    ],
    goals: goals(14),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheelPowered", col: 1, row: 3 },
      { kind: "wheelPowered", col: 4, row: 3 },
      { kind: "engineBig", col: 2, row: 2 },
      { kind: "tail", col: 1, row: 1 },
      { kind: "wing", col: 2, row: 1 },
      { kind: "rocket", col: 4, row: 1 },
      { kind: "propeller", col: 3, row: 1 },
    ],
  },
  {
    id: "umbrella-drop",
    focus: "umbrella",
    nameKey: "level.umbrella-drop.name",
    blurbKey: "level.umbrella-drop.blurb",
    hintKey: "level.umbrella-drop.hint",
    tutorial: ["tutorial.umbrella", "tutorial.deviceKeys"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, engine: 1, umbrella: 1 },
    terrain: [
      [-12, 10],
      [0, 10],
      [10, 10.2],
      [14, 10.6],
      [18, 3.0],
      [22, 2.4],
      [28, 1.4],
      [34, 0.9],
      [40, 0.7],
      [48, 1.1],
      [56, 1.4],
      [64, 1.6],
    ],
    stars: [
      { x: 18.5, y: 8.8 },
      { x: 24, y: 3.5 },
      { x: 38, h: 1.5 },
    ],
    goals: goals(17),
    // Pitch up just before touchdown so the wheels meet the slope first.
    program: [
      { action: "coast", duration: 2.4 },
      { action: "turn", duration: 0.5, power: 0.55, direction: 1 },
    ],
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
      { kind: "umbrella", col: 3, row: 1 },
    ],
  },
  {
    id: "rocket-hop",
    focus: "rocket",
    nameKey: "level.rocket-hop.name",
    blurbKey: "level.rocket-hop.blurb",
    hintKey: "level.rocket-hop.hint",
    tutorial: ["tutorial.rocket", "tutorial.deviceKeys"],
    goalX: 52,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, engineSmall: 1, rocket: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [10, 0.1],
      [15, 0.4],
      [20, -1.5],
      [26, -2.2],
      [32, -1.0],
      [36, 0.2],
      [42, 0.8],
      [50, 1.4],
      [58, 1.7],
    ],
    stars: [
      { x: 12, h: 1.3 },
      { x: 27, y: -0.6 },
      { x: 38, h: 1.3 },
    ],
    goals: goals(12),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "engineSmall", col: 3, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
      { kind: "rocket", col: 4, row: 1 },
    ],
  },
  {
    id: "cloud-stairs",
    focus: "hazards",
    nameKey: "level.cloud-stairs.name",
    blurbKey: "level.cloud-stairs.blurb",
    hintKey: "level.cloud-stairs.hint",
    tutorial: ["tutorial.hazards", "tutorial.groups"],
    goalX: 56,
    spawnX: 1.4,
    inventory: { frame: 4, ballast: 1, wheelPowered: 2, engineBig: 1, engine: 1 },
    terrain: [
      [-12, 0],
      [0, 0],
      [8, 0.2],
      [12, 0.8],
      [14, 0.8],
      [18, 1.6],
      [20, 1.6],
      [24, 2.4],
      [26, 2.4],
      [30, 3.2],
      [32, 3.2],
      [36, 4.0],
      [38, 4.0],
      [44, 4.4],
      [52, 4.6],
      [60, 4.8],
    ],
    stars: [
      { x: 14, h: 1.4 },
      { x: 30, h: 1.4 },
      { x: 46, h: 1.4 },
    ],
    goals: goals(10),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "ballast", col: 4, row: 2 },
      { kind: "engineBig", col: 2, row: 2 },
      { kind: "wheelPowered", col: 2, row: 3 },
      { kind: "wheelPowered", col: 4, row: 3 },
    ],
    hazards: [
      { kind: "volcano", x: 27, y: 2.8, w: 4, h: 6, triggerX: 20, radius: 8, strength: 18 },
    ],
  },
  {
    id: "sky-route",
    focus: "mix",
    nameKey: "level.sky-route.name",
    blurbKey: "level.sky-route.blurb",
    hintKey: "level.sky-route.hint",
    tutorial: ["tutorial.gas", "tutorial.balloon"],
    goalX: 56,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      metal: 3,
      ballast: 2,
      glass: 3,
      wheel: 2,
      wheelPowered: 1,
      engine: 1,
      engineBig: 1,
      balloon: 4,
    },
    terrain: [
      [-12, 0.8],
      [0, 0.8],
      [6, 0.9],
      [10, 1.1],
      [14, 2.0],
      [18, 2.85],
      [22, 3.7],
      [26, 4.55],
      [30, 5.4],
      [34, 6.2],
      [38, 6.9],
      [42, 7.5],
      [46, 7.95],
      [50, 8.2],
      [54, 8.3],
      [58, 8.3],
      [68, 8.3],
    ],
    stars: [
      { x: 14, h: 1.45 },
      { x: 30, h: 1.5 },
      { x: 44, h: 1.5 },
    ],
    goals: goals(18),
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "metal", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "glass", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "frame", col: 6, row: 2 },
      { kind: "ballast", col: 7, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 5, row: 3 },
      { kind: "engineBig", col: 3, row: 2 },
      { kind: "engine", col: 5, row: 2 },
      { kind: "balloon", col: 2, row: 1 },
      { kind: "balloon", col: 6, row: 1 },
    ],
    hazards: [
      { kind: "gas", x: 31, y: 3.6, w: 6, h: 7, strength: 0.7 },
      { kind: "water", x: 46, y: 7.6, w: 6, h: 2.2, strength: 0.8 },
    ],
  },
  {
    id: "pig-glide",
    focus: "wing",
    nameKey: "level.pig-glide.name",
    blurbKey: "level.pig-glide.blurb",
    hintKey: "level.pig-glide.hint",
    tutorial: ["tutorial.pig", "tutorial.bioWing"],
    goalX: 56,
    spawnX: 1.4,
    inventory: { frame: 3, wheel: 2, wheelSmall: 1, wing: 2, bioWing: 1, bioProp: 1, tail: 1 },
    terrain: [
      [-12, 12],
      [0, 12],
      [10, 12],
      [14, 11.2],
      [18, 10.2],
      [24, 9.0],
      [30, 7.8],
      [36, 6.6],
      [42, 5.4],
      [48, 4.6],
      [54, 4.2],
      [62, 4.0],
    ],
    stars: [
      { x: 22, h: 1.7 },
      { x: 36, h: 1.7 },
      { x: 48, h: 1.6 },
    ],
    goals: goals(26),
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheelSmall", col: 4, row: 3 },
      { kind: "tail", col: 2, row: 1 },
      { kind: "wing", col: 3, row: 1 },
      { kind: "bioWing", col: 4, row: 1 },
    ],
  },
  {
    id: "sky-finale",
    focus: "program",
    nameKey: "level.sky-finale.name",
    blurbKey: "level.sky-finale.blurb",
    hintKey: "level.sky-finale.hint",
    tutorial: ["tutorial.program", "tutorial.staging"],
    goalX: 48,
    spawnX: 1.4,
    inventory: {
      frame: 4,
      metal: 1,
      wheelPowered: 2,
      engine: 1,
      missile: 1,
      tankLiquid: 1,
      detacher: 1,
      booster: 1,
      tnt: 1,
    },
    terrain: [
      [-12, 6],
      [0, 6],
      [60, 6],
      [70, 6],
    ],
    stars: [
      { x: 16, h: 1.5 },
      { x: 32, h: 1.5 },
      { x: 44, h: 1.5 },
    ],
    goals: goals(12),
    blueprint: [
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "metal", col: 6, row: 2 },
      { kind: "wheelPowered", col: 3, row: 3 },
      { kind: "wheelPowered", col: 6, row: 3 },
      { kind: "engine", col: 4, row: 2 },
      { kind: "missile", col: 3, row: 1, group: 1 },
      { kind: "tankLiquid", col: 4, row: 1 },
      { kind: "detacher", col: 2, row: 2, group: 2 },
      { kind: "frame", col: 1, row: 2, group: 2 },
      { kind: "booster", col: 1, row: 1, group: 2 },
      { kind: "tnt", col: 0, row: 2, group: 2 },
    ],
    fuelPods: [{ x: 12, y: 6.5, radius: 1.7, liquid: 2.5 }],
    program: [
      { action: "thrust", duration: 2.5, power: 1 },
      { action: "turn", duration: 0.35, power: 0.25, direction: 1 },
      { action: "stage", duration: 0, target: 2 },
      { action: "thrust", duration: 2, power: 1 },
      { action: "detonate", duration: 0, target: 2 },
    ],
  },
];

// The menu, unlock checks and "Next" must all use the same order.
const byId = new Map(definitions.map(level => [level.id, level]));
export const LEVELS = CHAPTERS.flatMap(chapter => chapter.levelIds.map(id => {
  const level = byId.get(id);
  if (!level) throw new Error(`Unknown level ${id} in chapter ${chapter.id}`);
  return level;
}));
export const LEVEL_INDEX = new Map(LEVELS.map((level, index) => [level.id, index]));

export const CHAPTER_LEVELS = (chapter: ChapterId) =>
  LEVELS.map((level, index) => ({ level, index })).filter(({ level }) => chapterOfLevel(level).id === chapter);

export const AVAILABLE_PARTS = (level: Level): PartKind[] =>
  PART_ORDER.filter((kind) => (level.inventory[kind] ?? 0) > 0);

/** Index of the structural cell the pig rides on, or -1 when there is none. */
export const findSeatIndex = (parts: PlacedPart[]): number => {
  const structures = parts
    .map((part, index) => ({ part, index }))
    .filter(({ part }) => isStructureKind(part.kind));
  if (!structures.length) return -1;
  const taken = new Set(parts.map((p) => `${p.col},${p.row}`));
  const devices = new Set(
    parts
      .filter((part) => isDeviceKind(part.kind))
      .map((part) => `${part.col},${part.row}`),
  );
  const open = structures.filter(
    ({ part }) => !taken.has(`${part.col},${part.row - 1}`) && !devices.has(`${part.col},${part.row}`),
  );
  const clearTop = structures.filter(({ part }) => !taken.has(`${part.col},${part.row - 1}`));
  const pool = open.length ? open : clearTop.length ? clearTop : structures;
  const avgCol = structures.reduce((sum, { part }) => sum + part.col, 0) / structures.length;
  return [...pool].sort(
    (a, b) =>
      Math.abs(a.part.col - avgCol) - Math.abs(b.part.col - avgCol) || a.part.row - b.part.row,
  )[0].index;
};

export const findSeat = (parts: PlacedPart[]): PlacedPart | null => {
  const index = findSeatIndex(parts);
  return index >= 0 ? parts[index] : null;
};

/** Keep completed levels playable even when an older save used a different chapter order. */
export const isLevelUnlocked = (index: number, progress: Record<string, unknown>): boolean =>
  Boolean(LEVELS[index]) && (index === 0 || Object.hasOwn(progress, LEVELS[index].id) ||
    Object.hasOwn(progress, LEVELS[index - 1].id));

export interface RecommendedPress {
  at: number;
  action: "rocket" | "spring" | "detacher" | "tnt";
}

/**
 * Manual presses the recommended blueprint expects: full throttle the whole way,
 * plus these presses. Used by the automated playability check and as attract-mode data.
 */
export const RECOMMENDED_PRESSES: Record<string, RecommendedPress[]> = {
  "spring-launch": [{ at: 0.8, action: "spring" }],
  "rust-finale": [{ at: 0.8, action: "spring" }],
  "rocket-hop": [{ at: 3.0, action: "rocket" }],
};
