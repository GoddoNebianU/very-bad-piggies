import { describe, expect, test } from "bun:test";
import type { PlacedPart } from "../src/levels";
import { analyzeBuild } from "../src/power";
import { Terrain, assembleVehicle, stepVehicle } from "../src/physics";

const flat = () => new Terrain([[-40, 0], [400, 0]]);

const run = (parts: PlacedPart[], seconds: number) => {
  const vehicle = assembleVehicle(parts, flat(), 1.4);
  for (let step = 0; step < Math.round(seconds * 60); step++) {
    stepVehicle(vehicle, flat(), 1, false, 1 / 60);
  }
  return vehicle;
};

const chassis = (wheels: "wheel" | "wheelPowered" = "wheel"): PlacedPart[] => [
  { kind: "frame", col: 2, row: 2 },
  { kind: "frame", col: 3, row: 2 },
  { kind: "frame", col: 4, row: 2 },
  { kind: wheels, col: 2, row: 3 },
  { kind: wheels, col: 4, row: 3 },
];

describe("power network", () => {
  test("wood frame carries engine torque to a wheel", () => {
    const power = analyzeBuild([...chassis(), { kind: "engine", col: 3, row: 2 }]);
    expect(power.sourceKind).toBe("engine");
    expect(power.drivenWheels).toBe(2);
    expect(power.hasDrive).toBe(true);
    expect(power.torque).toBeGreaterThan(0);
    expect(power.topSpeed).toBeCloseTo(13.2, 4);
  });

  test("glass insulates and leaves the engine without a driven wheel", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "glass", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 4, row: 3 },
    ];
    const power = analyzeBuild(parts);
    expect(power.sourceKind).toBe("engine");
    expect(power.drivenWheels).toBe(0);
    expect(power.engineWithoutDrive).toBe(true);
  });

  test("an air gap breaks the power path", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 4, row: 3 },
    ];
    const power = analyzeBuild(parts);
    expect(power.drivenWheels).toBe(0);
    expect(power.engineWithoutDrive).toBe(true);
  });

  test("a spring conducts along its axis with 15% loss", () => {
    const direct = analyzeBuild([
      { kind: "frame", col: 2, row: 4 },
      { kind: "engine", col: 2, row: 4 },
      { kind: "frame", col: 2, row: 3 },
      { kind: "wheel", col: 1, row: 3 },
    ]);
    const sprung = analyzeBuild([
      { kind: "frame", col: 2, row: 4 },
      { kind: "engine", col: 2, row: 4 },
      { kind: "spring", col: 2, row: 3, rot: 0 },
      { kind: "frame", col: 2, row: 2 },
      { kind: "wheel", col: 1, row: 2 },
    ]);
    expect(direct.drivenWheels).toBe(1);
    expect(sprung.drivenWheels).toBe(1);
    expect(sprung.pathEfficiency).toBeCloseTo(0.85, 5);
    expect(sprung.torque).toBeLessThan(direct.torque);
    const vehicle = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 4 },
        { kind: "engine", col: 2, row: 4 },
        { kind: "spring", col: 2, row: 3, rot: 0 },
        { kind: "frame", col: 2, row: 2 },
        { kind: "wheel", col: 1, row: 2 },
      ],
      flat(),
      1.4,
    );
    expect(vehicle.power.drivenWheels).toBe(1);
    expect(vehicle.power.pathEfficiency).toBeCloseTo(0.85, 5);
  });

  test("the pig pedals when no engine is aboard", () => {
    const power = analyzeBuild(chassis());
    expect(power.sourceKind).toBe("pig");
    expect(power.drivenWheels).toBe(2);
    expect(power.topSpeed).toBeCloseTo(3.3, 4);
    expect(run(chassis(), 2).vx).toBeGreaterThan(0.5);
  });

  test("a powered wheel uses more of the engine than a normal wheel", () => {
    const normal = analyzeBuild([...chassis("wheel"), { kind: "engine", col: 3, row: 2 }]);
    const powered = analyzeBuild([...chassis("wheelPowered"), { kind: "engine", col: 3, row: 2 }]);
    expect(powered.torque).toBeGreaterThan(normal.torque);
    expect(powered.torque / normal.torque).toBeCloseTo(1 / 0.55, 3);
  });

  test("small wheels are idlers and do not make the cart motor-driven", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "frame", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheelSmall", col: 2, row: 3 },
      { kind: "wheelSmall", col: 4, row: 3 },
      { kind: "engine", col: 3, row: 2 },
    ];
    const power = analyzeBuild(parts);
    expect(power.drivenWheels).toBe(0);
    expect(power.engineWithoutDrive).toBe(true);
  });
});

