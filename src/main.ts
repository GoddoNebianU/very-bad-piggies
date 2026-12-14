import { GRAVITY, ROCKET_THRUST, balloonNetLift } from "./aero";
import { GameAudio } from "./audio";
import { mountIssue, placementIssue } from "./build-rules";
import { panCamera, resetCamera, rotateCamera, zoomCamera } from "./camera";
import {
  adjustDuration,
  cycleAction,
  normalizeProgram,
  type ProgramStep,
} from "./program";
import { groupCounts, groupHue, toggleGroup } from "./groups";
import { normalizeGroup } from "./groups";
import { applyStaticI18n, getLocale, setLocale, t, type Locale, type StringKey } from "./i18n";
import {
  AVAILABLE_PARTS,
  CHAPTERS,
  CHAPTER_LEVELS,
  FOCUS_KEYS,
  GRID_COLS,
  GRID_ROWS,
  LEVELS,
  chapterOfLevel,
  isLevelUnlocked,
  worldOfLevel,
  type Level,
  type PlacedPart,
  type StarGoal,
} from "./levels";
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  isDeviceKind,
  isEdgeMountedKind,
  isEngineKind,
  isPropulsorKind,
  isStructureKind,
  isThrusterKind,
  isTopMountedKind,
  isWheelKind,
  PARTS,
  PART_CATEGORY,
  PART_ICONS,
  PART_ORDER,
  ROT_LABELS,
  wheelDriveRatio,
  type PartCategory,
  type PartKind,
} from "./parts";
import { analyzeBuild } from "./power";
import {
  Terrain,
  assembleVehicle,
  cutRopes,
  engageDetachers,
  isConnected,
  releaseSprings,
  seatWorld,
  stepVehicle,
  triggerTnt,
  vehiclePoint,
  vehicleSceneEvents,
  type Vehicle,
} from "./physics";
import {
  cellAt,
  drawBuild,
  drawMenuScene,
  drawWorld,
  getBuildLayout,
  type Insets,
  type Particle,
  type WorldStar,
} from "./render";

type Mode = "menu" | "build" | "run";

interface RunState {
  time: number;
  stars: WorldStar[];
  particles: Particle[];
  rocketLeft: number;
  rocketOn: boolean;
  rocketUsed: boolean;
  status: "running" | "won" | "lost";
  loseReasonKey: StringKey | null;
  resultShown: boolean;
  dustCooldown: number;
  smokeCooldown: number;
  hintShown: boolean;
  lowSpeedTime: number;
  flipTime: number;
}

const STORAGE_PROGRESS = "piggies-workshop/progress/v1";
const STORAGE_SOUND = "piggies-workshop/sound/v1";
const STORAGE_BUILDS = "piggies-workshop/builds/v1";
const STORAGE_PROGRAMS = "piggies-workshop/programs/v1";

const byId = <T extends Element = HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as unknown as T;
};

const canvas = byId<HTMLCanvasElement>("stage");
const context = canvas.getContext("2d", { alpha: false });
if (!context) throw new Error("Canvas 2D is unavailable");
const ctx = context;

const topbar = document.querySelector<HTMLElement>(".topbar")!;
const menuScreen = byId<HTMLElement>("menuScreen");
const levelDeck = byId<HTMLElement>("levelDeck");
const soundBtn = byId<HTMLButtonElement>("soundBtn");
const soundLabel = byId<HTMLElement>("soundLabel");
const soundWave = byId<SVGPathElement>("soundWave");
const menuBtn = byId<HTMLButtonElement>("menuBtn");
const hud = byId<HTMLElement>("hud");
const hudNum = byId<HTMLElement>("hudNum");
const hudName = byId<HTMLElement>("hudName");
const hudWorld = byId<HTMLElement>("hudWorld");
const hudGoal = byId<HTMLElement>("hudGoal");
const hudStars = byId<HTMLElement>("hudStars");
const hudTimer = byId<HTMLElement>("hudTimer");
const progressEl = byId<HTMLElement>("progress");
const progressFill = byId<HTMLElement>("progressFill");
const progressPig = byId<HTMLElement>("progressPig");
const buildDock = byId<HTMLElement>("buildDock");
const inventory = byId<HTMLElement>("inventory");
const buildTip = byId<HTMLElement>("buildTip");
const buildStats = byId<HTMLElement>("buildStats");
const partTabs = byId<HTMLElement>("partTabs");
const rotateBtn = byId<HTMLButtonElement>("rotateBtn");
const rotateLabel = byId<HTMLElement>("rotateLabel");
const clearBtn = byId<HTMLButtonElement>("clearBtn");
const blueprintBtn = byId<HTMLButtonElement>("blueprintBtn");
const launchBtn = byId<HTMLButtonElement>("launchBtn");
const runDock = byId<HTMLElement>("runDock");
const rocketBtn = byId<HTMLButtonElement>("rocketBtn");
const tntBtn = byId<HTMLButtonElement>("tntBtn");
const detacherBtn = byId<HTMLButtonElement>("detacherBtn");
const springBtn = byId<HTMLButtonElement>("springBtn");
const ropeBtn = byId<HTMLButtonElement>("ropeBtn");
const partsBtn = byId<HTMLButtonElement>("partsBtn");
const aeroBtn = byId<HTMLButtonElement>("aeroBtn");
const partsPanel = byId<HTMLElement>("partsPanel");
const partsList = byId<HTMLElement>("partsList");
const closePartsBtn = byId<HTMLButtonElement>("closePartsBtn");
const restartBtn = byId<HTMLButtonElement>("restartBtn");
const workshopBtn = byId<HTMLButtonElement>("workshopBtn");
const runHint = byId<HTMLElement>("runHint");
const driveButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-drive]")];
const toastEl = byId<HTMLElement>("toast");
const liveStatus = byId<HTMLElement>("liveStatus");
const resultDialog = byId<HTMLDialogElement>("resultDialog");
const resultBody = byId<HTMLElement>("resultBody");
const coach = byId<HTMLDetailsElement>("coach");
const coachHint = byId<HTMLElement>("coachHint");
const coachList = byId<HTMLElement>("coachList");
const partSheet = byId<HTMLElement>("partSheet");
const buildGroups = byId<HTMLElement>("buildGroups");
const programPanel = byId<HTMLDetailsElement>("programPanel");
const programSteps = byId<HTMLElement>("programSteps");
const programSummary = byId<HTMLElement>("programSummary");
const programAdd = byId<HTMLButtonElement>("programAdd");
const programClear = byId<HTMLButtonElement>("programClear");
const runGroups = byId<HTMLElement>("runGroups");
const camZoomIn = byId<HTMLButtonElement>("camZoomIn");
const camZoomOut = byId<HTMLButtonElement>("camZoomOut");
const camRotL = byId<HTMLButtonElement>("camRotL");
const camRotR = byId<HTMLButtonElement>("camRotR");
const camReset = byId<HTMLButtonElement>("camReset");

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = motionQuery.matches;
motionQuery.addEventListener("change", (event) => {
  reducedMotion = event.matches;
});

