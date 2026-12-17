import { isConnected } from "./physics";
import { mountIssue, partsAt, placementIssue } from "./build-rules";
import type { StringKey } from "./i18n";
import { GRID_COLS, GRID_ROWS, type Level, type PlacedPart } from "./levels";
import {
  isEngineKind, isStructureKind, isTopMountedKind, isWheelKind, isPropulsorKind, isThrusterKind,
  wheelDriveRatio, type PartKind,
} from "./parts";
import type { ProgramStep } from "./program";

export type Cell = Pick<PlacedPart, "col" | "row">;
export interface BuildTools {
  selected: PartKind | null;
  placementRot: number;
  ropeAnchor: Cell | null;
  groupPaint: number | null;
  dropping?: boolean;
}

export type Edit =
  | { type: "reject"; issue: StringKey; kind?: PartKind }
  | { type: "anchor"; cell: Cell | null }
  | { type: "remove"; part: PlacedPart }
  | { type: "group"; part: PlacedPart; group: number }
  | { type: "add"; part: PlacedPart };

const same = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;
const reject = (issue: StringKey, kind?: PartKind): Edit => ({ type: "reject", issue, kind });

export function canRotate(kind: PartKind): boolean {
  return !isWheelKind(kind) && kind !== "balloon" && kind !== "rope";
}

/** Preview and input use the same layer order and mounting rules. */
export function planEdit(parts: PlacedPart[], tools: BuildTools, cell: Cell): Edit {
  const edit = planCellAction(parts, tools, cell);
  if (tools.dropping && edit.type === "remove") return reject("toast.cellOccupied");
  return edit;
}

function planCellAction(parts: PlacedPart[], tools: BuildTools, cell: Cell): Edit {
  const { selected: kind, placementRot, ropeAnchor, groupPaint } = tools;
  const { col, row } = cell;
  const layers = partsAt(parts, col, row);
  const frame = layers.find(p => isStructureKind(p.kind));
  const item = layers.find(p => p !== frame);
  const target = item ?? frame;

  if (groupPaint !== null) {
    return target ? { type: "group", part: target, group: groupPaint } : reject("group.assignHint");
  }
  if (!kind) return target ? { type: "remove", part: target } : reject("toast.pickFirst");
  if (kind === "rope") {
    if (!target) return reject("toast.ropeAnchor");
    if (!ropeAnchor) return { type: "anchor", cell };
    if (same(cell, ropeAnchor)) return { type: "anchor", cell: null };
    const part: PlacedPart = { kind, col: ropeAnchor.col, row: ropeAnchor.row, linkCol: col, linkRow: row, rot: 0 };
    const issue = mountIssue(parts, part);
    if (issue) return reject(issue);
    const rope = parts.find(p => p.kind === "rope" && (
      (same(p, ropeAnchor) && p.linkCol === col && p.linkRow === row) ||
      (same(p, cell) && p.linkCol === ropeAnchor.col && p.linkRow === ropeAnchor.row)
    ));
    return rope ? { type: "remove", part: rope } : { type: "add", part };
  }
  if (item && isEngineKind(kind) && !isEngineKind(item.kind)) return reject("toast.engineTakeBack");
  if (target && (isStructureKind(kind) || (item && isEngineKind(kind) === isEngineKind(item.kind)))) {
    return { type: "remove", part: target };
  }
  if (frame && !isEngineKind(kind)) {
    return reject(isTopMountedKind(kind) ? "toast.topNotInside" : "toast.notInside");
  }
  const rot = canRotate(kind) ? placementRot : 0;
  const issue = placementIssue(parts, kind, col, row, rot);
  if (issue) return reject(issue);
  const part = { kind, col, row, rot };
  if (isStructureKind(kind)) {
    // A new frame can block an exhaust or the side of an existing spring.
    const next = [...parts, part];
    for (const neighbour of parts) {
      if (Math.abs(neighbour.col - col) + Math.abs(neighbour.row - row) !== 1) continue;
      const blocked = mountIssue(next, neighbour);
      if (blocked) return reject(blocked, neighbour.kind);
    }
  }
  return { type: "add", part };
}

