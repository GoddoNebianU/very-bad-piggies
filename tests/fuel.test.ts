import { describe, expect, test } from "bun:test";
import {
  BOOSTER_CAPACITY,
  LIQUID_TANK_CAPACITY,
  burnFuel,
  burnThrust,
  fullTank,
  refillTank,
} from "../src/fuel";
import type { PlacedPart } from "../src/levels";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";
import { WORLDS } from "../src/worlds";

const flat = () => new Terrain([[-80, 0], [300, 0]]);

const chassis = (): PlacedPart[] => [
  { kind: "frame", col: 2, row: 2 },
  { kind: "frame", col: 3, row: 2 },
  { kind: "wheelPowered", col: 2, row: 3 },
  { kind: "wheelPowered", col: 3, row: 3 },
  { kind: "engine", col: 2, row: 2 },
];

describe("fuel model", () => {
  test("burning reduces a tank by mass flow times time", () => {
    const tank = fullTank("liquid");
    const burned = burnFuel(tank, 0.5, 1, 1).burned;
    expect(burned).toBeCloseTo(0.5, 6);
    expect(tank.fuel).toBeCloseTo(LIQUID_TANK_CAPACITY - 0.5, 6);
    expect(burnThrust(0.5, 1, 80)).toBeCloseTo(40, 6);
  });

  test("refilling stops at capacity and reports what was accepted", () => {
    const tank = fullTank("liquid");
    tank.fuel = 1;
    expect(refillTank(tank, 10)).toBeCloseTo(LIQUID_TANK_CAPACITY - 1, 6);
    expect(tank.fuel).toBeCloseTo(LIQUID_TANK_CAPACITY, 6);
  });

  test("a jet burns liquid fuel and a booster burns solid fuel", () => {
    const jetParts: PlacedPart[] = [
      ...chassis(),
      { kind: "tankLiquid", col: 2, row: 1 },
      { kind: "jet", col: 3, row: 1 },
    ];
    const jet = assembleVehicle(jetParts, flat(), 1.4, {
      world: WORLDS.earth,
      program: [
        { action: "thrust", duration: 1, power: 1 },
        { action: "coast", duration: 2 },
      ],
    });
    const startMass = jet.totalMass;
    for (let step = 0; step < 60; step++) stepVehicle(jet, flat(), 1, false, 1 / 60);
    expect(jet.telemetry.fuelLiquid).toBeLessThan(LIQUID_TANK_CAPACITY);
    expect(jet.totalMass).toBeLessThan(startMass);

    const boosterParts: PlacedPart[] = [
      ...chassis(),
      { kind: "booster", col: 3, row: 1 },
    ];
    const booster = assembleVehicle(boosterParts, flat(), 1.4, {
      world: WORLDS.earth,
      program: [
        { action: "thrust", duration: 1, power: 1 },
        { action: "coast", duration: 2 },
      ],
    });
    for (let step = 0; step < 60; step++) stepVehicle(booster, flat(), 1, false, 1 / 60);
    expect(booster.telemetry.fuelSolid).toBeLessThan(BOOSTER_CAPACITY);
  });

  test("a fuel pod refills a drained tank once", () => {
    const parts: PlacedPart[] = [
      ...chassis(),
      { kind: "tankLiquid", col: 2, row: 1 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4, { world: WORLDS.earth });
    const tank = vehicle.parts.find((part) => part.kind === "tankLiquid")!;
    tank.fuel = 0.2;
    vehicle.scene.pods.push({
      x: vehicle.x,
      y: vehicle.y,
      radius: 2,
      solid: 0,
      liquid: 3,
    });
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(tank.fuel).toBeGreaterThan(0.2);
    expect(vehicle.scene.events.some((event) => event.type === "refill")).toBe(true);
    const after = tank.fuel;
    stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(tank.fuel).toBeCloseTo(after, 6);
  });
});