describe("measured engine differences", () => {
  const single = (kind: "engineSmall" | "engineBig"): PlacedPart[] => [
    ...chassis("wheelPowered"),
    { kind, col: 3, row: 2 },
  ];
  const stacked = (): PlacedPart[] => [
    ...chassis("wheelPowered"),
    { kind: "engineBig", col: 2, row: 2 },
    { kind: "engineBig", col: 3, row: 2 },
  ];

  test("one small, one big and two stacked big engines differ in acceleration", () => {
    const small = run(single("engineSmall"), 1);
    const big = run(single("engineBig"), 1);
    const two = run(stacked(), 1);
    expect(big.vx).toBeGreaterThan(small.vx * 1.5);
    expect(two.vx).toBeGreaterThan(big.vx * 1.02);
    expect(two.telemetry.driveTorque).toBeCloseTo(big.telemetry.driveTorque * 2, 4);
  });

  test("the big engine has the higher top speed and stacking keeps it", () => {
    const small = run(single("engineSmall"), 4);
    const big = run(single("engineBig"), 4);
    const two = run(stacked(), 4);
    expect(small.telemetry.topSpeed).toBeCloseTo(10.2, 4);
    expect(big.telemetry.topSpeed).toBeCloseTo(16.8, 4);
    expect(two.telemetry.topSpeed).toBeCloseTo(big.telemetry.topSpeed, 4);
    expect(big.vx).toBeGreaterThan(small.vx + 1);
  });

  test("a blocked engine removes pig power instead of silently pedalling", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "glass", col: 3, row: 2 },
      { kind: "frame", col: 4, row: 2 },
      { kind: "wheel", col: 4, row: 3 },
    ];
    const vehicle = run(parts, 2);
    expect(vehicle.telemetry.powerSource).toBe("engine");
    expect(vehicle.telemetry.drivenWheels).toBe(0);
    expect(vehicle.power.driveForce).toBe(0);
  });
});

describe("propellers", () => {
  test("an engine powers a top propeller and the propeller makes thrust", () => {
    const parts: PlacedPart[] = [
      { kind: "frame", col: 2, row: 2 },
      { kind: "engine", col: 2, row: 2 },
      { kind: "propeller", col: 2, row: 1 },
    ];
    const power = analyzeBuild(parts);
    expect(power.propellersDriven).toBe(1);
    expect(power.propThrust).toBeGreaterThan(0);
    const vehicle = assembleVehicle(parts, flat(), 1.4);
    for (let step = 0; step < 30; step++) stepVehicle(vehicle, flat(), 1, false, 1 / 60);
    expect(vehicle.telemetry.propThrust).toBeGreaterThan(0);
  });

  test("a rotor lifts and a bio propeller works without an engine", () => {
    const rotor = analyzeBuild([
      { kind: "frame", col: 2, row: 2 },
      { kind: "engineBig", col: 2, row: 2 },
      { kind: "rotor", col: 2, row: 1 },
    ]);
    expect(rotor.propellersDriven).toBe(1);
    expect(rotor.propThrust).toBeGreaterThan(0);
    const bio = assembleVehicle(
      [
        { kind: "frame", col: 2, row: 2 },
        { kind: "bioProp", col: 2, row: 1 },
      ],
      flat(),
      1.4,
    );
    for (let step = 0; step < 30; step++) stepVehicle(bio, flat(), 1, false, 1 / 60);
    expect(bio.telemetry.propThrust).toBeGreaterThan(0);
  });
});
