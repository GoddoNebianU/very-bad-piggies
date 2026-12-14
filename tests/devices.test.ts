import { describe, expect, test } from "bun:test";
import { Vec2 } from "planck";
import { LEVELS, type PlacedPart } from "../src/levels";
import {
  Terrain,
  assembleVehicle,
  cutRopes,
  engageDetachers,
  releaseSprings,
  stepVehicle,
  triggerTnt,
} from "../src/physics";
import {
  BLAST_BREAK_WOOD,
  ROPE_BREAK_TENSION,
  SPRING_KNEE,
  SPRING_TRAVEL,
  TNT_IMPULSE,
  blastImpulse,
  springForce,
  springPotential,
  springReleaseImpulse,
  springReleaseSpeed,
} from "../src/devices";

const flat = () => new Terrain([[-40, 0], [400, 0]]);

const settle = (parts: PlacedPart[], steps = 60) => {
  const vehicle = assembleVehicle(parts, flat(), 1.4);
  for (let step = 0; step < steps; step++) {
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
  }
  return vehicle;
};

describe("weld topology", () => {
  test("two adjacent frames create one rigid weld and no relative drift", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "frame", col: 3, row: 2 },
      ],
      flat(),
      1.4,
    );
    expect(vehicle.welds.length).toBe(1);
    expect(vehicle.telemetry.bodyCount).toBe(2);
    expect(vehicle.totalMass).toBeCloseTo(1.8, 6);

    const left = vehicle.parts[0].body!;
    const right = vehicle.parts[1].body!;
    left.applyForce(Vec2(-20, 0), left.getWorldCenter(), true);
    right.applyForce(Vec2(20, 0), right.getWorldCenter(), true);
    for (let step = 0; step < 30; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);

    const gap = Vec2.distance(left.getPosition(), right.getPosition());
    expect(Math.abs(gap - 0.62)).toBeLessThan(0.002);
    expect(vehicle.broken).toBe(0);
    expect(Number.isFinite(vehicle.x)).toBe(true);
  });

  test("every blueprint assembles into one connected per-cell graph", () => {
    for (const level of LEVELS) {
      const vehicle = assembleVehicle(level.blueprint, new Terrain(level.terrain), level.spawnX);
      expect(vehicle.parts.every((part) => part.attached)).toBe(true);
      expect(vehicle.welds.length).toBeGreaterThan(0);
      expect(vehicle.telemetry.bodyCount).toBeGreaterThan(1);
      for (let step = 0; step < 180; step++) {
        stepVehicle(vehicle, new Terrain(level.terrain), 1, false, 1 / 60);
      }
      expect(Number.isFinite(vehicle.x)).toBe(true);
      expect(Number.isFinite(vehicle.y)).toBe(true);
      expect(vehicle.y).toBeGreaterThan(new Terrain(level.terrain).minElevation - 12);
    }
  });

  test("a parked cart does not jitter itself apart", () => {
    const vehicle = assembleVehicle(LEVELS[0].blueprint, flat(), LEVELS[0].spawnX);
    const start = vehicle.x;
    for (let step = 0; step < 180; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.broken).toBe(0);
    expect(Math.abs(vehicle.x - start)).toBeLessThan(0.25);
    expect(vehicle.parts.every((part) => Number.isFinite(part.body?.getPosition().x ?? 0))).toBe(true);
  });
});

describe("mass and telemetry", () => {
  test("per-cell bodies sum to the same mass as the old single chassis", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "frame", col: 3, row: 2 },
        { kind: "frame", col: 4, row: 2 },
        { kind: "wheel", col: 2, row: 3 },
        { kind: "wheel", col: 4, row: 3 },
        { kind: "engine", col: 3, row: 2 },
      ],
      flat(),
      1.4,
    );
    // 3 frames (2.7) + engine (0.85) + 2 wheels (1.2)
    expect(vehicle.totalMass).toBeCloseTo(4.75, 6);
    expect(vehicle.telemetry.mass).toBeCloseTo(vehicle.totalMass, 6);
    expect(vehicle.welds.length).toBe(4);
    // 3 frames + engine + 2 wheels
    expect(vehicle.telemetry.bodyCount).toBe(6);
    expect(vehicle.telemetry.weldCount).toBe(4);
    expect(vehicle.telemetry.broken).toBe(0);
  });
});