const loadProgress = (): Record<string, number> => {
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

const loadSound = (): boolean => {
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

const loadBuilds = (): Map<string, PlacedPart[]> => {
  const map = new Map<string, PlacedPart[]>();
  try {
    const raw = localStorage.getItem(STORAGE_BUILDS);
    if (!raw) return map;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return map;
    for (const entry of LEVELS) {
      const saved = (parsed as Record<string, unknown>)[entry.id];
      if (saved !== undefined) map.set(entry.id, sanitizeBuild(saved));
    }
  } catch {
    return new Map();
  }
  return map;
};

const persistBuilds = () => {
  try {
    localStorage.setItem(STORAGE_BUILDS, JSON.stringify(Object.fromEntries(builds)));
  } catch {
    // storage can be unavailable in private modes; the build still lives for this session
  }
};

const loadPrograms = (): Map<string, ProgramStep[]> => {
  const map = new Map<string, ProgramStep[]>();
  try {
    const raw = localStorage.getItem(STORAGE_PROGRAMS);
    if (!raw) return map;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return map;
    for (const entry of LEVELS) {
      const saved = (parsed as Record<string, unknown>)[entry.id];
      if (saved === undefined) continue;
      map.set(entry.id, Array.isArray(saved) && saved.length === 0 ? [] : normalizeProgram(saved));
    }
  } catch {
    return new Map();
  }
  return map;
};

const persistPrograms = () => {
  try {
    localStorage.setItem(STORAGE_PROGRAMS, JSON.stringify(Object.fromEntries(programs)));
  } catch {
    // storage can be unavailable in private modes; the program still lives for this session
  }
};

let progress = loadProgress();
let soundEnabled = loadSound();
const audio = new GameAudio(soundEnabled);

let mode: Mode = "menu";
let levelIndex = 0;
let level: Level = LEVELS[0];
let terrain = new Terrain(level.terrain);
let parts: PlacedPart[] = [];
const builds = loadBuilds();
const programs = loadPrograms();
const programFor = (entry: Level): ProgramStep[] =>
  (programs.get(entry.id) ?? entry.program ?? []).map((step) => ({ ...step }));
let program: ProgramStep[] = programFor(LEVELS[0]);
let selected: PartKind | null = null;
let activeCategory: PartCategory = "structure";
let placementRot = 0;
let hover: { col: number; row: number } | null = null;
let ropeAnchor: { col: number; row: number } | null = null;
let groupPaint: number | null = null;
let vehicle: Vehicle | null = null;
let run: RunState | null = null;
let camera = { x: 3, y: 1, zoom: 1, rot: 0 };
let manualCameraUntil = 0;
let dragging: { x: number; y: number } | null = null;
let insets: Insets = { top: 150, bottom: 180, right: 0 };
let viewport = { w: window.innerWidth, h: window.innerHeight };
let buttonDrive = 0;
let keyDrive = 0;
let showAero = false;
let clock = 0;
let lastFrame = performance.now();
let toastTimer = 0;
let lastStarKey = "";

const remaining = (kind: PartKind) => {
  const used = parts.reduce((count, part) => count + (part.kind === kind ? 1 : 0), 0);
  return Math.max(0, (level.inventory[kind] ?? 0) - used);
};

const cellKey = (col: number, row: number) => `${col},${row}`;

const structureAt = (cell: { col: number; row: number }) =>
  parts.find(
    (part) => isStructureKind(part.kind) && part.col === cell.col && part.row === cell.row,
  );

const engineAt = (cell: { col: number; row: number }) =>
  parts.find((part) => isEngineKind(part.kind) && part.col === cell.col && part.row === cell.row);

const topAt = (cell: { col: number; row: number }) =>
  parts.find((part) => isTopMountedKind(part.kind) && part.col === cell.col && part.row === cell.row);

const wheelAt = (cell: { col: number; row: number }) =>
  parts.find((part) => isWheelKind(part.kind) && part.col === cell.col && part.row === cell.row);

const rocketAt = (cell: { col: number; row: number }) =>
  parts.find(
    (part) => isEdgeMountedKind(part.kind) && part.col === cell.col && part.row === cell.row,
  );

const edgeGearAt = (cell: { col: number; row: number }) =>
  parts.find(
    (part) =>
      (part.kind === "tnt" || part.kind === "spring" || part.kind === "detacher") &&
      part.col === cell.col &&
      part.row === cell.row,
  );

const ropeAt = (cell: { col: number; row: number }) =>
  parts.find(
    (part) =>
      part.kind === "rope" &&
      ((part.col === cell.col && part.row === cell.row) ||
        (part.linkCol === cell.col && part.linkRow === cell.row)),
  );

const adjacentStructure = (cell: { col: number; row: number }, structures = new Set(
  parts.filter((part) => isStructureKind(part.kind)).map((part) => cellKey(part.col, part.row)),
)) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
    structures.has(cellKey(cell.col + dx, cell.row + dy)),
  );

const normalizeBuild = (input: PlacedPart[]): PlacedPart[] => {
  const structures: PlacedPart[] = [];
  const structureCells = new Set<string>();
  const wheels: PlacedPart[] = [];
  const wheelCells = new Set<string>();
  const engines: PlacedPart[] = [];
  const engineCells = new Set<string>();
  const top: PlacedPart[] = [];
  const rockets: PlacedPart[] = [];
  const ropes: PlacedPart[] = [];
  const occupied = new Set<string>();

  for (const part of input) {
    if (isStructureKind(part.kind)) {
      const key = cellKey(part.col, part.row);
      if (structureCells.has(key)) continue;
      structureCells.add(key);
      structures.push({ ...part, rot: ((part.rot ?? 0) % 4 + 4) % 4 });
    } else if (isWheelKind(part.kind)) {
      const key = cellKey(part.col, part.row);
      if (wheelCells.has(key)) continue;
      wheelCells.add(key);
      wheels.push({ ...part, rot: 0 });
    } else if (isEngineKind(part.kind)) {
      engines.push({ ...part });
    } else if (isTopMountedKind(part.kind)) {
      top.push({ ...part });
    } else if (part.kind === "rope") {
      if (part.linkCol !== undefined && part.linkRow !== undefined) ropes.push({ ...part });
    } else {
      rockets.push({ ...part });
    }
  }

  const result: PlacedPart[] = [...structures];

  for (const engine of engines) {
    let col = engine.col;
    let row = engine.row;
    if (!structureCells.has(cellKey(col, row))) {
      if (structureCells.has(cellKey(col, row + 1))) row += 1;
      else continue;
    }
    const key = cellKey(col, row);
    if (engineCells.has(key)) continue;
    engineCells.add(key);
    result.push({ ...engine, col, row, rot: ((engine.rot ?? 0) % 4 + 4) % 4 });
  }

  for (const part of top) {
    let col = part.col;
    let row = part.row;
    if (!structureCells.has(cellKey(col, row + 1))) {
      if (structureCells.has(cellKey(col, row))) {
        const above = cellKey(col, row - 1);
        if (structureCells.has(above) || occupied.has(above) || engineCells.has(above)) continue;
        row -= 1;
      } else {
        continue;
      }
    }
    const key = cellKey(col, row);
    if (structureCells.has(key) || occupied.has(key) || engineCells.has(key)) continue;
    occupied.add(key);
    result.push({ ...part, col, row, rot: ((part.rot ?? 0) % 4 + 4) % 4 });
  }

  for (const part of rockets) {
    let col = part.col;
    let row = part.row;
    if (structureCells.has(cellKey(col, row))) {
      const above = cellKey(col, row - 1);
      if (structureCells.has(above) || occupied.has(above) || engineCells.has(above)) continue;
      row -= 1;
    }
    const key = cellKey(col, row);
    if (structureCells.has(key) || occupied.has(key) || engineCells.has(key)) continue;
    if (!adjacentStructure({ col, row }, structureCells)) continue;
    occupied.add(key);
    result.push({ ...part, col, row, rot: ((part.rot ?? 0) % 4 + 4) % 4 });
  }

  for (const wheel of wheels) {
    const key = cellKey(wheel.col, wheel.row);
    if (structureCells.has(key) || occupied.has(key) || engineCells.has(key)) continue;
    if (!adjacentStructure(wheel, structureCells)) continue;
    occupied.add(key);
    result.push(wheel);
  }

  const mounted = result.filter((part) => part.kind === "rope" || mountIssue(result, part) === null);
  const occupiedCells = new Set(mounted.map((part) => cellKey(part.col, part.row)));
  for (const rope of ropes) {
    const start = cellKey(rope.col, rope.row);
    const end = cellKey(rope.linkCol!, rope.linkRow!);
    if (start === end) continue;
    if (!occupiedCells.has(start) || !occupiedCells.has(end)) continue;
    mounted.push(rope);
  }

  return mounted;
};

const partsInCategory = (category: PartCategory) =>
  AVAILABLE_PARTS(level).filter((kind) => PART_CATEGORY[kind] === category);

const categoriesForLevel = () =>
  CATEGORY_ORDER.filter((category) => partsInCategory(category).length > 0);

const firstAvailableInCategory = (category: PartCategory) =>
  partsInCategory(category).find((kind) => remaining(kind) > 0) ?? null;

const ensureCategory = () => {
  const categories = categoriesForLevel();
  if (!categories.includes(activeCategory)) activeCategory = categories[0] ?? "structure";
};

const isUnlocked = (index: number) => isLevelUnlocked(index, progress);

const currentLevel = (): number => {
  for (let index = 0; index < LEVELS.length; index++) {
    if (isUnlocked(index) && !Object.prototype.hasOwnProperty.call(progress, LEVELS[index].id)) {
      return index;
    }
  }
  return -1;
};

const saveProgress = () => {
  try {
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progress));
  } catch {
    // storage can be unavailable in private modes; the game still runs for this session
  }
};

const announce = (message: string) => {
  liveStatus.textContent = "";
  window.setTimeout(() => {
    liveStatus.textContent = message;
  }, 30);
};

const toast = (message: string) => {
  toastEl.textContent = message;
  toastEl.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, 3600);
};

const starSvg = (filled: boolean) =>
  `<svg class="star ${filled ? "is-filled" : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 17.57l-5.9 3.11 1.13-6.58L2.45 9.44l6.6-.96z" fill="currentColor"/></svg>`;

const formatTime = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(total / 60)).padStart(2, "0");
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}:${secs}`;
};

const partName = (kind: PartKind) => t(PARTS[kind].nameKey);

const languageMarkup = (extraClass = "") => `<div class="lang-switch ${extraClass}" role="group" aria-label="${t("lang.aria")}">
  <button class="lang-btn" type="button" data-lang="en" aria-pressed="${getLocale() === "en"}">EN</button>
  <button class="lang-btn" type="button" data-lang="zh" aria-pressed="${getLocale() === "zh"}">中文</button>
