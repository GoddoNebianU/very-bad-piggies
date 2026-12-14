import { BALLOON_ENVELOPE_MASS } from "./aero";
import { BOOSTER_CAPACITY, LIQUID_TANK_CAPACITY, MISSILE_CAPACITY, type FuelType } from "./fuel";
import {
  BLAST_BREAK_BALLAST,
  BLAST_BREAK_GLASS,
  BLAST_BREAK_METAL,
  DETACHER_MASS,
  ROPE_MASS,
  SPRING_MASS,
  TNT_MASS,
  WELD_BREAK_BALLAST,
  WELD_BREAK_GLASS,
  WELD_BREAK_METAL,
  WELD_BREAK_WOOD,
} from "./devices";
import type { StringKey } from "./i18n";

export type StructureKind = "frame" | "metal" | "ballast" | "glass";

export type PartKind =
  | StructureKind
  | "wheel"
  | "wheelSmall"
  | "wheelPowered"
  | "engineSmall"
  | "engine"
  | "engineBig"
  | "balloon"
  | "rocket"
  | "umbrella"
  | "wing"
  | "tail"
  | "tnt"
  | "spring"
  | "detacher"
  | "rope"
  | "tankLiquid"
  | "jet"
  | "booster"
  | "missile"
  | "propeller"
  | "rotor"
  | "bioWing"
  | "bioProp";

export type WheelKind = "wheel" | "wheelSmall" | "wheelPowered";
export type DeviceKind = Exclude<PartKind, StructureKind | WheelKind>;
export type EngineKind = "engineSmall" | "engine" | "engineBig";
export type ThrusterKind = "rocket" | "jet" | "booster" | "missile";
export type PropulsorKind = "propeller" | "rotor" | "bioProp";
export type FuelTankKind = "tankLiquid" | "booster" | "missile";
export type PartCategory = "structure" | "power" | "aero" | "bio" | "gear";

export interface PartDef {
  kind: PartKind;
  nameKey: StringKey;
  hintKey: StringKey;
  mass: number;
  /** Rated drive torque at the axle, N·m. */
  torque?: number;
  /** Rated mechanical power, W. */
  power?: number;
  /** Free-running axle speed, rad/s. */
  freeSpeed?: number;
  vertical?: number;
  /** Engine fan or propeller thrust at full throttle, N. */
  propThrust?: number;
  /** Wheel radius, m. */
  radius?: number;
  /** Tyre/ground friction coefficient. */
  friction?: number;
  /** Fraction of axle torque this wheel can put down (0 = idler). */
  driveRatio?: number;
  /** Rolling-resistance coefficient. */
  rollingResistance?: number;
  /** Collision half extents, m. Omitted for wheels, balloons, and ropes. */
  hx?: number;
  hy?: number;
  /** Impulse that snaps a weld attached to this part, N·s. */
  weldBreak?: number;
  /** Radial blast impulse that destroys this part, N·s. */
  blastBreak?: number;
  /** Consumable propellant carried by this part. */
  fuelType?: FuelType;
  fuelCapacity?: number;
  /** Rated thrust for a rocket-family thruster, N. */
  thrust?: number;
  /** Full-throttle propellant mass flow, kg/s. */
  burnRate?: number;
  /** Mechanical power needed by a propeller/rotor to reach rated thrust, W. */
  propRatedPower?: number;
  /** Vertical rotor thrust at rated power, N. */
  rotorThrust?: number;
  /** Air-breathing bio propeller thrust without an engine, N. */
  freeThrust?: number;
  /** Which airfoil the renderer should draw. */
  airfoil?: "wing" | "bio";
}

export const PART_ORDER: PartKind[] = [
  "frame",
  "metal",
  "ballast",
  "glass",
  "wheel",
  "wheelSmall",
  "engineSmall",
  "engine",
  "engineBig",
  "wheelPowered",
  "balloon",
  "rocket",
  "umbrella",
  "wing",
  "tail",
  "tnt",
  "spring",
  "detacher",
  "rope",
  "tankLiquid",
  "jet",
  "booster",
  "missile",
  "propeller",
  "rotor",
  "bioWing",
  "bioProp",
];

export const CATEGORY_ORDER: PartCategory[] = ["structure", "power", "aero", "bio", "gear"];

