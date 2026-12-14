import { describe, expect, test } from "bun:test";
import { mountIssue } from "../src/build-rules";
import {
  GRID_COLS,
  GRID_ROWS,
  LEVELS,
  RECOMMENDED_PRESSES,
  ZONES,
  ZONE_LEVELS,
  isLevelUnlocked,
  type Level,
} from "../src/levels";
import {
  isEngineKind,
  isStructureKind,
  isWheelKind,
  wheelDriveRatio,
} from "../src/parts";
import { analyzeBuild } from "../src/power";
import {
  Terrain,
  assembleVehicle,
  engageDetachers,
  isConnected,
  releaseSprings,
  seatWorld,
  stepVehicle,
  triggerTnt,
} from "../src/physics";

/**
 * The recommended blueprint is played by an autopilot: full throttle, plus the
 * same manual presses a first-time player is told to make.
 */
const simulate = (level: Level) => {
  const terrain = new Terrain(level.terrain);
  const vehicle = assembleVehicle(
    level.blueprint.map((part) => ({ ...part })),
    terrain,
    level.spawnX,
  );
  const collected = level.stars.map(() => false);
  const actions = RECOMMENDED_PRESSES[level.id] ?? [];
  const fired = new Set<number>();
  let rocketUntil = -Infinity;
  const dt = 1 / 60;

  for (let step = 0; step < 90 * 60; step++) {
    const time = step * dt;
    actions.forEach((action, index) => {
      if (fired.has(index) || time < action.at) return;
      fired.add(index);
      if (action.action === "rocket") rocketUntil = time + 1.35;
      if (action.action === "spring") releaseSprings(vehicle);
      if (action.action === "detacher") engageDetachers(vehicle);
      if (action.action === "tnt") triggerTnt(vehicle);
    });
    stepVehicle(vehicle, terrain, 1, time < rocketUntil, dt);

    const pig = seatWorld(vehicle);
    level.stars.forEach((spec, index) => {
      if (collected[index]) return;
      const y = spec.y ?? terrain.height(spec.x) + (spec.h ?? 1.4);
      if (
        Math.hypot(vehicle.x - spec.x, vehicle.y - y) < 1.2 ||
        Math.hypot(pig.x - spec.x, pig.y - y) < 1.15
      ) {
        collected[index] = true;
      }
    });

    if (vehicle.x > level.goalX - 0.7) {
      return { finished: true, time, collected, vehicle };
    }
    if (vehicle.y < terrain.minElevation - 12) {
      return { finished: false, time, collected, vehicle };
    }
  }
  return { finished: false, time: 90, collected, vehicle };
};

const blueprintErrors = (level: Level): string[] => {
  const errors: string[] = [];
  const counts = new Map<string, number>();
  for (const part of level.blueprint) {
    counts.set(part.kind, (counts.get(part.kind) ?? 0) + 1);
    if (part.col < 0 || part.col >= GRID_COLS || part.row < 0 || part.row >= GRID_ROWS) {
      errors.push(`${part.kind} outside the ${GRID_COLS}×${GRID_ROWS} bench`);
    }
    const issue = mountIssue(level.blueprint, part);
    if (issue) errors.push(`${part.kind} at ${part.col},${part.row}: ${issue}`);
  }
  for (const [kind, used] of counts) {
    const available = level.inventory[kind as keyof typeof level.inventory] ?? 0;
    if (available < used) errors.push(`${kind}: uses ${used}, inventory ${available}`);
  }
  if (!level.blueprint.some((part) => isStructureKind(part.kind))) {
    errors.push("no structural cell");
  }
  const chassis = level.blueprint.filter(
    (part) => !isWheelKind(part.kind) && part.kind !== "balloon" && part.kind !== "rope",
  );
  if (!isConnected(chassis)) errors.push("chassis is in pieces");
  const driven = level.blueprint.some(
    (part) => isWheelKind(part.kind) && wheelDriveRatio(part.kind) > 0,
  );
  if (!driven && !level.blueprint.some((part) => part.kind === "rocket")) {
    errors.push("vehicle cannot move");
  }
  return errors;
};