</div>`;

const syncLanguage = () => {
  document.querySelectorAll<HTMLButtonElement>(".lang-btn").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === getLocale()));
  });
};

const updateSoundButton = () => {
  soundLabel.textContent = soundEnabled ? t("sound.on") : t("sound.off");
  soundBtn.setAttribute("aria-pressed", String(soundEnabled));
  soundBtn.setAttribute("aria-label", soundEnabled ? t("sound.mute") : t("sound.unmute"));
  soundWave.style.display = soundEnabled ? "" : "none";
};

const goalLabel = (goal: StarGoal): string => {
  switch (goal.kind) {
    case "finish":
      return t("goal.finish");
    case "crates":
      return t("goal.crates");
    case "time":
      return t("goal.time", { time: formatTime(goal.value ?? 0) });
    case "mass":
      return t("goal.mass", { mass: goal.value ?? 0 });
    default:
      return t("goal.parts", { count: goal.value ?? 0 });
  }
};

const goalAria = () => t("goal.aria", { goals: level.goals.map(goalLabel).join(", ") });

const goalSummary = () => {
  const third = level.goals[2];
  const lines = [t("goal.shortFinish"), t("goal.shortCrates")];
  if (third.kind === "time") {
    lines.push(t("goal.shortTime", { time: formatTime(third.value ?? 0) }));
  } else if (third.kind === "mass") {
    lines.push(t("goal.shortMass", { mass: third.value ?? 0 }));
  } else {
    lines.push(t("goal.shortParts", { count: third.value ?? 0 }));
  }
  return lines.join(" · ");
};

let buildGoalParts: PlacedPart[] | null = null;
let buildGoalResult: boolean[] = [];
const buildGoalResults = (): boolean[] => {
  if (buildGoalParts !== parts) {
    const power = analyzeBuild(parts);
    buildGoalResult = level.goals.map((goal) => {
      if (goal.kind === "mass") return power.mass <= (goal.value ?? 0);
      if (goal.kind === "parts") return parts.length <= (goal.value ?? 0);
      return false;
    });
    buildGoalParts = parts;
  }
  return buildGoalResult;
};

const goalsMet = (win: boolean): boolean[] => {
  const build = buildGoalResults();
  return level.goals.map((goal, index) => {
    if (goal.kind === "finish") return win;
    if (goal.kind === "crates") return run?.stars.every((star) => star.collected) ?? false;
    if (goal.kind === "time") return win && (run?.time ?? Infinity) <= (goal.value ?? 0);
    return build[index];
  });
};

const renderGoalStars = (met: boolean[], label: string) => {
  const key = `${met.map((value) => (value ? "1" : "0")).join("")}|${label}`;
  if (key === lastStarKey) return;
  lastStarKey = key;
  hudStars.innerHTML = met.map((value) => starSvg(value)).join("");
  hudStars.setAttribute("aria-label", label);
};

const renderLevelDeck = () => {
  const active = currentLevel();
  const allComplete = LEVELS.every((entry) => Object.prototype.hasOwnProperty.call(progress, entry.id));
  const totalMax = LEVELS.length * 3;
  const totalGot = LEVELS.reduce((sum, entry) => sum + (progress[entry.id] ?? 0), 0);
  const deckNote = document.getElementById("deckNote");
  if (deckNote) {
    deckNote.textContent = allComplete
      ? t("menu.deckNoteComplete")
      : `${t("menu.deckNote")} · ${t("menu.campaignStars", { got: totalGot, max: totalMax })}`;
  }
  levelDeck.innerHTML = CHAPTERS.map((chapter, chapterIndex) => {
    const entries = CHAPTER_LEVELS(chapter.id);
    const zoneGot = entries.reduce((sum, { level: entry }) => sum + (progress[entry.id] ?? 0), 0);
    const cards = entries
      .map(({ level: entry, index }) => {
        const unlocked = isUnlocked(index);
        const completed = Object.prototype.hasOwnProperty.call(progress, entry.id);
        const stars = progress[entry.id] ?? 0;
        const isCurrent = index === active;
        const name = t(entry.nameKey);
        const blurb = t(entry.blurbKey);
        const action = !unlocked
          ? t("level.actionLocked")
          : completed
            ? t("level.actionDone")
            : isCurrent
              ? t("level.actionCurrent")
              : t("level.actionOpen");
        const status = unlocked
          ? t("level.bestStatus", { stars, action })
          : t("level.lockedStatus");
        const cardClass = `level-card${isCurrent ? " is-current" : ""}`;
        return `<button class="${cardClass}" type="button" data-level="${index}" ${unlocked ? "" : "disabled"} aria-label="${t("level.cardAria", { n: index + 1, name, blurb, status })}">
          <span class="level-num">${String(index + 1).padStart(2, "0")}</span>
          <span class="level-main">
            <span class="level-top">
              <span class="level-name">${name}</span>
              <span class="level-tags">
                <span class="level-focus">${t(FOCUS_KEYS[entry.focus])}</span>
                <span class="level-go">${action}</span>
              </span>
            </span>
            <span class="level-desc">${blurb}</span>
            <span class="star-row" aria-hidden="true">${[0, 1, 2].map((star) => starSvg(star < stars)).join("")}</span>
          </span>
        </button>`;
      })
      .join("");
    return `<section class="zone-block zone-${chapter.id}" aria-label="${t("chapter.aria", { name: t(chapter.nameKey), blurb: t(chapter.blurbKey) })}">
      <div class="zone-head">
        <div class="zone-copy">
          <span class="zone-index">${t("chapter.index", { n: chapterIndex + 1 })}</span>
          <h3 class="zone-name">${t(chapter.nameKey)}</h3>
          <p class="zone-blurb">${t(chapter.blurbKey)}</p>
          <span class="zone-badge">${t(chapter.badgeKey)}</span>
        </div>
        <span class="zone-stars">${t("chapter.stars", { got: zoneGot, max: entries.length * 3 })}</span>
      </div>
      <div class="zone-track">${cards}</div>
    </section>`;
  }).join("");
};

const runGoalLine = (): string => {
  if (!run) return level.goals.map(goalLabel).join(" · ");
  const collected = run.stars.filter((star) => star.collected).length;
  const third = level.goals.find((goal) => goal.kind !== "finish" && goal.kind !== "crates");
  const fuel =
    vehicle && (vehicle.telemetry.fuelLiquidCapacity > 0 || vehicle.telemetry.fuelSolidCapacity > 0)
      ? ` · ${t("hud.fuel", {
          liquid: vehicle.telemetry.fuelLiquid.toFixed(1),
          solid: vehicle.telemetry.fuelSolid.toFixed(1),
        })}`
      : "";
  if (!third) return `${t("hud.starsCollected", { got: collected })}${fuel}`;
  if (third.kind === "time") {
    return `${t("hud.runGoals", {
      got: collected,
      time: formatTime(run.time),
      par: formatTime(third.value ?? 0),
    })}${fuel}`;
  }
  return `${t("hud.runGoalsBuild", { got: collected, goal: goalLabel(third) })}${fuel}`;
};

const updateHudBase = () => {
  hudNum.textContent = String(levelIndex + 1).padStart(2, "0");
  hudName.textContent = t(level.nameKey);
  const chapter = chapterOfLevel(level);
  hudWorld.textContent = t(chapter.nameKey);
  hudName.title = `${t(worldOfLevel(level).labelKey)} · ${t(chapter.nameKey)}`;
  const best = progress[level.id] ?? 0;
  hudTimer.hidden = mode !== "run";
  if (mode === "run" && run) {
    hudGoal.textContent = runGoalLine();
    hudGoal.title = level.goals.map(goalLabel).join(" · ");
    renderGoalStars(goalsMet(run.status === "won"), goalAria());
  } else {
    hudGoal.textContent = goalSummary();
    hudGoal.title = level.goals.map(goalLabel).join(" · ");
    renderGoalStars([0, 1, 2].map((index) => index < best), t("hud.bestStars", { best }));
    hudTimer.hidden = true;
    hudTimer.textContent = "--:--";
    hudTimer.setAttribute("aria-label", t("hud.timerAria"));
  }
};

const componentEntries = () => {
  if (!vehicle) return [] as Array<{ part: Vehicle["parts"][number]; index: number; label: string }>;
  const counts = new Map<PartKind, number>();
  const entries: Array<{ part: Vehicle["parts"][number]; index: number; label: string }> = [];
  vehicle.parts.forEach((part, index) => {
    if (!isDeviceKind(part.kind)) return;
    if (
      part.kind === "tnt" ||
      part.kind === "spring" ||
      part.kind === "detacher" ||
      part.kind === "rope"
    ) {
      return;
    }
    const next = (counts.get(part.kind) ?? 0) + 1;
    counts.set(part.kind, next);
    entries.push({ part, index, label: `${partName(part.kind)} ${next}` });
  });
  return entries;
};

const renderPartsPanel = () => {
  if (!run || !vehicle) {
    partsPanel.hidden = true;
    partsBtn.hidden = true;
    return;
  }
  const entries = componentEntries();
  partsBtn.hidden = entries.length === 0;
  if (entries.length === 0) {
    partsPanel.hidden = true;
    return;
  }
  partsList.innerHTML = entries
    .map(
      ({ part, index, label }) => {
        const state = t(part.active ? "state.on" : "state.off");
        return `<button class="part-switch${part.active ? " is-on" : ""}" type="button" data-part-index="${index}" aria-pressed="${part.active}" aria-label="${t("part.switchAria", { name: label, state })}">
        <span class="switch-dot" aria-hidden="true"></span>
        <span class="switch-name">${label}</span>
        <span class="switch-state" aria-hidden="true">${state}</span>
      </button>`;
      },
    )
    .join("");
  partsBtn.setAttribute("aria-label", t("partsButtonAria", { count: entries.length }));
};

const setPartsPanel = (open: boolean) => {
  if (!open || !run || !vehicle) {
    partsPanel.hidden = true;
    partsBtn.setAttribute("aria-expanded", "false");
    return;
  }
  renderPartsPanel();
  partsPanel.hidden = false;
  partsBtn.setAttribute("aria-expanded", "true");
  partsList.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
};

const toggleComponent = (index: number) => {
  const part = vehicle?.parts[index];
  if (!part || !isDeviceKind(part.kind)) return;
  part.active = !part.active;
  audio.click();
  renderPartsPanel();
  syncRunControls();
  announce(t("part.toggled", { name: partName(part.kind), state: t(part.active ? "state.on" : "state.off") }));
};

const syncRunControls = () => {
  const activeRockets = vehicle?.rockets.filter((rocket) => rocket.active).length ?? 0;
  const active = run?.status === "running";
  rocketBtn.hidden = activeRockets === 0;
  if (activeRockets > 0) {
    rocketBtn.disabled = !run || run.rocketUsed || !active;
    rocketBtn.innerHTML = run?.rocketUsed
      ? t("run.lit")
      : `${t("run.rocket")} <span class="rocket-count" id="rocketCount">${activeRockets}</span>`;
  }
  const tnts = vehicle?.tnts.filter((part) => !part.destroyed && part.attached).length ?? 0;
  const detachers =
    vehicle?.detachers.filter((part) => !part.destroyed && part.attached).length ?? 0;
  const springs = vehicle?.springs.filter((spring) => !spring.released && spring.cooldown <= 0)
    .length ?? 0;
  const ropes = vehicle?.ropes.length ?? 0;
  tntBtn.hidden = tnts === 0;
  detacherBtn.hidden = detachers === 0;
  springBtn.hidden = springs === 0;
  ropeBtn.hidden = ropes === 0;
  tntBtn.disabled = !active;
  detacherBtn.disabled = !active;
  springBtn.disabled = !active;
  ropeBtn.disabled = !active;
  for (const button of driveButtons) button.disabled = !active;
  const hasDevice = tnts > 0 || detachers > 0 || springs > 0 || ropes > 0;
  runHint.textContent = activeRockets > 0
    ? t("run.hintRocket")
    : hasDevice
      ? t("run.hintDevices")
      : t("run.hintNoRocket");
  restartBtn.disabled = !run;
  workshopBtn.disabled = !run;
  renderPartsPanel();
  renderGroups();
};

const updateRotateButton = () => {
  const label = ROT_LABELS[placementRot] ?? "0°";
  rotateLabel.textContent = label;
  rotateBtn.disabled = !selected;
  if (!selected) {
    rotateBtn.setAttribute("aria-label", t("rotate.pick"));
    rotateBtn.title = t("rotate.pickShort");
    return;
  }
  if (isWheelKind(selected) || selected === "balloon") {
    rotateBtn.setAttribute("aria-label", t("part.noDirection", { name: partName(selected) }));
    rotateBtn.title = t("part.noDirection", { name: partName(selected) });
    return;
  }
  rotateBtn.setAttribute("aria-label", t("part.rotateAriaLong", { name: partName(selected), deg: label }));
  rotateBtn.title = t("part.rotateTitle", { name: partName(selected) });
};

const renderPartTabs = () => {
  const categories = categoriesForLevel();
  partTabs.innerHTML = categories
    .map((category) => {
      const count = partsInCategory(category).reduce((sum, kind) => sum + remaining(kind), 0);
      const label = t(CATEGORY_LABEL[category]);
      return `<button class="part-tab" type="button" data-category="${category}" aria-pressed="${activeCategory === category}" aria-label="${t("part.tabAria", { label, count })}">
        ${label}
        <span class="part-tab-count" aria-hidden="true">${count}</span>
      </button>`;
    })
    .join("");
};

const partInfoChips = (kind: PartKind): string[] => {
  const def = PARTS[kind];
  const chips: string[] = [t("partInfo.mass", { mass: def.mass.toFixed(2) })];
  if (isStructureKind(kind)) {
    chips.push(kind === "glass" ? t("partInfo.insulates") : t("partInfo.conducts"));
    if (def.weldBreak) chips.push(t("partInfo.weld", { weld: def.weldBreak }));
  }
  if (isWheelKind(kind)) {
    const ratio = wheelDriveRatio(kind);
    chips.push(ratio > 0 ? t("partInfo.drive", { percent: Math.round(ratio * 100) }) : t("partInfo.idler"));
    chips.push(t("partInfo.radius", { radius: (def.radius ?? 0).toFixed(2) }));
    chips.push(t("partInfo.roll", { roll: (def.rollingResistance ?? 0).toFixed(3) }));
  }
  if (isEngineKind(kind)) {
    if (def.torque) chips.push(t("partInfo.torque", { torque: def.torque }));
    if (def.power) chips.push(t("partInfo.power", { power: def.power }));
    if (def.freeSpeed) chips.push(t("partInfo.gear", { speed: (def.freeSpeed * 0.3).toFixed(1) }));
  }
  if (kind === "rocket") chips.push(t("partInfo.thrust", { thrust: ROCKET_THRUST }));
  if (kind === "tankLiquid") chips.push(t("partInfo.liquid", { fuel: 3.2 }));
  if (kind === "jet" || kind === "booster" || kind === "missile") {
    chips.push(t("partInfo.thrust", { thrust: def.thrust ?? 0 }));
    if (def.burnRate) chips.push(t("partInfo.burn", { rate: def.burnRate }));
  }
  if (kind === "propeller" || kind === "rotor") {
    chips.push(t("partInfo.propPower", { power: def.propRatedPower ?? 0 }));
    chips.push(t("partInfo.thrust", { thrust: def.propThrust ?? def.rotorThrust ?? 0 }));
  }
  if (kind === "bioProp") chips.push(t("partInfo.thrust", { thrust: def.freeThrust ?? 0 }));
  if (kind === "balloon") {
    chips.push(t("partInfo.lift", { lift: (balloonNetLift() / GRAVITY).toFixed(1) }));
  }
  return chips;
};

const renderPartInfo = () => {
  partSheet.setAttribute("aria-label", t("partInfo.aria"));
  partSheet.hidden = !selected;
  if (!selected) {
    partSheet.innerHTML = "";
    return;
  }
  partSheet.innerHTML = [
    `<span class="part-sheet-name">${partName(selected)}</span>`,
    ...partInfoChips(selected).map(
      (chip) => `<span class="stat-chip"><strong>${chip}</strong></span>`,
    ),
  ].join("");
};

const renderCoach = () => {
  coachHint.textContent = t(level.hintKey);
  coachList.innerHTML = level.tutorial.map((key) => `<li>${t(key)}</li>`).join("");
};

const programActionLabel = (step: ProgramStep): string =>
  t(`program.${step.action}` as StringKey);

const programStepLabel = (step: ProgramStep): string => {
  if (step.action === "stage" || step.action === "detonate") {
    return `${programActionLabel(step)} ${step.target ? t("program.group", { value: step.target }) : ""}`.trim();
  }
  const seconds = t("program.seconds", { value: step.duration.toFixed(1) });
  return `${programActionLabel(step)} ${seconds}`;
};

const saveProgram = () => {
  programs.set(level.id, program.map((step) => ({ ...step })));
  persistPrograms();
};

const renderProgram = () => {
  programSummary.textContent = `${program.length}`;
  programSteps.innerHTML = program
    .map(
      (step, index) => `<div class="program-step">
        <button class="program-action" type="button" data-step-action="${index}" aria-label="${t("program.stepAria", {
          n: index + 1,
          action: programStepLabel(step),
          seconds: step.duration.toFixed(1),
        })}">${programStepLabel(step)}</button>
        <button class="program-nudge" type="button" data-step-minus="${index}" aria-label="−0.1 s">−</button>
        <button class="program-nudge" type="button" data-step-plus="${index}" aria-label="+0.1 s">+</button>
        ${step.action === "stage" || step.action === "detonate" ? `<button class="program-nudge" type="button" data-step-target="${index}" aria-label="${t("group.title")}">G${step.target ?? 1}</button>` : ""}
        <button class="program-nudge" type="button" data-step-remove="${index}" aria-label="Remove">×</button>
      </div>`,
    )
    .join("");
};

const renderGroups = () => {
  const counts = groupCounts(parts);
  buildGroups.innerHTML = Array.from({ length: 6 }, (_, index) => {
    const group = index + 1;
    return `<button class="group-chip${groupPaint === group ? " is-painting" : ""}" type="button" data-build-group="${group}" aria-pressed="${groupPaint === group}" aria-label="${t("group.aria", { n: group, count: counts[index] })}">
      <span class="group-dot" style="background: hsl(${groupHue(group)} 62% 46%)" aria-hidden="true"></span>${group}
    </button>`;
  }).join("");
  const runCounts = vehicle ? groupCounts(vehicle.parts) : [0, 0, 0, 0, 0, 0];
  runGroups.innerHTML = Array.from({ length: 6 }, (_, index) => {
    const group = index + 1;
    const on = vehicle
      ? vehicle.parts.some((part) => part.group === group && part.active && !part.destroyed)
      : false;
    return `<button class="group-chip group-chip-run${on ? " is-on" : ""}" type="button" data-run-group="${group}" aria-label="${t("group.aria", { n: group, count: runCounts[index] })}" ${runCounts[index] ? "" : "disabled"}>
      <span class="group-dot" style="background: hsl(${groupHue(group)} 62% 46%)" aria-hidden="true"></span>${group}
    </button>`;
  }).join("");
};

const activateGroup = (group: number) => {
  if (!vehicle || !run) return;
  const changed = toggleGroup(vehicle.parts, group);
  if (changed) {
    syncRunControls();
    announce(t("toast.group", { n: group, state: t("group.title") }));
    audio.click();
  }
};

const setProgramStep = (index: number, next: ProgramStep) => {
  if (!program[index]) return;
  program[index] = next;
  saveProgram();
  renderProgram();
};

const setGroupPaint = (group: number) => {
  groupPaint = groupPaint === group ? null : group;
  renderGroups();
  announce(t("group.painted", { n: group, count: groupCounts(parts)[group - 1] }));
  audio.click();
};

const renderStats = () => {
  const power = analyzeBuild(parts);
  const sourceName =
    power.sourceKind === "pig"
      ? t("stat.pig")
      : power.sourceKind === "engine"
        ? [...power.sources.reduce((counts, source) => {
            if (source.kind !== "pig") counts.set(source.kind, (counts.get(source.kind) ?? 0) + 1);
            return counts;
          }, new Map<PartKind, number>())]
            .map(([kind, count]) => `${partName(kind)} ×${count}`)
            .join(" + ")
        : t("stat.noSource");
  const chip = (label: string, value: string, warn = false) =>
    `<span class="stat-chip${warn ? " is-warn" : ""}"><span class="stat-key">${label}</span><strong>${value}</strong></span>`;
  const driven =
    power.wheels === 0
      ? t("stat.noWheels")
      : power.hasDrive
        ? `${power.drivenWheels}/${power.wheels}`
        : power.engineWithoutDrive
          ? t("stat.engineBlocked")
          : t("stat.noDrive");
  buildStats.innerHTML = [
    chip(t("stat.source"), sourceName, !power.hasDrive),
    chip(t("stat.power"), `${power.power.toFixed(0)} W`),
    chip(t("stat.torque"), `${power.torque.toFixed(1)} N·m`),
    chip(t("stat.topSpeed"), `${power.topSpeed.toFixed(1)} m/s`),
    chip(t("stat.mass"), `${power.mass.toFixed(2)} kg`),
    chip(t("stat.driven"), driven, !power.hasDrive),
  ].join("");
  buildStats.setAttribute("aria-label", t("stat.aria", { accel: power.acceleration.toFixed(1) }));
};

const renderInventory = () => {
  ensureCategory();
  const kinds = partsInCategory(activeCategory);
  inventory.innerHTML = kinds
    .map((kind) => {
      const count = remaining(kind);
      const isSelected = selected === kind;
      const name = partName(kind);
      const hint = t(PARTS[kind].hintKey);
      return `<button class="inv-tile" type="button" data-kind="${kind}" aria-pressed="${isSelected}" ${count === 0 ? "disabled" : ""} aria-label="${t("part.tileAria", { name, count, hint })}" title="${hint}">
        ${PART_ICONS[kind]}
        <span class="inv-name">${name}</span>
        <span class="inv-count" aria-hidden="true">${count}</span>
      </button>`;
    })
    .join("");
  clearBtn.disabled = parts.length === 0;
  renderPartTabs();
  updateRotateButton();
  renderPartInfo();
  renderStats();
  renderGroups();
  renderProgram();
};

const updateBuildTip = () => {
  if (!selected) {
    buildTip.textContent = parts.length ? t("build.tipTakeBack") : t("build.tipPick");
    return;
  }
  const kind = selected;
  const left = remaining(kind);
  if (left <= 0) {
    buildTip.textContent = t("part.usedUp", { name: partName(kind) });
    return;
  }
  const deg = ROT_LABELS[placementRot] ?? "0°";
  if (isStructureKind(kind)) {
    buildTip.textContent = t(PARTS[kind].hintKey);
    return;
  }
  if (isWheelKind(kind)) {
    buildTip.textContent = t(PARTS[kind].hintKey);
    return;
  }
  if (isEngineKind(kind)) {
    buildTip.textContent = t("build.tipEngine", { name: partName(kind), deg });
    return;
  }
  if (kind === "rocket") {
    buildTip.textContent = t("build.tipRocket", { deg });
    return;
  }
  if (kind === "tankLiquid") {
    buildTip.textContent = t("build.tipTank");
    return;
  }
  if (kind === "jet" || kind === "booster" || kind === "missile") {
    buildTip.textContent = t("build.tipThruster", { name: partName(kind), deg });
    return;
  }
  if (kind === "propeller" || kind === "rotor" || kind === "bioProp") {
    buildTip.textContent = t("build.tipPropulsor", { name: partName(kind), deg });
    return;
  }
  if (kind === "bioWing") {
    buildTip.textContent = t("build.tipBioWing");
    return;
  }
  if (kind === "balloon") {
    buildTip.textContent = t("build.tipBalloon");
    return;
  }
  if (kind === "umbrella") {
    buildTip.textContent = t("build.tipUmbrella");
    return;
  }
  if (kind === "wing") {
    buildTip.textContent = t("build.tipWing", { deg });
    return;
  }
  if (kind === "tail") {
    buildTip.textContent = t("build.tipTail");
    return;
  }
  if (kind === "tnt") {
    buildTip.textContent = t("build.tipTnt");
    return;
  }
  if (kind === "spring") {
    buildTip.textContent = t("build.tipSpring", { deg });
    return;
  }
  if (kind === "detacher") {
    buildTip.textContent = t("build.tipDetacher");
    return;
  }
  if (kind === "rope") {
    buildTip.textContent = ropeAnchor
      ? t("build.tipRopeSecond")
      : t("build.tipRopeFirst");
    return;
  }
  buildTip.textContent = t("build.tipOther");
};

const setCategory = (category: PartCategory) => {
  activeCategory = category;
  selected = firstAvailableInCategory(category);
  placementRot = 0;
  ropeAnchor = null;
  renderInventory();
  updateBuildTip();
  audio.click();
  canvas.focus({ preventScroll: true });
  announce(t("category.announce", { label: t(CATEGORY_LABEL[category]) }));
};

const syncModeDom = () => {
  menuScreen.hidden = mode !== "menu";
  hud.hidden = mode === "menu";
  buildDock.hidden = mode !== "build";
  programPanel.hidden = mode !== "build";
  runDock.hidden = mode !== "run";
  progressEl.hidden = mode !== "run";
  menuBtn.hidden = mode === "menu";
  canvas.classList.toggle("is-placing", mode === "build");
  canvas.tabIndex = mode === "menu" ? -1 : 0;
  if (mode === "build") {
    renderInventory();
    updateBuildTip();
    renderCoach();
  }
  if (mode === "run") syncRunControls();
  updateHudBase();
  measureInsets();
};

const measureInsets = () => {
  const topHeight = topbar.getBoundingClientRect().height;
  const dock = mode === "build" ? buildDock : mode === "run" ? runDock : null;
  const rect = dock && !dock.hidden ? dock.getBoundingClientRect() : null;
  const beside = rect !== null && rect.left > viewport.w / 2;
  const dockHeight = rect && !beside ? rect.height : 0;
  document.documentElement.style.setProperty("--dock-height", `${Math.round(dockHeight)}px`);
  insets = {
    top: topHeight + (mode === "menu" ? 0 : 92),
    bottom: rect && !beside ? rect.height + 14 : 0,
    right: rect && beside ? viewport.w - rect.left + 14 : 0,
  };
};

const resize = () => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewport = { w: window.innerWidth, h: window.innerHeight };
  canvas.width = Math.round(viewport.w * dpr);
  canvas.height = Math.round(viewport.h * dpr);
  canvas.style.width = `${viewport.w}px`;
  canvas.style.height = `${viewport.h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measureInsets();
};