describe("D18 TNT", () => {
  test("radial impulse follows J0 exp(-r/lambda) and points away from the charge", () => {
    expect(blastImpulse(0)).toBeCloseTo(TNT_IMPULSE, 6);
    expect(blastImpulse(0.3)).toBeCloseTo(18.63, 1);
    expect(blastImpulse(0.4)).toBeCloseTo(16.67, 1);
    expect(blastImpulse(2.5)).toBeGreaterThan(0);
    expect(blastImpulse(2.6)).toBe(0);

    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "tnt", col: 4, row: 2 },
      ],
      flat(),
      1.4,
    );
    const frame = vehicle.parts[0];
    triggerTnt(vehicle);
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.tnts[0].destroyed).toBe(true);
    expect(vehicle.telemetry.bodyCount).toBe(1);
    expect(frame.body!.getLinearVelocity().x).toBeLessThan(-6);
    expect(Math.abs(frame.body!.getLinearVelocity().y)).toBeLessThan(1);
    // 6.56 N·s on a 0.9 kg frame = 7.29 m/s
    expect(Math.abs(frame.body!.getLinearVelocity().x)).toBeCloseTo(7.29, 1);
  });

  test("a wood frame inside the break radius loses its welds, a far one keeps them", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 1, row: 2 },
        { kind: "frame", col: 2, row: 2 },
        { kind: "frame", col: 3, row: 2 },
        { kind: "tnt", col: 4, row: 2 },
        { kind: "tnt", col: 5, row: 2 },
      ],
      flat(),
      1.4,
    );
    expect(vehicle.welds.length).toBe(4);
    triggerTnt(vehicle);
    for (let step = 0; step < 30; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);

    expect(vehicle.tnts.every((part) => part.destroyed)).toBe(true);
    expect(vehicle.broken).toBeGreaterThanOrEqual(2);
    expect(vehicle.parts[2].attached).toBe(false);
    expect(vehicle.parts[0].attached).toBe(true);
    expect(blastImpulse(0.62)).toBeGreaterThan(BLAST_BREAK_WOOD);
  });

  test("the charge also fires on a hard contact", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "tnt", col: 3, row: 2 },
      ],
      flat(),
      1.4,
    );
    const tnt = vehicle.parts[1].body!;
    tnt.setLinearVelocity(Vec2(0, -30));
    for (let step = 0; step < 20; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.tnts[0].destroyed).toBe(true);
  });
});

describe("D19 spring", () => {
  test("energy and release speed match the 30 J target", () => {
    expect(springPotential(SPRING_TRAVEL)).toBeCloseTo(30, 6);
    expect(springReleaseSpeed(SPRING_TRAVEL, 2)).toBeCloseTo(5.48, 2);
    expect(springForce(SPRING_KNEE)).toBeCloseTo(60, 6);
    expect(springForce(SPRING_TRAVEL)).toBeCloseTo(780, 6);
    const impulse = springReleaseImpulse(SPRING_TRAVEL, 2, 1e9);
    expect(impulse / 2).toBeCloseTo(5.48, 2);
  });

  test("a loaded spring compresses and its latch releases kinetic energy", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 3, row: 3 },
        { kind: "spring", col: 3, row: 2 },
        { kind: "frame", col: 3, row: 1 },
      ],
      flat(),
      1.4,
    );
    expect(vehicle.springs.length).toBe(1);
    expect(vehicle.welds.length).toBe(2);
    for (let step = 0; step < 120; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);

    const spring = vehicle.springs[0];
    expect(spring.compression).toBeGreaterThan(0.005);
    expect(spring.compression).toBeLessThanOrEqual(SPRING_TRAVEL);
    expect(releaseSprings(vehicle)).toBe(1);
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    const relative = Vec2.sub(
      spring.cup.getLinearVelocity(),
      spring.base.getLinearVelocity(),
    );
    expect(relative.y).toBeGreaterThan(0);
    expect(Number.isFinite(relative.y)).toBe(true);
  });
});

