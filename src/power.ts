/**
 * Mechanical power network: which engine reaches which wheel, and how much
 * torque, power and top speed the cart can actually use.
 *
 * Conductors are wood, metal and ballast cells; a spring conducts only along
 * its own axis; glass, air, ropes, aero parts and gadgets block. Normal wheels
 * put down 55% of their share, powered wheels 100%, small wheels are idlers.
 * With no drive engine aboard the pig drives the same network.
 */

import { BALLOON_ENVELOPE_MASS, BALLOON_HELIUM_MASS } from "./aero";
import { findSeatIndex, type PlacedPart } from "./levels";
import {
  isDriveEngine,
  isEngineKind,
  isPowerConductor,
  isPropulsorKind,
  isStructureKind,
  isWheelKind,
  PARTS,
  wheelDriveRatio,
  wheelRadius,
  type EngineKind,
  type PartKind,
} from "./parts";

export interface PowerPart {
  kind: PartKind;
  col: number;
  row: number;
  rot: number;
}

export interface PowerLink {
  a: number;
  b: number;
  efficiency: number;
}

export interface WheelMount {
  index: number;
  mounts: number[];
}

export interface PropMount {
  index: number;
  mounts: number[];
}

export interface PropPower {
  index: number;
  driven: boolean;
  /** Mechanical power delivered to this propulsor, W. */
  power: number;
  /** Delivered power divided by its rated power, 0..1. */
  ratio: number;
  pathEfficiency: number;
  /** Thrust at the delivered power, N. */
  thrust: number;
  mountIndex: number | null;
}

export interface PowerSource {
  node: number;
  kind: EngineKind | "pig";
  torque: number;
  power: number;
  freeSpeed: number;
}

export interface WheelPower {
  index: number;
  driven: boolean;
  driveRatio: number;
  /** Effective axle torque share, N·m. */
  torque: number;
  /** Effective power share, W. */
  power: number;
  /** Axle target speed, rad/s. */
  freeSpeed: number;
  /** Path efficiency from the engine to this wheel, 0 when blocked. */
  pathEfficiency: number;
  radius: number;
  mountIndex: number | null;
}

export interface PowerAnalysis {
  mass: number;
  sourceKind: "pig" | "engine" | "none";
  sourceCount: number;
  sources: PowerSource[];
  /** Total useful axle torque after path loss and wheel coupling. */
  torque: number;
  /** Total useful power after path loss and wheel coupling. */
  power: number;
  /** Ideal top speed at the tyre contact, m/s. */
  topSpeed: number;
  /** Total drive force at the contact patch, N. */
  driveForce: number;
  /** Drive force divided by mass, m/s². */
  acceleration: number;
  /** Mean path efficiency of driven wheels, 0 when none are driven. */
  pathEfficiency: number;
  wheels: number;
  drivenWheels: number;
  wheelDrive: WheelPower[];
  blockedWheels: number;
  hasDrive: boolean;
  engineWithoutDrive: boolean;
  propellers: PropPower[];
  propPower: number;
  propThrust: number;
  propellersDriven: number;
}

/** Engine declarations live in PARTS; the pig is the fallback power source. */
export const PIG_POWER = {
  torque: 2.4,
  power: 26,
  freeSpeed: 11,
} as const;

const SPRING_EFFICIENCY = 0.85;
const SPRING_LINK_EFFICIENCY = Math.sqrt(SPRING_EFFICIENCY);
const SPRING_ENDS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export const toPowerParts = (parts: PlacedPart[]): PowerPart[] =>
  parts.map((part) => ({
    kind: part.kind,
    col: part.col,
    row: part.row,
    rot: (((part.rot ?? 0) % 4) + 4) % 4,
  }));

const conductorAt = (parts: PowerPart[], col: number, row: number): number | null => {
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    if (part.col === col && part.row === row && isPowerConductor(part.kind)) return index;
  }
  return null;
};

/**
 * The network as it exists in the workshop: structural cells weld edge to edge,
 * an engine reaches the cell it sits in, and a spring bridges only its two ends.
 */
