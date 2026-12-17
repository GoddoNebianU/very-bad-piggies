import {
  Box,
  Chain,
  Circle,
  DistanceJoint,
  PrismaticJoint,
  RevoluteJoint,
  RopeJoint,
  Vec2,
  WeldJoint,
  World,
  type Body,
  type Joint,
} from "planck";
import {
  BALLOON_DRAG_CDA,
  BALLOON_ENVELOPE_MASS,
  BALLOON_HELIUM_MASS,
  BALLOON_RADIUS,
  BALLOON_ROPE_LENGTH,
  BIO_WING,
  CHASSIS_DRAG_CDA,
  ROCKET_THRUST,
  TAIL,
  UMBRELLA_DRAG_CDA,
  WHEEL_DRAG_CDA,
  WING,
  WING_INCIDENCE,
  airfoilForces,
  balloonBuoyancy,
  quadraticDrag,
} from "./aero";
import {
  DETACHER_IMPULSE,
  ROPE_BREAK_TENSION,
  ROPE_MASS,
  ROPE_SLACK,
  SPRING_BODY_MASS,
  SPRING_CUP_MASS,
  SPRING_DAMPING,
  SPRING_KNEE,
  SPRING_K1,
  SPRING_K2,
  SPRING_L0,
  SPRING_RELEASE_COOLDOWN,
  SPRING_TRAVEL,
  TNT_CHAIN_DELAY,
  TNT_MAX_DELTA_V,
  TNT_RADIUS,
  TNT_TRIGGER_IMPULSE,
  blastImpulse,
  springForce,
  springReleaseImpulse,
  springPotential,
} from "./devices";
import {
  isEngineKind,
  isPropulsorKind,
  isStructureKind,
  isThrusterKind,
  isWheelKind,
  PARTS,
  wheelRadius,
  wheelRollingResistance,
  type PartKind,
  type WheelKind,
} from "./parts";
import { findSeat, findSeatIndex, type PlacedPart } from "./levels";
import {
  analyzeRuntime,
  type PowerAnalysis,
  type PowerPart,
  type PropMount,
  type WheelMount,
} from "./power";
import {
  BOOSTER_BURN_RATE,
  BOOSTER_EXHAUST,
  JET_BURN_RATE,
  JET_EXHAUST,
  MISSILE_BURN_RATE,
  MISSILE_EXHAUST,
  burnFuel,
  burnThrust,
  type FuelType,
} from "./fuel";
import {
  DEFAULT_PROGRAM,
  advanceProgram,
  activeCommand,
  createProgramState,
  type ProgramState,
  type ProgramStep,
} from "./program";
import {
  createSceneState,
  fuelPodReached,
  hazardContains,
  takeSceneEvents,
  volcanoReady,
  type FuelPodSpec,
  type HazardSpec,
  type SceneEvent,
  type SceneState,
} from "./scene";
import { DEFAULT_WORLD, windAcceleration, type WorldRules } from "./worlds";

export { GRAVITY } from "./aero";
export { findSeat };
export const CELL = 0.62;
export const WHEEL_RADIUS = 0.3;

export const FIXED_DT = 1 / 60;
const VERTICAL_THRUST = 58;
const BALLOON_MASS = BALLOON_ENVELOPE_MASS + BALLOON_HELIUM_MASS;
const VELOCITY_LIMIT = 46;
const MAX_DEBRIS = 24;
const DEBRIS_LIFETIME = 14;

const CUP_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

const qDir = (quarter: number): Vec2 => {
  const [dx, dy] = CUP_DIRS[((quarter % 4) + 4) % 4];
  return Vec2(dx, -dy);
};

interface TerrainNode {
  x: number;
  y: number;
  slope: number;
}

export class Terrain {
  readonly nodes: TerrainNode[];
  readonly minElevation: number;

  constructor(points: Array<[number, number]>) {
    const sorted = [...points].sort((a, b) => a[0] - b[0]);
    this.nodes = sorted.map(([x, y], i) => {
      const prev = sorted[Math.max(0, i - 1)];
      const next = sorted[Math.min(sorted.length - 1, i + 1)];
      return { x, y, slope: (next[1] - prev[1]) / Math.max(0.001, next[0] - prev[0]) };
    });
    this.minElevation = Math.min(...this.nodes.map((n) => n.y));
  }

  height(x: number): number {
    const nodes = this.nodes;
    if (x <= nodes[0].x) return nodes[0].y;
    if (x >= nodes[nodes.length - 1].x) return nodes[nodes.length - 1].y;
    let i = 0;
    while (i < nodes.length - 2 && x > nodes[i + 1].x) i++;
    const a = nodes[i];
    const b = nodes[i + 1];
    const width = b.x - a.x;
    if (width <= 0) return a.y;
    const t = (x - a.x) / width;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * a.y +
      (t3 - 2 * t2 + t) * width * a.slope +
      (-2 * t3 + 3 * t2) * b.y +
      (t3 - t2) * width * b.slope
    );
  }
}

export interface SpringState {
  part: LocalPart;
  joint: PrismaticJoint;
  base: Body;
  cup: Body;
  axis: Vec2;
  compression: number;
  released: boolean;
  cooldown: number;
}

export interface LocalPart {
  kind: PartKind;
  col: number;
  row: number;
  nodeId: number;
  ox: number;
  oy: number;
  quarter: number;
  spin: number;
  active: boolean;
  attached: boolean;
  destroyed: boolean;
  /** Control group, 1..6, or undefined. */
  group?: number;
  body?: Body;
  wheelBody?: Body;
  wheelJoint?: RevoluteJoint;
  wheelMount?: LocalPart;
  wheelRadius: number;
  balloonBody?: Body;
  cupBody?: Body;
  spring?: SpringState;
  detachedAt?: number;
  /** Consumable propellant carried by this part, kg. */
  fuel: number;
  fuelCapacity: number;
  fuelType?: FuelType;
  /** Shape area used to rebuild mass after fuel burns, m². */
  area: number;
}

export interface WeldEdge {
  id: number;
  joint: WeldJoint;
  a: LocalPart;
  b: LocalPart;
  aBody: Body;
  bBody: Body;
  breakImpulse: number;
  broken: boolean;
}

export interface RopeLink {
  part: LocalPart;
  joint: RopeJoint;
  aBody: Body;
  bBody: Body;
  localA: Vec2;
  localB: Vec2;
  maxLength: number;
  cut: boolean;
  cutQueued: boolean;
}

export interface VehicleGraph {
  nodes: LocalPart[];
  welds: WeldEdge[];
  root: Body;
  envelopeBodies: Body[];
}

export interface AeroTelemetry {
  /** Drive torque delivered to the wheels, N·m. */
  driveTorque: number;
  /** Drive power available at the wheels, W. */
  drivePower: number;
  /** Ideal top speed from the engines and wheel radius, m/s. */
  topSpeed: number;
  drivenWheels: number;
  blockedWheels: number;
  powerSource: "pig" | "engine" | "none";
  /** Mean tyre slip, m/s. */
  slip: number;
  /** Chassis speed through the air, m/s. */
  airspeed: number;
  /** Mean wing angle of attack, radians. */
  aoa: number;
  /** Total lift from wings and tail, N. */
  lift: number;
  /** Total aerodynamic drag, N. */
  drag: number;
  /** Gross buoyancy from active balloons, N. */
  buoyancy: number;
  /** Buoyancy minus the weight of the gas and envelopes, N. */
  netBuoyancy: number;
  /** Attached chassis + wheels + balloon envelopes, kg. */
  mass: number;
  /** Propeller + rocket + lift-fan thrust, N. */
  thrust: number;
  /** Thrust-to-weight ratio. */
  twr: number;
  wingCount: number;
  balloonCount: number;
  /** Dynamic bodies in the world, including debris. */
  bodyCount: number;
  /** Intact weld edges. */
  weldCount: number;
  /** Weld edges broken since launch. */
  broken: number;
  /** Parts separated from the root island. */
  debrisCount: number;
  /** Liquid propellant left in attached tanks, kg. */
  fuelLiquid: number;
  /** Solid propellant left in attached boosters, kg. */
  fuelSolid: number;
  /** Liquid capacity left attached, kg. */
  fuelLiquidCapacity: number;
  /** Solid capacity left attached, kg. */
  fuelSolidCapacity: number;
  /** Current program step index, -1 when idle. */
  programStep: number;
  programDone: boolean;
  /** Current wind acceleration, m/s². */
  wind: number;
  /** Propeller/rotor thrust this step, N. */
  propThrust: number;
  /** Jet, booster and missile thrust this step, N. */
  rocketThrust: number;
}