const saveBuild = () => {
  builds.set(level.id, parts.map((part) => ({ ...part })));
  persistBuilds();
};

const setMode = (next: Mode) => {
  if (mode === "run" && next !== "run") {
    audio.stopEngine();
    buttonDrive = 0;
    keyDrive = 0;
  }
  mode = next;
  document.body.dataset.mode = next;
  syncModeDom();
  if (next === "build") {
    ensureCategory();
    if (!selected || remaining(selected) === 0 || PART_CATEGORY[selected] !== activeCategory) {
      selected = firstAvailableInCategory(activeCategory);
    }
    renderInventory();
    updateBuildTip();
  }
};

const stopRun = () => {
  audio.stopEngine();
  run = null;
  vehicle = null;
  buttonDrive = 0;
  keyDrive = 0;
  setPartsPanel(false);
  updateDriveVisual();
};

const loadLevel = (index: number) => {
  const nextIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  if (!isUnlocked(nextIndex)) return;
  if (mode === "build" || mode === "run") saveBuild();
  levelIndex = nextIndex;
  level = LEVELS[nextIndex];
  terrain = new Terrain(level.terrain);
  program = programFor(level);
  groupPaint = null;
  programPanel.open = false;
  const saved = normalizeBuild(builds.get(level.id) ?? []);
  const counts = new Map<PartKind, number>();
  parts = saved.filter((part) => {
    const used = (counts.get(part.kind) ?? 0) + 1;
    counts.set(part.kind, used);
    return used <= (level.inventory[part.kind] ?? 0);
  });
  coach.open = false;
  activeCategory = categoriesForLevel()[0] ?? "structure";
  selected = firstAvailableInCategory(activeCategory);
  placementRot = 0;
  ropeAnchor = null;
  hover = { col: 3, row: 2 };
  vehicle = null;
  run = null;
  camera = { x: level.spawnX + 4, y: terrain.height(level.spawnX) + 0.8, zoom: 1, rot: 0 };
  manualCameraUntil = 0;
  if (resultDialog.open) resultDialog.close();
  setMode("build");
  renderLevelDeck();
  canvas.focus({ preventScroll: true });
  announce(t("level.announce", { n: nextIndex + 1, name: t(level.nameKey), hint: t(level.hintKey) }));
};