export const buildLinks = (parts: PowerPart[]): PowerLink[] => {
  const links: PowerLink[] = [];
  const add = (a: number, b: number, efficiency: number) => {
    if (a === b) return;
    links.push({ a, b, efficiency });
  };

  for (let a = 0; a < parts.length; a++) {
    const partA = parts[a];
    if (!isStructureKind(partA.kind) || !isPowerConductor(partA.kind)) continue;
    for (let b = a + 1; b < parts.length; b++) {
      const partB = parts[b];
      if (!isStructureKind(partB.kind) || !isPowerConductor(partB.kind)) continue;
      const distance = Math.abs(partA.col - partB.col) + Math.abs(partA.row - partB.row);
      if (distance === 1) add(a, b, 1);
    }
  }

  for (let engine = 0; engine < parts.length; engine++) {
    if (!isEngineKind(parts[engine].kind)) continue;
    const host = conductorAt(parts, parts[engine].col, parts[engine].row);
    if (host !== null) add(engine, host, 1);
  }

  for (let springIndex = 0; springIndex < parts.length; springIndex++) {
    const spring = parts[springIndex];
    if (spring.kind !== "spring") continue;
    const [cupX, cupY] = SPRING_ENDS[spring.rot] ?? SPRING_ENDS[0];
    const cup = conductorAt(parts, spring.col + cupX, spring.row + cupY);
    const base = conductorAt(parts, spring.col - cupX, spring.row - cupY);
    if (cup !== null && base !== null) add(cup, base, SPRING_EFFICIENCY);
  }

  return links;
};

export const buildPropMounts = (
  parts: PowerPart[],
  isMounted: (index: number) => boolean = () => true,
): PropMount[] => {
  const mounts: PropMount[] = [];
  parts.forEach((part, index) => {
    if (!isPropulsorKind(part.kind) || part.kind === "bioProp" || !isMounted(index)) return;
    const cells: number[] = [];
    for (const [dx, dy] of SPRING_ENDS) {
      const conductor = conductorAt(parts, part.col + dx, part.row + dy);
      if (conductor !== null) cells.push(conductor);
    }
    mounts.push({ index, mounts: cells });
  });
  return mounts;
};

export const buildWheelMounts = (
  parts: PowerPart[],
  isMounted: (index: number) => boolean = () => true,
): WheelMount[] => {
  const mounts: WheelMount[] = [];
  parts.forEach((part, index) => {
    if (!isWheelKind(part.kind) || !isMounted(index)) return;
    const cells: number[] = [];
    for (const [dx, dy] of SPRING_ENDS) {
      const conductor = conductorAt(parts, part.col + dx, part.row + dy);
      if (conductor !== null) cells.push(conductor);
    }
    mounts.push({ index, mounts: cells });
  });
  return mounts;
};

interface PathReach {
  source: PowerSource;
  efficiency: number;
}

