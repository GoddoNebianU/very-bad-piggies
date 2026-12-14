import { describe, expect, test } from "bun:test";
import { mountIssue, placementIssue } from "../src/build-rules";
import type { PlacedPart } from "../src/levels";

const frame = (col: number, row: number): PlacedPart => ({ kind: "frame", col, row });

describe("directional mounting", () => {
  test("an engine only goes inside a frame and cannot face backwards", () => {
    const parts = [frame(2, 2)];
    expect(placementIssue(parts, "engine", 2, 2, 0)).toBeNull();
    expect(placementIssue(parts, "engine", 2, 2, 1)).toBeNull();
    expect(placementIssue(parts, "engine", 2, 2, 2)).toBe("toast.engineBackwards");
    expect(placementIssue(parts, "engine", 3, 2, 0)).toBe("toast.mustInside");
  });

  test("a spring mounts only by its two ends", () => {
    const below = [frame(3, 3)];
    expect(placementIssue(below, "spring", 3, 2, 0)).toBeNull();
    const above = [frame(3, 1)];
    expect(placementIssue(above, "spring", 3, 2, 0)).toBeNull();
    const sideways = [frame(2, 2)];
    expect(placementIssue(sideways, "spring", 3, 2, 0)).toBe("toast.springSideways");
    expect(placementIssue([], "spring", 3, 2, 0)).toBe("toast.springEnds");
  });

  test("a spring placed sideways is rejected again at validation time", () => {
    const parts: PlacedPart[] = [frame(2, 2), { kind: "spring", col: 3, row: 2, rot: 0 }];
    expect(mountIssue(parts, parts[1])).toBe("toast.springSideways");
  });

  test("a rocket cannot fire into a solid neighbour", () => {
    const parts = [frame(2, 2)];
    expect(placementIssue(parts, "rocket", 1, 2, 2)).toBe("toast.exhaustBlocked");
    expect(placementIssue(parts, "rocket", 1, 2, 0)).toBeNull();
  });

  test("wheels clip to an adjacent structure on any side", () => {
    const parts = [frame(2, 2)];
    expect(placementIssue(parts, "wheel", 2, 3, 0)).toBeNull();
    expect(placementIssue(parts, "wheelPowered", 3, 2, 0)).toBeNull();
    expect(placementIssue(parts, "wheelSmall", 1, 2, 0)).toBeNull();
    expect(placementIssue([], "wheel", 2, 3, 0)).toBe("toast.clipOutside");
  });

  test("top-mounted parts still require a structure directly below", () => {
    const parts = [frame(2, 2)];
    expect(placementIssue(parts, "balloon", 2, 1, 0)).toBeNull();
    expect(placementIssue(parts, "wing", 3, 1, 0)).toBe("toast.mountTop");
  });
});
