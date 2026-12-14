/**
 * RTS-style control groups. A part may belong to one of six groups; groups are
 * independent, so toggling one never moves another. The same helpers serve the
 * builder, the run controls and the tests.
 */

export const GROUP_COUNT = 6;

export interface GroupedPart {
  group?: number;
  active?: boolean;
}

export const normalizeGroup = (value: unknown): number | undefined => {
  const group = Number(value);
  if (!Number.isInteger(group) || group < 1 || group > GROUP_COUNT) return undefined;
  return group;
};

/** Assign or clear a part's group. Mutates and returns the part. */
export const assignGroup = <T extends GroupedPart>(
  part: T,
  group: number | undefined,
): T => {
  const normalized = normalizeGroup(group);
  if (normalized === undefined) delete part.group;
  else part.group = normalized;
  return part;
};

export const groupMembers = <T extends GroupedPart>(parts: T[], group: number): T[] => {
  const wanted = normalizeGroup(group);
  if (wanted === undefined) return [];
  return parts.filter((part) => part.group === wanted);
};

export const groupCounts = <T extends GroupedPart>(parts: T[]): number[] =>
  Array.from({ length: GROUP_COUNT }, (_, index) =>
    parts.reduce((count, part) => count + (part.group === index + 1 ? 1 : 0), 0),
  );

/**
 * Toggle every part in a group. Parts without an `active` field are ignored.
 * Returns how many parts changed.
 */
export const toggleGroup = <T extends GroupedPart>(parts: T[], group: number): number => {
  const members = groupMembers(parts, group);
  let changed = 0;
  for (const part of members) {
    if (typeof part.active !== "boolean") continue;
    part.active = !part.active;
    changed++;
  }
  return changed;
};

/** Set every part in a group to one state; returns the changed count. */
export const setGroupActive = <T extends GroupedPart>(
  parts: T[],
  group: number,
  active: boolean,
): number => {
  const members = groupMembers(parts, group);
  let changed = 0;
  for (const part of members) {
    if (typeof part.active !== "boolean") continue;
    if (part.active !== active) {
      part.active = active;
      changed++;
    }
  }
  return changed;
};

/** A stable CSS hue and label for a group number. */
export const GROUP_HUES = [8, 38, 92, 158, 208, 278] as const;

export const groupHue = (group: number): number =>
  GROUP_HUES[(Math.max(1, Math.min(GROUP_COUNT, group)) - 1) % GROUP_HUES.length];