export const CATEGORY_LABEL: Record<PartCategory, StringKey> = {
  structure: "category.structure",
  power: "category.power",
  aero: "category.aero",
  bio: "category.bio",
  gear: "category.gear",
};

export const PART_CATEGORY: Record<PartKind, PartCategory> = {
  frame: "structure",
  metal: "structure",
  ballast: "structure",
  glass: "structure",
  wheel: "structure",
  wheelSmall: "structure",
  engineSmall: "power",
  engine: "power",
  engineBig: "power",
  wheelPowered: "power",
  balloon: "aero",
  wing: "aero",
  tail: "aero",
  rocket: "gear",
  umbrella: "gear",
  tnt: "gear",
  spring: "gear",
  detacher: "gear",
  rope: "gear",
  tankLiquid: "power",
  jet: "power",
  booster: "power",
  missile: "gear",
  propeller: "aero",
  rotor: "aero",
  bioWing: "bio",
  bioProp: "bio",
};

export const isStructureKind = (kind: PartKind): kind is StructureKind =>
  kind === "frame" || kind === "metal" || kind === "ballast" || kind === "glass";

export const isWheelKind = (kind: PartKind): kind is WheelKind =>
  kind === "wheel" || kind === "wheelSmall" || kind === "wheelPowered";

export const isDeviceKind = (kind: PartKind): kind is DeviceKind =>
  !isStructureKind(kind) && !isWheelKind(kind);

export const isEngineKind = (kind: PartKind): kind is EngineKind =>
  kind === "engineSmall" || kind === "engine" || kind === "engineBig";

export const isThrusterKind = (kind: PartKind): kind is ThrusterKind =>
  kind === "rocket" || kind === "jet" || kind === "booster" || kind === "missile";

export const isPropulsorKind = (kind: PartKind): kind is PropulsorKind =>
  kind === "propeller" || kind === "rotor" || kind === "bioProp";

export const isFuelTankKind = (kind: PartKind): kind is FuelTankKind =>
  kind === "tankLiquid" || kind === "booster" || kind === "missile";

export const isBioKind = (kind: PartKind): boolean => kind === "bioWing" || kind === "bioProp";

/** Parts that clip to a frame edge or top and may face a direction. */
export const isEdgeMountedKind = (kind: PartKind): kind is "rocket" | "tankLiquid" | "jet" | "booster" | "missile" =>
  kind === "rocket" ||
  kind === "tankLiquid" ||
  kind === "jet" ||
  kind === "booster" ||
  kind === "missile";

/** Whether a part can carry torque between neighbouring structural cells. */
export const isPowerConductor = (kind: PartKind): boolean =>
  kind === "frame" || kind === "metal" || kind === "ballast" || kind === "spring";

/** A vertical engine is a lift fan and does not drive the wheels. */
export const isDriveEngine = (kind: PartKind, quarter: number): kind is EngineKind =>
  isEngineKind(kind) && quarter === 0;

export const wheelRadius = (kind: WheelKind): number => PARTS[kind].radius ?? 0.3;
export const wheelDriveRatio = (kind: WheelKind): number => PARTS[kind].driveRatio ?? 0;
export const wheelRollingResistance = (kind: WheelKind): number =>
  PARTS[kind].rollingResistance ?? 0.03;

export const isTopMountedKind = (
  kind: PartKind,
): kind is "balloon" | "umbrella" | "wing" | "tail" | "propeller" | "rotor" | "bioWing" | "bioProp" =>
  kind === "balloon" ||
  kind === "umbrella" ||
  kind === "wing" ||
  kind === "tail" ||
  kind === "propeller" ||
  kind === "rotor" ||
  kind === "bioWing" ||
  kind === "bioProp";

export const ROT_LABELS = ["0°", "90°", "180°", "270°"] as const;

