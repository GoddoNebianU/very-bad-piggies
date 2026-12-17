import { describe, expect, test } from "bun:test";
import { currentChapter } from "../src/campaign";
import { CHAPTERS, LEVELS, isLevelUnlocked, type PlacedPart } from "../src/levels";
import { applyEdit, availableMounts, DesignHistory, planEdit, restoreBuild, type BuildTools, type Design } from "../src/workshop";

const cell = { col: 2, row: 2 };
const frame: PlacedPart = { kind: "frame", ...cell };
const wheel: PlacedPart = { kind: "wheel", col: 2, row: 3 };
const tools: BuildTools = { selected: "engineSmall", placementRot: 0, ropeAnchor: null, groupPaint: null };

describe("workshop", () => {
  test("green targets follow the selected part, orientation and support", () => {
    expect(availableMounts([frame], tools)).toEqual([cell]);
    expect(availableMounts([frame], { ...tools, placementRot: 2 })).toEqual([]);
    expect(availableMounts([frame], { ...tools, groupPaint: 1 })).toEqual([]);
    const wheels = { ...tools, selected: "wheel" as const };
    expect(availableMounts([], wheels)).toEqual([]);
    expect(availableMounts([frame], wheels)).toEqual([
      { col: 2, row: 1 }, { col: 1, row: 2 }, { col: 3, row: 2 }, { col: 2, row: 3 },
    ]);
    expect(availableMounts([frame, wheel], wheels)).toHaveLength(3);
  });

  test("a drop cannot remove a part or a rope", () => {
    const drag = { ...tools, selected: "frame" as const, dropping: true };
    const occupied = { type: "reject", issue: "toast.cellOccupied" };
    expect(planEdit([frame], drag, cell)).toEqual(occupied);
    const rope: PlacedPart = { kind: "rope", ...cell, linkCol: wheel.col, linkRow: wheel.row };
    const ropeTools = { ...drag, selected: "rope" as const, ropeAnchor: cell };
    expect(planEdit([frame, wheel, rope], ropeTools, wheel)).toEqual(occupied);
    expect(availableMounts([frame, wheel, rope], ropeTools)).toEqual([]);
  });

  test("an engine preview targets the interior, then group painting targets that engine", () => {
    const add = planEdit([frame], tools, cell);
    if (add.type !== "add") throw Error(add.type);
    const parts = applyEdit([frame], add);
    expect(parts[1]).toMatchObject({ kind: "engineSmall", ...cell });
    const paint = planEdit(parts, { ...tools, groupPaint: 3 }, cell);
    if (paint.type !== "group") throw Error(paint.type);
    const painted = applyEdit(parts, paint);
    expect(painted.map(p => p.group)).toEqual([undefined, 3]);
    expect(parts[1].group).toBeUndefined();
    expect(planEdit(painted, tools, cell)).toEqual({ type: "remove", part: painted[1] });
    expect(planEdit([frame], { ...tools, placementRot: 2 }, cell)).toMatchObject({
      type: "reject", issue: "toast.engineBackwards",
    });
  });

  test("removing the last support returns wheels and ropes, preserving independent parts", () => {
    const other = { ...frame, col: 3 };
    const parts = [frame, wheel, other];
    const rope = planEdit(parts, { ...tools, selected: "rope", ropeAnchor: wheel }, other);
    if (rope.type !== "add") throw Error(rope.type);
    const combined = applyEdit(parts, rope);
    expect(combined.at(-1)?.kind).toBe("rope");
    expect(applyEdit(combined, { type: "remove", part: frame })).toEqual([other]);
    expect(applyEdit(combined, { type: "remove", part: rope.part })).toEqual(parts);
  });

  test("placing a frame behind a rocket rejects the edit before damaging the design", () => {
    const rocket: PlacedPart = { kind: "rocket", col: 2, row: 1 };
    expect(planEdit([frame, rocket], { ...tools, selected: "frame" }, { col: 1, row: 1 }))
      .toEqual({ type: "reject", issue: "toast.exhaustBlocked", kind: "rocket" });
  });

  test("history restores both program and parts and drops the redo branch after a new edit", () => {
    const history = new DesignHistory();
    const initial: Design = { parts: [frame], program: [{ action: "turn", duration: 1 }] };
    const empty: Design = { parts: [], program: [] };
    history.record(initial);
    expect(history.move(empty, "undo")).toEqual(initial);
    expect(history.move(initial, "redo")).toEqual(empty);
    history.move(empty, "undo");
    history.record(initial);
    expect(history.canRedo).toBe(false);
    expect(history.move(initial, "redo")).toBeUndefined();
  });

  test("restoring a save respects stock and removes unsupported parts", () => {
    const saved = [frame, frame, wheel, { ...wheel, row: 5 }, { ...frame, kind: "metal" as const }];
    expect(restoreBuild(LEVELS[0], saved)).toEqual([frame, wheel]);
  });
});

test("chapter navigation and next-level progression use one sequence, including old wins", () => {
  expect(LEVELS.map(level => level.id)).toEqual(CHAPTERS.flatMap(chapter => chapter.levelIds));
  const progress: Record<string, number> = {};
  for (const [index, chapter] of CHAPTERS.entries()) {
    expect(currentChapter(progress)).toBe(index);
    for (const id of chapter.levelIds) progress[id] = 2;
  }
  expect(currentChapter(progress)).toBe(CHAPTERS.length - 1);
  expect(isLevelUnlocked(22, { "umbrella-drop": 3 })).toBe(true);
});