const backToMenu = () => {
  if (mode === "build" || mode === "run") saveBuild();
  stopRun();
  if (resultDialog.open) resultDialog.close();
  setMode("menu");
  renderLevelDeck();
  window.requestAnimationFrame(() => {
    const target =
      levelDeck.querySelector<HTMLButtonElement>(".level-card.is-current") ??
      levelDeck.querySelector<HTMLButtonElement>(".level-card:not([disabled])");
    target?.focus({ preventScroll: true });
  });
  announce(t("level.select"));
};

const backToWorkshop = () => {
  if (resultDialog.open) resultDialog.close();
  stopRun();
  setMode("build");
  canvas.focus({ preventScroll: true });
  announce(t("level.backWorkshop"));
};

const validateBuild = (): boolean => {
  const structures = parts.filter((part) => isStructureKind(part.kind));
  if (parts.length === 0) {
    toast(t("toast.empty"));
    return false;
  }
  if (!structures.length) {
    toast(t("toast.noFrame"));
    return false;
  }
  const structural = parts.filter(
    (part) => !isWheelKind(part.kind) && part.kind !== "balloon" && part.kind !== "rope",
  );
  if (!isConnected(structural)) {
    toast(t("toast.framesConnected"));
    return false;
  }
  for (const part of parts) {
    const issue = mountIssue(parts, part);
    if (issue) {
      toast(t(issue, { name: partName(part.kind) }));
      return false;
    }
  }
  for (const rope of parts.filter((part) => part.kind === "rope")) {
    if (rope.linkCol === undefined || rope.linkRow === undefined) continue;
    const span = Math.abs(rope.col - rope.linkCol) + Math.abs(rope.row - rope.linkRow);
    if (span > 4) {
      toast(t("toast.ropeTooLong"));
      return false;
    }
  }
  const hasThruster = parts.some(
    (part) => isThrusterKind(part.kind) || isPropulsorKind(part.kind),
  );
  const driveWheels = parts.filter(
    (part) => isWheelKind(part.kind) && wheelDriveRatio(part.kind) > 0,
  ).length;
  if (!hasThruster && driveWheels === 0) {
    toast(t("toast.immobile"));
    return false;
  }
  return true;
};

const makeStars = (): WorldStar[] =>
  level.stars.map((spec) => ({
    x: spec.x,
    y: spec.y ?? terrain.height(spec.x) + (spec.h ?? 1.4),
    collected: false,
  }));

const launch = () => {
  if (!validateBuild()) return;
  programPanel.open = false;
  setPartsPanel(false);
  saveBuild();
  buttonDrive = 0;
  keyDrive = 0;
  updateDriveVisual();
  vehicle = assembleVehicle(parts, terrain, level.spawnX, {
    world: worldOfLevel(level),
    hazards: level.hazards,
    fuelPods: level.fuelPods,
    program,
  });
  manualCameraUntil = 0;
  run = {
    time: 0,
    stars: makeStars(),
    particles: [],
    rocketLeft: 0,
    rocketOn: false,
    rocketUsed: false,
    status: "running",
    loseReasonKey: null,
    resultShown: false,
    dustCooldown: 0,
    smokeCooldown: 0,
    hintShown: false,
    lowSpeedTime: 0,
    flipTime: 0,
  };
  camera = {
    x: Math.min(level.goalX + 3, level.spawnX + 4),
    y: terrain.height(level.spawnX) + 0.8,
    zoom: 1,
    rot: 0,
  };
  lastStarKey = "";
  toastEl.classList.remove("is-visible");
  setMode("run");
  updateDriveVisual();
  audio.launch();
  audio.startEngine();
  canvas.focus({ preventScroll: true });
  announce(t("level.start", { n: levelIndex + 1, name: t(level.nameKey) }));
};

const setAero = (open: boolean) => {
  showAero = open;
  aeroBtn.setAttribute("aria-pressed", String(open));
};

const updateDriveVisual = () => {
  const drive = buttonDrive || keyDrive;
  for (const button of driveButtons) {
    const direction = Number(button.dataset.drive);
    button.classList.toggle("is-held", direction === drive);
    button.setAttribute("aria-pressed", String(direction === drive));
  }
};

const fireRocket = () => {
  const rockets = vehicle?.rockets.filter((rocket) => rocket.active).length ?? 0;
  if (!run || !vehicle || run.status !== "running" || run.rocketUsed || rockets === 0) return;
  run.rocketUsed = true;
  run.rocketLeft = 1.35;
  run.rocketOn = true;
  syncRunControls();
  audio.rocket();
  announce(t("toast.rocketLit"));
};

const fireTnt = () => {
  if (!run || !vehicle || run.status !== "running") return;
  for (const part of vehicle.tnts) {
    if (part.destroyed || !part.body) continue;
    const position = part.body.getPosition();
    for (let index = 0; index < 9; index++) {
      addParticle({
        x: position.x + (Math.random() - 0.5) * 0.4,
        y: position.y + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        size: 0.08 + Math.random() * 0.1,
        color: "rgba(184, 67, 44, ALPHA)",
        kind: "spark",
        angle: 0,
        spin: 0,
      });
    }
  }
  const count = triggerTnt(vehicle);
  if (count === 0) return;
  syncRunControls();
  audio.rocket();
  announce(t("toast.tntLit", { count }));
};

const fireDetachers = () => {
  if (!run || !vehicle || run.status !== "running") return;
  const count = engageDetachers(vehicle);
  if (count === 0) return;
  syncRunControls();
  audio.click();
  announce(t("toast.detached", { count }));
};

const fireSprings = () => {
  if (!run || !vehicle || run.status !== "running") return;
  const count = releaseSprings(vehicle);
  if (count === 0) return;
  syncRunControls();
  audio.click();
  announce(t("toast.springs", { count }));
};

const cutVehicleRopes = () => {
  if (!run || !vehicle || run.status !== "running") return;
  const count = cutRopes(vehicle);
  if (count === 0) return;
  syncRunControls();
  audio.click();
  announce(t("toast.ropesCut", { count }));
};

const addParticle = (particle: Particle) => {
  if (!run) return;
  run.particles.push(particle);
  if (run.particles.length > 160) run.particles.splice(0, run.particles.length - 160);
};

const sparkleAt = (x: number, y: number) => {
  if (reducedMotion) return;
  for (let index = 0; index < 9; index++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 2.4;
    addParticle({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + 1.2,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 0.04 + Math.random() * 0.05,
      color: index % 3 === 0 ? "rgba(246, 238, 219, ALPHA)" : "rgba(184, 67, 44, ALPHA)",
      kind: "spark",
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 6,
    });
  }
};

const updateParticles = (dt: number) => {
  if (!run) return;
  for (let index = run.particles.length - 1; index >= 0; index--) {
    const particle = run.particles[index];
    particle.life -= dt;
    if (particle.life <= 0) {
      run.particles.splice(index, 1);
      continue;
    }
    const gravity =
      particle.kind === "confetti" ? 4.2 : particle.kind === "smoke" ? -0.35 : particle.kind === "dust" ? 1.2 : 2.4;
    particle.vy -= gravity * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.angle += particle.spin * dt;
    if (particle.kind === "smoke") {
      particle.size += dt * 0.14;
    }
  }
};

const updateCamera = (dt: number) => {
  if (!vehicle) return;
  if (clock < manualCameraUntil) return;
  const targetX = Math.max(
    level.spawnX + 3,
    Math.min(level.goalX + 3, vehicle.x + Math.max(-1.5, Math.min(3.2, vehicle.vx * 0.4))),
  );
  const highestBalloon = vehicle.balloons.reduce((top, part) => {
    const position = part.active ? part.balloonBody?.getPosition() : undefined;
    return position ? Math.max(top, position.y) : top;
  }, vehicle.y);
  const targetY = Math.max(terrain.height(vehicle.x) + 0.35, highestBalloon - 3);
  const ease = reducedMotion ? 1 : Math.min(1, dt * 4);
  camera.x += (targetX - camera.x) * ease;
  camera.y += (targetY - camera.y) * Math.min(1, dt * 3);
};

const renderResultBody = (win: boolean) => {
  if (!run) return;
  const met = goalsMet(win);
  const got = met.filter(Boolean).length;
  const hasNext = levelIndex + 1 < LEVELS.length;
  const perfect = got === level.goals.length;
  const starMarkup = `<div class="result-stars" aria-label="${t("result.starsAria", { got })}">${[0, 1, 2]
    .map((index) => starSvg(index < got))
    .join("")}</div>`;
  const goalRows = met
    .map(
      (value, index) => `<li class="goal-row${value ? " is-met" : ""}">
        <span class="goal-mark" aria-hidden="true">${value ? "✓" : "·"}</span>
        <span class="goal-label">${goalLabel(level.goals[index])}</span>
        <em class="goal-state">${t(value ? "result.goalMet" : "result.goalMissed")}</em>
      </li>`,
    )
    .join("");
  const copy = win
    ? !hasNext && perfect
      ? t("result.allDone")
      : perfect
        ? t("result.perfect")
        : got === 0
          ? t("result.zeroStars")
          : t("result.someStars", { got, left: 3 - got })
    : run.loseReasonKey
      ? t(run.loseReasonKey)
      : "";
  const actions = win
    ? hasNext
      ? `<button class="btn btn-primary" type="button" data-result="next">${t("result.next")}</button>
         <button class="btn btn-quiet" type="button" data-result="workshop">${t("result.workshop")}</button>
         <button class="btn btn-quiet" type="button" data-result="menu">${t("result.menu")}</button>`
      : `<button class="btn btn-primary" type="button" data-result="menu">${t("result.menu")}</button>
         <button class="btn btn-quiet" type="button" data-result="workshop">${t("result.workshop")}</button>
         <button class="btn btn-quiet" type="button" data-result="retry">${t("result.retry")}</button>`
    : `<button class="btn btn-primary" type="button" data-result="workshop">${t("result.workshop")}</button>
       <button class="btn btn-quiet" type="button" data-result="retry">${t("result.retry")}</button>
       <button class="btn btn-quiet" type="button" data-result="menu">${t("result.menu")}</button>`;
  resultBody.innerHTML = `
    <div class="result-head">
      <p class="result-kicker">${t("result.kicker", { n: levelIndex + 1, name: t(level.nameKey) })}</p>
      ${languageMarkup("result-lang")}
    </div>
    <h2 class="result-title" id="resultTitle">${win ? (hasNext ? t("result.winNext") : t("result.winLast")) : t("result.loseTitle")}</h2>
    ${starMarkup}
    <p class="result-copy">${copy}</p>
    <h3 class="result-goals-title">${t("result.goalsTitle")}</h3>
    <ul class="result-goals">${goalRows}</ul>
    <div class="result-actions">${actions}</div>
    ${win && !perfect ? `<p class="result-note">${t("result.note")}</p>` : ""}
  `;
  syncLanguage();
};