export const PARTS: Record<PartKind, PartDef> = {
  frame: {
    kind: "frame",
    nameKey: "part.frame.name",
    hintKey: "part.frame.hint",
    mass: 0.9,
    hx: 0.29,
    hy: 0.29,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  metal: {
    kind: "metal",
    nameKey: "part.metal.name",
    hintKey: "part.metal.hint",
    mass: 2.4,
    hx: 0.29,
    hy: 0.29,
    weldBreak: WELD_BREAK_METAL,
    blastBreak: BLAST_BREAK_METAL,
  },
  ballast: {
    kind: "ballast",
    nameKey: "part.ballast.name",
    hintKey: "part.ballast.hint",
    mass: 4.6,
    hx: 0.29,
    hy: 0.29,
    weldBreak: WELD_BREAK_BALLAST,
    blastBreak: BLAST_BREAK_BALLAST,
  },
  glass: {
    kind: "glass",
    nameKey: "part.glass.name",
    hintKey: "part.glass.hint",
    mass: 0.55,
    hx: 0.29,
    hy: 0.29,
    weldBreak: WELD_BREAK_GLASS,
    blastBreak: BLAST_BREAK_GLASS,
  },
  wheel: {
    kind: "wheel",
    nameKey: "part.wheel.name",
    hintKey: "part.wheel.hint",
    mass: 0.6,
    radius: 0.3,
    friction: 1.15,
    driveRatio: 0.55,
    rollingResistance: 0.03,
  },
  wheelSmall: {
    kind: "wheelSmall",
    nameKey: "part.wheelSmall.name",
    hintKey: "part.wheelSmall.hint",
    mass: 0.35,
    radius: 0.18,
    friction: 1,
    driveRatio: 0,
    rollingResistance: 0.012,
  },
  wheelPowered: {
    kind: "wheelPowered",
    nameKey: "part.wheelPowered.name",
    hintKey: "part.wheelPowered.hint",
    mass: 0.9,
    radius: 0.3,
    friction: 1.35,
    driveRatio: 1,
    rollingResistance: 0.025,
  },
  engineSmall: {
    kind: "engineSmall",
    nameKey: "part.engineSmall.name",
    hintKey: "part.engineSmall.hint",
    mass: 0.55,
    torque: 4,
    power: 136,
    freeSpeed: 34,
    vertical: 34,
    propThrust: 10,
    hx: 0.23,
    hy: 0.23,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 10,
  },
  engine: {
    kind: "engine",
    nameKey: "part.engine.name",
    hintKey: "part.engine.hint",
    mass: 0.85,
    torque: 8,
    power: 352,
    freeSpeed: 44,
    vertical: 58,
    propThrust: 22,
    hx: 0.23,
    hy: 0.23,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 10,
  },
  engineBig: {
    kind: "engineBig",
    nameKey: "part.engineBig.name",
    hintKey: "part.engineBig.hint",
    mass: 1.25,
    torque: 16,
    power: 896,
    freeSpeed: 56,
    vertical: 92,
    propThrust: 40,
    hx: 0.23,
    hy: 0.23,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 10,
  },
  balloon: {
    kind: "balloon",
    nameKey: "part.balloon.name",
    hintKey: "part.balloon.hint",
    mass: BALLOON_ENVELOPE_MASS,
  },
  rocket: {
    kind: "rocket",
    nameKey: "part.rocket.name",
    hintKey: "part.rocket.hint",
    mass: 0.5,
    hx: 0.13,
    hy: 0.23,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  umbrella: {
    kind: "umbrella",
    nameKey: "part.umbrella.name",
    hintKey: "part.umbrella.hint",
    mass: 0.3,
    hx: 0.25,
    hy: 0.17,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  wing: {
    kind: "wing",
    nameKey: "part.wing.name",
    hintKey: "part.wing.hint",
    mass: 0.35,
    hx: 0.3,
    hy: 0.1,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  tail: {
    kind: "tail",
    nameKey: "part.tail.name",
    hintKey: "part.tail.hint",
    mass: 0.25,
    hx: 0.25,
    hy: 0.1,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  tnt: {
    kind: "tnt",
    nameKey: "part.tnt.name",
    hintKey: "part.tnt.hint",
    mass: TNT_MASS,
    hx: 0.29,
    hy: 0.29,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
  },
  spring: {
    kind: "spring",
    nameKey: "part.spring.name",
    hintKey: "part.spring.hint",
    mass: SPRING_MASS,
    hx: 0.23,
    hy: 0.23,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 10,
  },
  detacher: {
    kind: "detacher",
    nameKey: "part.detacher.name",
    hintKey: "part.detacher.hint",
    mass: DETACHER_MASS,
    hx: 0.15,
    hy: 0.15,
    weldBreak: 8,
    blastBreak: 6,
  },
  rope: {
    kind: "rope",
    nameKey: "part.rope.name",
    hintKey: "part.rope.hint",
    mass: ROPE_MASS,
    weldBreak: 6,
    blastBreak: 6,
  },
  tankLiquid: {
    kind: "tankLiquid",
    nameKey: "part.tankLiquid.name",
    hintKey: "part.tankLiquid.hint",
    mass: 0.35,
    hx: 0.2,
    hy: 0.28,
    weldBreak: WELD_BREAK_METAL,
    blastBreak: BLAST_BREAK_METAL,
    fuelType: "liquid",
    fuelCapacity: LIQUID_TANK_CAPACITY,
  },
  jet: {
    kind: "jet",
    nameKey: "part.jet.name",
    hintKey: "part.jet.hint",
    mass: 0.6,
    hx: 0.15,
    hy: 0.23,
    weldBreak: WELD_BREAK_METAL,
    blastBreak: BLAST_BREAK_METAL,
    thrust: 44,
    burnRate: 0.52,
    fuelType: "liquid",
  },
  booster: {
    kind: "booster",
    nameKey: "part.booster.name",
    hintKey: "part.booster.hint",
    mass: 0.4,
    hx: 0.15,
    hy: 0.28,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 9,
    thrust: 100,
    burnRate: 0.85,
    fuelType: "solid",
    fuelCapacity: BOOSTER_CAPACITY,
  },
  missile: {
    kind: "missile",
    nameKey: "part.missile.name",
    hintKey: "part.missile.hint",
    mass: 0.55,
    hx: 0.15,
    hy: 0.3,
    weldBreak: WELD_BREAK_METAL,
    blastBreak: BLAST_BREAK_METAL,
    thrust: 43,
    burnRate: 0.45,
    fuelType: "liquid",
    fuelCapacity: MISSILE_CAPACITY,
  },
  propeller: {
    kind: "propeller",
    nameKey: "part.propeller.name",
    hintKey: "part.propeller.hint",
    mass: 0.35,
    hx: 0.3,
    hy: 0.1,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 7,
    propRatedPower: 240,
    propThrust: 36,
  },
  rotor: {
    kind: "rotor",
    nameKey: "part.rotor.name",
    hintKey: "part.rotor.hint",
    mass: 0.55,
    hx: 0.32,
    hy: 0.1,
    weldBreak: WELD_BREAK_WOOD,
    blastBreak: 8,
    propRatedPower: 420,
    rotorThrust: 92,
  },
  bioWing: {
    kind: "bioWing",
    nameKey: "part.bioWing.name",
    hintKey: "part.bioWing.hint",
    mass: 0.22,
    hx: 0.3,
    hy: 0.1,
    weldBreak: 6,
    blastBreak: 5,
    airfoil: "bio",
  },
  bioProp: {
    kind: "bioProp",
    nameKey: "part.bioProp.name",
    hintKey: "part.bioProp.hint",
    mass: 0.28,
    hx: 0.28,
    hy: 0.1,
    weldBreak: 6,
    blastBreak: 5,
    freeThrust: 15,
  },
};

const ENGINE_ICON = (body: string, cylinder: string, extra = "") => `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    ${body}
    ${cylinder}
    ${extra}
  </svg>`;

export const PART_ICONS: Record<PartKind, string> = {
  metal: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M7 5.5h26a1.5 1.5 0 0 1 1.5 1.5v26a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 33V7A1.5 1.5 0 0 1 7 5.5Z" fill="#9aa3a0" stroke="currentColor" stroke-width="2.4"/>
    <path d="M10 10h20v20H10z" fill="#b9c0bc" stroke="currentColor" stroke-width="1.6"/>
    <path d="M10 20h20M20 10v20" stroke="currentColor" stroke-width="1.3" opacity=".45"/>
    <circle cx="8.4" cy="8.4" r="1.1" fill="currentColor"/><circle cx="31.6" cy="8.4" r="1.1" fill="currentColor"/>
    <circle cx="8.4" cy="31.6" r="1.1" fill="currentColor"/><circle cx="31.6" cy="31.6" r="1.1" fill="currentColor"/>
  </svg>`,
  ballast: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M7 5.5h26a1.5 1.5 0 0 1 1.5 1.5v26a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 33V7A1.5 1.5 0 0 1 7 5.5Z" fill="#5b503f" stroke="currentColor" stroke-width="2.4"/>
    <path d="M10 10h20v20H10z" fill="#6f624c" stroke="currentColor" stroke-width="1.6"/>
    <path d="M13 27l14-14M13 20l7-7M20 27l7-7" stroke="currentColor" stroke-width="1.5" opacity=".5"/>
    <path d="M16 15h8l-4 7z" fill="currentColor" opacity=".7"/>
  </svg>`,
  glass: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M7 5.5h26a1.5 1.5 0 0 1 1.5 1.5v26a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 33V7A1.5 1.5 0 0 1 7 5.5Z" fill="#c7e0da" stroke="currentColor" stroke-width="2.4"/>
    <path d="M11 11h18v18H11z" fill="#e6f2ee" stroke="currentColor" stroke-width="1.4"/>
    <path d="M13 26l9-9M13 19l5-5" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
    <path d="M20 11v18M11 20h18" stroke="currentColor" stroke-width="1" opacity=".25"/>
  </svg>`,
  frame: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M8 5.5h24a2.5 2.5 0 0 1 2.5 2.5v24a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 32V8A2.5 2.5 0 0 1 8 5.5Z" fill="var(--wood)" stroke="currentColor" stroke-width="2.4"/>
    <path d="M10.5 10.5h19v19h-19z" fill="var(--paper)" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="10.5" cy="10.5" r="1.15" fill="currentColor"/><circle cx="29.5" cy="29.5" r="1.15" fill="currentColor"/>
  </svg>`,
  wheel: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="20" r="13" fill="#3a3026" stroke="currentColor" stroke-width="2.4"/>
    <circle cx="20" cy="20" r="7.4" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>
    <circle cx="20" cy="20" r="2.3" fill="currentColor"/>
    <path d="M20 13.4v3.2M20 23.4v3.2M13.4 20h3.2M23.4 20h3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
  </svg>`,
  wheelSmall: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="23" r="9.4" fill="#3a3026" stroke="currentColor" stroke-width="2.4"/>
    <circle cx="20" cy="23" r="5.2" fill="var(--paper)" stroke="currentColor" stroke-width="1.9"/>
    <circle cx="20" cy="23" r="1.7" fill="currentColor"/>
    <path d="M20 15.5v3M20 27.5v3M12.5 23h3M24.5 23h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>
  </svg>`,
  wheelPowered: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="20" r="13" fill="#5d6663" stroke="currentColor" stroke-width="2.4"/>
    <circle cx="20" cy="20" r="9.4" fill="none" stroke="var(--moss-2)" stroke-width="2.2"/>
    <circle cx="20" cy="20" r="5.4" fill="var(--paper)" stroke="currentColor" stroke-width="1.9"/>
    <path d="M20 15.6l2.1 3.6-2.1 1 1.7 2.9 3.6-2.1-1-1.8 3.7-.6-4.2-1.3-1.1-3.7z" fill="var(--moss-2)" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="1.5" fill="currentColor"/>
  </svg>`,
  engineSmall: ENGINE_ICON(
    `<rect x="10" y="16" width="18" height="11" rx="3" fill="var(--moss-2)" stroke="currentColor" stroke-width="2.3"/>`,
    `<circle cx="20" cy="21.5" r="3.2" fill="var(--paper-2)" stroke="currentColor" stroke-width="1.7"/><circle cx="20" cy="21.5" r="1" fill="currentColor"/>`,
    `<path d="M28 18.5h3.5v6H28" fill="var(--wood)" stroke="currentColor" stroke-width="1.8"/>`,
  ),
  engine: ENGINE_ICON(
    `<rect x="7" y="12.5" width="23" height="16" rx="3.5" fill="var(--moss)" stroke="currentColor" stroke-width="2.4"/>`,
    `<circle cx="23" cy="20.5" r="5" fill="var(--paper-2)" stroke="currentColor" stroke-width="1.8"/><circle cx="23" cy="20.5" r="1.5" fill="currentColor"/>`,
    `<path d="M30 16.5h4v8h-4" fill="var(--wood)" stroke="currentColor" stroke-width="2"/><path d="M10.5 12.5V8h5v4.5" fill="var(--paper-2)" stroke="currentColor" stroke-width="2"/>`,
  ),
  engineBig: ENGINE_ICON(
    `<rect x="4.5" y="10.5" width="27" height="19" rx="4" fill="var(--moss-2)" stroke="currentColor" stroke-width="2.5"/>`,
    `<circle cx="15.5" cy="20" r="4.4" fill="var(--paper-2)" stroke="currentColor" stroke-width="1.8"/><circle cx="15.5" cy="20" r="1.3" fill="currentColor"/><circle cx="26" cy="20" r="4.4" fill="var(--paper-2)" stroke="currentColor" stroke-width="1.8"/><circle cx="26" cy="20" r="1.3" fill="currentColor"/>`,
    `<path d="M31.5 14.5h4v11h-4" fill="var(--wood)" stroke="currentColor" stroke-width="2.1"/><path d="M8 10.5V6h6v4.5" fill="var(--paper-2)" stroke="currentColor" stroke-width="2"/>`,
  ),
  balloon: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M20 26c0 3.5-.2 6.2.5 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="20" cy="15" rx="9.2" ry="10.6" fill="var(--tomato)" stroke="currentColor" stroke-width="2.3"/>
    <ellipse cx="16.6" cy="11.4" rx="2.5" ry="3.4" fill="var(--paper)" opacity=".55"/>
    <path d="m17.6 25.5 2.4 2.2 2.4-2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  </svg>`,
  rocket: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M8 16.5h16.5c5 0 8.2 1.8 10.5 3.5-2.3 1.7-5.5 3.5-10.5 3.5H8z" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M25 16.5c4.6 0 7.8 1.8 10 3.5-2.2 1.7-5.4 3.5-10 3.5z" fill="var(--tomato)" stroke="currentColor" stroke-width="2.1"/>
    <path d="m10.5 16.5-4-6v19l4-6" fill="var(--moss-2)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="24" cy="20" r="2.1" fill="var(--ink)"/>
    <path d="M8 20h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  umbrella: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M5.5 21.5c0-7.4 6.3-12.8 14.5-12.8s14.5 5.4 14.5 12.8c-2.8-2-5.6-2-8.4 0-2-2-4.2-2-6.1 0-2-2-4.1-2-6.1 0-2.8-2-5.6-2-8.4 0z" fill="var(--moss)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M20 21.5v9.3c0 2.8 4 2.8 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M20 8.8v12.7M10.8 12.2l9.2 9.3M29.2 12.2l-9.2 9.3" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".38"/>
  </svg>`,
  wing: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M4.5 24.5c6.2-4.8 15.7-8.2 30.6-8.9-2.8 3.3-7.1 5.9-12.2 7.7-6.4 2.2-13 2.6-18.4 1.2Z" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M30.8 16.2c1.8 1.4 3 2.9 3.8 4.3-2.1.2-4.3.5-6.4 1" fill="var(--moss)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M6 25.5 20 22M6.8 24.5 20 20.5M8.5 23.4 20 18.4" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".4"/>
    <path d="M20 23.5v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  tnt: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect x="6" y="10" width="28" height="22" rx="2.5" fill="var(--tomato)" stroke="currentColor" stroke-width="2.4"/>
    <path d="M6 16h28M6 26h28" stroke="currentColor" stroke-width="2"/>
    <path d="M18 4.5c1.8 2.4 4.2 2.4 6 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <text x="20" y="24.5" text-anchor="middle" font-family="Fredoka, sans-serif" font-size="8.4" font-weight="700" fill="currentColor">TNT</text>
  </svg>`,
  spring: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect x="7" y="29" width="26" height="5" rx="2" fill="var(--moss-2)" stroke="currentColor" stroke-width="2.2"/>
    <path d="M12 29c0-4 16-4 16-8s-16-4-16-8 16-4 16-8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="8" y="4.5" width="24" height="4.6" rx="2" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.1"/>
  </svg>`,
  detacher: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect x="5" y="16" width="12" height="9" rx="2" fill="var(--moss-2)" stroke="currentColor" stroke-width="2.2"/>
    <rect x="23" y="16" width="12" height="9" rx="2" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.2"/>
    <path d="M17.5 20.5h5" stroke="currentColor" stroke-width="2.2" stroke-dasharray="2.4 2.2" stroke-linecap="round"/>
    <path d="M12 12.5 17 8M28 12.5 23 8" stroke="var(--tomato)" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,
  rope: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M8 10c6 0 4 20 10 20s4-20 10-20" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M6 10h4M30 10h4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 30c3-1 5-3 7-7" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".45"/>
  </svg>`,
  tankLiquid: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect x="12" y="7" width="16" height="26" rx="7" fill="var(--steel, #9aa3a0)" stroke="currentColor" stroke-width="2.4"/>
    <rect x="15" y="15" width="10" height="15" rx="4" fill="var(--moss-2)" stroke="currentColor" stroke-width="1.8"/>
    <path d="M17 11h6M20 4.5v3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M16 27c2-2 6-2 8 0" fill="none" stroke="var(--paper)" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,
  jet: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M7 16.5h16c5 0 8 1.8 10 3.5-2 1.7-5 3.5-10 3.5H7z" fill="var(--steel, #9aa3a0)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M7 16.5 3 13v14l4-3.5" fill="var(--moss-2)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="22" cy="20" r="2.2" fill="var(--ink)"/>
    <path d="M31 20h6" stroke="var(--tomato)" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`,
  booster: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect x="15" y="6" width="10" height="22" rx="5" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.3"/>
    <path d="M15 12h10M15 17h10" stroke="currentColor" stroke-width="1.6" opacity=".55"/>
    <path d="M17 28l3 7 3-7z" fill="var(--tomato)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M13 23l-3 5M27 23l3 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <circle cx="20" cy="9.5" r="2" fill="var(--moss-2)"/>
  </svg>`,
  missile: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M8 20c4-6 10-8 17-8 4 0 7 1 9 3-2 2-5 3-9 3-7 0-13 2-17 8z" fill="var(--paper-2)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M25 15.5c4 0 7 1 9 3-2 2-5 3-9 3z" fill="var(--tomato)" stroke="currentColor" stroke-width="2"/>
    <path d="M12 20 7 14v12z" fill="var(--moss-2)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8 30h8M10 34h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".6"/>
    <circle cx="26" cy="18.5" r="1.8" fill="var(--ink)"/>
  </svg>`,
  propeller: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="20" r="3" fill="var(--ink)"/>
    <path d="M20 17c-5-8-2-12 1-10 3 2 2 7-1 10zm0 6c5 8 2 12-1 10-3-2-2-7 1-10zm3-3c8-5 12-2 10 1-2 3-7 2-10-1zm-6 0c-8 5-12 2-10-1 2-3 7-2 10 1z" fill="var(--paper-2)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="2" fill="var(--moss-2)"/>
  </svg>`,
  rotor: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M4 11h32" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M20 11v9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="16" y="19" width="8" height="13" rx="3" fill="var(--moss-2)" stroke="currentColor" stroke-width="2"/>
    <path d="M7 11c4-3 9-3 13 0M20 11c4-3 9-3 13 0" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".5"/>
  </svg>`,
  bioWing: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M4.5 25c6-5 15-9 31-10-2 4-7 7-13 9-7 2-13 2-18 1z" fill="var(--moss, #7fa63f)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M8 25c4-4 10-7 18-8.5M11 26c4-3 9-5 15-6" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".5"/>
    <path d="M20 24v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  bioProp: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <circle cx="20" cy="21" r="2.8" fill="var(--tomato)"/>
    <path d="M18 19c-6-6-10-5-9-1 1 4 6 5 9 1zm4 4c6 6 10 5 9 1-1-4-6-5-9-1zm1-5c6-6 5-10 1-9-4 1-5 6-1 9zm-4 4c-6 6-5 10-1 9 4-1 5-6 1-9z" fill="var(--moss)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M20 30v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  tail: `<svg class="inv-icon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path d="M19.5 33V8.5c6.2 1.3 10.5 5.4 12.5 11.2-3.4-.4-6.2.2-8.4 1.8 2.1 2.2 3.2 5.2 3.2 8.8-2.6-2.5-5.5-3.7-8.7-3.7" fill="var(--moss)" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M20 33h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M20 10.5v19" stroke="currentColor" stroke-width="1.4" opacity=".4"/>
  </svg>`,
};