export interface Vehicle {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  mass: number;
  rules: WorldRules;
  scene: SceneState;
  program: ProgramState;
  programSteps: ProgramStep[];
  programThrust: number;
  programTurn: number;
  parts: LocalPart[];
  wheels: LocalPart[];
  balloons: LocalPart[];
  rockets: LocalPart[];
  umbrellas: LocalPart[];
  engines: LocalPart[];
  wings: LocalPart[];
  tails: LocalPart[];
  seat: { x: number; y: number };
  grounded: boolean;
  wheelContacts: number;
  world: World;
  body: Body;
  wheelJoints: RevoluteJoint[];
  balloonJoints: DistanceJoint[];
  welds: WeldEdge[];
  ropes: RopeLink[];
  springs: SpringState[];
  tnts: LocalPart[];
  detachers: LocalPart[];
  debris: Body[];
  graph: VehicleGraph;
  totalMass: number;
  telemetry: AeroTelemetry;
  power: PowerAnalysis;
  groundWheels: Set<LocalPart>;
  seatIndex: number;
  accumulator: number;
  simTime: number;
  broken: number;
  blastQueue: Array<{ part: LocalPart; delay: number }>;
  bodyOwners: Map<Body, LocalPart>;
  contactImpulses: Map<LocalPart, number>;
  contactTnt: Set<LocalPart>;
}

export interface VehicleOptions {
  world?: WorldRules;
  hazards?: HazardSpec[];
  fuelPods?: FuelPodSpec[];
  program?: ProgramStep[];
}

export const vehicleSceneEvents = (vehicle: Vehicle): SceneEvent[] =>
  takeSceneEvents(vehicle.scene);

export function isConnected(parts: PlacedPart[]): boolean {
  if (parts.length <= 1) return true;
  const map = new Map(parts.map((p) => [`${p.col},${p.row}`, p]));
  if (map.size <= 1) return true;
  const seen = new Set<string>();
  const queue: PlacedPart[] = [parts[0]];
  seen.add(`${parts[0].col},${parts[0].row}`);
  while (queue.length) {
    const part = queue.pop()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const key = `${part.col + dx},${part.row + dy}`;
      const next = map.get(key);
      if (next && !seen.has(key)) {
        seen.add(key);
        queue.push(next);
      }
    }
  }
  return seen.size === map.size;
}

const partShape = (kind: PartKind): { hx: number; hy: number } | null => {
  const def = PARTS[kind];
  if (def.hx === undefined || def.hy === undefined) return null;
  return { hx: def.hx, hy: def.hy };
};

const partMass = (kind: PartKind): number =>
  kind === "balloon" ? BALLOON_MASS : PARTS[kind].mass;

/** Dry part plus any propellant it is carrying. */
const loadedMass = (part: LocalPart): number =>
  partMass(part.kind) + (part.fuelType ? Math.max(0, part.fuel) : 0);

/** Rebuild a part body's mass after fuel is burned. */
const syncPartMass = (part: LocalPart): void => {
  const body = part.body;
  if (!body || part.destroyed) return;
  const mass = loadedMass(part);
  if (part.area > 0) {
    for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
      fixture.setDensity(mass / part.area);
    }
    body.resetMassData();
  } else {
    body.setMassData({
      mass,
      center: Vec2(0, 0),
      I: Math.max(0.0004, mass * 0.02),
    });
  }
};

const breakImpulse = (part: LocalPart): number => PARTS[part.kind].weldBreak ?? 12;
const blastBreak = (part: LocalPart): number => PARTS[part.kind].blastBreak ?? 8;

const neighbourCells = (part: { col: number; row: number }) => [
  [part.col, part.row - 1],
  [part.col + 1, part.row],
  [part.col, part.row + 1],
  [part.col - 1, part.row],
];

