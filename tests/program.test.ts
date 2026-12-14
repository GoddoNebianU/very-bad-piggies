import { describe, expect, test } from "bun:test";
import type { PlacedPart } from "../src/levels";
import {
  adjustDuration,
  advanceProgram,
  cloneProgram,
  createProgramState,
  cycleAction,
  normalizeProgram,
} from "../src/program";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";
import { WORLDS } from "../src/worlds";

const flat = () => new Terrain([[-80, 0], [300, 0]]);

describe("flight program state machine", () => {
  test("runs steps in order and fires instant commands once", () => {
    const state = createProgramState([
      { action: "thrust", duration: 0.5, power: 1 },
      { action: "turn", duration: 0.25, power: 0.5, direction: 1 },
      { action: "stage", duration: 0, target: 2 },
      { action: "thrust", duration: 0.5, power: 1 },
      { action: "detonate", duration: 0, target: 1 },
    ]);
    const entered: string[] = [];
    for (let step = 0; step < 90; step++) {
      for (const tick of advanceProgram(state, 1 / 60)) {
        if (tick.entered) entered.push(tick.step.action);
      }
    }
    expect(entered).toEqual(["thrust", "turn", "stage", "thrust", "detonate"]);
    expect(state.done).toBe(true);
  });

  test("editor helpers cycle actions and clamp durations", () => {
    const step = { action: "thrust" as const, duration: 1 };
    const turned = cycleAction(step);
    expect(turned.action).toBe("turn");
    expect(adjustDuration(step, -5).duration).toBe(0.1);
    expect(cloneProgram(undefined).length).toBeGreaterThan(0);
    expect(normalizeProgram([{ action: "stage", duration: 0, target: 9 }])[0].target).toBeUndefined();
  });
});

describe("programs in the simulation", () => {
  test("a stage command drops the group behind the detacher", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 1, row: 2 },
      { kind: "detacher", col: 2, row: 2, group: 2 },
      { kind: "frame", col: 3, row: 2, group: 2 },
      { kind: "booster", col: 3, row: 1, group: 2 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4, {
      world: WORLDS.earth,
      program: [{ action: "stage", duration: 0, target: 2 }],
    });
    const stage = vehicle.parts.find((part) => part.col === 3 && part.row === 2)!;
    const before = vehicle.totalMass;
    for (let step = 0; step < 10; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(stage.attached).toBe(false);
    expect(vehicle.totalMass).toBeLessThan(before);
  });

  test("a turn command rotates the cart with inertia", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "missile", col: 2, row: 1, group: 1 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4, {
      world: WORLDS.earth,
      program: [{ action: "turn", duration: 0.5, power: 1, direction: 1 }],
    });
    for (let step = 0; step < 12; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(Math.abs(vehicle.body.getAngularVelocity())).toBeGreaterThan(0.01);
    expect(Math.abs(vehicle.angle)).toBeGreaterThan(0.001);
  });

  test("a detonate command fires TNT in its group", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "tnt", col: 2, row: 1, group: 1 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4, {
      world: WORLDS.earth,
      program: [
        { action: "coast", duration: 0.1 },
        { action: "detonate", duration: 0, target: 1 },
      ],
    });
    const tnt = vehicle.parts.find((part) => part.kind === "tnt")!;
    for (let step = 0; step < 12; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);
    expect(tnt.destroyed).toBe(true);
  });
});