const setLanguage = (next: Locale) => {
  if (next === getLocale()) return;
  setLocale(next);
  applyStaticI18n();
  updateSoundButton();
  renderLevelDeck();
  updateHudBase();
  if (mode === "build") {
    renderInventory();
    updateBuildTip();
    renderCoach();
  }
  updateRotateButton();
  syncRunControls();
  if (resultDialog.open && run) renderResultBody(run.status === "won");
  syncLanguage();
};

const showResult = (win: boolean) => {
  if (!run || run.resultShown) return;
  run.resultShown = true;
  setPartsPanel(false);
  renderResultBody(win);
  if (!resultDialog.open) resultDialog.showModal();
  const primary = resultBody.querySelector<HTMLButtonElement>(".btn-primary");
  primary?.focus();
  const got = goalsMet(win).filter(Boolean).length;
  const copy = resultBody.querySelector(".result-copy")?.textContent ?? "";
  announce(win ? t("result.announceWin", { got }) : t("result.announceLose", { copy }));
};

const finishRun = (win: boolean) => {
  if (!run || run.status !== "running") return;
  run.status = win ? "won" : "lost";
  run.rocketOn = false;
  audio.stopEngine();
  if (win) {
    audio.win();
    const got = goalsMet(true).filter(Boolean).length;
    if (!Object.prototype.hasOwnProperty.call(progress, level.id) || got > progress[level.id]) {
      progress[level.id] = got;
      saveProgress();
    }
    renderLevelDeck();
    for (let index = 0; index < (reducedMotion ? 0 : 46); index++) {
      addParticle({
        x: level.goalX + (Math.random() - 0.5) * 2,
        y: terrain.height(level.goalX) + 1.4 + Math.random() * 1.6,
        vx: (Math.random() - 0.5) * 5,
        vy: 2 + Math.random() * 5,
        life: 1.4 + Math.random() * 1.1,
        maxLife: 2.5,
        size: 0.05 + Math.random() * 0.05,
        color: ["rgba(184, 67, 44, ALPHA)", "rgba(127, 166, 63, ALPHA)", "rgba(246, 238, 219, ALPHA)", "rgba(200, 143, 79, ALPHA)"][
          index % 4
        ],
        kind: "confetti",
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 9,
      });
    }
  } else {
    audio.lose();
  }
  updateHudBase();
  syncRunControls();
  const captured = run;
  const delay = win ? 750 : 450;
  window.setTimeout(() => {
    if (mode === "run" && run === captured) showResult(win);
  }, delay);
};

const collectStars = () => {
  if (!run || !vehicle) return;
  const pig = seatWorld(vehicle);
  let changed = false;
  for (const star of run.stars) {
    if (star.collected) continue;
    const fromBody = Math.hypot(vehicle.x - star.x, vehicle.y - star.y);
    const fromPig = Math.hypot(pig.x - star.x, pig.y - star.y);
    if (fromBody < 1.2 || fromPig < 1.15) {
      star.collected = true;
      changed = true;
      sparkleAt(star.x, star.y);
      audio.star();
      announce(t("toast.star"));
    }
  }
  if (changed) {
    hudGoal.textContent = runGoalLine();
    renderGoalStars(goalsMet(run.status === "won"), goalAria());
  }
};

const emitRunParticles = (dt: number) => {
  if (!run || !vehicle || reducedMotion) return;
  run.dustCooldown -= dt;
  run.smokeCooldown -= dt;
  if (vehicle.grounded && Math.abs(vehicle.vx) > 1.4 && run.dustCooldown <= 0) {
    run.dustCooldown = 0.055;
    for (const wheel of vehicle.wheels) {
      const point = vehiclePoint(vehicle, wheel.ox, wheel.oy);
      addParticle({
        x: point.x + (Math.random() - 0.5) * 0.2,
        y: point.y - 0.34,
        vx: -vehicle.vx * 0.12 + (Math.random() - 0.5) * 1.1,
        vy: 0.4 + Math.random() * 1.1,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
        size: 0.045 + Math.random() * 0.055,
        color: "rgba(200, 143, 79, ALPHA)",
        kind: "dust",
        angle: 0,
        spin: 0,
      });
    }
  }
  const rocket = vehicle.rockets[0];
  if (run.rocketOn && run.smokeCooldown <= 0 && rocket) {
    run.smokeCooldown = 0.045;
    const angle = vehicle.angle + (rocket.quarter * Math.PI) / 2;
    const point = vehiclePoint(
      vehicle,
      rocket.ox - Math.cos(angle) * 0.55,
      rocket.oy - Math.sin(angle) * 0.55,
    );
    addParticle({
      x: point.x,
      y: point.y,
      vx: -Math.cos(angle) * 2 + (Math.random() - 0.5) * 1.2,
      vy: -Math.sin(angle) * 2 + (Math.random() - 0.5) * 1.2,
      life: 0.8 + Math.random() * 0.7,
      maxLife: 1.5,
      size: 0.09 + Math.random() * 0.09,
      color: "rgba(101, 85, 64, ALPHA)",
      kind: "smoke",
      angle: 0,
      spin: 0,
    });
  }
};

const updateRun = (dt: number) => {
  if (!run || !vehicle) return;
  if (run.status === "running") {
    run.time += dt;
    const drive = buttonDrive || keyDrive;
    const throttle = drive > 0 ? 1 : drive < 0 ? -0.58 : 0.62;
    if (run.rocketLeft > 0) {
      run.rocketLeft -= dt;
      run.rocketOn = run.rocketLeft > 0;
    } else {
      run.rocketOn = false;
    }
    stepVehicle(vehicle, terrain, throttle, run.rocketOn, dt);
    for (const sceneEvent of vehicleSceneEvents(vehicle)) {
      if (sceneEvent.type === "volcano") {
        toast(t("toast.volcano"));
        audio.rocket();
        for (let index = 0; index < 22; index++) {
          addParticle({
            x: sceneEvent.x + (Math.random() - 0.5) * 3,
            y: sceneEvent.y + 1 + Math.random() * 3,
            vx: (Math.random() - 0.5) * 10,
            vy: 4 + Math.random() * 9,
            life: 0.8 + Math.random() * 0.9,
            maxLife: 1.7,
            size: 0.1 + Math.random() * 0.18,
            color: index % 2 === 0 ? "rgba(224, 86, 42, ALPHA)" : "rgba(255, 196, 92, ALPHA)",
            kind: "spark",
            angle: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 8,
          });
        }
      } else if (sceneEvent.type === "refill") {
        toast(t("toast.refill", { amount: (sceneEvent.amount ?? 0).toFixed(1) }));
        audio.star();
        sparkleAt(sceneEvent.x, sceneEvent.y + 0.8);
      } else if (sceneEvent.type === "lava") {
        sparkleAt(sceneEvent.x, sceneEvent.y);
      }
    }
    collectStars();
    emitRunParticles(dt);
    if (vehicle.engines.some((engine) => engine.active)) {
      audio.startEngine();
      audio.updateEngine(Math.abs(vehicle.vx) + Math.abs(vehicle.vy) * 0.25, vehicle.grounded);
    } else {
      audio.stopEngine();
    }

    const speed = Math.hypot(vehicle.vx, vehicle.vy);
    if (speed < 0.35) run.lowSpeedTime += dt;
    else run.lowSpeedTime = 0;
    if (Math.cos(vehicle.angle) < -0.25 && vehicle.grounded) run.flipTime += dt;
    else run.flipTime = 0;
    if (!run.hintShown && run.time > 5) {
      if (run.flipTime > 2.2) {
        run.hintShown = true;
        toast(t("toast.flip"));
      } else if (run.lowSpeedTime > 3.2) {
        run.hintShown = true;
        toast(t(vehicle.rockets.length && !run.rocketUsed ? "toast.stuckRocket" : "toast.stuck"));
      }
    }

    if (vehicle.x > level.goalX - 0.7) {
      finishRun(true);
    } else if (vehicle.y < terrain.minElevation - 12) {
      run.loseReasonKey = "result.loseFall";
      finishRun(false);
    }
  }
  updateParticles(dt);
  updateCamera(dt);

  hudTimer.textContent = formatTime(run.time);
  hudTimer.setAttribute("aria-label", t("hud.timeAria", { time: formatTime(run.time) }));
  const ratio = Math.max(0, Math.min(1, (vehicle.x - level.spawnX) / (level.goalX - level.spawnX)));
  progressFill.style.width = `${ratio * 100}%`;
  progressPig.style.left = `${Math.min(98.5, Math.max(1.5, ratio * 100))}%`;
  hudGoal.textContent = runGoalLine();
  renderGoalStars(goalsMet(run.status === "won"), goalAria());
};

const frame = (now: number) => {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  clock += dt;

  if (mode === "run") updateRun(dt);

  if (mode === "menu") {
    drawMenuScene(ctx, viewport.w, viewport.h, clock, reducedMotion);
  } else if (mode === "build") {
    drawBuild(
      ctx,
      viewport.w,
      viewport.h,
      { level, parts, selected, placementRot, hover, time: clock, reduced: reducedMotion },
      insets,
    );
  } else if (mode === "run" && vehicle && run) {
    drawWorld(
      ctx,
      viewport.w,
      viewport.h,
      {
        level,
        terrain,
        vehicle,
        camera,
        stars: run.stars,
        particles: run.particles,
        time: clock,
        rocketOn: run.rocketOn,
        won: run.status === "won",
        reduced: reducedMotion,
        debug: showAero,
      },
      insets,
    );
  }
  requestAnimationFrame(frame);
};

const removePart = (part: PlacedPart) => {
  parts = parts.filter(
    (entry) =>
      entry !== part &&
      !(
        entry.kind === "rope" &&
        ((entry.col === part.col && entry.row === part.row) ||
          (entry.linkCol === part.col && entry.linkRow === part.row))
      ),
  );
  toastEl.classList.remove("is-visible");
  audio.remove();
  announce(t("part.removed", { name: partName(part.kind) }));
  renderInventory();
  updateBuildTip();
  saveBuild();
};