export function assembleVehicle(
  parts: PlacedPart[],
  terrain: Terrain,
  spawnX: number,
  options: VehicleOptions = {},
): Vehicle {
  const worldRules = options.world ?? DEFAULT_WORLD;
  const gridParts = parts.filter((part) => part.kind !== "rope");
  const massParts = gridParts.filter((part) => part.kind !== "wheel" && part.kind !== "balloon");
  const fallback = massParts.length ? massParts : gridParts;
  let mass = 0;
  let cx = 0;
  let cy = 0;
  for (const part of fallback) {
    const partMassValue = partMass(part.kind) + (PARTS[part.kind].fuelCapacity ?? 0);
    mass += partMassValue;
    cx += part.col * CELL * partMassValue;
    cy += -part.row * CELL * partMassValue;
  }
  mass = Math.max(0.2, mass);
  cx /= mass;
  cy /= mass;

  const localParts: LocalPart[] = parts.map((part, nodeId) => {
    const def = PARTS[part.kind];
    return {
      kind: part.kind,
      col: part.col,
      row: part.row,
      nodeId,
      ox: part.col * CELL - cx,
      oy: -part.row * CELL - cy,
      quarter: (((part.rot ?? 0) % 4) + 4) % 4,
      spin: 0,
      active: true,
      attached: true,
      destroyed: false,
      group: part.group,
      wheelRadius: isWheelKind(part.kind) ? wheelRadius(part.kind) : 0,
      fuel: def.fuelType ? def.fuelCapacity ?? 0 : 0,
      fuelCapacity: def.fuelType ? def.fuelCapacity ?? 0 : 0,
      fuelType: def.fuelType,
      area: 0,
    };
  });

  let minBottom = Infinity;
  for (const part of localParts) {
    if (part.kind === "balloon" || part.kind === "rope") continue;
    const half = isWheelKind(part.kind)
      ? wheelRadius(part.kind)
      : (partShape(part.kind)?.hy ?? 0.23);
    minBottom = Math.min(minBottom, part.oy - half);
  }
  if (!Number.isFinite(minBottom)) minBottom = 0;

  const world = new World(Vec2(0, -worldRules.gravity));
  world.setAllowSleeping(false);
  world.setContinuousPhysics(true);

  const ground = world.createBody(Vec2(0, 0));
  ground.setUserData({ role: "terrain" });
  ground.createFixture(Chain(terrain.nodes.map((node) => Vec2(node.x, node.y))), {
    friction: worldRules.friction,
    restitution: 0.02,
  });

  const spawnY = terrain.height(spawnX) - minBottom + 0.14;
  const bodyOwners = new Map<Body, LocalPart>();

  const makeBody = (
    part: LocalPart,
    x: number,
    y: number,
    bodyMass: number,
    shape: { hx: number; hy: number } | null,
  ): Body => {
    const body = world.createDynamicBody(Vec2(x, y), 0);
    body.setUserData({ role: "part", kind: part.kind, partId: part.nodeId });
    body.setLinearDamping(0.035);
    body.setAngularDamping(0.22);
    body.setBullet(true);
    body.setSleepingAllowed(false);
    if (shape) {
      const area = 4 * shape.hx * shape.hy;
      part.area = area;
      body.createFixture(Box(shape.hx, shape.hy, Vec2(0, 0), (-part.quarter * Math.PI) / 2), {
        density: bodyMass / Math.max(0.0001, area),
        friction: (isStructureKind(part.kind) ? 0.82 : 0.7) * (worldRules.friction / 0.86),
        restitution: 0.01,
      });
    } else {
      body.setMassData({
        mass: bodyMass,
        center: Vec2(0, 0),
        I: Math.max(0.0004, bodyMass * 0.02),
      });
    }
    return body;
  };

  for (const part of localParts) {
    if (isWheelKind(part.kind) || part.kind === "balloon" || part.kind === "rope") continue;
    const x = spawnX + part.ox;
    const y = spawnY + part.oy;
    if (part.kind === "spring") {
      const base = makeBody(part, x, y, SPRING_BODY_MASS, partShape("spring"));
      const cup = makeBody(part, x, y, SPRING_CUP_MASS, { hx: 0.19, hy: 0.06 });
      base.setUserData({ role: "part", kind: "spring", partId: part.nodeId });
      cup.setUserData({ role: "spring-cup", kind: "spring", partId: part.nodeId });
      const axis = qDir(part.quarter);
      const joint = world.createJoint(
        new PrismaticJoint(
          {
            collideConnected: false,
            enableLimit: true,
            lowerTranslation: -SPRING_TRAVEL,
            upperTranslation: 0,
          },
          base,
          cup,
          base.getPosition(),
          axis,
        ),
      )!;
      part.body = base;
      part.cupBody = cup;
      part.spring = {
        part,
        joint,
        base,
        cup,
        axis,
        compression: 0,
        released: false,
        cooldown: 0,
      };
      bodyOwners.set(base, part);
      bodyOwners.set(cup, part);
      continue;
    }
    const body = makeBody(part, x, y, loadedMass(part), partShape(part.kind));
    part.body = body;
    bodyOwners.set(body, part);
  }

  // Wheel bodies get a revolute joint to the primary part of a neighbouring cell.
  const cellParts = new Map<string, LocalPart[]>();
  for (const part of localParts) {
    if (part.kind === "rope") continue;
    const key = `${part.col},${part.row}`;
    const list = cellParts.get(key);
    if (list) list.push(part);
    else cellParts.set(key, [part]);
  }

  const primaryInCell = (col: number, row: number): LocalPart | undefined => {
    const list = cellParts.get(`${col},${row}`);
    if (!list || !list.length) return undefined;
    return list.find((part) => isStructureKind(part.kind)) ?? list[0];
  };

  const wheelJoints: RevoluteJoint[] = [];
  for (const part of localParts) {
    if (!isWheelKind(part.kind)) continue;
    const radius = wheelRadius(part.kind);
    const wheelBody = world.createDynamicBody(Vec2(spawnX + part.ox, spawnY + part.oy), 0);
    wheelBody.setUserData({ role: "wheel", partId: part.nodeId });
    wheelBody.createFixture(Circle(radius), {
      density: PARTS[part.kind].mass / (Math.PI * radius * radius),
      friction: PARTS[part.kind].friction ?? 1.15,
      restitution: 0.03,
    });
    wheelBody.setAngularDamping(0.07);
    wheelBody.setSleepingAllowed(false);
    part.wheelBody = wheelBody;
    part.wheelRadius = radius;
    bodyOwners.set(wheelBody, part);

    let mount: LocalPart | undefined;
    for (const [col, row] of neighbourCells(part)) {
      const candidate = primaryInCell(col, row);
      if (candidate?.body) {
        mount = candidate;
        if (isStructureKind(candidate.kind)) break;
      }
    }
    if (mount?.body) {
      const joint = world.createJoint(
        new RevoluteJoint(
          { collideConnected: false },
          mount.body,
          wheelBody,
          wheelBody.getPosition(),
        ),
      );
      if (joint) {
        wheelJoints.push(joint);
        part.wheelJoint = joint;
        part.wheelMount = mount;
      }
    }
  }

  // Balloons hang from the nearest structural cell.
  const balloonJoints: DistanceJoint[] = [];
  for (const part of localParts) {
    if (part.kind !== "balloon") continue;
    let mount: LocalPart | undefined;
    for (const [col, row] of neighbourCells(part)) {
      const candidate = primaryInCell(col, row);
      if (candidate?.body) {
        mount = candidate;
        if (isStructureKind(candidate.kind)) break;
      }
    }
    if (!mount?.body) {
      // A balloon may sit anywhere above the build; tie it to the nearest cell.
      const candidates = localParts.filter(
        (candidate) =>
          candidate !== part &&
          candidate.body &&
          candidate.kind !== "balloon" &&
          candidate.kind !== "rope",
      );
      mount = candidates.sort(
        (a, b) =>
          Math.abs(a.col - part.col) +
          Math.abs(a.row - part.row) -
          (Math.abs(b.col - part.col) + Math.abs(b.row - part.row)),
      )[0];
    }
    const anchor = Vec2(spawnX + part.ox, spawnY + part.oy);
    const centre = Vec2(anchor.x, anchor.y + BALLOON_ROPE_LENGTH);
    const balloonBody = world.createDynamicBody(centre, 0);
    balloonBody.setUserData({ role: "balloon", partId: part.nodeId });
    balloonBody.createFixture(Circle(BALLOON_RADIUS * 0.96), {
      density: 0,
      friction: 0.2,
      restitution: 0.05,
      isSensor: true,
    });
    balloonBody.setMassData({
      mass: BALLOON_MASS,
      center: Vec2(0, 0),
      I: 0.4 * BALLOON_MASS * BALLOON_RADIUS * BALLOON_RADIUS,
    });
    balloonBody.setLinearDamping(0.02);
    balloonBody.setAngularDamping(1.4);
    balloonBody.setSleepingAllowed(false);
    part.balloonBody = balloonBody;
    bodyOwners.set(balloonBody, part);
    if (!mount?.body) continue;
    const joint = world.createJoint(
      new DistanceJoint(
        { length: BALLOON_ROPE_LENGTH, frequencyHz: 0 },
        mount.body,
        balloonBody,
        anchor,
        centre,
      ),
    );
    if (joint) balloonJoints.push(joint);
  }

  // Weld graph: one edge per adjacent cell pair, plus co-located parts.
  const welds: WeldEdge[] = [];
  const weldBodies = (
    aPart: LocalPart,
    bPart: LocalPart,
    aBody: Body | undefined,
    bBody: Body | undefined,
    anchor: Vec2,
  ) => {
    if (!aBody || !bBody || aBody === bBody) return;
    const joint = world.createJoint(
      new WeldJoint(
        { frequencyHz: 0, dampingRatio: 0, collideConnected: false },
        aBody,
        bBody,
        anchor,
      ),
    );
    if (!joint) return;
    welds.push({
      id: welds.length,
      joint,
      a: aPart,
      b: bPart,
      aBody,
      bBody,
      breakImpulse: Math.min(breakImpulse(aPart), breakImpulse(bPart)),
      broken: false,
    });
  };

  const connectionBody = (part: LocalPart, otherCell: { col: number; row: number }): Body | undefined => {
    if (part.kind === "spring" && part.spring) {
      const [dx, dy] = CUP_DIRS[part.quarter];
      if (otherCell.col === part.col + dx && otherCell.row === part.row + dy) return part.cupBody;
    }
    return part.body;
  };

  // A spring may only be welded through its two ends.
  const axialNeighbour = (part: LocalPart, col: number, row: number): boolean => {
    if (part.kind !== "spring") return true;
    const [dx, dy] = CUP_DIRS[part.quarter];
    const dc = col - part.col;
    const dr = row - part.row;
    return (dc === dx && dr === dy) || (dc === -dx && dr === -dy);
  };

  const linked = new Set<string>();
  for (const aPart of localParts) {
    if (isWheelKind(aPart.kind) || aPart.kind === "balloon" || aPart.kind === "rope") continue;
    for (const [col, row] of [
      [aPart.col + 1, aPart.row],
      [aPart.col, aPart.row + 1],
    ]) {
      const bPart = primaryInCell(col, row);
      if (!bPart || bPart === aPart) continue;
      if (isWheelKind(bPart.kind) || bPart.kind === "balloon" || bPart.kind === "rope") continue;
      if (!axialNeighbour(aPart, col, row) || !axialNeighbour(bPart, aPart.col, aPart.row)) continue;
      const aBody = connectionBody(aPart, { col, row });
      const bBody = connectionBody(bPart, { col: aPart.col, row: aPart.row });
      weldBodies(
        aPart,
        bPart,
        aBody,
        bBody,
        Vec2(
          spawnX + ((aPart.col + col) / 2) * CELL - cx,
          spawnY - ((aPart.row + row) / 2) * CELL - cy,
        ),
      );
      linked.add(`${aPart.nodeId}:${bPart.nodeId}`);
    }
  }

  // Two parts sharing one cell (an engine inside a frame) weld at the centre.
  for (const list of cellParts.values()) {
    if (list.length < 2) continue;
    const primary = list.find((part) => isStructureKind(part.kind)) ?? list[0];
    for (const part of list) {
      if (part === primary) continue;
      if (isWheelKind(part.kind) || part.kind === "balloon" || part.kind === "rope") continue;
      weldBodies(
        primary,
        part,
        primary.body,
        part.body,
        Vec2(spawnX + primary.ox, spawnY + primary.oy),
      );
      linked.add(`${primary.nodeId}:${part.nodeId}`);
    }
  }

  const ropes: RopeLink[] = [];
  for (const part of localParts) {
    if (part.kind !== "rope") continue;
    const source = parts[part.nodeId];
    const aPart = primaryInCell(part.col, part.row);
    const bPart =
      source.linkCol === undefined || source.linkRow === undefined
        ? undefined
        : primaryInCell(source.linkCol, source.linkRow);
    if (!aPart?.body || !bPart?.body || aPart === bPart) continue;
    const aBody = connectionBody(aPart, { col: part.col, row: part.row }) ?? aPart.body;
    const bBody = connectionBody(bPart, { col: part.col, row: part.row }) ?? bPart.body;
    if (aBody === bBody) continue;
    const aWorld = Vec2(spawnX + (part.col + 0.5) * CELL - cx, spawnY - part.row * CELL - cy);
    const bWorld = Vec2(
      spawnX + ((source.linkCol ?? part.col) + 0.5) * CELL - cx,
      spawnY - (source.linkRow ?? part.row) * CELL - cy,
    );
    const localA = aBody.getLocalPoint(aWorld);
    const localB = bBody.getLocalPoint(bWorld);
    const maxLength = Vec2.distance(aWorld, bWorld) + ROPE_SLACK;
    const joint = world.createJoint(
      new RopeJoint({
        bodyA: aBody,
        bodyB: bBody,
        localAnchorA: localA,
        localAnchorB: localB,
        maxLength,
        collideConnected: false,
      }),
    );
    if (!joint) continue;
    ropes.push({
      part,
      joint,
      aBody,
      bBody,
      localA,
      localB,
      maxLength,
      cut: false,
      cutQueued: false,
    });
  }

  const seatCell = findSeat(parts);
  const seatIndex = findSeatIndex(parts);

  const structures = localParts.filter((part) => isStructureKind(part.kind) && part.body);
  const root = (structures.length ? structures : localParts.filter((part) => part.body)).sort(
    (a, b) => (b.body?.getMass() ?? 0) - (a.body?.getMass() ?? 0),
  )[0]?.body;
  if (!root) throw new Error("vehicle has no body");
  let seat = { x: 0, y: 0.4 };
  if (seatCell) {
    const rootPosition = root.getPosition();
    seat = {
      x: spawnX + seatCell.col * CELL - cx - rootPosition.x,
      y: spawnY - seatCell.row * CELL - cy + 0.48 - rootPosition.y,
    };
  }

  const wheels = localParts.filter((p) => isWheelKind(p.kind));
  const balloons = localParts.filter((p) => p.kind === "balloon");
  const springs = localParts
    .filter((part) => part.spring)
    .map((part) => part.spring!) as SpringState[];

  let totalMass = 0;
  for (const part of localParts) totalMass += loadedMass(part);
  totalMass = Math.max(0.2, totalMass);

  const telemetry: AeroTelemetry = {
    driveTorque: 0,
    drivePower: 0,
    topSpeed: 0,
    drivenWheels: 0,
    blockedWheels: 0,
    powerSource: "none",
    slip: 0,
    airspeed: 0,
    aoa: 0,
    lift: 0,
    drag: 0,
    buoyancy: 0,
    netBuoyancy: 0,
    mass: totalMass,
    thrust: 0,
    twr: 0,
    wingCount: localParts.filter((part) => part.kind === "wing").length,
    balloonCount: balloons.length,
    bodyCount: 0,
    weldCount: welds.length,
    broken: 0,
    debrisCount: 0,
    fuelLiquid: localParts.reduce(
      (sum, part) => sum + (part.fuelType === "liquid" ? part.fuel : 0),
      0,
    ),
    fuelSolid: localParts.reduce(
      (sum, part) => sum + (part.fuelType === "solid" ? part.fuel : 0),
      0,
    ),
    fuelLiquidCapacity: localParts.reduce(
      (sum, part) => sum + (part.fuelType === "liquid" ? part.fuelCapacity : 0),
      0,
    ),
    fuelSolidCapacity: localParts.reduce(
      (sum, part) => sum + (part.fuelType === "solid" ? part.fuelCapacity : 0),
      0,
    ),
    programStep: -1,
    programDone: false,
    wind: 0,
    propThrust: 0,
    rocketThrust: 0,
  };

  const vehicle: Vehicle = {
    x: root.getPosition().x,
    y: root.getPosition().y,
    angle: root.getAngle(),
    vx: 0,
    vy: 0,
    mass: totalMass,
    rules: worldRules,
    scene: createSceneState(options.hazards, options.fuelPods),
    program: createProgramState(options.program ?? DEFAULT_PROGRAM),
    programSteps: [...(options.program ?? DEFAULT_PROGRAM)],
    programThrust: 0,
    programTurn: 0,
    parts: localParts,
    wheels,
    balloons,
    rockets: localParts.filter((p) => p.kind === "rocket"),
    umbrellas: localParts.filter((p) => p.kind === "umbrella"),
    engines: localParts.filter((p) => isEngineKind(p.kind)),
    wings: localParts.filter((p) => p.kind === "wing"),
    tails: localParts.filter((p) => p.kind === "tail"),
    seat,
    grounded: false,
    wheelContacts: 0,
    world,
    body: root,
    wheelJoints,
    balloonJoints,
    welds,
    ropes,
    springs,
    tnts: localParts.filter((p) => p.kind === "tnt"),
    detachers: localParts.filter((p) => p.kind === "detacher"),
    debris: [],
    graph: { nodes: localParts, welds, root, envelopeBodies: balloons.map((p) => p.balloonBody!) },
    totalMass,
    telemetry,
    power: {
      mass: totalMass,
      sourceKind: "none",
      sourceCount: 0,
      sources: [],
      torque: 0,
      power: 0,
      topSpeed: 0,
      driveForce: 0,
      acceleration: 0,
      pathEfficiency: 0,
      wheels: 0,
      drivenWheels: 0,
      wheelDrive: [],
      blockedWheels: 0,
      hasDrive: false,
      engineWithoutDrive: false,
      propellers: [],
      propPower: 0,
      propThrust: 0,
      propellersDriven: 0,
    },
    groundWheels: new Set(),
    seatIndex,
    accumulator: 0,
    simTime: 0,
    broken: 0,
    blastQueue: [],
    bodyOwners,
    contactImpulses: new Map(),
    contactTnt: new Set(),
  };
  world.on("post-solve", (contact, impulse) => {
    let total = 0;
    for (const value of impulse.normalImpulses) total += Math.abs(value);
    if (total <= 0) return;
    for (const body of [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()]) {
      const owner = bodyOwners.get(body);
      if (!owner || owner.destroyed) continue;
      vehicle.contactImpulses.set(owner, (vehicle.contactImpulses.get(owner) ?? 0) + total);
      if (owner.kind === "tnt") vehicle.contactTnt.add(owner);
    }
  });
  refreshTopology(vehicle);
  vehicle.mass = vehicle.totalMass;
  vehicle.telemetry.mass = vehicle.totalMass;
  return vehicle;
}

