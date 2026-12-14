import type { StringKey } from "./i18n";
import { isDeviceKind, isStructureKind, PART_ORDER, type PartKind } from "./parts";

export interface PlacedPart {
  kind: PartKind;
  col: number;
  row: number;
  /** quarter turns, clockwise in screen space: 0, 1, 2, 3 */
  rot?: number;
  /** Rope only: the second anchor cell. */
  linkCol?: number;
  linkRow?: number;
}

export interface StarSpec {
  x: number;
  y?: number;
  h?: number;
}

export interface Level {
  id: string;
  nameKey: StringKey;
  blurbKey: StringKey;
  hintKey: StringKey;
  goalX: number;
  spawnX: number;
  inventory: Partial<Record<PartKind, number>>;
  terrain: Array<[number, number]>;
  stars: StarSpec[];
  blueprint: PlacedPart[];
}

export const GRID_COLS = 8;
export const GRID_ROWS = 6;

export const LEVELS: Level[] = [
  {
    id: "mud-run",
    nameKey: "level.mud-run.name",
    blurbKey: "level.mud-run.blurb",
    hintKey: "level.mud-run.hint",
    goalX: 52,
    spawnX: 1.4,
    inventory: {
      frame: 4,
      wheel: 2,
      wheelSmall: 1,
      wheelPowered: 1,
      engineSmall: 1,
      engine: 1,
      engineBig: 1,
      tnt: 1,
      spring: 1,
      detacher: 1,
      rope: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [9, 0.05],
      [15, 0.62],
      [19, 0.28],
      [24, -0.28],
      [29, 0.46],
      [33, 0.3],
      [38, 1.02],
      [43, 0.84],
      [48, 0.86],
      [55, 1.16],
      [64, 1.36],
    ],
    stars: [
      { x: 16, h: 1.35 },
      { x: 29, h: 1.35 },
      { x: 42, h: 1.35 },
    ],
    blueprint: [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 4, row: 3 },
      { kind: "engine", col: 3, row: 2 },
    ],
  },
  {
    id: "gap-post",
    nameKey: "level.gap-post.name",
    blurbKey: "level.gap-post.blurb",
    hintKey: "level.gap-post.hint",
    goalX: 46,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      wheel: 2,
      wheelSmall: 1,
      wheelPowered: 1,
      engineSmall: 1,
      engine: 1,
      engineBig: 1,
      balloon: 2,
      rocket: 1,
      umbrella: 1,
      tnt: 1,
      spring: 1,
      detacher: 1,
      rope: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [9, 0.08],
      [13, 0.3],
      [15, 0.4],
      [19, -2.0],
      [22, -2.0],
      [26.5, 0.35],
      [30, 1.2],
      [35, 1.05],
      [39, 0.35],
      [44, 0.5],
      [50, 0.45],
      [57, 0.7],
    ],
    stars: [
      { x: 21, y: -0.5 },
      { x: 33, h: 1.4 },
      { x: 42, h: 1.3 },
    ],
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "frame", col: 6, row: 2 },
      { kind: "wheel", col: 2, row: 3 },
      { kind: "wheel", col: 6, row: 3 },
      { kind: "engine", col: 3, row: 2 },
      { kind: "umbrella", col: 2, row: 1 },
      { kind: "balloon", col: 3, row: 1 },
      { kind: "balloon", col: 4, row: 1 },
      { kind: "rocket", col: 6, row: 1 },
    ],
  },
  {
    id: "summit-cake",
    nameKey: "level.summit-cake.name",
    blurbKey: "level.summit-cake.blurb",
    hintKey: "level.summit-cake.hint",
    goalX: 52,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      wheel: 2,
      wheelSmall: 1,
      wheelPowered: 1,
      engineSmall: 1,
      engine: 1,
      engineBig: 1,
      balloon: 1,
      rocket: 2,
      umbrella: 1,
      tnt: 1,
      spring: 1,
      detacher: 1,
      rope: 1,
    },
    terrain: [
      [-12, 0],
      [0, 0],
      [7, 0.1],
      [12, 1.3],
      [16, 2.25],
      [20, 1.1],
      [24, 0.15],
      [28, 1.3],
      [32, 2.4],
      [36, 1.85],
      [40, 0.45],
      [44, 1.3],
      [48, 2.7],
      [53, 3.0],
      [60, 3.3],
    ],
    stars: [
      { x: 15, h: 1.6 },
      { x: 31, h: 1.5 },
      { x: 45, h: 1.5 },
    ],
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "frame", col: 6, row: 2 },
      { kind: "wheel", col: 1, row: 3 },
      { kind: "wheel", col: 5, row: 3 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "rocket", col: 1, row: 1 },
      { kind: "balloon", col: 3, row: 1 },
      { kind: "rocket", col: 4, row: 1 },
      { kind: "umbrella", col: 5, row: 1 },
    ],
  },
  {
    id: "flight-slope",
    nameKey: "level.flight-slope.name",
    blurbKey: "level.flight-slope.blurb",
    hintKey: "level.flight-slope.hint",
    goalX: 58,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      wheel: 2,
      wheelSmall: 1,
      wheelPowered: 2,
      engineSmall: 1,
      engine: 1,
      engineBig: 1,
      balloon: 1,
      rocket: 1,
      umbrella: 1,
      wing: 2,
      tail: 1,
      tnt: 1,
      spring: 1,
      detacher: 1,
      rope: 1,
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
      { x: 22, h: 1.6 },
      { x: 38, h: 1.5 },
      { x: 50, h: 1.4 },
    ],
    blueprint: [
      { kind: "frame", col: 1, row: 2 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
      { kind: "frame", col: 6, row: 2 },
      { kind: "wheelPowered", col: 1, row: 3 },
      { kind: "wheelPowered", col: 6, row: 3 },
      { kind: "engineBig", col: 3, row: 2 },
      { kind: "tail", col: 1, row: 1 },
      { kind: "wing", col: 3, row: 1 },
      { kind: "wing", col: 4, row: 1 },
      { kind: "rocket", col: 5, row: 1 },
    ],
  },
  {
    id: "sky-route",
    nameKey: "level.sky-route.name",
    blurbKey: "level.sky-route.blurb",
    hintKey: "level.sky-route.hint",
    goalX: 56,
    spawnX: 1.4,
    inventory: {
      frame: 6,
      metal: 3,
      ballast: 2,
      glass: 3,
      wheel: 2,
      wheelSmall: 1,
      wheelPowered: 1,
      engineSmall: 1,
      engine: 1,
      engineBig: 1,
      balloon: 4,
      rocket: 1,
      umbrella: 1,
      wing: 2,
      tail: 1,
      tnt: 1,
      spring: 1,
      detacher: 1,
      rope: 1,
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
    ],
  },
];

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
