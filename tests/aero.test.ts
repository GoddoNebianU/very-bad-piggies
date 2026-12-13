import { describe, expect, test } from "bun:test";
import {
  AIR_DENSITY,
  BALLOON_ENVELOPE_MASS,
  BALLOON_HELIUM_MASS,
  GRAVITY,
  TAIL,
  WING,
  airfoilForces,
  balloonBuoyancy,
  balloonNetLift,
  liftCoefficient,
} from "../src/aero";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";
import type { PlacedPart } from "../src/levels";

const highTerrain = () => new Terrain([[-40, -300], [300, -300]]);

describe("balloons", () => {
  test("vertical acceleration matches (F_buoy - m g) / m within 5%", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "balloon", col: 2, row: 1 },
      { kind: "balloon", col: 3, row: 1 },
    ];
    const vehicle = assembleVehicle(parts, highTerrain(), 1.4);
    const envelopeMass = BALLOON_ENVELOPE_MASS + BALLOON_HELIUM_MASS;
    const total = vehicle.totalMass;
    const expected = (2 * balloonBuoyancy() - total * GRAVITY) / total;

    stepVehicle(vehicle, highTerrain(), 0, false, 1 / 60);

    const balloonVy = vehicle.balloons.reduce(
      (sum, part) => sum + (part.balloonBody?.getLinearVelocity().y ?? 0),
      0,
    );
    const systemVy =
      (vehicle.body.getMass() * vehicle.vy + envelopeMass * balloonVy) / total;
    const measured = systemVy / (1 / 60);

    expect(Math.abs(measured - expected) / expected).toBeLessThan(0.05);
    expect(vehicle.telemetry.netBuoyancy).toBeCloseTo(2 * balloonNetLift(), 6);
    expect(vehicle.telemetry.balloonCount).toBe(2);
  });

  test("a balloon off the centre of mass produces the expected pitch direction", () => {
    const make = (balloonCol: number) => {
      // Frames are per-cell bodies now, so the pair must be edge-connected.
      const parts: PlacedPart[] = [
        { kind: "frame", col: 3, row: 2 },
        { kind: "frame", col: 4, row: 2 },
        { kind: "balloon", col: balloonCol, row: 1 },
      ];
      const vehicle = assembleVehicle(parts, highTerrain(), 1.4);
      for (let step = 0; step < 20; step++) {
        stepVehicle(vehicle, highTerrain(), 0, false, 1 / 60);
      }
      return vehicle;
    };

    const right = make(4);
    const left = make(3);
    // r x F: a mount to the right of the centre with an upward force turns CCW.
    expect(right.angle).toBeGreaterThan(0.02);
    expect(right.body.getAngularVelocity()).toBeGreaterThan(0);
    expect(left.angle).toBeLessThan(-0.02);
    expect(left.body.getAngularVelocity()).toBeLessThan(0);
  });
});

describe("wing model", () => {
  test("10 m/s at 5 degrees matches the lift formula within 5%", () => {
    const speed = 10;
    const alpha = (5 * Math.PI) / 180;
    const surface = airfoilForces(
      speed * Math.cos(alpha),
      -speed * Math.sin(alpha),
      0,
      WING,
    );
    const expectedLift =
      0.5 * AIR_DENSITY * speed * speed * WING.area * (WING.cl0 + WING.clAlpha * alpha);
    expect(Math.abs(surface.aoa - alpha)).toBeLessThan(1e-9);
    expect(Math.abs(surface.lift - expectedLift) / expectedLift).toBeLessThan(0.05);
    expect(surface.forceY).toBeGreaterThan(0);
  });

  test("lift is perpendicular to the relative wind", () => {
    const speed = 11;
    const alpha = (6 * Math.PI) / 180;
    const vx = speed * Math.cos(alpha);
    const vy = -speed * Math.sin(alpha);
    const surface = airfoilForces(vx, vy, 0, WING);
    // Strip the drag (parallel to the wind) and measure the remaining angle.
    const windX = -vx / speed;
    const windY = -vy / speed;
    const parallel = surface.forceX * windX + surface.forceY * windY;
    const perpendicularX = surface.forceX - parallel * windX;
    const perpendicularY = surface.forceY - parallel * windY;
    const perpendicular = Math.hypot(perpendicularX, perpendicularY);
    expect(perpendicular).toBeCloseTo(surface.lift, 6);
    expect(Math.abs(parallel)).toBeCloseTo(surface.drag, 6);
  });

  test("30 degree stall is clearly below the linear extrapolation", () => {
    const alpha = (30 * Math.PI) / 180;
    const linear = WING.cl0 + WING.clAlpha * alpha;
    const stalled = liftCoefficient(alpha, WING);
    expect(stalled).toBeLessThan(linear * 0.5);
    expect(stalled).toBeLessThan(liftCoefficient(WING.alphaStall, WING));
  });

  test("tail trim is a real aerodynamic surface with its own coefficients", () => {
    const tail = airfoilForces(10, 0, 0, TAIL);
    expect(tail.lift).toBeLessThan(0);
    expect(tail.cl).toBeCloseTo(TAIL.cl0, 6);
  });
});
