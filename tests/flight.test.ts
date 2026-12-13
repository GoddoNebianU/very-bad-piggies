import { describe, expect, test } from "bun:test";
import { Vec2 } from "planck";
import { LEVELS } from "../src/levels";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";

const flat = (height: number) => new Terrain([[-40, height], [400, height]]);

const simulate = (
  terrain: Terrain,
  blueprint: (typeof LEVELS)[number]["blueprint"],
  spawnX: number,
  seconds: number,
  goalX: number,
  throttle = 1,
) => {
  const vehicle = assembleVehicle(blueprint, terrain, spawnX);
  const samples: Array<{ x: number; y: number; grounded: boolean; angle: number }> = [];
  for (let step = 0; step < Math.round(seconds * 60); step++) {
    stepVehicle(vehicle, terrain, throttle, false, 1 / 60);
    samples.push({ x: vehicle.x, y: vehicle.y, grounded: vehicle.grounded, angle: vehicle.angle });
    if (!Number.isFinite(vehicle.x) || !Number.isFinite(vehicle.y)) break;
    if (vehicle.x > goalX - 0.7) break;
  }
  return { vehicle, samples };
};

describe("unpowered glide", () => {
  test("12 m/s glider loses less than 6.7 m over 20 m of horizontal travel", () => {
    const terrain = flat(-300);
    const vehicle = assembleVehicle(LEVELS[3].blueprint, terrain, 1.4);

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
  test("level 4 blueprint accelerates, pitches up, takes off and keeps flying", () => {
    const terrain = flat(0);
    const vehicle = assembleVehicle(LEVELS[3].blueprint, terrain, 1.4);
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
      const { vehicle, samples } = simulate(terrain, level.blueprint, level.spawnX, 20, level.goalX);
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
