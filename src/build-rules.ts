/**
 * One source of truth for whether a part may sit in a cell at a given angle.
 * The builder hover, the click handler and the pre-run validator all use it.
 */

import type { StringKey } from "./i18n";
import type { PlacedPart } from "./levels";
import {
  isEngineKind,
  isStructureKind,
  isThrusterKind,
  isTopMountedKind,
  isWheelKind,
} from "./parts";

/** Grid directions in row space; row +1 is down on the bench. */
export const SPRING_ENDS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Rocket art and thrust are quarter turns from +x, unlike the spring. */
const ROCKET_THRUST_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, -1],
  [-1, 0],
  [0, 1],
];

const sameCell = (part: PlacedPart, col: number, row: number) =>
  part.col === col && part.row === row;

export const partsAt = (parts: PlacedPart[], col: number, row: number): PlacedPart[] =>
  parts.filter((part) => part.kind !== "rope" && sameCell(part, col, row));

const structureAt = (parts: PlacedPart[], col: number, row: number, self?: PlacedPart) =>
  parts.some(
    (part) => part !== self && isStructureKind(part.kind) && sameCell(part, col, row),
  );

const solidAt = (parts: PlacedPart[], col: number, row: number, self?: PlacedPart) =>
  parts.some(
    (part) =>
      part !== self &&
      (isStructureKind(part.kind) || isEngineKind(part.kind)) &&
      sameCell(part, col, row),
  );

const adjacentStructures = (parts: PlacedPart[], col: number, row: number, self?: PlacedPart) =>
  parts.filter(
    (part) =>
      part !== self &&
      isStructureKind(part.kind) &&
      Math.abs(part.col - col) + Math.abs(part.row - row) === 1,
  );

const structureBelow = (parts: PlacedPart[], col: number, row: number, self?: PlacedPart) =>
  structureAt(parts, col, row + 1, self);

const engineIssue = (
  parts: PlacedPart[],
  col: number,
  row: number,
  rot: number,
  self?: PlacedPart,
): StringKey | null => {
  if (!structureAt(parts, col, row, self)) return "toast.mustInside";
  if (rot === 2) return "toast.engineBackwards";
  const engines = parts.filter(
    (part) => part !== self && isEngineKind(part.kind) && sameCell(part, col, row),
  );
  if (engines.length) return "toast.oneEngine";
  return null;
};

const wheelIssue = (
  parts: PlacedPart[],
  col: number,
  row: number,
  self?: PlacedPart,
): StringKey | null => {
  if (structureAt(parts, col, row, self) || solidAt(parts, col, row, self)) return "toast.notInside";
  if (partsAt(parts, col, row).some((part) => part !== self)) return "toast.cellOccupied";
  if (!adjacentStructures(parts, col, row, self).length) return "toast.clipOutside";
  return null;
};

const springIssue = (
  parts: PlacedPart[],
  col: number,
  row: number,
  rot: number,
  self?: PlacedPart,
): StringKey | null => {
  if (partsAt(parts, col, row).some((part) => part !== self)) return "toast.cellOccupied";
  const [cupX, cupY] = SPRING_ENDS[rot] ?? SPRING_ENDS[0];
  const axisX = cupX;
  const axisY = cupY;
  const axial = parts.some(
    (part) =>
      part !== self &&
      isStructureKind(part.kind) &&
      ((part.col === col + axisX && part.row === row + axisY) ||
        (part.col === col - axisX && part.row === row - axisY)),
  );
  const sideways = parts.some((part) => {
    if (part === self || !isStructureKind(part.kind)) return false;
    const dc = part.col - col;
    const dr = part.row - row;
    return axisX === 0 ? Math.abs(dc) === 1 && dr === 0 : Math.abs(dr) === 1 && dc === 0;
  });
  if (sideways) return "toast.springSideways";
  if (!axial) return "toast.springEnds";
  return null;
};

const rocketIssue = (
  parts: PlacedPart[],
  col: number,
  row: number,
  rot: number,
  self?: PlacedPart,
): StringKey | null => {
  if (structureAt(parts, col, row, self) || solidAt(parts, col, row, self)) return "toast.notInside";
  if (partsAt(parts, col, row).some((part) => part !== self)) return "toast.cellOccupied";
  if (!adjacentStructures(parts, col, row, self).length) return "toast.clipOutside";
  const [thrustX, thrustY] = ROCKET_THRUST_DIRS[rot] ?? ROCKET_THRUST_DIRS[0];
  if (solidAt(parts, col - thrustX, row - thrustY, self)) return "toast.exhaustBlocked";
  return null;
};

const topIssue = (parts: PlacedPart[], col: number, row: number, self?: PlacedPart): StringKey | null => {
  if (structureAt(parts, col, row, self)) return "toast.topNotInside";
  if (partsAt(parts, col, row).some((part) => part !== self)) return "toast.cellOccupied";
  if (!structureBelow(parts, col, row, self)) return "toast.mountTop";
  return null;
};

const edgeIssue = (
  parts: PlacedPart[],
  col: number,
  row: number,
  self?: PlacedPart,
): StringKey | null => {
  if (structureAt(parts, col, row, self) || solidAt(parts, col, row, self)) return "toast.notInside";
  if (partsAt(parts, col, row).some((part) => part !== self)) return "toast.cellOccupied";
  if (!adjacentStructures(parts, col, row, self).length) return "toast.clipOutside";
  return null;
};

function mountIssueFor(
  parts: PlacedPart[],
  kind: PlacedPart["kind"],
  col: number,
  row: number,
  rot: number,
  self?: PlacedPart,
): StringKey | null {
  if (isStructureKind(kind)) return null;
  if (isEngineKind(kind)) return engineIssue(parts, col, row, rot, self);
  if (isWheelKind(kind)) return wheelIssue(parts, col, row, self);
  if (kind === "spring") return springIssue(parts, col, row, rot, self);
  if (isThrusterKind(kind)) return rocketIssue(parts, col, row, rot, self);
  if (isTopMountedKind(kind)) return topIssue(parts, col, row, self);
  return edgeIssue(parts, col, row, self);
}

/** Validity for a fresh placement in an empty cell. */
export const placementIssue = (
  parts: PlacedPart[],
  kind: PlacedPart["kind"],
  col: number,
  row: number,
  rot: number,
): StringKey | null => {
  const occupants = partsAt(parts, col, row);
  const sharesFrame = isEngineKind(kind) && occupants.every((part) => isStructureKind(part.kind));
  if (occupants.length && !sharesFrame) return "toast.cellOccupied";
  return mountIssueFor(parts, kind, col, row, rot);
};

/** Validity of a part already in the build, ignoring the part itself. */
export const mountIssue = (parts: PlacedPart[], part: PlacedPart): StringKey | null => {
  if (part.kind === "rope") {
    const { col, row, linkCol, linkRow } = part;
    if (linkCol === undefined || linkRow === undefined || (col === linkCol && row === linkRow) ||
        !partsAt(parts, col, row).length || !partsAt(parts, linkCol, linkRow).length) {
      return "toast.ropeAnchor";
    }
    return Math.abs(col - linkCol) + Math.abs(row - linkRow) > 4 ? "toast.ropeTooLong" : null;
  }
  return mountIssueFor(parts, part.kind, part.col, part.row, ((part.rot ?? 0) % 4 + 4) % 4, part);
};