export function vehiclePoint(vehicle: Vehicle, lx: number, ly: number): { x: number; y: number } {
  const c = Math.cos(vehicle.angle);
  const s = Math.sin(vehicle.angle);
  return {
    x: vehicle.x + lx * c - ly * s,
    y: vehicle.y + lx * s + ly * c,
  };
}

export function seatWorld(vehicle: Vehicle): { x: number; y: number } {
  return vehiclePoint(vehicle, vehicle.seat.x, vehicle.seat.y);
}

/** Queue every live TNT on the vehicle. */
export function triggerTnt(vehicle: Vehicle, group?: number): number {
  let count = 0;
  for (const part of vehicle.tnts) {
    if (part.destroyed) continue;
    if (group !== undefined && part.group !== group) continue;
    if (vehicle.blastQueue.some((entry) => entry.part === part)) continue;
    vehicle.blastQueue.push({ part, delay: 0 });
    count++;
  }
  return count;
}

/** Cut every rope immediately (after the current step). */
export function cutRopes(vehicle: Vehicle): number {
  let count = 0;
  for (const rope of vehicle.ropes) {
    if (rope.cut || rope.cutQueued) continue;
    rope.cutQueued = true;
    count++;
  }
  return count;
}

/** Fire every spring latch. Returns the number released. */
export function releaseSprings(vehicle: Vehicle): number {
  let count = 0;
  for (const spring of vehicle.springs) {
    if (spring.released || spring.cooldown > 0) continue;
    const compression = Math.min(SPRING_TRAVEL, Math.max(0, -spring.joint.getJointTranslation()));
    spring.compression = compression;
    const massA = componentMass(spring.base, spring.joint);
    const massB = componentMass(spring.cup, spring.joint);
    const impulse = springReleaseImpulse(compression, massA, massB);
    const axis = spring.axis;
    if (impulse > 0) {
      spring.cup.applyLinearImpulse(
        Vec2(axis.x * impulse, axis.y * impulse),
        spring.cup.getWorldCenter(),
        true,
      );
      spring.base.applyLinearImpulse(
        Vec2(-axis.x * impulse, -axis.y * impulse),
        spring.base.getWorldCenter(),
        true,
      );
    }
    spring.released = true;
    spring.cooldown = SPRING_RELEASE_COOLDOWN;
    spring.joint.setLimits(-SPRING_TRAVEL, SPRING_TRAVEL);
    count++;
  }
  return count;
}

/** Detach every detacher from its neighbours. */
export function engageDetachers(vehicle: Vehicle, group?: number): number {
  let count = 0;
  for (const part of vehicle.detachers) {
    if (part.destroyed || !part.attached) continue;
    if (group !== undefined && part.group !== group) continue;
    let broke = 0;
    for (const edge of [...vehicle.welds]) {
      if (edge.broken) continue;
      if (edge.a !== part && edge.b !== part) continue;
      breakWeld(vehicle, edge);
      broke++;
    }
    if (!broke) continue;
    const body = part.body;
    if (body) {
      const half = DETACHER_IMPULSE;
      body.applyLinearImpulse(Vec2(half, 0), body.getWorldCenter(), true);
    }
    count++;
  }
  refreshTopology(vehicle);
  return count;
}

function componentMass(start: Body, skip: Joint): number {
  const seen = new Set<Body>([start]);
  const queue: Body[] = [start];
  let mass = 0;
  while (queue.length) {
    const body = queue.pop()!;
    mass += body.getMass();
    for (let edge = body.getJointList(); edge; edge = edge.next) {
      if (!edge.joint || edge.joint === skip || !edge.other) continue;
      if (seen.has(edge.other)) continue;
      seen.add(edge.other);
      queue.push(edge.other);
    }
  }
  return mass;
}

function breakWeld(vehicle: Vehicle, edge: WeldEdge): void {
  if (edge.broken) return;
  edge.broken = true;
  vehicle.broken++;
  const index = vehicle.welds.indexOf(edge);
  if (index >= 0) vehicle.welds.splice(index, 1);
  vehicle.world.destroyJoint(edge.joint);
}

function breakWeldsOf(vehicle: Vehicle, part: LocalPart): void {
  for (const edge of [...vehicle.welds]) {
    if (edge.broken) continue;
    if (edge.a !== part && edge.b !== part) continue;
    breakWeld(vehicle, edge);
  }
}

function nearestPointOnBody(body: Body, point: Vec2): Vec2 {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let fixture = body.getFixtureList(); fixture; fixture = fixture.getNext()) {
    const aabb = fixture.getAABB(0);
    minX = Math.min(minX, aabb.lowerBound.x);
    minY = Math.min(minY, aabb.lowerBound.y);
    maxX = Math.max(maxX, aabb.upperBound.x);
    maxY = Math.max(maxY, aabb.upperBound.y);
  }
  if (!Number.isFinite(minX)) {
    const centre = body.getWorldCenter();
    return Vec2(centre.x, centre.y);
  }
  return Vec2(
    Math.min(maxX, Math.max(minX, point.x)),
    Math.min(maxY, Math.max(minY, point.y)),
  );
}

