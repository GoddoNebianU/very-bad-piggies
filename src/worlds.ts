/**
 * World rules. A world is a physics regime, not a palette: gravity, air
 * density, ground friction, wind and the hazards a level can use all come
 * from here. Earth reproduces the original tuning exactly.
 */

export type WorldId = "earth" | "moon" | "mars" | "heaven" | "hell";

export interface WorldRules {
  id: WorldId;
  /** Downward acceleration, m/s². */
  gravity: number;
  /** Atmospheric density relative to the original Earth tuning. */
  airDensity: number;
  /** Ground friction coefficient. */
  friction: number;
  /** Steady horizontal wind acceleration, m/s². */
  wind: number;
  /** Sinusoidal gust amplitude added to the wind, m/s². */
  gust: number;
  /** Buoyancy multiplier for gas envelopes. */
  buoyancy: number;
  /** Colours used by the renderer. */
  skyTop: string;
  skyMid: string;
  skyLow: string;
  hillsFar: string;
  hillsNear: string;
  ground: string;
  groundDeep: string;
  grass: string;
  grassDark: string;
  sun: string;
  haze: string;
  labelKey: "world.earth" | "world.moon" | "world.mars" | "world.heaven" | "world.hell";
}

const WORLD_LIST: WorldRules[] = [
  {
    id: "earth",
    gravity: 15.5,
    airDensity: 2.8,
    friction: 0.86,
    wind: 0,
    gust: 0,
    buoyancy: 1,
    skyTop: "#e9efda",
    skyMid: "#f4efdd",
    skyLow: "#f2e7cf",
    hillsFar: "#d3dec0",
    hillsNear: "#b8c99f",
    ground: "#8a6a45",
    groundDeep: "#6d5034",
    grass: "#7fa63f",
    grassDark: "#557425",
    sun: "rgba(243, 213, 139, 0.62)",
    haze: "rgba(252, 247, 235, 0.7)",
    labelKey: "world.earth",
  },
  {
    id: "moon",
    gravity: 2.7,
    airDensity: 0.015,
    friction: 0.68,
    wind: 0,
    gust: 0,
    buoyancy: 0.02,
    skyTop: "#0d1220",
    skyMid: "#1b2540",
    skyLow: "#2a3350",
    hillsFar: "#343e58",
    hillsNear: "#4a5570",
    ground: "#8b8a84",
    groundDeep: "#5d5c58",
    grass: "#c3c6c1",
    grassDark: "#8f938f",
    sun: "rgba(232, 238, 255, 0.5)",
    haze: "rgba(160, 178, 210, 0.16)",
    labelKey: "world.moon",
  },
  {
    id: "mars",
    gravity: 5.9,
    airDensity: 0.55,
    friction: 0.74,
    wind: -1.25,
    gust: 1.15,
    buoyancy: 0.24,
    skyTop: "#d9a07a",
    skyMid: "#e8b58e",
    skyLow: "#f1cba7",
    hillsFar: "#c08565",
    hillsNear: "#a8674c",
    ground: "#9c5b3d",
    groundDeep: "#6e3c2a",
    grass: "#c48a5c",
    grassDark: "#8b5a38",
    sun: "rgba(255, 226, 178, 0.55)",
    haze: "rgba(232, 181, 142, 0.55)",
    labelKey: "world.mars",
  },
  {
    id: "heaven",
    gravity: 6.5,
    airDensity: 3.4,
    friction: 0.9,
    wind: 0.85,
    gust: 0.5,
    buoyancy: 1,
    skyTop: "#bcd8f0",
    skyMid: "#e3eefb",
    skyLow: "#f8f3e4",
    hillsFar: "#d5e4f2",
    hillsNear: "#bdd8e8",
    ground: "#c9b795",
    groundDeep: "#9b8767",
    grass: "#d9e8b0",
    grassDark: "#a9c07d",
    sun: "rgba(255, 249, 214, 0.85)",
    haze: "rgba(255, 255, 255, 0.8)",
    labelKey: "world.heaven",
  },
  {
    id: "hell",
    gravity: 18.5,
    airDensity: 1.6,
    friction: 0.95,
    wind: -1.9,
    gust: 1.4,
    buoyancy: 1.2,
    skyTop: "#2a0f13",
    skyMid: "#541718",
    skyLow: "#81251c",
    hillsFar: "#551d1a",
    hillsNear: "#3a1311",
    ground: "#3b201c",
    groundDeep: "#241210",
    grass: "#b4472b",
    grassDark: "#7d2818",
    sun: "rgba(255, 138, 70, 0.55)",
    haze: "rgba(150, 52, 32, 0.45)",
    labelKey: "world.hell",
  },
];

export const WORLDS: Record<WorldId, WorldRules> = Object.fromEntries(
  WORLD_LIST.map((world) => [world.id, world]),
) as Record<WorldId, WorldRules>;

export const WORLD_ORDER: WorldId[] = ["earth", "moon", "mars", "heaven", "hell"];

export const DEFAULT_WORLD = WORLDS.earth;

export const worldById = (id: WorldId | undefined): WorldRules =>
  id ? WORLDS[id] ?? DEFAULT_WORLD : DEFAULT_WORLD;

/** Horizontal acceleration from the steady wind plus its slow gust. */
export const windAcceleration = (world: WorldRules, time: number, x = 0): number => {
  if (!world.wind && !world.gust) return 0;
  const phase = time * 0.9 + x * 0.21;
  return world.wind + Math.sin(phase) * world.gust + Math.sin(phase * 2.7 + 1.3) * world.gust * 0.35;
};

/** Lift and drag scale with the square root of the density used by the game. */
export const densityScale = (world: WorldRules): number =>
  Math.sqrt(Math.max(0, world.airDensity) / 2.8);