describe("campaign structure", () => {
  test("three zones hold at least 20 levels", () => {
    expect(ZONES.length).toBeGreaterThanOrEqual(3);
    expect(LEVELS.length).toBeGreaterThanOrEqual(20);
    for (const zone of ZONES) {
      expect(ZONE_LEVELS(zone.id).length).toBeGreaterThanOrEqual(6);
    }
  });

  test("every level has three stars: finish, crates, and a time or build limit", () => {
    for (const level of LEVELS) {
      expect(level.goals).toHaveLength(3);
      expect(level.goals[0].kind).toBe("finish");
      expect(level.goals[1].kind).toBe("crates");
      expect(["time", "mass", "parts"]).toContain(level.goals[2].kind);
      if (level.goals[2].kind !== "crates") {
        expect(level.goals[2].value ?? 0).toBeGreaterThan(0);
      }
      expect(level.tutorial.length).toBeGreaterThan(0);
      expect(level.stars).toHaveLength(3);
    }
  });

  test("ids are unique and each zone teaches its own mechanics", () => {
    const ids = new Set(LEVELS.map((level) => level.id));
    expect(ids.size).toBe(LEVELS.length);
    const focuses = ZONES.map(
      (zone) => new Set(ZONE_LEVELS(zone.id).map(({ level }) => level.focus)),
    );
    for (const zone of focuses) expect(zone.size).toBeGreaterThanOrEqual(4);
  });

  test("terrain, goals and star crates stay inside their course", () => {
    for (const level of LEVELS) {
      const xs = level.terrain.map(([x]) => x);
      xs.forEach((x, index) => {
        if (index > 0) expect(x).toBeGreaterThan(xs[index - 1]);
      });
      expect(level.spawnX).toBeGreaterThan(xs[0]);
      expect(level.goalX).toBeGreaterThan(level.spawnX);
      expect(level.goalX).toBeLessThan(xs[xs.length - 1]);
      const terrain = new Terrain(level.terrain);
      for (const star of level.stars) {
        expect(star.x).toBeGreaterThan(level.spawnX);
        expect(star.x).toBeLessThan(level.goalX);
        const y = star.y ?? terrain.height(star.x) + (star.h ?? 1.4);
        expect(Number.isFinite(y)).toBe(true);
        expect(y).toBeGreaterThan(terrain.height(star.x) - 1);
      }
    }
  });

  test("recommended blueprints are legal, stocked and connected", () => {
    for (const level of LEVELS) {
      expect({ id: level.id, errors: blueprintErrors(level) }).toEqual({
        id: level.id,
        errors: [],
      });
    }
  });

  test("at least five levels depend on pig power, stacking or a spring link", () => {
    const advanced = LEVELS.filter((level) => {
      const power = analyzeBuild(level.blueprint);
      const engines = level.blueprint.filter((part) => isEngineKind(part.kind)).length;
      const spring = level.blueprint.some((part) => part.kind === "spring");
      return power.sourceKind === "pig" || engines >= 2 || spring;
    });
    expect(advanced.length).toBeGreaterThanOrEqual(5);
    for (const zone of ZONES) {
      const inZone = advanced.filter((level) => level.zone === zone.id);
      expect(inZone.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("unlock progression", () => {
  test("levels open one at a time from a saved result", () => {
    const progress: Record<string, number> = {};
    expect(isLevelUnlocked(0, progress)).toBe(true);
    expect(isLevelUnlocked(1, progress)).toBe(false);
    progress[LEVELS[0].id] = 1;
    expect(isLevelUnlocked(1, progress)).toBe(true);
    expect(isLevelUnlocked(2, progress)).toBe(false);
    progress[LEVELS[0].id] = 0;
    expect(isLevelUnlocked(1, progress)).toBe(true);
  });

  test("clearing every level unlocks the next until the campaign ends", () => {
    const progress: Record<string, number> = {};
    for (let index = 0; index < LEVELS.length; index++) {
      expect(isLevelUnlocked(index, progress)).toBe(true);
      progress[LEVELS[index].id] = 3;
    }
    for (let index = 0; index < LEVELS.length; index++) {
      expect(isLevelUnlocked(index, progress)).toBe(true);
    }
  });
});

describe("recommended solutions", () => {
  test("every blueprint finishes the course and earns all three stars", () => {
    for (const level of LEVELS) {
      const result = simulate(level);
      const third = level.goals[2];
      const build = analyzeBuild(level.blueprint);
      const timeStar = third.kind !== "time" || result.time <= (third.value ?? 0);
      const massStar = third.kind !== "mass" || build.mass <= (third.value ?? 0);
      const partsStar = third.kind !== "parts" || level.blueprint.length <= (third.value ?? 0);
      expect({
        id: level.id,
        finished: result.finished,
        crates: result.collected.filter(Boolean).length,
        time: Number(result.time.toFixed(2)),
        timeStar,
        massStar,
        partsStar,
      }).toEqual({
        id: level.id,
        finished: true,
        crates: 3,
        time: Number(result.time.toFixed(2)),
        timeStar: true,
        massStar: true,
        partsStar: true,
      });
    }
  });
});