function detonate(vehicle: Vehicle, part: LocalPart): void {
  const body = part.body;
  if (!body || part.destroyed) return;
  const centre = body.getPosition().clone();
  part.destroyed = true;
  part.attached = false;
  for (const edge of [...vehicle.welds]) {
    if (edge.broken) continue;
    if (edge.a !== part && edge.b !== part) continue;
    breakWeld(vehicle, edge);
  }
  vehicle.world.destroyBody(body);
  bodyOwnersDelete(vehicle, part);

  for (let other = vehicle.world.getBodyList(); other; other = other.getNext()) {
    if (other === body || !other.isDynamic()) continue;
    const position = other.getPosition();
    const distance = Math.hypot(position.x - centre.x, position.y - centre.y);
    const impulse = blastImpulse(distance);
    if (impulse <= 0) continue;
    const bodyMass = Math.max(0.001, other.getMass());
    const applied = Math.min(impulse, TNT_MAX_DELTA_V * bodyMass);
    let dx = position.x - centre.x;
    let dy = position.y - centre.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-5) {
      dx = 0;
      dy = 1;
    } else {
      dx /= length;
      dy /= length;
    }
    const point = nearestPointOnBody(other, centre);
    other.applyLinearImpulse(Vec2(dx * applied, dy * applied), point, true);
  }

  for (const other of [...vehicle.tnts]) {
    if (other === part || other.destroyed || !other.body) continue;
    const position = other.body.getPosition();
    const distance = Math.hypot(position.x - centre.x, position.y - centre.y);
    if (distance <= TNT_RADIUS) {
      vehicle.blastQueue.push({ part: other, delay: TNT_CHAIN_DELAY });
    }
  }

  for (const candidate of vehicle.parts) {
    if (candidate === part || candidate.destroyed || !candidate.body) continue;
    const position = candidate.body.getPosition();
    const distance = Math.hypot(position.x - centre.x, position.y - centre.y);
    if (blastImpulse(distance) > blastBreak(candidate)) {
      breakWeldsOf(vehicle, candidate);
      candidate.attached = false;
    }
  }
  refreshTopology(vehicle);
}

function bodyOwnersDelete(vehicle: Vehicle, part: LocalPart): void {
  for (const [body, owner] of vehicle.bodyOwners) {
    if (owner === part) vehicle.bodyOwners.delete(body);
  }
}

function processBlasts(vehicle: Vehicle): void {
  if (!vehicle.blastQueue.length) return;
  for (const entry of vehicle.blastQueue) {
    if (entry.delay > 0) entry.delay = Math.max(0, entry.delay - FIXED_DT);
  }
  const ready = vehicle.blastQueue.filter((entry) => entry.delay <= 0);
  if (!ready.length) return;
  vehicle.blastQueue = vehicle.blastQueue.filter((entry) => entry.delay > 0);
  for (const entry of ready) detonate(vehicle, entry.part);
}

function detachRopes(vehicle: Vehicle): void {
  for (const rope of [...vehicle.ropes]) {
    const force = rope.joint.getReactionForce(1 / FIXED_DT);
    if (Math.hypot(force.x, force.y) > ROPE_BREAK_TENSION) rope.cutQueued = true;
  }
  for (const rope of [...vehicle.ropes]) {
    if (!rope.cutQueued) continue;
    rope.cut = true;
    vehicle.world.destroyJoint(rope.joint);
    vehicle.ropes.splice(vehicle.ropes.indexOf(rope), 1);
    const part = rope.part;
    part.active = false;
  }
}

function processContacts(vehicle: Vehicle): void {
  const records = vehicle.contactImpulses;
  const toDetonate = vehicle.contactTnt;
  for (const part of toDetonate) {
    if (part.destroyed) continue;
    if ((records.get(part) ?? 0) <= TNT_TRIGGER_IMPULSE) continue;
    if (vehicle.blastQueue.some((entry) => entry.part === part)) continue;
    vehicle.blastQueue.push({ part, delay: 0 });
  }
  for (const [part, impulse] of records) {
    if (part.destroyed) continue;
    if (impulse > breakImpulse(part) && part.kind !== "wheel" && part.kind !== "balloon") {
      breakWeldsOf(vehicle, part);
    }
  }
  vehicle.contactImpulses.clear();
  vehicle.contactTnt.clear();
}

function refreshTopology(vehicle: Vehicle): void {
  const world = vehicle.world;
  const owners = vehicle.bodyOwners;
  if (!vehicle.body.isDynamic()) {
    const replacement = vehicle.parts
      .filter((part) => part.body && !part.destroyed && isStructureKind(part.kind))
      .sort((a, b) => (b.body?.getMass() ?? 0) - (a.body?.getMass() ?? 0))[0];
    if (replacement?.body) {
      vehicle.body = replacement.body;
      vehicle.graph.root = replacement.body;
    }
  }

  const reached = new Set<Body>();
  const queue: Body[] = [vehicle.body];
  reached.add(vehicle.body);
  while (queue.length) {
    const body = queue.pop()!;
    for (let edge = body.getJointList(); edge; edge = edge.next) {
      const other = edge.other;
      if (!other || reached.has(other) || !edge.joint) continue;
      reached.add(other);
      queue.push(other);
    }
  }

  let attachedMass = 0;
  const debris: Body[] = [];
  for (const part of vehicle.parts) {
    if (part.destroyed) continue;
    const body = part.body;
    if (part.kind === "rope") {
      part.attached = vehicle.ropes.some(
        (rope) => rope.part === part && (reached.has(rope.aBody) || reached.has(rope.bBody)),
      );
      if (part.attached) attachedMass += ROPE_MASS;
      continue;
    }
    if (part.kind === "wheel") {
      const wheelBody = part.wheelBody;
      part.attached = Boolean(wheelBody && reached.has(wheelBody));
      if (part.attached) attachedMass += loadedMass(part);
      else if (wheelBody) debris.push(wheelBody);
      continue;
    }
    if (part.kind === "balloon") {
      const balloonBody = part.balloonBody;
      part.attached = Boolean(balloonBody && reached.has(balloonBody));
      if (part.attached) attachedMass += BALLOON_MASS;
      continue;
    }
    if (!body) continue;
    const isReached = reached.has(body);
    part.attached = isReached;
    if (isReached) attachedMass += loadedMass(part);
    else {
      debris.push(body);
      if (part.detachedAt === undefined) part.detachedAt = vehicle.simTime;
    }
  }

  vehicle.totalMass = Math.max(0.2, attachedMass);
  vehicle.mass = vehicle.totalMass;

  // Cap and age out detached fragments.
  vehicle.debris = debris;
  if (debris.length > MAX_DEBRIS) {
    const sorted = [...debris].sort((a, b) => {
      const partA = owners.get(a);
      const partB = owners.get(b);
      return (partA?.detachedAt ?? 0) - (partB?.detachedAt ?? 0);
    });
    for (const body of sorted.slice(0, debris.length - MAX_DEBRIS)) {
      const owner = owners.get(body);
      if (owner) {
        owner.destroyed = true;
        owners.delete(body);
      }
      vehicle.world.destroyBody(body);
    }
  }
  for (const body of [...vehicle.debris]) {
    const owner = owners.get(body);
    if (!owner) continue;
    if (vehicle.simTime - (owner.detachedAt ?? 0) > DEBRIS_LIFETIME) {
      owner.destroyed = true;
      owners.delete(body);
      vehicle.world.destroyBody(body);
      vehicle.debris.splice(vehicle.debris.indexOf(body), 1);
    }
  }

  const position = vehicle.body.getPosition();
  const velocity = vehicle.body.getLinearVelocity();
  vehicle.x = position.x;
  vehicle.y = position.y;
  vehicle.angle = vehicle.body.getAngle();
  vehicle.vx = velocity.x;
  vehicle.vy = velocity.y;

  let bodyCount = 0;
  for (let body = world.getBodyList(); body; body = body.getNext()) {
    if (body.isDynamic()) bodyCount++;
  }
  vehicle.telemetry.bodyCount = bodyCount;
  vehicle.telemetry.weldCount = vehicle.welds.length;
  vehicle.telemetry.broken = vehicle.broken;
  vehicle.telemetry.debrisCount = vehicle.debris.length;
  vehicle.telemetry.mass = vehicle.totalMass;
  refreshFuelTelemetry(vehicle);
  refreshPower(vehicle);
}

function refreshFuelTelemetry(vehicle: Vehicle): void {
  let liquid = 0;
  let solid = 0;
  let liquidCapacity = 0;
  let solidCapacity = 0;
  for (const part of vehicle.parts) {
    if (!part.attached || part.destroyed || !part.fuelType) continue;
    if (part.fuelType === "liquid") {
      liquid += part.fuel;
      liquidCapacity += part.fuelCapacity;
    } else {
      solid += part.fuel;
      solidCapacity += part.fuelCapacity;
    }
  }
  vehicle.telemetry.fuelLiquid = liquid;
  vehicle.telemetry.fuelSolid = solid;
  vehicle.telemetry.fuelLiquidCapacity = liquidCapacity;
  vehicle.telemetry.fuelSolidCapacity = solidCapacity;
}

