import { normalizeGroup } from "./groups";
import { GRID_COLS, GRID_ROWS, LEVELS, type PlacedPart } from "./levels";
import { PART_ORDER, type PartKind } from "./parts";
import { normalizeProgram, type ProgramStep } from "./program";

const STORAGE_PROGRESS = "piggies-workshop/progress/v1";
const STORAGE_SOUND = "piggies-workshop/sound/v1";
const STORAGE_BUILDS = "piggies-workshop/builds/v1";
const STORAGE_PROGRAMS = "piggies-workshop/programs/v1";

export const loadProgress = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const result: Record<string, number> = {};
    for (const level of LEVELS) {
      const value = (parsed as Record<string, unknown>)[level.id];
      if (typeof value === "number" && Number.isFinite(value)) {
        result[level.id] = Math.min(3, Math.max(0, Math.floor(value)));
      }
    }
    return result;
  } catch {
    return {};
  }
};

export const loadSound = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_SOUND) !== "off";
  } catch {
    return true;
  }
};

const isPartKind = (value: unknown): value is PartKind =>
  typeof value === "string" && (PART_ORDER as readonly string[]).includes(value);

const sanitizeBuild = (value: unknown): PlacedPart[] => {
  if (!Array.isArray(value)) return [];
  const parts: PlacedPart[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (!isPartKind(raw.kind)) continue;
    const col = Number(raw.col);
    const row = Number(raw.row);
    if (!Number.isInteger(col) || !Number.isInteger(row)) continue;
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) continue;
    const part: PlacedPart = { kind: raw.kind, col, row };
    const rot = Number(raw.rot ?? 0);
    if (Number.isInteger(rot)) part.rot = ((rot % 4) + 4) % 4;
    const group = normalizeGroup(raw.group);
    if (group !== undefined) part.group = group;
    if (raw.kind === "rope") {
      const linkCol = Number(raw.linkCol);
      const linkRow = Number(raw.linkRow);
      if (!Number.isInteger(linkCol) || !Number.isInteger(linkRow)) continue;
      part.linkCol = ((linkCol % GRID_COLS) + GRID_COLS) % GRID_COLS;
      part.linkRow = ((linkRow % GRID_ROWS) + GRID_ROWS) % GRID_ROWS;
    }
    parts.push(part);
  }
  return parts;
};

function readLevels<T>(key: string, parse: (value: unknown) => T): Map<string, T> {
  const result = new Map<string, T>();
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const { id } of LEVELS) {
      if (Array.isArray(data?.[id])) result.set(id, parse(data[id]));
    }
  } catch {
    // Keep playing when storage is blocked or a save is corrupt.
  }
  return result;
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The in-memory session remains usable without persistent storage.
  }
}

export const loadBuilds = () => readLevels(STORAGE_BUILDS, sanitizeBuild);
export const loadPrograms = () => readLevels<ProgramStep[]>(STORAGE_PROGRAMS, value =>
  Array.isArray(value) && !value.length ? [] : normalizeProgram(value));
export const saveSound = (enabled: boolean) => write(STORAGE_SOUND, enabled ? "on" : "off");
export const saveProgress = (progress: Record<string, number>) => write(STORAGE_PROGRESS, JSON.stringify(progress));
export const persistBuilds = (builds: Map<string, PlacedPart[]>) =>
  write(STORAGE_BUILDS, JSON.stringify(Object.fromEntries(builds)));
export const persistPrograms = (programs: Map<string, ProgramStep[]>) =>
  write(STORAGE_PROGRAMS, JSON.stringify(Object.fromEntries(programs)));
