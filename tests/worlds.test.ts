import { describe, expect, test } from "bun:test";
import { Vec2 } from "planck";
import { GRAVITY, WING, airfoilForces, balloonNetLift } from "../src/aero";
import type { PlacedPart } from "../src/levels";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";
import { WORLDS } from "../src/worlds";

const flat = () => new Terrain([[-80, -300], [300, -300]]);
const frame: PlacedPart[] = [{ kind: "frame", col: 2, row: 2 }];

const dropVelocity = (world: (typeof WORLDS)[keyof typeof WORLDS]): number => {
  const vehicle = assembleVehicle(frame, flat(), 1.4, { world });
  vehicle.body.setTransform(Vec2(vehicle.x, vehicle.y + 20), 0);
  vehicle.body.setLinearVelocity(Vec2(0, 0));
  for (let step = 0; step < 30; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
  return vehicle.body.getLinearVelocity().y;
};

const windVelocity = (world: (typeof WORLDS)[keyof typeof WORLDS]): number => {
  const vehicle = assembleVehicle(frame, flat(), 1.4, { world });
  vehicle.body.setTransform(Vec2(vehicle.x, vehicle.y + 30), 0);
  vehicle.body.setLinearVelocity(Vec2(0, 0));
  for (let step = 0; step < 60; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
  return vehicle.body.getLinearVelocity().x;
};

describe("world physics", () => {
  test("gravity differs measurably between Earth and the Moon", () => {
    const earth = dropVelocity(WORLDS.earth);
    const moon = dropVelocity(WORLDS.moon);
    expect(earth).toBeLessThan(-4);
    expect(moon).toBeLessThan(0);
    expect(Math.abs(moon)).toBeLessThan(Math.abs(earth) * 0.3);
    expect(WORLDS.moon.gravity / WORLDS.earth.gravity).toBeCloseTo(2.7 / 15.5, 5);
  });

  test("air density changes lift at the same airspeed", () => {
    const heaven = airfoilForces(10, 0, 0, WING, WORLDS.heaven.airDensity);
    const mars = airfoilForces(10, 0, 0, WING, WORLDS.mars.airDensity);
    const moon = airfoilForces(10, 0, 0, WING, WORLDS.moon.airDensity);
    expect(heaven.lift).toBeGreaterThan(mars.lift * 3);
    expect(mars.lift).toBeGreaterThan(0);
    expect(moon.lift).toBeLessThan(0.2);
  });

  test("balloons gain lift in thick air and lose it in vacuum", () => {
    const heaven = balloonNetLift(WORLDS.heaven.airDensity, WORLDS.heaven.gravity, WORLDS.heaven.buoyancy);
    const earth = balloonNetLift(WORLDS.earth.airDensity, GRAVITY, 1);
    const moon = balloonNetLift(WORLDS.moon.airDensity, WORLDS.moon.gravity, WORLDS.moon.buoyancy);
    expect(heaven / WORLDS.heaven.gravity).toBeGreaterThan(earth / WORLDS.earth.gravity);
    expect(moon).toBeLessThan(0);
  });

  test("Mars wind pushes a free body sideways while Earth air is still", () => {
    const earth = windVelocity(WORLDS.earth);
    const mars = windVelocity(WORLDS.mars);
    expect(Math.abs(earth)).toBeLessThan(0.05);
    expect(mars).toBeLessThan(-0.1);
  });

  test("ground friction is a per-world property", () => {
    expect(WORLDS.hell.friction).toBeGreaterThan(WORLDS.moon.friction);
    expect(WORLDS.moon.friction).toBeLessThan(WORLDS.earth.friction);
  });
});
