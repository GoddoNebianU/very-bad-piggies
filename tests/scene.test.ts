import { describe, expect, test } from "bun:test";
import type { PlacedPart } from "../src/levels";
import {
  Terrain,
  assembleVehicle,
  stepVehicle,
  vehicleSceneEvents,
} from "../src/physics";
import {
  createSceneState,
  fuelPodReached,
  hazardContains,
  takeSceneEvents,
  volcanoReady,
} from "../src/scene";
import { WORLDS } from "../src/worlds";

const flat = () => new Terrain([[-80, 0], [300, 0]]);

describe("scene geometry", () => {
  test("hazards and fuel pods use world-space bounds", () => {
    const lava = { kind: "lava" as const, x: 10, y: 2, w: 4, h: 1 };
    expect(hazardContains(lava, 10, 2.5)).toBe(true);
    expect(hazardContains(lava, 13, 2.5)).toBe(false);
    expect(fuelPodReached({ x: 5, y: 0, radius: 2 }, 6, 1)).toBe(true);
    expect(fuelPodReached({ x: 5, y: 0, radius: 2 }, 9, 1)).toBe(false);
  });

  test("volcano fires once when the trigger line is crossed", () => {
    const state = createSceneState([
      { kind: "volcano", x: 10, y: 0, w: 3, h: 4, triggerX: 4, radius: 8, strength: 20 },
    ]);
    const hazard = state.hazards[0];
    expect(volcanoReady(hazard, 0, state, 3)).toBe(false);
    expect(volcanoReady(hazard, 0, state, 5)).toBe(true);
    state.triggered.add(0);
    expect(volcanoReady(hazard, 0, state, 9)).toBe(false);
    state.events.push({ type: "volcano", x: 10, y: 0 });
    expect(takeSceneEvents(state)).toHaveLength(1);
    expect(state.events).toHaveLength(0);
  });
});

describe("scene interaction in the simulation", () => {
  test("a volcano launches a nearby cart and reports an event", () => {
    const parts: PlacedPart[] = [{ kind: "frame", col: 2, row: 2 }];
    const vehicle = assembleVehicle(parts, flat(), 1.4, {
      world: WORLDS.hell,
      hazards: [
        { kind: "volcano", x: 5, y: 0, w: 3, h: 4, triggerX: 0.5, radius: 20, strength: 30 },
      ],
    });
    for (let step = 0; step < 20; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    const events = vehicleSceneEvents(vehicle);
    expect(events.some((event) => event.type === "volcano")).toBe(true);
    expect(Math.abs(vehicle.vx) + Math.abs(vehicle.vy)).toBeGreaterThan(0.1);
  });


  test("gas lifts and water slows a falling cart", () => {
    const frame: PlacedPart[] = [{ kind: "frame", col: 2, row: 2 }];
    const gas = assembleVehicle(frame, flat(), 1.4, {
      world: WORLDS.hell,
      hazards: [{ kind: "gas", x: 1.4, y: 0, w: 4, h: 4, strength: 10 }],
    });
    const dry = assembleVehicle(frame, flat(), 1.4, { world: WORLDS.hell });
    for (let step = 0; step < 30; step++) {
      stepVehicle(gas, flat(), 0, false, 1 / 60);
      stepVehicle(dry, flat(), 0, false, 1 / 60);
    }
    expect(gas.y).toBeGreaterThan(dry.y);

    const water = assembleVehicle(frame, flat(), 1.4, {
      world: WORLDS.hell,
      hazards: [{ kind: "water", x: 1.4, y: 0, w: 4, h: 3, strength: 1 }],
    });
    const dryWater = assembleVehicle(frame, flat(), 1.4, { world: WORLDS.hell });
    for (let step = 0; step < 30; step++) {
      stepVehicle(water, flat(), 0, false, 1 / 60);
      stepVehicle(dryWater, flat(), 0, false, 1 / 60);
    }
    expect(water.y).toBeGreaterThan(dryWater.y);
  });

  test("lava burns a wooden frame off the chassis", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4, {
      world: WORLDS.hell,
      hazards: [{ kind: "lava", x: 2.5, y: 0, w: 3, h: 2 }],
    });
    for (let step = 0; step < 30; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(vehicle.parts.some((part) => !part.attached || part.destroyed)).toBe(true);
  });
});