const addPart = (
  kind: PartKind,
  cell: { col: number; row: number },
  link?: { col: number; row: number },
) => {
  parts = [
    ...parts,
    {
      kind,
      col: cell.col,
      row: cell.row,
      rot: isWheelKind(kind) || kind === "rope" ? 0 : placementRot,
      ...(groupPaint !== null ? { group: groupPaint } : {}),
      ...(link ? { linkCol: link.col, linkRow: link.row } : {}),
    },
  ];
  toastEl.classList.remove("is-visible");
  audio.place();
  announce(t("part.placed", { name: partName(kind), count: remaining(kind) }));
  if (remaining(kind) === 0) selected = firstAvailableInCategory(activeCategory);
  renderInventory();
  updateBuildTip();
  saveBuild();
};

const rejectPlacement = (kind: PartKind, cell: { col: number; row: number }): boolean => {
  const issue = placementIssue(parts, kind, cell.col, cell.row, placementRot);
  if (!issue) return false;
  toast(t(issue, { name: partName(kind) }));
  return true;
};

const placeAt = (cell: { col: number; row: number }) => {
  const structure = structureAt(cell);
  const engine = engineAt(cell);
  const top = topAt(cell);
  const wheel = wheelAt(cell);
  const rocket = rocketAt(cell);
  const gear = edgeGearAt(cell);
  const rope = ropeAt(cell);

  if (!selected) {
    const existing = top ?? engine ?? wheel ?? rocket ?? gear ?? structure ?? rope;
    if (!existing) {
      toast(t("toast.pickFirst"));
      return;
    }
    removePart(existing);
    return;
  }

  if (remaining(selected) <= 0) {
    toast(t("toast.usedUp"));
    return;
  }

  const kind = selected;
  if (kind === "rope") {
    const anchorPart = structure ?? engine ?? top ?? wheel ?? rocket ?? gear;
    if (!anchorPart) {
      toast(t("toast.ropeAnchor"));
      return;
    }
    if (!ropeAnchor) {
      ropeAnchor = { col: cell.col, row: cell.row };
      audio.click();
      renderInventory();
      updateBuildTip();
      announce(t("toast.ropeAnchored"));
      return;
    }
    if (ropeAnchor.col === cell.col && ropeAnchor.row === cell.row) {
      ropeAnchor = null;
      audio.click();
      renderInventory();
      updateBuildTip();
      announce(t("toast.ropeAnchorCleared"));
      return;
    }
    if (Math.abs(cell.col - ropeAnchor.col) + Math.abs(cell.row - ropeAnchor.row) > 4) {
      toast(t("toast.ropeTooLong"));
      return;
    }
    const existingRope = parts.find(
      (entry) =>
        entry.kind === "rope" &&
        ((entry.col === ropeAnchor!.col &&
          entry.row === ropeAnchor!.row &&
          entry.linkCol === cell.col &&
          entry.linkRow === cell.row) ||
          (entry.col === cell.col &&
            entry.row === cell.row &&
            entry.linkCol === ropeAnchor!.col &&
            entry.linkRow === ropeAnchor!.row)),
    );
    if (existingRope) {
      removePart(existingRope);
      ropeAnchor = null;
      return;
    }
    addPart("rope", ropeAnchor, { col: cell.col, row: cell.row });
    ropeAnchor = null;
    return;
  }

  if (isStructureKind(kind)) {
    const existing = top ?? engine ?? wheel ?? rocket ?? gear ?? structure;
    if (existing) {
      removePart(existing);
      return;
    }
    addPart(kind, cell);
    return;
  }

  if (isEngineKind(kind)) {
    if (engine) {
      removePart(engine);
      return;
    }
    if (top || wheel || rocket || gear) {
      toast(t("toast.engineTakeBack"));
      return;
    }
    if (rejectPlacement(kind, cell)) return;
    addPart(kind, cell);
    return;
  }

  if (
    isWheelKind(kind) ||
    isEdgeMountedKind(kind) ||
    kind === "tnt" ||
    kind === "spring" ||
    kind === "detacher"
  ) {
    if (wheel || rocket || gear || top) {
      removePart(wheel ?? rocket ?? gear ?? top!);
      return;
    }
    if (structure || engine) {
      toast(t("toast.notInside", { name: partName(kind) }));
      return;
    }
    if (rejectPlacement(kind, cell)) return;
    addPart(kind, cell);
    return;
  }

  if (isTopMountedKind(kind)) {
    if (top || wheel || rocket || gear) {
      removePart(top ?? wheel ?? rocket ?? gear!);
      return;
    }
    if (structure || engine) {
      toast(t("toast.topNotInside", { name: partName(kind) }));
      return;
    }
    if (rejectPlacement(kind, cell)) return;
    addPart(kind, cell);
    return;
  }
};

const rotatePlacement = () => {
  if (!selected) {
    toast(t("rotate.invalid"));
    return;
  }
  if (isWheelKind(selected) || selected === "balloon" || selected === "rope") {
    toast(t("rotate.wheelsBalloons"));
    return;
  }
  placementRot = (placementRot + 1) % 4;
  audio.click();
  updateBuildTip();
  updateRotateButton();
  canvas.focus({ preventScroll: true });
  announce(t("rotate.announce", { name: partName(selected), deg: ROT_LABELS[placementRot] }));
};

const useBlueprint = () => {
  const blueprint = normalizeBuild(level.blueprint);
  const counts = new Map<PartKind, number>();
  for (const part of blueprint) counts.set(part.kind, (counts.get(part.kind) ?? 0) + 1);
  for (const [kind, count] of counts) {
    if ((level.inventory[kind] ?? 0) < count) {
      toast(t("toast.blueprintShort"));
      return;
    }
  }
  parts = blueprint;
  activeCategory = categoriesForLevel()[0] ?? "structure";
  selected = null;
  placementRot = 0;
  ropeAnchor = null;
  hover = null;
  audio.place();
  renderInventory();
  updateBuildTip();
  saveBuild();
  toast(t("toast.blueprintDone"));
  announce(t("toast.blueprintApplied"));
};

levelDeck.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-level]");
  if (!button || button.disabled) return;
  audio.click();
  loadLevel(Number(button.dataset.level));
});

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  audio.setEnabled(soundEnabled);
  if (soundEnabled) {
    audio.click();
    if (mode === "run" && run?.status === "running") audio.startEngine();
  }
  try {
    localStorage.setItem(STORAGE_SOUND, soundEnabled ? "on" : "off");
  } catch {
    // preference is session-only when storage is blocked
  }
  updateSoundButton();
  announce(t(soundEnabled ? "sound.announceOn" : "sound.announceOff"));
});

menuBtn.addEventListener("click", () => {
  audio.click();
  backToMenu();
});

clearBtn.addEventListener("click", () => {
  if (parts.length === 0) return;
  parts = [];
  ensureCategory();
  selected = firstAvailableInCategory(activeCategory);
  placementRot = 0;
  ropeAnchor = null;
  hover = null;
  audio.remove();
  renderInventory();
  updateBuildTip();
  saveBuild();
  announce(t("toast.cleared"));
});

blueprintBtn.addEventListener("click", useBlueprint);
rotateBtn.addEventListener("click", rotatePlacement);
partTabs.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-category]");
  if (!button) return;
  const category = button.dataset.category as PartCategory;
  if (!CATEGORY_ORDER.includes(category)) return;
  setCategory(category);
});
launchBtn.addEventListener("click", () => {
  audio.click();
  launch();
});
restartBtn.addEventListener("click", () => {
  audio.click();
  launch();
});
workshopBtn.addEventListener("click", () => {
  audio.click();
  backToWorkshop();
});
rocketBtn.addEventListener("click", fireRocket);
tntBtn.addEventListener("click", fireTnt);
detacherBtn.addEventListener("click", fireDetachers);
springBtn.addEventListener("click", fireSprings);
ropeBtn.addEventListener("click", cutVehicleRopes);
aeroBtn.addEventListener("click", () => {
  setAero(!showAero);
  announce(t(showAero ? "debug.on" : "debug.off"));
});
partsBtn.addEventListener("click", () => {
  audio.click();
  setPartsPanel(partsPanel.hidden);
});
closePartsBtn.addEventListener("click", () => {
  audio.click();
  setPartsPanel(false);
  partsBtn.focus({ preventScroll: true });
});
partsList.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-part-index]");
  if (!button) return;
  const index = Number(button.dataset.partIndex);
  toggleComponent(index);
  partsList.querySelector<HTMLButtonElement>(`button[data-part-index="${index}"]`)?.focus({ preventScroll: true });
});

programSteps.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const actionButton = target.closest<HTMLButtonElement>("button[data-step-action]");
  if (actionButton) {
    const index = Number(actionButton.dataset.stepAction);
    const step = program[index];
    if (step) setProgramStep(index, cycleAction(step));
    return;
  }
  const minus = target.closest<HTMLButtonElement>("button[data-step-minus]");
  if (minus) {
    const index = Number(minus.dataset.stepMinus);
    const step = program[index];
    if (step) setProgramStep(index, adjustDuration(step, -0.1));
    return;
  }
  const plus = target.closest<HTMLButtonElement>("button[data-step-plus]");
  if (plus) {
    const index = Number(plus.dataset.stepPlus);
    const step = program[index];
    if (step) setProgramStep(index, adjustDuration(step, 0.1));
    return;
  }
  const targetButton = target.closest<HTMLButtonElement>("button[data-step-target]");
  if (targetButton) {
    const index = Number(targetButton.dataset.stepTarget);
    const step = program[index];
    if (step) {
      const targetGroup = ((step.target ?? 0) % 6) + 1;
      setProgramStep(index, { ...step, target: targetGroup });
    }
    return;
  }
  const remove = target.closest<HTMLButtonElement>("button[data-step-remove]");
  if (remove) {
    const index = Number(remove.dataset.stepRemove);
    program.splice(index, 1);
    saveProgram();
    renderProgram();
  }
});

programAdd.addEventListener("click", () => {
  program.push({ action: "thrust", duration: 1, power: 1 });
  saveProgram();
  renderProgram();
  audio.click();
});

programClear.addEventListener("click", () => {
  program = [];
  saveProgram();
  renderProgram();
  audio.click();
});

buildGroups.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-build-group]");
  if (!button) return;
  setGroupPaint(Number(button.dataset.buildGroup));
  canvas.focus({ preventScroll: true });
});

runGroups.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-run-group]");
  if (!button || button.disabled) return;
  activateGroup(Number(button.dataset.runGroup));
  canvas.focus({ preventScroll: true });
});

camZoomIn.addEventListener("click", () => {
  zoomCamera(camera, 1.15);
  manualCameraUntil = clock + 5;
});
camZoomOut.addEventListener("click", () => {
  zoomCamera(camera, 0.87);
  manualCameraUntil = clock + 5;
});
camRotL.addEventListener("click", () => {
  rotateCamera(camera, -Math.PI / 12);
  manualCameraUntil = clock + 5;
});
camRotR.addEventListener("click", () => {
  rotateCamera(camera, Math.PI / 12);
  manualCameraUntil = clock + 5;
});
camReset.addEventListener("click", () => {
  if (!vehicle) return;
  resetCamera(camera, vehicle.x, vehicle.y + 0.8);
  manualCameraUntil = 0;
  announce(t("camera.reset"));
});