describe("D26 detacher", () => {
  test("cuts all four incident welds and nothing else", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "frame", col: 4, row: 2 },
        { kind: "frame", col: 3, row: 1 },
        { kind: "frame", col: 3, row: 3 },
        { kind: "detacher", col: 3, row: 2 },
      ],
      flat(),
      1.4,
    );
    expect(vehicle.welds.length).toBe(4);
    expect(engageDetachers(vehicle)).toBe(1);
    expect(vehicle.welds.length).toBe(0);
    expect(vehicle.broken).toBe(4);
    expect(vehicle.detachers[0].attached).toBe(false);
    // The root island keeps one frame; the other three float free.
    expect(vehicle.parts[0].attached).toBe(true);
    for (const frame of vehicle.parts.slice(1, 4)) {
      expect(frame.attached).toBe(false);
    }
  });
});

describe("D27 rope", () => {
  test("limits separation to its span and can be cut by hand", () => {
    const make = () =>
      assembleVehicle(
        [
          { kind: "frame", col: 1, row: 2 },
          { kind: "frame", col: 3, row: 2 },
          { kind: "rope", col: 1, row: 2, linkCol: 3, linkRow: 2 },
        ],
        flat(),
        1.4,
      );
    const vehicle = make();
    expect(vehicle.ropes.length).toBe(1);
    expect(vehicle.ropes[0].maxLength).toBeCloseTo(1.26, 6);

    const left = vehicle.parts[0].body!;
    const right = vehicle.parts[1].body!;
    left.setLinearVelocity(Vec2(-1.5, 0));
    right.setLinearVelocity(Vec2(1.5, 0));
    for (let step = 0; step < 20; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    const distance = Vec2.distance(left.getPosition(), right.getPosition());
    expect(distance).toBeLessThanOrEqual(vehicle.ropes[0].maxLength + 0.01);
    expect(vehicle.ropes.length).toBe(1);

    expect(cutRopes(vehicle)).toBe(1);
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.ropes.length).toBe(0);
    expect(vehicle.parts[2].active).toBe(false);
  });

  test("snaps when tension passes 400 N", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 1, row: 2 },
        { kind: "frame", col: 3, row: 2 },
        { kind: "rope", col: 1, row: 2, linkCol: 3, linkRow: 2 },
      ],
      flat(),
      1.4,
    );
    vehicle.parts[0].body!.setLinearVelocity(Vec2(-20, 0));
    vehicle.parts[1].body!.setLinearVelocity(Vec2(20, 0));
    for (let step = 0; step < 3; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.ropes.length).toBe(0);
    expect(ROPE_BREAK_TENSION).toBe(400);
  });
});

describe("fragments and performance", () => {
  test("a many-body blast stays finite, caps fragments and steps at 60 Hz", () => {
    const parts: PlacedPart[] = [];
    for (let col = 0; col < 30; col++) parts.push({ kind: "frame", col, row: 2 });
    for (let col = 0; col < 30; col += 4) parts.push({ kind: "tnt", col, row: 1 });
    const vehicle = assembleVehicle(parts, flat(), 1.4);
    expect(vehicle.telemetry.bodyCount).toBeGreaterThan(30);

    triggerTnt(vehicle);
    const started = performance.now();
    for (let step = 0; step < 180; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    const perStep = (performance.now() - started) / 180;

    expect(Number.isFinite(vehicle.x)).toBe(true);
    expect(vehicle.debris.length).toBeLessThanOrEqual(24);
    expect(vehicle.broken).toBeGreaterThan(10);
    expect(perStep).toBeLessThan(8);
  });
});