function refreshPower(vehicle: Vehicle): void {
  const parts: PowerPart[] = vehicle.parts.map((part) => ({
    kind: part.kind,
    col: part.col,
    row: part.row,
    rot: part.quarter,
  }));
  const liveWelds: Array<{ a: number; b: number }> = [];
  for (const edge of vehicle.welds) {
    if (edge.broken) continue;
    if (!edge.a.attached || !edge.b.attached || edge.a.destroyed || edge.b.destroyed) continue;
    liveWelds.push({ a: edge.a.nodeId, b: edge.b.nodeId });
  }
  const mounts: WheelMount[] = [];
  for (const wheel of vehicle.wheels) {
    if (!wheel.attached || wheel.destroyed || !wheel.wheelMount) continue;
    mounts.push({ index: wheel.nodeId, mounts: [wheel.wheelMount.nodeId] });
  }
  const propMounts: PropMount[] = [];
  for (const part of vehicle.parts) {
    if (!isPropulsorKind(part.kind) || part.kind === "bioProp") continue;
    if (!part.attached || part.destroyed || !part.body) continue;
    const cells: number[] = [];
    for (const [dx, dy] of CUP_DIRS) {
      const neighbour = vehicle.parts.find(
        (candidate) =>
          candidate.nodeId !== part.nodeId &&
          isStructureKind(candidate.kind) &&
          candidate.col === part.col + dx &&
          candidate.row === part.row + dy &&
          candidate.attached &&
          !candidate.destroyed &&
          candidate.body,
      );
      if (neighbour) cells.push(neighbour.nodeId);
    }
    propMounts.push({ index: part.nodeId, mounts: cells });
  }
  const seat = vehicle.parts[vehicle.seatIndex];
  const seatIndex = seat && seat.attached && !seat.destroyed ? vehicle.seatIndex : -1;
  vehicle.power = analyzeRuntime(
    parts,
    liveWelds,
    mounts,
    seatIndex,
    (index) => {
      const part = vehicle.parts[index];
      return Boolean(part && part.attached && !part.destroyed);
    },
    propMounts,
  );
  const power = vehicle.power;
  vehicle.telemetry.driveTorque = power.torque;
  vehicle.telemetry.drivePower = power.power;
  vehicle.telemetry.topSpeed = power.topSpeed;
  vehicle.telemetry.drivenWheels = power.drivenWheels;
  vehicle.telemetry.blockedWheels = power.blockedWheels;
  vehicle.telemetry.powerSource = power.sourceKind;
}

const activeEngines = (vehicle: Vehicle) => vehicle.engines.filter((engine) => engine.active && !engine.destroyed);

const airFactor = (vehicle: Vehicle): number =>
  Math.max(0, Math.min(1.6, vehicle.rules.airDensity / 2.8));

/**
 * Push every attached body in proportion to its mass. The net force has no
 * torque about the vehicle's centre of mass, so a top-mounted booster cannot
 * somersault the cart just by being offset.
 */
function applyBodyForce(vehicle: Vehicle, fx: number, fy: number): void {
  if (!Number.isFinite(fx) || !Number.isFinite(fy) || (fx === 0 && fy === 0)) return;
  const bodies: Body[] = [];
  const seen = new Set<Body>();
  let total = 0;
  for (const part of vehicle.parts) {
    if (!part.attached || part.destroyed) continue;
    for (const body of [part.body, part.wheelBody, part.balloonBody]) {
      if (!body || seen.has(body) || !body.isDynamic()) continue;
      seen.add(body);
      bodies.push(body);
      total += body.getMass();
    }
  }
  if (!(total > 0)) return;
  for (const body of bodies) {
    const share = body.getMass() / total;
    body.applyForceToCenter(Vec2(fx * share, fy * share), true);
  }
}

/** Draw liquid propellant from attached tanks; returns kg actually burned. */
function drainLiquid(vehicle: Vehicle, demand: number, dt: number): number {
  let remaining = Math.max(0, demand) * dt;
  let burned = 0;
  for (const tank of vehicle.parts) {
    if (remaining <= 1e-6) break;
    if (tank.kind !== "tankLiquid" || !tank.attached || tank.destroyed) continue;
    const amount = Math.min(tank.fuel, remaining);
    if (amount <= 0) continue;
    tank.fuel -= amount;
    remaining -= amount;
    burned += amount;
    syncPartMass(tank);
  }
  return burned;
}

function applyHazards(vehicle: Vehicle): void {
  const scene = vehicle.scene;
  if (!scene.hazards.length) return;
  const density = vehicle.rules.airDensity;
  scene.hazards.forEach((hazard, index) => {
    if (hazard.kind === "volcano") {
      if (!volcanoReady(hazard, index, scene, vehicle.x)) return;
      scene.triggered.add(index);
      const radius = hazard.radius ?? 9;
      const strength = hazard.strength ?? 26;
      scene.events.push({ type: "volcano", x: hazard.x, y: hazard.y ?? 0, amount: strength });
      for (let body = vehicle.world.getBodyList(); body; body = body.getNext()) {
        if (!body.isDynamic()) continue;
        const position = body.getPosition();
        const distance = Math.hypot(position.x - hazard.x, position.y - (hazard.y ?? 0));
        if (distance > radius) continue;
        const falloff = 1 - distance / radius;
        const impulse = strength * falloff * Math.max(0.2, body.getMass());
        let dx = position.x - hazard.x;
        let dy = position.y - (hazard.y ?? 0);
        const length = Math.hypot(dx, dy) || 1;
        dx /= length;
        dy = dy / length + 0.4;
        body.applyLinearImpulse(Vec2(dx * impulse, dy * impulse), body.getWorldCenter(), true);
      }
      return;
    }
    for (const part of vehicle.parts) {
      if (!part.attached || part.destroyed) continue;
      const body = part.body ?? part.wheelBody ?? part.balloonBody;
      if (!body) continue;
      const position = body.getPosition();
      if (!hazardContains(hazard, position.x, position.y)) continue;
      const strength = hazard.strength ?? 1;
      if (hazard.kind === "lava") {
        if (part.kind === "metal" || part.kind === "ballast") {
          body.applyForceToCenter(Vec2(0, strength * body.getMass() * 0.4), true);
          continue;
        }
        breakWeldsOf(vehicle, part);
        part.attached = false;
        body.applyLinearImpulse(Vec2(0, body.getMass() * strength * 4), body.getWorldCenter(), true);
        scene.events.push({ type: "lava", x: position.x, y: position.y });
      } else if (hazard.kind === "water") {
        const velocity = body.getLinearVelocity();
        const drag = quadraticDrag(velocity.x, velocity.y, 0.55, density + strength * 2);
        body.applyForceToCenter(Vec2(drag.x, drag.y + body.getMass() * strength * 6), true);
      } else if (hazard.kind === "gas") {
        body.applyForceToCenter(Vec2(0, body.getMass() * strength * 5), true);
      } else if (hazard.kind === "wind") {
        body.applyForceToCenter(Vec2(body.getMass() * strength * 6, 0), true);
      }
    }
  });
}

