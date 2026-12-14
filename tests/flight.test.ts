import { describe, expect, test } from "bun:test";
import { Vec2 } from "planck";
import {
  LEVELS,
  RECOMMENDED_PRESSES,
  worldOfLevel,
  type PlacedPart,
  type RecommendedPress,
} from "../src/levels";
import {
  Terrain,
  assembleVehicle,
  engageDetachers,
  releaseSprings,
  stepVehicle,
  triggerTnt,
  type VehicleOptions,
} from "../src/physics";

const flat = (height: number) => new Terrain([[-40, height], [400, height]]);

/** Stage A flight rig: six frames, two wings, a tail, a big engine and a rocket. */
const FLIGHT_RIG: PlacedPart[] = [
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
];

const simulate = (
  terrain: Terrain,
  blueprint: PlacedPart[],
  spawnX: number,
  seconds: number,
  goalX: number,
  presses: RecommendedPress[] = [],
  throttle = 1,
  options: VehicleOptions = {},
) => {
  const vehicle = assembleVehicle(blueprint, terrain, spawnX, options);
  const samples: Array<{ x: number; y: number; grounded: boolean; angle: number }> = [];
  const fired = new Set<number>();
  let rocketUntil = -Infinity;
  for (let step = 0; step < Math.round(seconds * 60); step++) {
    const time = step / 60;
    presses.forEach((press, index) => {
      if (fired.has(index) || time < press.at) return;
      fired.add(index);
      if (press.action === "rocket") rocketUntil = time + 1.35;
      if (press.action === "spring") releaseSprings(vehicle);
      if (press.action === "detacher") engageDetachers(vehicle);
      if (press.action === "tnt") triggerTnt(vehicle);
    });
    stepVehicle(vehicle, terrain, throttle, time < rocketUntil, 1 / 60);
    samples.push({ x: vehicle.x, y: vehicle.y, grounded: vehicle.grounded, angle: vehicle.angle });
    if (!Number.isFinite(vehicle.x) || !Number.isFinite(vehicle.y)) break;
    if (vehicle.x > goalX - 0.7) break;
  }
  return { vehicle, samples };
};

describe("unpowered glide", () => {
  test("12 m/s glider loses less than 6.7 m over 20 m of horizontal travel", () => {
    const terrain = flat(-300);
    const vehicle = assembleVehicle(FLIGHT_RIG, terrain, 1.4);

    // Lift every dynamic body so the glider starts airborne with its wheels.
    for (let body = vehicle.world.getBodyList(); body; body = body.getNext()) {
      if (!body.isDynamic()) continue;
      const position = body.getPosition();
      body.setTransform(Vec2(position.x, position.y + 20), body.getAngle());
      body.setLinearVelocity(Vec2(12, 0));
    }
    const startX = vehicle.x;
    const startY = vehicle.body.getPosition().y;

    let endY = startY;
    let reached = false;
    for (let step = 0; step < 60 * 15; step++) {
      stepVehicle(vehicle, terrain, 0, false, 1 / 60);
      if (vehicle.x - startX >= 20) {
        endY = vehicle.y;
        reached = true;
        break;
      }
    }

    expect(reached).toBe(true);
    const drop = startY - endY;
    expect(drop).toBeLessThan(6.7);
  });
});

describe("flight baseline", () => {
  test("the flight rig accelerates, pitches up, takes off and keeps flying", () => {
    const terrain = flat(0);
    const vehicle = assembleVehicle(FLIGHT_RIG, terrain, 1.4);
    let contacted = false;
    let takeoffX: number | null = null;
    let maxClearance = 0;
    let maxPitch = 0;

    for (let step = 0; step < 60 * 8; step++) {
      stepVehicle(vehicle, terrain, 1, false, 1 / 60);
      expect(Number.isFinite(vehicle.x)).toBe(true);
      if (vehicle.grounded) contacted = true;
      if (contacted && !vehicle.grounded && takeoffX === null) {
        takeoffX = vehicle.x - 1.4;
        expect(vehicle.vy).toBeGreaterThanOrEqual(0);
      }
      maxClearance = Math.max(maxClearance, vehicle.y - terrain.height(vehicle.x));
      if (step < 60 * 4) maxPitch = Math.max(maxPitch, vehicle.angle);
    }

    expect(contacted).toBe(true);
    expect(takeoffX).not.toBeNull();
    expect(takeoffX!).toBeGreaterThan(5);
    expect(takeoffX!).toBeLessThan(40);
    expect(maxClearance).toBeGreaterThan(2.5);
    expect(vehicle.grounded).toBe(false);
    expect(vehicle.x).toBeGreaterThan(45);
    expect(maxPitch).toBeGreaterThan((3 * Math.PI) / 180);
  });

  test("every recommended blueprint still runs and reaches its goal", () => {
    for (const level of LEVELS) {
      const terrain = new Terrain(level.terrain);
      const { vehicle, samples } = simulate(
        terrain,
        level.blueprint,
        level.spawnX,
        60,
        level.goalX,
        RECOMMENDED_PRESSES[level.id] ?? [],
        1,
        {
          world: worldOfLevel(level),
          hazards: level.hazards,
          fuelPods: level.fuelPods,
          program: level.program,
        },
      );
      expect(vehicle.telemetry.mass).toBeGreaterThan(0);
      expect(samples.length).toBeGreaterThan(0);
      for (const sample of samples) {
        expect(Number.isFinite(sample.x)).toBe(true);
        expect(Number.isFinite(sample.y)).toBe(true);
      }
      expect(vehicle.x).toBeGreaterThan(level.goalX - 0.7);
      expect(vehicle.y).toBeGreaterThan(terrain.minElevation - 12);
    }
  });
});
