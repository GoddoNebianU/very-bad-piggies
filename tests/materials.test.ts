import { describe, expect, test } from "bun:test";
import { LEVELS, chapterOfLevel, worldOfLevel, type PlacedPart } from "../src/levels";
import {
  isDeviceKind,
  isEngineKind,
  isStructureKind,
  PARTS,
  PART_ORDER,
  type PartKind,
} from "../src/parts";
import {
  Terrain,
  assembleVehicle,
  isConnected,
  stepVehicle,
  triggerTnt,
} from "../src/physics";
import {
  BLAST_BREAK_BALLAST,
  BLAST_BREAK_GLASS,
  BLAST_BREAK_METAL,
  WELD_BREAK_BALLAST,
  WELD_BREAK_GLASS,
  WELD_BREAK_METAL,
  WELD_BREAK_WOOD,
} from "../src/devices";

const flat = () => new Terrain([[-40, 0], [400, 0]]);

const cell = (part: PlacedPart) => `${part.col},${part.row}`;

describe("structural materials", () => {
  test("frame, metal, ballast and glass are structure; devices stay devices", () => {
    for (const kind of ["frame", "metal", "ballast", "glass"] as const) {
      expect(isStructureKind(kind)).toBe(true);
      expect(isDeviceKind(kind)).toBe(false);
      expect(PARTS[kind].hx).toBe(0.29);
      expect(PARTS[kind].hy).toBe(0.29);
      expect(PART_ORDER).toContain(kind);
    }
    expect(isStructureKind("wheel")).toBe(false);
    expect(isDeviceKind("wheel")).toBe(false);
    expect(isDeviceKind("engine")).toBe(true);
    expect(isEngineKind("metal")).toBe(false);
  });

  test("mass, weld and blast parameters follow the migration table", () => {
    expect(PARTS.metal.mass).toBe(2.4);
    expect(PARTS.ballast.mass).toBe(4.6);
    expect(PARTS.glass.mass).toBe(0.55);

    expect(WELD_BREAK_METAL).toBeCloseTo(WELD_BREAK_WOOD * 3, 6);
    expect(WELD_BREAK_BALLAST).toBeCloseTo(WELD_BREAK_WOOD * 4, 6);
    expect(WELD_BREAK_GLASS).toBeCloseTo(WELD_BREAK_WOOD * 0.35, 6);
    expect(PARTS.metal.weldBreak).toBe(WELD_BREAK_METAL);
    expect(PARTS.ballast.weldBreak).toBe(WELD_BREAK_BALLAST);
    expect(PARTS.glass.weldBreak).toBe(WELD_BREAK_GLASS);

    expect(PARTS.metal.blastBreak).toBe(BLAST_BREAK_METAL);
    expect(PARTS.ballast.blastBreak).toBe(BLAST_BREAK_BALLAST);
    expect(PARTS.glass.blastBreak).toBe(BLAST_BREAK_GLASS);
    expect(PARTS.metal.blastBreak!).toBeGreaterThan(PARTS.frame.blastBreak!);
    expect(PARTS.glass.blastBreak!).toBeLessThan(PARTS.frame.blastBreak!);
  });

  test("a mixed structure row sums mass and takes the weaker weld per joint", () => {
    const parts: PlacedPart[] = [
      { kind: "metal", col: 2, row: 2 },
      { kind: "ballast", col: 3, row: 2 },
      { kind: "glass", col: 4, row: 2 },
      { kind: "frame", col: 5, row: 2 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4);

    expect(vehicle.totalMass).toBeCloseTo(2.4 + 4.6 + 0.55 + 0.9, 6);
    expect(vehicle.welds.length).toBe(3);
    expect(vehicle.welds[0].breakImpulse).toBeCloseTo(WELD_BREAK_METAL, 6);
    expect(vehicle.welds[1].breakImpulse).toBeCloseTo(WELD_BREAK_GLASS, 6);
    expect(vehicle.welds[2].breakImpulse).toBeCloseTo(WELD_BREAK_GLASS, 6);
    expect(vehicle.parts.every((part) => part.attached)).toBe(true);
  });

  test("the same blast cracks glass at 0.62 m but leaves metal standing", () => {
    const vehicle = assembleVehicle(
      [
        { kind: "glass", col: 2, row: 2 },
        { kind: "tnt", col: 3, row: 2 },
        { kind: "metal", col: 4, row: 2 },
      ],
      flat(),
      1.4,
    );
    triggerTnt(vehicle);
    for (let step = 0; step < 12; step++) stepVehicle(vehicle, flat(), 0, false, 1 / 60);

    const glass = vehicle.parts.find((part) => part.kind === "glass")!;
    const metal = vehicle.parts.find((part) => part.kind === "metal")!;
    expect(vehicle.tnts[0].destroyed).toBe(true);
    expect(glass.attached).toBe(false);
    expect(metal.attached).toBe(true);
  });

  test("wheel and rocket adjacency works against a metal cell", () => {
    const parts: PlacedPart[] = [
      { kind: "metal", col: 3, row: 2 },
      { kind: "wheel", col: 3, row: 3 },
      { kind: "rocket", col: 4, row: 2 },
    ];
    const vehicle = assembleVehicle(parts, flat(), 1.4);
    expect(vehicle.wheels.length).toBe(1);
    expect(vehicle.rockets.length).toBe(1);
    expect(vehicle.wheelJoints.length).toBe(1);
    const metal = vehicle.parts[0].body!;
    expect(vehicle.parts[1].attached).toBe(true);
    expect(vehicle.parts[2].attached).toBe(true);
    expect(metal.getPosition().y).toBeGreaterThan(0);
  });
});

describe("Sky Route", () => {
  const sky = LEVELS.find((level) => level.id === "sky-route")!;

  test("sits in the Inferno chapter with a mixed-material inventory", () => {
    expect(chapterOfLevel(sky).id).toBe("inferno");
    expect(worldOfLevel(sky).id).toBe("hell");
    expect(sky.goalX).toBeGreaterThan(sky.spawnX);
    expect(sky.terrain.length).toBeGreaterThan(2);
    expect(sky.stars.length).toBe(3);
    for (const kind of ["metal", "ballast", "glass"] as PartKind[]) {
      expect(sky.inventory[kind] ?? 0).toBeGreaterThan(0);
    }
  });

  test("the blueprint fits the inventory and is legal to build", () => {
    const counts = new Map<PartKind, number>();
    for (const part of sky.blueprint) {
      counts.set(part.kind, (counts.get(part.kind) ?? 0) + 1);
      expect(part.col).toBeGreaterThanOrEqual(0);
      expect(part.col).toBeLessThan(8);
      expect(part.row).toBeGreaterThanOrEqual(0);
      expect(part.row).toBeLessThan(6);
    }
    for (const [kind, count] of counts) {
      expect(sky.inventory[kind] ?? 0).toBeGreaterThanOrEqual(count);
    }

    const structures = sky.blueprint.filter((part) => isStructureKind(part.kind));
    expect(structures.length).toBeGreaterThan(1);
    expect(isConnected(structures)).toBe(true);
    for (const part of sky.blueprint) {
      if (part.kind === "wheel") {
        const touches = structures.some(
          (structure) =>
            Math.abs(structure.col - part.col) + Math.abs(structure.row - part.row) === 1,
        );
        expect(touches).toBe(true);
      }
      if (isEngineKind(part.kind)) {
        const hosts = sky.blueprint.filter((host) => cell(host) === cell(part));
        expect(hosts.some((host) => isStructureKind(host.kind))).toBe(true);
      }
    }
  });
});