function applyForces(vehicle: Vehicle, throttle: number, rocketOn: boolean) {
  const telemetry = vehicle.telemetry;
  const rules = vehicle.rules;
  const gravity = rules.gravity;
  const density = rules.airDensity;
  const wind = windAcceleration(rules, vehicle.simTime, vehicle.x);
  telemetry.lift = 0;
  telemetry.drag = 0;
  telemetry.buoyancy = 0;
  telemetry.thrust = 0;
  telemetry.propThrust = 0;
  telemetry.rocketThrust = 0;
  telemetry.airspeed = Math.hypot(vehicle.vx, vehicle.vy);
  telemetry.wind = wind;
  applyHazards(vehicle);

  const activeBalloons = vehicle.balloons.filter(
    (part) => part.active && !part.destroyed && part.balloonBody && part.attached,
  );
  const balloonLift = balloonBuoyancy(density, gravity, rules.buoyancy);
  for (const balloon of activeBalloons) {
    const balloonBody = balloon.balloonBody;
    if (!balloonBody) continue;
    balloonBody.applyForceToCenter(Vec2(0, balloonLift), true);
    telemetry.buoyancy += balloonLift;
    const air = balloonBody.getLinearVelocity();
    const drag = quadraticDrag(air.x, air.y, BALLOON_DRAG_CDA, density);
    balloonBody.applyForceToCenter(Vec2(drag.x, drag.y), true);
    telemetry.drag += Math.hypot(drag.x, drag.y);
  }
  for (const balloon of vehicle.balloons) {
    if (!balloon.balloonBody) continue;
    const air = balloon.balloonBody.getLinearVelocity();
    const drag = quadraticDrag(air.x, air.y, BALLOON_DRAG_CDA, density);
    balloon.balloonBody.applyForceToCenter(Vec2(drag.x, drag.y), true);
    telemetry.drag += Math.hypot(drag.x, drag.y);
  }

  const hull = vehicle.parts.filter(
    (part) =>
      part.attached &&
      !part.destroyed &&
      part.body &&
      !isWheelKind(part.kind) &&
      part.kind !== "balloon" &&
      part.kind !== "rope",
  );
  const dragCda = CHASSIS_DRAG_CDA / Math.max(1, hull.length);
  for (const part of hull) {
    const body = part.body;
    if (!body) continue;
    if (wind !== 0) body.applyForceToCenter(Vec2(wind * body.getMass(), 0), true);
    const air = body.getLinearVelocity();
    const drag = quadraticDrag(air.x, air.y, dragCda, density);
    body.applyForceToCenter(Vec2(drag.x, drag.y), true);
    telemetry.drag += Math.hypot(drag.x, drag.y);
  }

  for (const wheel of vehicle.wheels) {
    if (!wheel.attached || !wheel.wheelBody) continue;
    const air = wheel.wheelBody.getLinearVelocity();
    const drag = quadraticDrag(air.x, air.y, WHEEL_DRAG_CDA, density);
    wheel.wheelBody.applyForceToCenter(Vec2(drag.x, drag.y), true);
    telemetry.drag += Math.hypot(drag.x, drag.y);
  }

  const rollingWheels = vehicle.groundWheels.size;
  if (rollingWheels > 0) {
    const normalLoad = (vehicle.totalMass * gravity) / rollingWheels;
    for (const wheel of vehicle.groundWheels) {
      const body = wheel.wheelBody;
      if (!body || !wheel.attached) continue;
      const velocity = body.getLinearVelocity();
      const speed = Math.hypot(velocity.x, velocity.y);
      if (speed < 0.04) continue;
      const resistance = wheelRollingResistance(wheel.kind as WheelKind) * normalLoad;
      body.applyForceToCenter(
        Vec2((-velocity.x / speed) * resistance, (-velocity.y / speed) * resistance),
        true,
      );
      telemetry.drag += resistance;
    }
  }

  for (const umbrella of vehicle.umbrellas) {
    if (!umbrella.active || !umbrella.attached || !umbrella.body) continue;
    const body = umbrella.body;
    const air = body.getLinearVelocity();
    const drag = quadraticDrag(0, air.y, UMBRELLA_DRAG_CDA, density);
    applyBodyForce(vehicle, 0, drag.y);
    telemetry.drag += Math.abs(drag.y);
  }

  if (rocketOn) {
    for (const rocket of vehicle.rockets) {
      if (!rocket.active || !rocket.attached || !rocket.body) continue;
      const body = rocket.body;
      const angle = body.getAngle() + (rocket.quarter * Math.PI) / 2;
      applyBodyForce(vehicle, Math.cos(angle) * ROCKET_THRUST, Math.sin(angle) * ROCKET_THRUST);
      telemetry.thrust += ROCKET_THRUST;
      telemetry.rocketThrust += ROCKET_THRUST;
    }
  }

  const programThrust = Math.max(0, Math.min(1, vehicle.programThrust));
  if (programThrust > 0) {
    for (const part of vehicle.parts) {
      if (!part.attached || part.destroyed || !part.active || !part.body) continue;
      if (!isThrusterKind(part.kind) || part.kind === "rocket") continue;
      const body = part.body;
      const def = PARTS[part.kind];
      const angle = body.getAngle() + (part.quarter * Math.PI) / 2;
      let burned = 0;
      let exhaust = 0;
      if (part.kind === "booster") {
        exhaust = BOOSTER_EXHAUST;
        burned = burnFuel(
          { fuel: part.fuel, capacity: part.fuelCapacity, type: "solid" },
          def.burnRate ?? BOOSTER_BURN_RATE,
          FIXED_DT,
          programThrust,
        ).burned;
        part.fuel = Math.max(0, part.fuel - burned);
      } else if (part.kind === "missile") {
        exhaust = MISSILE_EXHAUST;
        const own = burnFuel(
          { fuel: part.fuel, capacity: part.fuelCapacity, type: "liquid" },
          def.burnRate ?? MISSILE_BURN_RATE,
          FIXED_DT,
          programThrust,
        ).burned;
        part.fuel = Math.max(0, part.fuel - own);
        const draw = (def.burnRate ?? MISSILE_BURN_RATE) * programThrust * FIXED_DT - own;
        burned = own + (draw > 0 ? drainLiquid(vehicle, draw / FIXED_DT, FIXED_DT) : 0);
      } else {
        exhaust = JET_EXHAUST;
        burned = drainLiquid(
          vehicle,
          (def.burnRate ?? JET_BURN_RATE) * programThrust,
          FIXED_DT,
        );
      }
      if (burned <= 0) continue;
      syncPartMass(part);
      const force = burnThrust(burned, FIXED_DT, exhaust);
      applyBodyForce(vehicle, Math.cos(angle) * force, Math.sin(angle) * force);
      telemetry.thrust += force;
      telemetry.rocketThrust += force;
    }
  }
  if (vehicle.programTurn !== 0 && vehicle.body.isDynamic()) {
    vehicle.body.applyTorque(vehicle.programTurn * 9, true);
  }

  const propPower = new Map(vehicle.power.propellers.map((entry) => [entry.index, entry]));
  const factor = airFactor(vehicle);
  for (const part of vehicle.parts) {
    if (!isPropulsorKind(part.kind) || !part.attached || part.destroyed || !part.body) continue;
    if (!part.active) continue;
    const body = part.body;
    const def = PARTS[part.kind];
    if (part.kind === "bioProp") {
      const force = (def.freeThrust ?? 0) * factor;
      const angle = body.getAngle() + (part.quarter * Math.PI) / 2;
      applyBodyForce(vehicle, Math.cos(angle) * force, Math.sin(angle) * force);
      telemetry.thrust += force;
      telemetry.propThrust += force;
      continue;
    }
    const prop = propPower.get(part.nodeId);
    if (!prop?.driven) continue;
    if (part.kind === "rotor") {
      const force = (def.rotorThrust ?? 0) * prop.ratio * factor;
      applyBodyForce(vehicle, 0, force);
      body.applyTorque(-force * 0.018, true);
      telemetry.thrust += force;
      telemetry.propThrust += force;
    } else {
      const force = (def.propThrust ?? 0) * prop.ratio * factor;
      const angle = body.getAngle() + (part.quarter * Math.PI) / 2;
      applyBodyForce(vehicle, Math.cos(angle) * force, Math.sin(angle) * force);
      telemetry.thrust += force;
      telemetry.propThrust += force;
    }
  }

  const wheelPower = new Map(vehicle.power.wheelDrive.map((entry) => [entry.index, entry]));
  let slipSum = 0;
  let slipCount = 0;
  for (const wheel of vehicle.wheels) {
    const joint = wheel.wheelJoint;
    const info = wheelPower.get(wheel.nodeId);
    if (!joint || !info?.driven || !wheel.attached || !wheel.wheelBody || throttle === 0) {
      joint?.enableMotor(false);
      continue;
    }
    if (throttle < 0 && vehicle.vx > 0.5) {
      joint.enableMotor(true);
      joint.setMotorSpeed(0);
      joint.setMaxMotorTorque(info.torque * 1.8);
      continue;
    }
    const omega = Math.abs(wheel.wheelBody.getAngularVelocity());
    const powerTorque = info.power / Math.max(0.8, omega);
    joint.enableMotor(true);
    joint.setMotorSpeed(-info.freeSpeed * throttle);
    joint.setMaxMotorTorque(Math.max(0, Math.min(info.torque, powerTorque)));
    slipSum += Math.abs(omega * wheel.wheelRadius - Math.abs(vehicle.vx));
    slipCount++;
  }
  telemetry.slip = slipCount ? slipSum / slipCount : 0;

  const engines = activeEngines(vehicle).filter((engine) => engine.attached && engine.body);
  for (const engine of engines) {
    const body = engine.body;
    if (!body) continue;
    const point = body.getWorldPoint(Vec2(0, 0));
    if (engine.quarter === 1 || engine.quarter === 3) {
      const thrust = PARTS[engine.kind].vertical ?? VERTICAL_THRUST;
      const force = thrust * throttle * (engine.quarter === 1 ? 1 : -1);
      body.applyForce(Vec2(0, force), point, true);
      telemetry.thrust += Math.abs(force);
      continue;
    }
    const propThrust = PARTS[engine.kind].propThrust ?? 0;
    const force = propThrust * throttle * (engine.quarter === 0 ? 1 : -1);
    if (force === 0) continue;
    const angle = body.getAngle() + (engine.quarter === 0 ? 0 : Math.PI);
    body.applyForce(Vec2(Math.cos(angle) * force, Math.sin(angle) * force), point, true);
    telemetry.thrust += Math.abs(force);
  }

  let aoaSum = 0;
  let aoaCount = 0;
  for (const wing of vehicle.wings) {
    if (!wing.active || !wing.attached || !wing.body) continue;
    const body = wing.body;
    const point = body.getWorldPoint(Vec2(0, 0));
    const air = body.getLinearVelocityFromWorldPoint(point);
    const surface = airfoilForces(
      air.x,
      air.y,
      body.getAngle() + (wing.quarter * Math.PI) / 2 + WING_INCIDENCE,
      WING,
      density,
    );
    body.applyForce(Vec2(surface.forceX, surface.forceY), point, true);
    telemetry.lift += surface.lift;
    telemetry.drag += surface.drag;
    aoaSum += surface.aoa;
    aoaCount++;
  }

  for (const part of vehicle.parts) {
    if (part.kind !== "bioWing" || !part.active || !part.attached || !part.body) continue;
    const body = part.body;
    const point = body.getWorldPoint(Vec2(0, 0));
    const air = body.getLinearVelocityFromWorldPoint(point);
    const surface = airfoilForces(
      air.x,
      air.y,
      body.getAngle() + (part.quarter * Math.PI) / 2 + WING_INCIDENCE * 1.4,
      BIO_WING,
      density,
    );
    body.applyForce(Vec2(surface.forceX, surface.forceY), point, true);
    telemetry.lift += surface.lift;
    telemetry.drag += surface.drag;
    aoaSum += surface.aoa;
    aoaCount++;
  }

  for (const tail of vehicle.tails) {
    if (!tail.active || !tail.attached || !tail.body) continue;
    const body = tail.body;
    const point = body.getWorldPoint(Vec2(0, 0));
    const air = body.getLinearVelocityFromWorldPoint(point);
    const surface = airfoilForces(
      air.x,
      air.y,
      body.getAngle() + (tail.quarter * Math.PI) / 2,
      TAIL,
      density,
    );
    body.applyForce(Vec2(surface.forceX, surface.forceY), point, true);
    telemetry.lift += surface.lift;
    telemetry.drag += surface.drag;
  }

  telemetry.aoa = aoaCount ? aoaSum / aoaCount : 0;
  telemetry.wingCount = aoaCount;
  telemetry.balloonCount = activeBalloons.length;
  telemetry.netBuoyancy = telemetry.buoyancy - activeBalloons.length * BALLOON_MASS * gravity;
  telemetry.mass = vehicle.totalMass;
  telemetry.twr = vehicle.totalMass > 0 ? telemetry.thrust / (vehicle.totalMass * gravity) : 0;
  telemetry.driveTorque = vehicle.power.torque;
  telemetry.drivePower = vehicle.power.power;
  telemetry.topSpeed = vehicle.power.topSpeed;
  telemetry.drivenWheels = vehicle.power.drivenWheels;
  telemetry.blockedWheels = vehicle.power.blockedWheels;
  telemetry.powerSource = vehicle.power.sourceKind;
}