inventory.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-kind]");
  if (!button || button.disabled) return;
  const kind = button.dataset.kind as PartKind;
  if (selected !== kind) placementRot = 0;
  selected = selected === kind ? null : kind;
  ropeAnchor = null;
  audio.click();
  renderInventory();
  updateBuildTip();
  canvas.focus({ preventScroll: true });
  announce(selected ? t("part.selected", { name: partName(kind) }) : t("part.putAway"));
});

for (const button of driveButtons) {
  const direction = Number(button.dataset.drive);
  const press = (event: PointerEvent) => {
    if (mode !== "run" || run?.status !== "running") return;
    event.preventDefault();
    buttonDrive = direction;
    updateDriveVisual();
    button.setPointerCapture?.(event.pointerId);
  };
  const release = () => {
    if (buttonDrive === direction) buttonDrive = 0;
    updateDriveVisual();
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

resultBody.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-result]");
  if (!button) return;
  const action = button.dataset.result;
  if (resultDialog.open) resultDialog.close();
  audio.click();
  if (action === "next") {
    loadLevel(levelIndex + 1);
  } else if (action === "retry") {
    launch();
  } else if (action === "workshop") {
    backToWorkshop();
  } else {
    backToMenu();
  }
});

resultDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (resultDialog.open) resultDialog.close();
  backToWorkshop();
});

resultDialog.addEventListener("click", (event) => {
  if (event.target !== resultDialog) return;
  if (resultDialog.open) resultDialog.close();
  backToWorkshop();
});

canvas.addEventListener("pointermove", (event) => {
  if (mode === "run" && dragging) {
    const pixelsPerMeter = viewport.w < 640 ? 42 : 52;
    panCamera(
      camera,
      event.clientX - dragging.x,
      event.clientY - dragging.y,
      pixelsPerMeter,
    );
    dragging = { x: event.clientX, y: event.clientY };
    manualCameraUntil = clock + 5;
    return;
  }
  if (mode !== "build") return;
  const rect = canvas.getBoundingClientRect();
  hover = cellAt(
    getBuildLayout(viewport.w, viewport.h, insets),
    event.clientX - rect.left,
    event.clientY - rect.top,
  );
});

canvas.addEventListener("pointerleave", () => {
  if (mode === "build") hover = null;
});

canvas.addEventListener("pointerdown", (event) => {
  if (mode === "run") {
    event.preventDefault();
    dragging = { x: event.clientX, y: event.clientY };
    manualCameraUntil = clock + 5;
    canvas.setPointerCapture?.(event.pointerId);
    return;
  }
  if (mode !== "build") return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const rect = canvas.getBoundingClientRect();
  const cell = cellAt(
    getBuildLayout(viewport.w, viewport.h, insets),
    event.clientX - rect.left,
    event.clientY - rect.top,
  );
  if (!cell) return;
  hover = cell;
  if (groupPaint !== null) {
    const target = parts.find((part) => part.col === cell.col && part.row === cell.row);
    if (!target) {
      toast(t("group.assignHint"));
      return;
    }
    if (target.group === groupPaint) delete target.group;
    else target.group = groupPaint;
    saveBuild();
    renderInventory();
    announce(t("group.painted", { n: groupPaint, count: groupCounts(parts)[groupPaint - 1] }));
    return;
  }
  placeAt(cell);
});

canvas.addEventListener("pointerup", () => {
  dragging = null;
});

canvas.addEventListener("pointercancel", () => {
  dragging = null;
});

canvas.addEventListener(
  "wheel",
  (event) => {
    if (mode !== "run") return;
    event.preventDefault();
    zoomCamera(camera, event.deltaY < 0 ? 1.1 : 0.9);
    manualCameraUntil = clock + 5;
  },
  { passive: false },
);

window.addEventListener("keydown", (event) => {
  if (mode === "menu" || resultDialog.open) return;
  const target = event.target as HTMLElement | null;
  const inControl = Boolean(target?.closest("button, a, input, select, textarea"));

  if (mode === "run") {
    if (/^[1-6]$/.test(event.key) && vehicle) {
      const group = Number(event.key);
      const counts = groupCounts(vehicle.parts);
      if (counts[group - 1] > 0) {
        activateGroup(group);
        event.preventDefault();
        return;
      }
    }
    if (/^[1-9]$/.test(event.key)) {
      const entry = componentEntries()[Number(event.key) - 1];
      if (entry) {
        toggleComponent(entry.index);
        event.preventDefault();
        return;
      }
    }
    if (event.key === "q" || event.key === "Q") {
      rotateCamera(camera, -Math.PI / 12);
      manualCameraUntil = clock + 5;
      event.preventDefault();
      return;
    }
    if (event.key === "e" || event.key === "E") {
      rotateCamera(camera, Math.PI / 12);
      manualCameraUntil = clock + 5;
      event.preventDefault();
      return;
    }
    if (event.key === "+" || event.key === "=") {
      zoomCamera(camera, 1.15);
      manualCameraUntil = clock + 5;
      event.preventDefault();
      return;
    }
    if (event.key === "-" || event.key === "_") {
      zoomCamera(camera, 0.87);
      manualCameraUntil = clock + 5;
      event.preventDefault();
      return;
    }
    if (event.key === "0" && vehicle) {
      resetCamera(camera, vehicle.x, vehicle.y + 0.8);
      manualCameraUntil = 0;
      event.preventDefault();
      return;
    }
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      keyDrive = 1;
      updateDriveVisual();
      event.preventDefault();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      keyDrive = -1;
      updateDriveVisual();
      event.preventDefault();
      return;
    }
    if (event.key === "r" || event.key === "R") {
      launch();
      event.preventDefault();
      return;
    }
    if (event.key === "g" || event.key === "G") {
      setAero(!showAero);
      announce(t(showAero ? "debug.on" : "debug.off"));
      event.preventDefault();
      return;
    }
    if (event.key === "t" || event.key === "T") {
      fireTnt();
      event.preventDefault();
      return;
    }
    if (event.key === "c" || event.key === "C") {
      fireDetachers();
      event.preventDefault();
      return;
    }
    if (event.key === "f" || event.key === "F") {
      fireSprings();
      event.preventDefault();
      return;
    }
    if (event.key === "x" || event.key === "X") {
      cutVehicleRopes();
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      if (!partsPanel.hidden) {
        setPartsPanel(false);
        partsBtn.focus({ preventScroll: true });
      } else {
        backToWorkshop();
      }
      event.preventDefault();
      return;
    }
    if (event.code === "Space" && !inControl) {
      fireRocket();
      event.preventDefault();
    }
    return;
  }

  if (mode !== "build" || inControl) return;
  const cursor = hover ?? { col: 3, row: 2 };
  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    a: [-1, 0],
    d: [1, 0],
    w: [0, -1],
    s: [0, 1],
    A: [-1, 0],
    D: [1, 0],
    W: [0, -1],
    S: [0, 1],
  };
  const delta = deltas[event.key];
  if (delta) {
    hover = {
      col: Math.max(0, Math.min(7, cursor.col + delta[0])),
      row: Math.max(0, Math.min(5, cursor.row + delta[1])),
    };
    event.preventDefault();
    return;
  }
  if (event.key === "r" || event.key === "R") {
    rotatePlacement();
    event.preventDefault();
    return;
  }
  if (event.key === "Enter" || event.code === "Space") {
    placeAt(cursor);
    event.preventDefault();
    return;
  }
  if (event.key === "Escape") {
    selected = null;
    renderInventory();
    updateBuildTip();
    announce(t("part.putAway"));
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  if (mode !== "run") return;
  if (["ArrowRight", "d", "D"].includes(event.key) && keyDrive === 1) {
    keyDrive = 0;
    updateDriveVisual();
  }
  if (["ArrowLeft", "a", "A"].includes(event.key) && keyDrive === -1) {
    keyDrive = 0;
    updateDriveVisual();
  }
});

window.addEventListener("blur", () => {
  buttonDrive = 0;
  keyDrive = 0;
  updateDriveVisual();
});

document.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-lang]");
  if (!button) return;
  setLanguage(button.dataset.lang === "zh" ? "zh" : "en");
});

window.addEventListener("resize", resize);
const resizeObserver = new ResizeObserver(() => measureInsets());
resizeObserver.observe(topbar);
resizeObserver.observe(buildDock);
resizeObserver.observe(runDock);

resize();
updateSoundButton();
renderLevelDeck();
setMode("menu");
applyStaticI18n();
syncLanguage();
announce(t("toast.welcome"));

// Read-only snapshot used by the automated browser checks and screenshots.
declare global {
  interface Window {
    __piggies?: () => unknown;
  }
}

window.__piggies = () => ({
  mode,
  level: level.id,
  bench: mode === "build" ? getBuildLayout(viewport.w, viewport.h, insets) : null,
  levelIndex,
  world: worldOfLevel(level).id,
  chapter: chapterOfLevel(level).id,
  camera: { ...camera },
  program: program.map((step) => ({ ...step })),
  groups: groupCounts(parts),
  status: run?.status ?? null,
  time: run?.time ?? 0,
  x: vehicle?.x ?? null,
  y: vehicle?.y ?? null,
  angle: vehicle?.angle ?? null,
  vx: vehicle?.vx ?? null,
  vy: vehicle?.vy ?? null,
  grounded: vehicle?.grounded ?? null,
  seat: vehicle ? seatWorld(vehicle) : null,
  partPositions:
    vehicle?.parts.map((part) => ({
      kind: part.kind,
      attached: part.attached,
      group: part.group,
      x: part.body?.getPosition().x ?? part.wheelBody?.getPosition().x ?? null,
      y: part.body?.getPosition().y ?? part.wheelBody?.getPosition().y ?? null,
    })) ?? [],
  telemetry: vehicle ? { ...vehicle.telemetry } : null,
  balloonState: vehicle?.balloons.map((part) => {
    const position = part.balloonBody?.getPosition();
    return { active: part.active, x: position?.x ?? null, y: position?.y ?? null };
  }) ?? [],
  wingState: vehicle?.wings.map((part) => ({ active: part.active })) ?? [],
  buildPower: analyzeBuild(parts),
  power: vehicle?.power ?? null,
  partCount: parts.length,
  scene: vehicle
    ? {
        hazards: vehicle.scene.hazards.length,
        pods: vehicle.scene.pods.map((pod) => ({ solid: pod.solid, liquid: pod.liquid })),
        triggered: [...vehicle.scene.triggered],
      }
    : null,
  bodyCount: vehicle?.telemetry.bodyCount ?? 0,
  weldCount: vehicle?.telemetry.weldCount ?? 0,
  brokenCount: vehicle?.telemetry.broken ?? 0,
  debrisCount: vehicle?.telemetry.debrisCount ?? 0,
  tntState:
    vehicle?.tnts.map((part) => ({ destroyed: part.destroyed, attached: part.attached })) ?? [],
  springState:
    vehicle?.springs.map((spring) => ({
      compression: spring.compression,
      released: spring.released,
    })) ?? [],
  ropeState: vehicle?.ropes.map((rope) => ({ cut: rope.cut, maxLength: rope.maxLength })) ?? [],
  deviceState: vehicle
    ? {
        tnt: vehicle.tnts.filter((part) => !part.destroyed).length,
        detacher: vehicle.detachers.filter((part) => !part.destroyed).length,
        spring: vehicle.springs.length,
        rope: vehicle.ropes.length,
      }
    : null,
});

requestAnimationFrame(frame);