/** Only attachments need a support. Leave the grid clear for free frame placement. */
export function availableMounts(parts: PlacedPart[], tools: BuildTools): Cell[] {
  const cells: Cell[] = [];
  if (!tools.selected || isStructureKind(tools.selected) || tools.groupPaint !== null) return cells;
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const cell = { col, row };
      const edit = planEdit(parts, tools, cell);
      if (edit.type === "add" || (edit.type === "anchor" && edit.cell)) cells.push(cell);
    }
  }
  return cells;
}

function supportedParts(parts: PlacedPart[]): PlacedPart[] {
  const mounted = parts.filter(p => p.kind !== "rope" && !mountIssue(parts, p));
  return parts.filter(p => p.kind === "rope" ? !mountIssue(mounted, p) : mounted.includes(p));
}

export function applyEdit(parts: PlacedPart[], edit: Exclude<Edit, { type: "reject" | "anchor" }>): PlacedPart[] {
  switch (edit.type) {
    case "add": return [...parts, edit.part];
    case "remove": return supportedParts(parts.filter(p => p !== edit.part));
    case "group": return parts.map(p => p === edit.part
      ? { ...p, group: p.group === edit.group ? undefined : edit.group }
      : p);
  }
}

/** Preserve valid part order (including the pig's seat tie-break), repairing legacy mounts. */
export function restoreBuild(level: Level, saved: PlacedPart[]): PlacedPart[] {
  const left = { ...level.inventory };
  const frames = new Set<string>();
  const interior = new Set<string>();
  const exterior = new Set<string>();
  const key = (col: number, row: number) => col + "," + row;
  const stocked = saved.filter(p => {
    const count = left[p.kind] ?? 0;
    if (!count || p.col < 0 || p.col >= GRID_COLS || p.row < 0 || p.row >= GRID_ROWS) return false;
    if (isStructureKind(p.kind)) {
      const id = key(p.col, p.row);
      if (frames.has(id)) return false;
      frames.add(id);
    }
    left[p.kind] = count - 1;
    return true;
  });
  const restored: PlacedPart[] = [];
  for (const part of stocked) {
    const { col, kind } = part;
    let { row } = part;
    if (!isStructureKind(kind) && kind !== "rope") {
      const inside = isEngineKind(kind);
      if (inside && !frames.has(key(col, row))) row++;
      if (!inside && !isWheelKind(kind) && frames.has(key(col, row))) row--;
      if (row < 0 || row >= GRID_ROWS) continue;
      const occupied = inside ? interior : exterior;
      if (occupied.has(key(col, row))) continue;
      occupied.add(key(col, row));
    }
    restored.push({ ...part, row });
  }
  return supportedParts(restored);
}

export function launchIssue(parts: PlacedPart[]): { issue: StringKey; kind?: PartKind } | null {
  if (!parts.length) return { issue: "toast.empty" };
  if (!parts.some(part => isStructureKind(part.kind))) return { issue: "toast.noFrame" };
  const chassis = parts.filter(({ kind }) => !isWheelKind(kind) && kind !== "balloon" && kind !== "rope");
  if (!isConnected(chassis)) return { issue: "toast.framesConnected" };
  for (const part of parts) {
    const issue = mountIssue(parts, part);
    if (issue) return { issue, kind: part.kind };
  }
  const mobile = parts.some(({ kind }) => isThrusterKind(kind) || isPropulsorKind(kind) ||
    (isWheelKind(kind) && wheelDriveRatio(kind) > 0));
  return mobile ? null : { issue: "toast.immobile" };
}

export interface Design {
  parts: PlacedPart[];
  program: ProgramStep[];
}

/** Designs are immutable between edits. A new edit discards the redo branch. */
export class DesignHistory {
  private undoStack: Design[] = [];
  private redoStack: Design[] = [];

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  record(previous: Design) {
    this.undoStack.push(previous);
    if (this.undoStack.length > 80) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  move(current: Design, direction: "undo" | "redo"): Design | undefined {
    const undo = direction === "undo";
    const next = (undo ? this.undoStack : this.redoStack).pop();
    if (next) (undo ? this.redoStack : this.undoStack).push(current);
    return next;
  }
}