function applySpringForces(vehicle: Vehicle): void {
  for (const spring of vehicle.springs) {
    spring.cooldown = Math.max(0, spring.cooldown - FIXED_DT);
    if (spring.released) {
      if (spring.cooldown <= 0 && spring.joint.getJointTranslation() <= 0.005) {
        spring.released = false;
      }
      continue;
    }
    const translation = spring.joint.getJointTranslation();
    const compression = Math.min(SPRING_TRAVEL, Math.max(0, -translation));
    spring.compression = compression;
    if (compression <= 0) continue;
    const rate = Math.max(0, -spring.joint.getJointSpeed());
    const force =
      SPRING_K1 * Math.min(compression, SPRING_KNEE) +
      SPRING_K2 * Math.max(0, compression - SPRING_KNEE) +
      SPRING_DAMPING * rate;
    const axis = spring.axis;
    spring.cup.applyForce(
      Vec2(axis.x * force, axis.y * force),
      spring.cup.getWorldPoint(Vec2(0, 0)),
      true,
    );
    spring.base.applyForce(
      Vec2(-axis.x * force, -axis.y * force),
      spring.base.getWorldPoint(Vec2(0, 0)),
      true,
    );
  }
}

function syncVehicle(vehicle: Vehicle, terrain: Terrain) {
  for (const part of vehicle.parts) {
    if (part.destroyed) continue;
    if (isWheelKind(part.kind) && part.wheelBody) {
      part.spin = part.wheelBody.getAngle() - vehicle.body.getAngle();
    }
  }

  const velocity = vehicle.body.getLinearVelocity();
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > VELOCITY_LIMIT) {
    vehicle.body.setLinearVelocity(
      Vec2((velocity.x / speed) * VELOCITY_LIMIT, (velocity.y / speed) * VELOCITY_LIMIT),
    );
  }
  if (!Number.isFinite(vehicle.x) || !Number.isFinite(vehicle.y)) {
    vehicle.body.setTransform(Vec2(0, 2), 0);
    vehicle.body.setLinearVelocity(Vec2(0, 0));
    vehicle.body.setAngularVelocity(0);
  }

  let wheelContacts = 0;
  vehicle.groundWheels.clear();
  for (let contact = vehicle.world.getContactList(); contact; contact = contact.getNext()) {
    if (!contact.isTouching()) continue;
    const bodyA = contact.getFixtureA().getBody();
    const bodyB = contact.getFixtureB().getBody();
    const roleA = (bodyA.getUserData() as { role?: string } | null)?.role;
    const roleB = (bodyB.getUserData() as { role?: string } | null)?.role;
    if ((roleA === "wheel" && roleB === "terrain") || (roleB === "wheel" && roleA === "terrain")) {
      wheelContacts++;
      const owner = vehicle.bodyOwners.get(roleA === "wheel" ? bodyA : bodyB);
      if (owner) vehicle.groundWheels.add(owner);
    }
  }
  vehicle.wheelContacts = wheelContacts;
  if (wheelContacts > 0) {
    vehicle.grounded = true;
  } else {
    vehicle.grounded = vehicle.wheels.some((wheel) => {
      const body = wheel.wheelBody;
      if (!body || !wheel.attached) return false;
      const position = body.getPosition();
      return position.y - wheel.wheelRadius <= terrain.height(position.x) + 0.04;
    });
  }
}

function updateProgram(vehicle: Vehicle): void {
  const ticks = advanceProgram(vehicle.program, FIXED_DT);
  for (const tick of ticks) {
    if (!tick.entered) continue;
    if (tick.step.action === "stage") {
      engageDetachers(vehicle, tick.step.target);
      if (tick.step.target !== undefined) {
        for (const part of vehicle.parts) {
          if (part.group !== tick.step.target) continue;
          if (isThrusterKind(part.kind) || isPropulsorKind(part.kind)) part.active = false;
        }
      }
    } else if (tick.step.action === "detonate") {
      triggerTnt(vehicle, tick.step.target);
    }
  }
  const command = activeCommand(ticks);
  vehicle.programThrust =
    command?.step.action === "thrust" ? Math.max(0, Math.min(1, command.step.power ?? 1)) : 0;
  vehicle.programTurn =
    command?.step.action === "turn"
      ? (command.step.direction ?? 1) * Math.max(0, Math.min(1, command.step.power ?? 0.6))
      : 0;
  vehicle.telemetry.programStep = vehicle.program.done ? -1 : vehicle.program.index;
  vehicle.telemetry.programDone = vehicle.program.done;
}

function updateFuelPods(vehicle: Vehicle): void {
  for (const pod of vehicle.scene.pods) {
    if (pod.solid <= 0 && pod.liquid <= 0) continue;
    if (!fuelPodReached(pod, vehicle.x, vehicle.y)) continue;
    let transferred = 0;
    for (const part of vehicle.parts) {
      if (!part.attached || part.destroyed || !part.fuelType) continue;
      const room = Math.max(0, part.fuelCapacity - part.fuel);
      if (room <= 0) continue;
      const supply = part.fuelType === "liquid" ? pod.liquid : pod.solid;
      const amount = Math.min(room, supply);
      if (amount <= 0) continue;
      part.fuel += amount;
      transferred += amount;
      if (part.fuelType === "liquid") pod.liquid -= amount;
      else pod.solid -= amount;
      syncPartMass(part);
    }
    if (transferred > 0.01) {
      vehicle.scene.events.push({
        type: "refill",
        x: pod.x,
        y: pod.y ?? 0,
        amount: transferred,
      });
      pod.solid = 0;
      pod.liquid = 0;
    }
  }
}

export function stepVehicle(
  vehicle: Vehicle,
  _terrain: Terrain,
  throttle: number,
  rocketOn: boolean,
  dt: number,
): void {
  vehicle.accumulator = Math.min(vehicle.accumulator + Math.max(0, dt), 0.2);
  let steps = 0;
  while (vehicle.accumulator >= FIXED_DT && steps < 5) {
    vehicle.simTime += FIXED_DT;
    updateProgram(vehicle);
    updateFuelPods(vehicle);
    applyForces(vehicle, throttle, rocketOn);
    applySpringForces(vehicle);
    vehicle.world.step(FIXED_DT, 8, 3);
    processContacts(vehicle);
    processBlasts(vehicle);
    detachRopes(vehicle);
    refreshTopology(vehicle);
    vehicle.accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 5) vehicle.accumulator = 0;
  syncVehicle(vehicle, _terrain);
  vehicle.telemetry.broken = vehicle.broken;
  vehicle.telemetry.weldCount = vehicle.welds.length;
  vehicle.telemetry.mass = vehicle.totalMass;
}

/** Read-only helper used by tests and debug UI. */
export function springCompression(vehicle: Vehicle): number {
  return vehicle.springs.reduce((sum, spring) => sum + spring.compression, 0);
}

export { SPRING_L0, springForce, springPotential, blastImpulse };
