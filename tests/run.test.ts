import { expect, test } from "bun:test";
import { LEVELS, RECOMMENDED_PRESSES, worldOfLevel, type Level } from "../src/levels";
import { Terrain, assembleVehicle, engageDetachers, releaseSprings, triggerTnt } from "../src/physics";
import { analyzeBuild } from "../src/power";
import { advanceRun, createRun, evaluateGoals, igniteRocket } from "../src/run";
import { launchIssue, restoreBuild } from "../src/workshop";

function play(level: Level, fps: number, drive = 1) {
  const parts = restoreBuild(level, level.blueprint);
  expect(parts).toEqual(level.blueprint);
  expect(launchIssue(parts)).toBeNull();
  const terrain = new Terrain(level.terrain);
  const vehicle = assembleVehicle(parts, terrain, level.spawnX, {
    world: worldOfLevel(level),
    hazards: level.hazards,
    fuelPods: level.fuelPods,
    program: level.program ?? [],
  });
  const run = createRun(level, terrain);
  const actions = [...(RECOMMENDED_PRESSES[level.id] ?? [])];
  let pickups = 0;
  for (let frame = 0; frame < fps * 90; frame++) {
    while (actions.length && actions[0].at <= frame / fps) {
      switch (actions.shift()!.action) {
        case "rocket": expect(igniteRocket(run, vehicle)).toBe(true); break;
        case "spring": releaseSprings(vehicle); break;
        case "detacher": engageDetachers(vehicle); break;
        case "tnt": triggerTnt(vehicle); break;
      }
    }
    const status = advanceRun(run, level, terrain, vehicle, drive, 1 / fps, () => pickups++);
    if (status === "running") continue;
    return {
      status, pickups, time: run.time,
      goals: evaluateGoals(level, run, status === "won", analyzeBuild(parts).mass, parts.length),
    };
  }
  throw Error(`Timeout in ${level.id}`);
}

test("all 24 workshop blueprints earn three stars with the live run rules at 30 fps", () => {
  for (const level of LEVELS) {
    expect({ id: level.id, ...play(level, 30) }).toMatchObject({
      id: level.id, status: "won", pickups: 3, goals: [true, true, true],
    });
  }
});

test("rocket burn, finish time and pickups are independent of render cadence", () => {
  const level = LEVELS.find(l => l.id === "rocket-hop")!;
  expect(play(level, 120)).toEqual(play(level, 30));
});

test("the tutorial finishes quickly even without touching the throttle", () => {
  const result = play(LEVELS[0], 60, 0);
  expect(result.status).toBe("won");
  expect(result.time).toBeLessThan(14);
});
