import { describe, expect, test } from "bun:test";
import {
  GROUP_COUNT,
  assignGroup,
  groupCounts,
  groupMembers,
  normalizeGroup,
  setGroupActive,
  toggleGroup,
} from "../src/groups";

describe("control groups", () => {
  test("groups accept only 1..6 and clear cleanly", () => {
    expect(normalizeGroup("3")).toBe(3);
    expect(normalizeGroup(0)).toBeUndefined();
    expect(normalizeGroup(7)).toBeUndefined();
    const part = { active: true };
    assignGroup(part, 4);
    expect(part.group).toBe(4);
    assignGroup(part, undefined);
    expect(part.group).toBeUndefined();
  });

  test("groups stay independent", () => {
    const parts = [
      { active: true, group: 1 },
      { active: true, group: 1 },
      { active: true, group: 2 },
      { active: false },
    ];
    expect(groupCounts(parts)).toEqual([2, 1, 0, 0, 0, 0]);
    expect(groupMembers(parts, 1).length).toBe(2);
    expect(toggleGroup(parts, 1)).toBe(2);
    expect(parts[0].active).toBe(false);
    expect(parts[1].active).toBe(false);
    expect(parts[2].active).toBe(true);
    expect(setGroupActive(parts, 2, false)).toBe(1);
    expect(parts[2].active).toBe(false);
    expect(GROUP_COUNT).toBe(6);
  });
});
