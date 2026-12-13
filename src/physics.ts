import { Box, Chain, Circle, RevoluteJoint, Vec2, World, type Body } from "planck";
import { isDeviceKind, isEngineKind, PARTS, type PartKind } from "./parts";
import type { PlacedPart } from "./levels";

export const CELL = 0.62;
export const GRAVITY = 15.5;
export const WHEEL_RADIUS = 0.3;

const FIXED_DT = 1 / 60;
const BALLOON_LIFT = 55;
const ROCKET_THRUST = 46;
const ENGINE_WHEEL_SPEED = 18;
const VERTICAL_THRUST = 58;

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

export interface LocalPart {
  kind: PartKind;
  ox: number;
  oy: number;
  quarter: number;
  spin: number;
  active: boolean;
  wheelBody?: Body;
}

export interface Vehicle {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  mass: number;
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
  accumulator: number;
}

export function findSeat(parts: PlacedPart[]): PlacedPart | null {
  const frames = parts.filter((p) => p.kind === "frame");
  if (!frames.length) return null;
  const taken = new Set(parts.map((p) => `${p.col},${p.row}`));
  const devices = new Set(
    parts.filter((p) => isDeviceKind(p.kind)).map((p) => `${p.col},${p.row}`),
  );
  const open = frames.filter(
    (f) => !taken.has(`${f.col},${f.row - 1}`) && !devices.has(`${f.col},${f.row}`),
  );
  const clearTop = frames.filter((f) => !taken.has(`${f.col},${f.row - 1}`));
  const pool = open.length ? open : clearTop.length ? clearTop : frames;
  const avgCol = frames.reduce((sum, f) => sum + f.col, 0) / frames.length;
  return [...pool].sort(
    (a, b) => Math.abs(a.col - avgCol) - Math.abs(b.col - avgCol) || a.row - b.row,
  )[0];
}

export function isConnected(parts: PlacedPart[]): boolean {
  if (parts.length <= 1) return true;
  const map = new Map(parts.map((p) => [`${p.col},${p.row}`, p]));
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
  return seen.size === parts.length;
}

const partInertia = (kind: PartKind, mass: number) => {
  if (kind === "frame") return (mass * (0.58 * 0.58 + 0.58 * 0.58)) / 12;
  if (kind === "wheel") return 0.5 * mass * WHEEL_RADIUS * WHEEL_RADIUS;
  return mass * 0.02;
};