const relaxSource = (source: PowerSource, links: PowerLink[], count: number): number[] => {
  const efficiency = new Array<number>(count).fill(0);
  if (source.node < 0 || source.node >= count) return efficiency;
  efficiency[source.node] = 1;
  for (let pass = 0; pass < count; pass++) {
    let changed = false;
    for (const link of links) {
      const forward = efficiency[link.a] * link.efficiency;
      if (forward > efficiency[link.b] + 1e-9) {
        efficiency[link.b] = forward;
        changed = true;
      }
      const backward = efficiency[link.b] * link.efficiency;
      if (backward > efficiency[link.a] + 1e-9) {
        efficiency[link.a] = backward;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return efficiency;
};

export function analyzePower(
  parts: PowerPart[],
  links: PowerLink[],
  mounts: WheelMount[],
  seatIndex: number,
  sourceActive: (index: number) => boolean = () => true,
  propMounts: PropMount[] = [],
): PowerAnalysis {
  const driveEngines = parts
    .map((part, index) => ({ part, index }))
    .filter(({ part, index }) => isDriveEngine(part.kind, part.rot) && sourceActive(index));

  const sources: PowerSource[] = driveEngines.map(({ part, index }) => ({
    node: index,
    kind: part.kind as EngineKind,
    torque: PARTS[part.kind].torque ?? 0,
    power: PARTS[part.kind].power ?? 0,
    freeSpeed: PARTS[part.kind].freeSpeed ?? 0,
  }));
  if (!sources.length && seatIndex >= 0) {
    sources.push({
      node: seatIndex,
      kind: "pig",
      torque: PIG_POWER.torque,
      power: PIG_POWER.power,
      freeSpeed: PIG_POWER.freeSpeed,
    });
  }

  const reach = new Map<number, number[]>();
  for (const source of sources) reach.set(source.node, relaxSource(source, links, parts.length));

  const wheelRows: Array<{
    index: number;
    mountIndex: number | null;
    driveRatio: number;
    radius: number;
    paths: PathReach[];
    key: string;
  }> = [];

  for (const mount of mounts) {
    const part = parts[mount.index];
    if (!isWheelKind(part.kind)) continue;
    let best: { mountIndex: number | null; paths: PathReach[]; score: number } = {
      mountIndex: null,
      paths: [],
      score: 0,
    };
    for (const candidate of mount.mounts) {
      const paths: PathReach[] = [];
      let score = 0;
      for (const source of sources) {
        const efficiency = reach.get(source.node)?.[candidate] ?? 0;
        if (efficiency <= 0) continue;
        paths.push({ source, efficiency });
        score += source.torque * efficiency;
      }
      if (score > best.score) best = { mountIndex: candidate, paths, score };
    }
    const key = best.paths
      .map((path) => path.source.node)
      .sort((a, b) => a - b)
      .join(".");
    wheelRows.push({
      index: mount.index,
      mountIndex: best.mountIndex,
      driveRatio: wheelDriveRatio(part.kind),
      radius: wheelRadius(part.kind),
      paths: best.paths,
      key,
    });
  }

  const groups = new Map<string, { count: number; ratio: number }>();
  for (const row of wheelRows) {
    if (row.driveRatio <= 0 || !row.paths.length) continue;
    const group = groups.get(row.key) ?? { count: 0, ratio: 0 };
    group.count += 1;
    group.ratio += row.driveRatio;
    groups.set(row.key, group);
  }

  const wheels: WheelPower[] = wheelRows.map((row) => {
    const group = row.paths.length ? groups.get(row.key) : undefined;
    if (!group || row.driveRatio <= 0) {
      return {
        index: row.index,
        driven: false,
        driveRatio: row.driveRatio,
        torque: 0,
        power: 0,
        freeSpeed: 0,
        pathEfficiency: 0,
        radius: row.radius,
        mountIndex: row.mountIndex,
      };
    }
    let sourceTorque = 0;
    let sourcePower = 0;
    let torqueWeighted = 0;
    let freeSpeed = Infinity;
    for (const path of row.paths) {
      sourceTorque += path.source.torque * path.efficiency;
      sourcePower += path.source.power * path.efficiency;
      torqueWeighted += path.source.torque * path.efficiency * path.efficiency;
      freeSpeed = Math.min(freeSpeed, path.source.freeSpeed);
    }
    return {
      index: row.index,
      driven: true,
      driveRatio: row.driveRatio,
      torque: (sourceTorque / group.count) * row.driveRatio,
      power: (sourcePower / group.count) * row.driveRatio,
      freeSpeed: Number.isFinite(freeSpeed) ? freeSpeed : 0,
      pathEfficiency: sourceTorque > 0 ? torqueWeighted / sourceTorque : 0,
      radius: row.radius,
      mountIndex: row.mountIndex,
    };
  });

  const driven = wheels.filter((wheel) => wheel.driven);
  let torque = 0;
  let power = 0;
  let driveForce = 0;
  let topSpeed = Infinity;
  let pathEfficiency = 0;
  for (const wheel of driven) {
    torque += wheel.torque;
    power += wheel.power;
    driveForce += wheel.torque / Math.max(0.05, wheel.radius);
    topSpeed = Math.min(topSpeed, wheel.freeSpeed * wheel.radius);
    pathEfficiency += wheel.pathEfficiency;
  }
  const mass = Math.max(
    0.2,
    parts.reduce(
      (sum, part) =>
        sum +
        (part.kind === "balloon"
          ? BALLOON_ENVELOPE_MASS + BALLOON_HELIUM_MASS
          : PARTS[part.kind].mass + (PARTS[part.kind].fuelCapacity ?? 0)),
      0,
    ),
  );
  const blockedWheels = wheelRows.filter(
    (row, index) => row.driveRatio > 0 && !wheels[index].driven,
  ).length;

  const engineSources = sources.filter((source) => source.kind !== "pig");
  const propRows: Array<{
    index: number;
    mountIndex: number | null;
    paths: PathReach[];
    key: string;
    ratedPower: number;
    ratedThrust: number;
  }> = [];
  for (const mount of propMounts) {
    const part = parts[mount.index];
    if (!isPropulsorKind(part.kind) || part.kind === "bioProp") continue;
    let best: { mountIndex: number | null; paths: PathReach[]; score: number } = {
      mountIndex: null,
      paths: [],
      score: 0,
    };
    for (const candidate of mount.mounts) {
      const paths: PathReach[] = [];
      let score = 0;
      for (const source of engineSources) {
        const efficiency = reach.get(source.node)?.[candidate] ?? 0;
        if (efficiency <= 0) continue;
        paths.push({ source, efficiency });
        score += source.power * efficiency;
      }
      if (score > best.score) best = { mountIndex: candidate, paths, score };
    }
    const key = best.paths
      .map((path) => path.source.node)
      .sort((a, b) => a - b)
      .join(".");
    propRows.push({
      index: mount.index,
      mountIndex: best.mountIndex,
      paths: best.paths,
      key,
      ratedPower: PARTS[part.kind].propRatedPower ?? 1,
      ratedThrust: PARTS[part.kind].propThrust ?? PARTS[part.kind].rotorThrust ?? 0,
    });
  }
  const propGroups = new Map<string, number>();
  for (const row of propRows) {
    if (!row.paths.length) continue;
    propGroups.set(row.key, (propGroups.get(row.key) ?? 0) + 1);
  }
  const propellers: PropPower[] = propRows.map((row) => {
    const group = row.paths.length ? propGroups.get(row.key) ?? 1 : 1;
    let sourcePower = 0;
    let weighted = 0;
    for (const path of row.paths) {
      sourcePower += path.source.power * path.efficiency;
      weighted += path.source.power * path.efficiency * path.efficiency;
    }
    const power = sourcePower / group;
    const ratio = Math.max(0, Math.min(1, power / Math.max(1, row.ratedPower)));
    return {
      index: row.index,
      driven: row.paths.length > 0,
      power,
      ratio,
      pathEfficiency: sourcePower > 0 ? weighted / sourcePower : 0,
      thrust: row.ratedThrust * ratio,
      mountIndex: row.mountIndex,
    };
  });
  const propPower = propellers.reduce((sum, prop) => sum + prop.power, 0);
  const propThrust = propellers.reduce((sum, prop) => sum + prop.thrust, 0);

  return {
    mass,
    sourceKind: sources.length ? (sources[0].kind === "pig" ? "pig" : "engine") : "none",
    sourceCount: sources.length,
    sources,
    torque,
    power,
    topSpeed: Number.isFinite(topSpeed) ? topSpeed : 0,
    driveForce,
    acceleration: driveForce / mass,
    pathEfficiency: driven.length ? pathEfficiency / driven.length : 0,
    wheels: wheelRows.length,
    drivenWheels: driven.length,
    wheelDrive: wheels,
    blockedWheels,
    hasDrive: driven.length > 0,
    engineWithoutDrive: driveEngines.length > 0 && driven.length === 0,
    propellers,
    propPower,
    propThrust,
    propellersDriven: propellers.filter((prop) => prop.driven).length,
  };
}

export function analyzeBuild(parts: PlacedPart[]): PowerAnalysis {
  const model = toPowerParts(parts);
  const seat = findSeatIndex(parts);
  return analyzePower(
    model,
    buildLinks(model),
    buildWheelMounts(model),
    seat,
    () => true,
    buildPropMounts(model),
  );
}

/** Runtime network from the welds that are still intact. */
export function analyzeRuntime(
  parts: PowerPart[],
  liveWelds: Array<{ a: number; b: number }>,
  mounts: WheelMount[],
  seatIndex: number,
  sourceActive: (index: number) => boolean = () => true,
  propMounts: PropMount[] = [],
): PowerAnalysis {
  const links: PowerLink[] = [];
  for (const weld of liveWelds) {
    const a = parts[weld.a];
    const b = parts[weld.b];
    if (!a || !b) continue;
    const aNode = isPowerConductor(a.kind) || isEngineKind(a.kind);
    const bNode = isPowerConductor(b.kind) || isEngineKind(b.kind);
    if (!aNode || !bNode) continue;
    // Engines may only attach to structure; torque cannot pass through them.
    if (isEngineKind(a.kind) && !isPowerConductor(b.kind)) continue;
    if (isEngineKind(b.kind) && !isPowerConductor(a.kind)) continue;
    const efficiency =
      a.kind === "spring" || b.kind === "spring" ? SPRING_LINK_EFFICIENCY : 1;
    links.push({ a: weld.a, b: weld.b, efficiency });
  }
  return analyzePower(parts, links, mounts, seatIndex, sourceActive, propMounts);
}
