import type { Level } from "./levels";
import { FIXED_DT, seatWorld, stepVehicle, type Terrain, type Vehicle } from "./physics";

export interface WorldStar {
  x: number;
  y: number;
  collected: boolean;
}

export function createRun(level: Level, terrain: Terrain) {
  const stars: WorldStar[] = level.stars.map(spec => ({
    x: spec.x,
    y: spec.y ?? terrain.height(spec.x) + (spec.h ?? 1.4),
    collected: false,
  }));
  return {
    time: 0,
    stars,
    rocketOn: false,
    rocketUsed: false,
    rocketUntil: 0,
    hintShown: false,
    lowSpeedTime: 0,
    flipTime: 0,
  };
}

export type Run = ReturnType<typeof createRun>;

export function igniteRocket(run: Run, vehicle: Vehicle): boolean {
  if (run.rocketUsed || !vehicle.rockets.some(rocket => rocket.active)) return false;
  run.rocketUsed = true;
  run.rocketUntil = vehicle.simTime + 1.35;
  run.rocketOn = true;
  return true;
}

/** Keep input duration, pickups and finish checks on the simulation clock. */
export function advanceRun(
  run: Run, level: Level, terrain: Terrain, vehicle: Vehicle, drive: number, dt: number,
  onPickup: (star: WorldStar) => void,
): "running" | "won" | "lost" {
  const throttle = drive > 0 ? 1 : drive < 0 ? -0.58 : 0.62;
  run.time += dt;
  while (run.time - vehicle.simTime >= FIXED_DT - 1e-9) {
    run.rocketOn = vehicle.simTime < run.rocketUntil - 1e-9;
    stepVehicle(vehicle, terrain, throttle, run.rocketOn, FIXED_DT);
    const pig = seatWorld(vehicle);
    for (const star of run.stars) {
      if (star.collected) continue;
      if (Math.hypot(vehicle.x - star.x, vehicle.y - star.y) < 1.2 ||
          Math.hypot(pig.x - star.x, pig.y - star.y) < 1.15) {
        star.collected = true;
        onPickup(star);
      }
    }
    const slow = Math.hypot(vehicle.vx, vehicle.vy) < 0.35;
    const flipped = Math.cos(vehicle.angle) < -0.25 && vehicle.grounded;
    run.lowSpeedTime = slow ? run.lowSpeedTime + FIXED_DT : 0;
    run.flipTime = flipped ? run.flipTime + FIXED_DT : 0;
    const won = vehicle.x > level.goalX - 0.7;
    if (won || vehicle.y < terrain.minElevation - 12) {
      run.time = Math.round(vehicle.simTime / FIXED_DT) * FIXED_DT;
      run.rocketOn = false;
      return won ? "won" : "lost";
    }
  }
  return "running";
}

export function evaluateGoals(level: Level, run: Run | null, won: boolean, mass: number, count: number) {
  return level.goals.map(goal => {
    const limit = goal.value ?? 0;
    switch (goal.kind) {
      case "finish": return won;
      case "crates": return run?.stars.every(star => star.collected) ?? false;
      case "time": return won && (run?.time ?? Infinity) <= limit;
      case "mass": return mass <= limit;
      case "parts": return count <= limit;
    }
  });
}