export function assembleVehicle(parts: PlacedPart[], terrain: Terrain, spawnX: number): Vehicle {
  let mass = 0;
  let cx = 0;
  let cy = 0;
  for (const part of parts) {
    const partMass = PARTS[part.kind].mass;
    mass += partMass;
    cx += part.col * CELL * partMass;
    cy += -part.row * CELL * partMass;
  }
  mass = Math.max(0.2, mass);
  cx /= mass;
  cy /= mass;

  const localParts: LocalPart[] = parts.map((part) => ({
    kind: part.kind,
    ox: part.col * CELL - cx,
    oy: -part.row * CELL - cy,
    quarter: ((part.rot ?? 0) % 4 + 4) % 4,
    spin: 0,
    active: true,
  }));

  let minBottom = Infinity;
  for (const part of localParts) {
    const half = part.kind === "frame" ? 0.29 : part.kind === "wheel" ? WHEEL_RADIUS : 0.23;
    minBottom = Math.min(minBottom, part.oy - half);
  }
  if (!Number.isFinite(minBottom)) minBottom = 0;

  const world = new World(Vec2(0, -GRAVITY));
  world.setAllowSleeping(false);
  world.setContinuousPhysics(true);

  const ground = world.createBody(Vec2(0, 0));
  ground.setUserData({ role: "terrain" });
  ground.createFixture(Chain(terrain.nodes.map((node) => Vec2(node.x, node.y))), {
    friction: 0.86,
    restitution: 0.02,
  });

  const body = world.createDynamicBody(
    Vec2(spawnX, terrain.height(spawnX) - minBottom + 0.14),
    0,
  );
  body.setUserData({ role: "chassis" });
  body.setLinearDamping(0.035);
  body.setAngularDamping(0.22);
  body.setBullet(true);

  let inertia = 0;
  let chassisMass = 0;
  for (const part of localParts) {
    const partMass = PARTS[part.kind].mass;
    chassisMass += partMass;
    inertia += partMass * (part.ox * part.ox + part.oy * part.oy) + partInertia(part.kind, partMass);
    if (part.kind === "frame") {
      body.createFixture(Box(0.29, 0.29, Vec2(part.ox, part.oy), (part.quarter * Math.PI) / 2), {
        density: 0,
        friction: 0.82,
        restitution: 0.01,
      });
    }
  }
  body.setMassData({ mass: chassisMass, center: Vec2(0, 0), I: Math.max(0.15, inertia) });

  const wheelJoints: RevoluteJoint[] = [];
  for (const part of localParts) {
    if (part.kind !== "wheel") continue;
    const wheelMass = PARTS.wheel.mass;
    const wheelBody = world.createDynamicBody(
      Vec2(body.getPosition().x + part.ox, body.getPosition().y + part.oy),
      0,
    );
    wheelBody.setUserData({ role: "wheel" });
    wheelBody.createFixture(Circle(WHEEL_RADIUS), {
      density: wheelMass / (Math.PI * WHEEL_RADIUS * WHEEL_RADIUS),
      friction: 1.15,
      restitution: 0.03,
    });
    wheelBody.setAngularDamping(0.07);
    const joint = world.createJoint(
      new RevoluteJoint({ collideConnected: false }, body, wheelBody, wheelBody.getPosition()),
    );
    if (joint) wheelJoints.push(joint);
    part.wheelBody = wheelBody;
  }

  const seatCell = findSeat(parts);
  let seat = { x: 0, y: 0.4 };
  if (seatCell) {
    seat = {
      x: seatCell.col * CELL - cx,
      y: -seatCell.row * CELL - cy + 0.48,
    };
  }

  const vehicle: Vehicle = {
    x: body.getPosition().x,
    y: body.getPosition().y,
    angle: 0,
    vx: 0,
    vy: 0,
    mass: chassisMass,
    parts: localParts,
    wheels: localParts.filter((p) => p.kind === "wheel"),
    balloons: localParts.filter((p) => p.kind === "balloon"),
    rockets: localParts.filter((p) => p.kind === "rocket"),
    umbrellas: localParts.filter((p) => p.kind === "umbrella"),
    engines: localParts.filter((p) => isEngineKind(p.kind)),
    wings: localParts.filter((p) => p.kind === "wing"),
    tails: localParts.filter((p) => p.kind === "tail"),
    seat,
    grounded: false,
    wheelContacts: 0,
    world,
    body,
    wheelJoints,
    accumulator: 0,
  };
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

const activeEngines = (vehicle: Vehicle) => vehicle.engines.filter((engine) => engine.active);

const engineDriveSign = (vehicle: Vehicle) => {
  let sign = 0;
  for (const engine of activeEngines(vehicle)) {
    sign += [1, 0, -1, 0][engine.quarter] ?? 0;
  }
  return sign;
};

function applyForces(vehicle: Vehicle, throttle: number, rocketOn: boolean, dt: number) {
  const body = vehicle.body;
  const velocity = body.getLinearVelocity();
  const speed = Math.hypot(velocity.x, velocity.y);
  const safeSpeed = Math.max(speed, 0.0001);

  const balloons = vehicle.balloons.filter((part) => part.active).length;
  if (balloons) {
    body.applyForceToCenter(Vec2(0, BALLOON_LIFT * balloons), true);
  }

  const umbrellas = vehicle.umbrellas.filter((part) => part.active).length;
  if (umbrellas && speed > 0.05) {
    const drag = 0.8 * speed * umbrellas;
    body.applyForceToCenter(Vec2(-velocity.x * drag, -velocity.y * drag), true);
    if (!vehicle.grounded) {
      body.setAngularVelocity(body.getAngularVelocity() * Math.max(0, 1 - 2.2 * dt));
    }
  }

  if (rocketOn) {
    for (const rocket of vehicle.rockets) {
      if (!rocket.active) continue;
      const angle = body.getAngle() + (rocket.quarter * Math.PI) / 2;
      const point = body.getWorldPoint(Vec2(rocket.ox, rocket.oy));
      body.applyForce(Vec2(Math.cos(angle) * ROCKET_THRUST, Math.sin(angle) * ROCKET_THRUST), point, true);
    }
  }

  const engines = activeEngines(vehicle);
  const drive = engineDriveSign(vehicle);
  const maxTorque = engines.reduce((sum, engine) => sum + (PARTS[engine.kind].torque ?? 0), 0);
  const motorSpeed = -ENGINE_WHEEL_SPEED * throttle * Math.sign(drive);
  for (const joint of vehicle.wheelJoints) {
    joint.enableMotor(drive !== 0 && throttle !== 0 && maxTorque > 0);
    joint.setMotorSpeed(motorSpeed);
    joint.setMaxMotorTorque(maxTorque);
  }

  for (const engine of engines) {
    if (engine.quarter !== 1 && engine.quarter !== 3) continue;
    const thrust = PARTS[engine.kind].vertical ?? VERTICAL_THRUST;
    const force = thrust * throttle * (engine.quarter === 1 ? 1 : -1);
    const point = body.getWorldPoint(Vec2(engine.ox, engine.oy));
    body.applyForce(Vec2(0, force), point, true);
  }

  for (const wing of vehicle.wings) {
    if (!wing.active) continue;
    const angle = body.getAngle() + (wing.quarter * Math.PI) / 2;
    const chordX = Math.cos(angle);
    const chordY = Math.sin(angle);
    const chordSpeed = velocity.x * chordX + velocity.y * chordY;
    const lift = (PARTS.wing.lift ?? 0) * chordSpeed * Math.abs(chordSpeed);
    const drag = (PARTS.wing.drag ?? 0) * speed * speed;
    body.applyForceToCenter(
      Vec2(-(velocity.x / safeSpeed) * drag, lift - (velocity.y / safeSpeed) * drag),
      true,
    );
  }

  for (const tail of vehicle.tails) {
    if (!tail.active) continue;
    const stability = PARTS.tail.stability ?? 0;
    const drag = (PARTS.tail.drag ?? 0) * speed * speed;
    if (!vehicle.grounded && speed > 1) {
      const leveling = -body.getAngle() * 0.7 - body.getAngularVelocity() * 0.22;
      body.applyTorque(leveling * stability * speed * speed, true);
    }
    if (speed > 0.05) {
      body.applyForceToCenter(
        Vec2(-(velocity.x / safeSpeed) * drag, -(velocity.y / safeSpeed) * drag),
        true,
      );
    }
  }
}

function syncVehicle(vehicle: Vehicle) {
  const body = vehicle.body;
  const position = body.getPosition();
  const velocity = body.getLinearVelocity();
  vehicle.x = position.x;
  vehicle.y = position.y;
  vehicle.angle = body.getAngle();
  vehicle.vx = velocity.x;
  vehicle.vy = velocity.y;

  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > 46) {
    body.setLinearVelocity(Vec2((velocity.x / speed) * 46, (velocity.y / speed) * 46));
  }
  if (!Number.isFinite(vehicle.x) || !Number.isFinite(vehicle.y)) {
    body.setTransform(Vec2(0, 2), 0);
    body.setLinearVelocity(Vec2(0, 0));
    body.setAngularVelocity(0);
  }

  let wheelContacts = 0;
  for (let contact = vehicle.world.getContactList(); contact; contact = contact.getNext()) {
    if (!contact.isTouching()) continue;
    const bodyA = contact.getFixtureA().getBody();
    const bodyB = contact.getFixtureB().getBody();
    const roleA = (bodyA.getUserData() as { role?: string } | null)?.role;
    const roleB = (bodyB.getUserData() as { role?: string } | null)?.role;
    if ((roleA === "wheel" && roleB === "terrain") || (roleB === "wheel" && roleA === "terrain")) {
      wheelContacts++;
    }
  }
  vehicle.wheelContacts = wheelContacts;
  vehicle.grounded = wheelContacts > 0;

  for (const part of vehicle.wheels) {
    if (part.wheelBody) part.spin = part.wheelBody.getAngle() - vehicle.angle;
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
    applyForces(vehicle, throttle, rocketOn, FIXED_DT);
    vehicle.world.step(FIXED_DT, 8, 3);
    vehicle.accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 5) vehicle.accumulator = 0;
  syncVehicle(vehicle);
}
