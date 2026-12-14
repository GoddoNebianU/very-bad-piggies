import { BALLOON_RADIUS } from "./aero";
import { t } from "./i18n";
import type { Level, PlacedPart } from "./levels";
import { GRID_COLS, GRID_ROWS } from "./levels";
import { CELL, Terrain, findSeat, type AeroTelemetry, type Vehicle } from "./physics";
import { analyzeBuild } from "./power";
import { placementIssue } from "./build-rules";
import {
  isDeviceKind,
  isEngineKind,
  isStructureKind,
  isTopMountedKind,
  isWheelKind,
  PARTS,
  wheelRadius,
  type PartKind,
  type WheelKind,
} from "./parts";

export interface Insets {
  top: number;
  bottom: number;
}

export interface Camera {
  x: number;
  y: number;
}

export interface WorldStar {
  x: number;
  y: number;
  collected: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "dust" | "spark" | "smoke" | "confetti";
  angle: number;
  spin: number;
}

export interface WorldView {
  level: Level;
  terrain: Terrain;
  vehicle: Vehicle;
  camera: Camera;
  stars: WorldStar[];
  particles: Particle[];
  time: number;
  rocketOn: boolean;
  won: boolean;
  reduced: boolean;
  debug: boolean;
}

export interface BuildView {
  level: Level;
  parts: PlacedPart[];
  selected: PartKind | null;
  placementRot: number;
  hover: { col: number; row: number } | null;
  time: number;
  reduced: boolean;
}

export interface BuildLayout {
  cell: number;
  paper: { x: number; y: number; w: number; h: number };
  grid: { x: number; y: number; w: number; h: number };
}

const C = {
  ink: "#2c241b",
  inkSoft: "#655540",
  paper: "#f6eedb",
  paper2: "#ede0c6",
  paper3: "#e3d3b4",
  wood: "#c88f4f",
  wood2: "#9c682f",
  steel: "#9aa3a0",
  steel2: "#6e7874",
  ballast: "#5b503f",
  ballast2: "#3f372c",
  glass: "#c7e0da",
  glass2: "#e6f2ee",
  moss: "#7fa63f",
  moss2: "#557425",
  tomato: "#b8432c",
  wall: "#e8d7b8",
  skyTop: "#e9efda",
  skyMid: "#f4efdd",
  hillsFar: "#d3dec0",
  hillsNear: "#b8c99f",
  dirt: "#8a6a45",
  dirtDeep: "#6d5034",
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const hash = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  filled: boolean,
) {
  ctx.save();
  starPath(ctx, cx, cy, radius, radius * 0.45, rotation);
  ctx.fillStyle = filled ? C.tomato : "rgba(44, 36, 27, 0.06)";
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, radius * 0.13);
  ctx.strokeStyle = filled ? C.ink : "rgba(44, 36, 27, 0.3)";
  ctx.stroke();
  if (filled) {
    ctx.beginPath();
    ctx.arc(cx - radius * 0.22, cy - radius * 0.28, radius * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(246, 238, 219, 0.8)";
    ctx.fill();
  }
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 0.92;
  const border = size * 0.15;
  const inner = w - border * 2;
  const radius = size * 0.08;
  const line = Math.max(1.2, size * 0.042);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - w / 2, w, w, radius);
  ctx.roundRect(x - inner / 2, y - inner / 2, inner, inner, Math.max(2, radius * 0.65));
  ctx.fillStyle = C.wood;
  ctx.fill("evenodd");
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  ctx.strokeStyle = "rgba(44, 36, 27, 0.28)";
  ctx.lineWidth = Math.max(1, size * 0.018);
  const rail = border * 0.5;
  for (const sign of [-1, 1]) {
    const cx = x + sign * (w / 2 - rail);
    ctx.beginPath();
    ctx.moveTo(cx - border * 0.28, y - inner * 0.3);
    ctx.lineTo(cx - border * 0.28, y + inner * 0.3);
    ctx.stroke();
    const cy = y + sign * (w / 2 - rail);
    ctx.beginPath();
    ctx.moveTo(x - inner * 0.3, cy - border * 0.28);
    ctx.lineTo(x + inner * 0.3, cy - border * 0.28);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(44, 36, 27, 0.72)";
  const rivet = Math.max(1, size * 0.026);
  for (const [nx, ny] of [
    [-1, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
  ]) {
    ctx.beginPath();
    ctx.arc(x + nx * (w / 2 - border * 0.55), y + ny * (w / 2 - border * 0.55), rivet, 0, Math.PI * 2);
    ctx.fill();
  }

  const tabW = size * 0.17;
  const tabH = size * 0.075;
  const tabs: Array<[number, number, number, number]> = [
    [x - tabW / 2, y - w / 2 - tabH * 0.55, tabW, tabH],
    [x - tabW / 2, y + w / 2 - tabH * 0.45, tabW, tabH],
    [x - w / 2 - tabH * 0.55, y - tabW / 2, tabH, tabW],
    [x + w / 2 - tabH * 0.45, y - tabW / 2, tabH, tabW],
  ];
  for (const [tx, ty, tw, th] of tabs) {
    ctx.beginPath();
    ctx.rect(tx, ty, tw, th);
    ctx.fillStyle = C.wood2;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.026);
    ctx.strokeStyle = C.ink;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMetal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 0.92;
  const line = Math.max(1.2, size * 0.042);
  const radius = size * 0.05;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - w / 2, w, w, radius);
  ctx.fillStyle = C.steel;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  const inset = w * 0.17;
  ctx.beginPath();
  ctx.roundRect(x - w / 2 + inset, y - w / 2 + inset, w - inset * 2, w - inset * 2, radius * 0.6);
  ctx.fillStyle = C.steel2;
  ctx.fill();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.5)";
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.stroke();

  ctx.strokeStyle = "rgba(246, 238, 219, 0.5)";
  ctx.lineWidth = Math.max(1, size * 0.02);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.4, y - w * 0.36);
  ctx.lineTo(x - w * 0.36, y + w * 0.4);
  ctx.moveTo(x + w * 0.3, y - w * 0.4);
  ctx.lineTo(x + w * 0.34, y + w * 0.36);
  ctx.stroke();

  ctx.fillStyle = C.ink;
  const rivet = Math.max(1, size * 0.03);
  for (const [nx, ny] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.arc(x + nx * w * 0.34, y + ny * w * 0.34, rivet, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBallast(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 0.92;
  const line = Math.max(1.2, size * 0.042);
  const radius = size * 0.06;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - w / 2, w, w, radius);
  ctx.fillStyle = C.ballast;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = "rgba(246, 238, 219, 0.18)";
  ctx.lineWidth = Math.max(1, size * 0.028);
  for (let offset = -w; offset <= w; offset += w * 0.22) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + offset, y + w / 2);
    ctx.lineTo(x - w / 2 + offset + w, y - w / 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - w / 2, w, w, radius);
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - w / 2 + w * 0.12, y - w / 2 + w * 0.12, w * 0.76, w * 0.76, radius * 0.6);
  ctx.strokeStyle = "rgba(246, 238, 219, 0.32)";
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.stroke();
  ctx.fillStyle = C.ballast2;
  const lug = size * 0.07;
  for (const [nx, ny] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.arc(x + nx * w * 0.3, y + ny * w * 0.3, lug, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(1, size * 0.02);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGlassBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 0.92;
  const line = Math.max(1.2, size * 0.036);
  const radius = size * 0.045;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - w / 2, w, w, radius);
  ctx.fillStyle = C.glass;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(x - w / 2 + w * 0.1, y - w / 2 + w * 0.1, w * 0.8, w * 0.8, radius * 0.5);
  ctx.fillStyle = C.glass2;
  ctx.fill();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.35)";
  ctx.lineWidth = Math.max(1, size * 0.018);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - w * 0.26, y + w * 0.16);
  ctx.lineTo(x + w * 0.1, y - w * 0.3);
  ctx.moveTo(x - w * 0.3, y + w * 0.32);
  ctx.lineTo(x - w * 0.12, y + w * 0.14);
  ctx.stroke();

  ctx.strokeStyle = "rgba(44, 36, 27, 0.22)";
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.08, y - w * 0.4);
  ctx.lineTo(x - w * 0.02, y + w * 0.4);
  ctx.stroke();
  ctx.restore();
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  spin: number,
  kind: WheelKind = "wheel",
) {
  const r = size * (0.44 * wheelRadius(kind)) / 0.3;
  const line = Math.max(1.2, size * 0.045);
  const metal = kind === "wheelPowered";
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - size * 0.045, y - size * 0.5, size * 0.09, size * 0.26);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.translate(x, y);
  ctx.rotate(-spin);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = metal ? "#5d6663" : "#3a3026";
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  if (metal) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.strokeStyle = C.moss2;
    ctx.lineWidth = Math.max(1.6, size * 0.05);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.lineWidth = Math.max(1.1, size * 0.035);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.5)";
  ctx.lineWidth = Math.max(1, size * 0.026);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.2, Math.sin(angle) * r * 0.2);
    ctx.lineTo(Math.cos(angle) * r * 0.5, Math.sin(angle) * r * 0.5);
    ctx.stroke();
  }
  if (metal) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.22, 0);
    ctx.lineTo(r * 0.22, 0);
    ctx.moveTo(0, -r * 0.22);
    ctx.lineTo(0, r * 0.22);
    ctx.strokeStyle = C.moss2;
    ctx.lineWidth = Math.max(1.4, size * 0.045);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.restore();
}

function drawEngine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  variant: "small" | "medium" | "big",
) {
  const s = size * (variant === "small" ? 0.68 : variant === "big" ? 0.9 : 0.8);
  const line = Math.max(1.2, size * 0.045);
  const body = variant === "small" ? C.moss2 : variant === "big" ? C.moss2 : C.moss;
  ctx.save();
  roundRect(ctx, x - s / 2, y - s * 0.38, s, s * 0.76, size * 0.09);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  if (variant === "big") {
    for (const dx of [s * 0.05, s * 0.3]) {
      ctx.beginPath();
      ctx.arc(x + dx, y, s * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = C.paper2;
      ctx.fill();
      ctx.lineWidth = Math.max(1, size * 0.03);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + dx, y, s * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = C.ink;
      ctx.fill();
    }
  } else {
    const radius = variant === "small" ? s * 0.16 : s * 0.2;
    const cx = x + s * (variant === "small" ? 0.14 : 0.17);
    ctx.beginPath();
    ctx.arc(cx, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = C.paper2;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, y, radius * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = C.ink;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.rect(x - s * 0.43, y - s * 0.5, s * 0.2, s * 0.2);
  ctx.fillStyle = C.wood;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  const pipeCount = variant === "big" ? 2 : 1;
  for (let i = 0; i < pipeCount; i++) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.44, y + s * (0.08 + i * 0.14));
    ctx.lineTo(x - s * (0.62 + i * 0.02), y + s * (0.08 + i * 0.14));
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(1.4, size * 0.05);
    ctx.lineCap = "round";
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.rect(x - size * 0.17, y + s * 0.34, size * 0.34, size * 0.14);
  ctx.fillStyle = C.wood2;
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.restore();
}

function drawWing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 1.02;
  const h = size * 0.3;
  const line = Math.max(1.2, size * 0.035);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w * 0.48, y - h * 0.02);
  ctx.quadraticCurveTo(x - w * 0.2, y - h * 0.82, x + w * 0.5, y - h * 0.12);
  ctx.quadraticCurveTo(x + w * 0.26, y + h * 0.58, x - w * 0.2, y + h * 0.3);
  ctx.closePath();
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.48, y - h * 0.12);
  ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.2, x + w * 0.12, y + h * 0.38);
  ctx.strokeStyle = C.moss;
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.stroke();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.36)";
  ctx.lineWidth = Math.max(1, size * 0.018);
  for (let i = -2; i <= 2; i++) {
    const rx = x + i * w * 0.19;
    ctx.beginPath();
    ctx.moveTo(rx, y - h * 0.35);
    ctx.lineTo(rx + w * 0.02, y + h * 0.25);
    ctx.stroke();
  }
  ctx.fillStyle = C.wood;
  ctx.beginPath();
  ctx.rect(x - size * 0.035, y + h * 0.2, size * 0.07, size * 0.4);
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.026);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.restore();
}

function drawTail(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const line = Math.max(1.2, size * 0.04);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - size * 0.04, y + size * 0.2);
  ctx.quadraticCurveTo(x + size * 0.02, y - size * 0.42, x + size * 0.18, y - size * 0.5);
  ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.18, x + size * 0.3, y + size * 0.22);
  ctx.closePath();
  ctx.fillStyle = C.moss;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - size * 0.04, y - size * 0.02);
  ctx.quadraticCurveTo(x + size * 0.18, y - size * 0.08, x + size * 0.3, y + size * 0.18);
  ctx.strokeStyle = "rgba(44, 36, 27, 0.35)";
  ctx.lineWidth = Math.max(1, size * 0.018);
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x - size * 0.035, y + size * 0.18, size * 0.07, size * 0.4);
  ctx.fillStyle = C.wood;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.026);
  ctx.stroke();
  ctx.restore();
}

function drawBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, time: number) {
  const sway = Math.sin(time * 1.7 + x * 0.02) * size * 0.03;
  const top = y - size * 1.18 + sway;
  const rx = size * 0.31;
  const ry = size * 0.38;
  const line = Math.max(1.1, size * 0.04);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.46);
  ctx.quadraticCurveTo(x + sway * 2, y - size * 0.35, x + sway, top + ry * 0.72);
  ctx.strokeStyle = "rgba(44, 36, 27, 0.7)";
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + sway, top, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + sway - rx * 0.32, top - ry * 0.26, rx * 0.24, ry * 0.32, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(246, 238, 219, 0.55)";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + sway - rx * 0.2, top + ry * 0.9);
  ctx.lineTo(x + sway, top + ry * 1.12);
  ctx.lineTo(x + sway + rx * 0.2, top + ry * 0.9);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.025);
  ctx.stroke();
  ctx.restore();
}

function drawTetheredBalloon(
  ctx: CanvasRenderingContext2D,
  mountX: number,
  mountY: number,
  balloonX: number,
  balloonY: number,
  radius: number,
  time: number,
  active: boolean,
) {
  const sway = Math.sin(time * 1.5 + mountX * 0.01) * radius * 0.045;
  const cx = balloonX + sway;
  const cy = balloonY;
  const dx = mountX - cx;
  const dy = mountY - cy;
  const distance = Math.max(0.001, Math.hypot(dx, dy));
  const attachX = cx + (dx / distance) * radius * 0.94;
  const attachY = cy + (dy / distance) * radius * 0.94;
  const line = Math.max(1.2, radius * 0.055);

  ctx.save();
  if (!active) ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(mountX, mountY);
  ctx.quadraticCurveTo((mountX + attachX) / 2 + sway * 0.6, (mountY + attachY) / 2, attachX, attachY);
  ctx.strokeStyle = "rgba(44, 36, 27, 0.72)";
  ctx.lineWidth = Math.max(1, radius * 0.035);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 1.08, 0, 0, Math.PI * 2);
  ctx.fillStyle = active ? C.tomato : C.paper3;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = line;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.32, cy - radius * 0.3, radius * 0.24, radius * 0.33, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(246, 238, 219, 0.58)";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(attachX - radius * 0.16, attachY - radius * 0.08);
  ctx.lineTo(attachX, attachY + (dy / distance) * -radius * 0.16);
  ctx.lineTo(attachX + radius * 0.16, attachY - radius * 0.08);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, radius * 0.04);
  ctx.stroke();
  ctx.restore();
}

function drawAeroDebug(
  ctx: CanvasRenderingContext2D,
  insets: Insets,
  telemetry: AeroTelemetry,
) {
  const rows: Array<[string, string]> = [
    [t("debug.drive"), `${telemetry.drivePower.toFixed(0)} W · ${telemetry.driveTorque.toFixed(1)} N·m`],
    [t("debug.topSpeed"), `${telemetry.topSpeed.toFixed(1)} m/s`],
    [t("debug.driven"), `${telemetry.drivenWheels} / ${telemetry.drivenWheels + telemetry.blockedWheels}`],
    [t("debug.slip"), `${telemetry.slip.toFixed(2)} m/s`],
    [t("debug.speed"), `${telemetry.airspeed.toFixed(1)} m/s`],
    [t("debug.aoa"), `${((telemetry.aoa * 180) / Math.PI).toFixed(1)}°`],
    [t("debug.lift"), `${telemetry.lift.toFixed(0)} N`],
    [t("debug.drag"), `${telemetry.drag.toFixed(0)} N`],
    [t("debug.buoyancy"), `${telemetry.netBuoyancy.toFixed(0)} N`],
    [t("debug.mass"), `${telemetry.mass.toFixed(2)} kg`],
    [t("debug.thrust"), `${telemetry.thrust.toFixed(0)} N · T/W ${telemetry.twr.toFixed(2)}`],
  ];
  const x = 14;
  const y = insets.top + 8;
  const width = 238;
  const lineHeight = 18;
  const height = rows.length * lineHeight + 30;

  ctx.save();
  roundRect(ctx, x, y, width, height, 8);
  ctx.fillStyle = "rgba(246, 238, 219, 0.93)";
  ctx.fill();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.font = `700 12px "Noto Sans CJK SC", system-ui, sans-serif`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(t("debug.title"), x + 10, y + 8);
  ctx.font = `500 12px "Noto Sans CJK SC", system-ui, sans-serif`;
  rows.forEach(([label, value], index) => {
    const rowY = y + 26 + index * lineHeight;
    ctx.fillStyle = C.inkSoft;
    ctx.textAlign = "left";
    ctx.fillText(label, x + 10, rowY);
    ctx.fillStyle = C.ink;
    ctx.textAlign = "right";
    ctx.fillText(value, x + width - 10, rowY);
  });
  ctx.restore();
}

function drawRocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  firing: boolean,
  time: number,
) {
  const w = size * 0.9;
  const h = size * 0.42;
  const line = Math.max(1.2, size * 0.04);
  ctx.save();
  ctx.translate(x, y);
  if (firing) {
    const flame = size * (0.5 + Math.sin(time * 35) * 0.12);
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.24);
    ctx.lineTo(-w * 0.42 - flame, 0);
    ctx.lineTo(-w * 0.42, h * 0.24);
    ctx.closePath();
    ctx.fillStyle = C.tomato;
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.11);
    ctx.lineTo(-w * 0.42 - flame * 0.55, 0);
    ctx.lineTo(-w * 0.42, h * 0.11);
    ctx.closePath();
    ctx.fillStyle = "#f3d58b";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.rect(-size * 0.2, h * 0.26, size * 0.4, size * 0.24);
  ctx.fillStyle = C.wood2;
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.3);
  ctx.lineTo(w * 0.2, -h * 0.3);
  ctx.quadraticCurveTo(w * 0.52, 0, w * 0.2, h * 0.3);
  ctx.lineTo(-w * 0.42, h * 0.3);
  ctx.closePath();
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.2, -h * 0.3);
  ctx.quadraticCurveTo(w * 0.52, 0, w * 0.2, h * 0.3);
  ctx.closePath();
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.3);
  ctx.lineTo(-w * 0.58, -h * 0.55);
  ctx.lineTo(-w * 0.25, -h * 0.3);
  ctx.moveTo(-w * 0.4, h * 0.3);
  ctx.lineTo(-w * 0.58, h * 0.55);
  ctx.lineTo(-w * 0.25, h * 0.3);
  ctx.fillStyle = C.moss2;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.028);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.03, 0, h * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.restore();
}

function drawUmbrella(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 1.02;
  const top = y - size * 0.62;
  const line = Math.max(1.2, size * 0.04);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top + size * 0.16);
  ctx.quadraticCurveTo(x - w / 2, top - size * 0.38, x, top - size * 0.4);
  ctx.quadraticCurveTo(x + w / 2, top - size * 0.38, x + w / 2, top + size * 0.16);
  for (let i = 0; i < 4; i++) {
    const endX = x + w / 2 - (w / 4) * i;
    const midX = endX - w / 8;
    ctx.quadraticCurveTo(midX, top + size * 0.03, endX - w / 4, top + size * 0.16);
  }
  ctx.closePath();
  ctx.fillStyle = C.moss;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, top - size * 0.4);
  ctx.lineTo(x, y + size * 0.32);
  ctx.quadraticCurveTo(x + size * 0.14, y + size * 0.5, x + size * 0.16, y + size * 0.34);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.4, size * 0.035);
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = "rgba(246, 238, 219, 0.58)";
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.16, top - size * 0.28);
  ctx.quadraticCurveTo(x - w * 0.08, top, x - w * 0.1, top + size * 0.05);
  ctx.moveTo(x + w * 0.16, top - size * 0.28);
  ctx.quadraticCurveTo(x + w * 0.08, top, x + w * 0.1, top + size * 0.05);
  ctx.stroke();
  ctx.restore();
}

function drawPig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  options: { blink: boolean; goggles: boolean; bounce: number },
) {
  const s = size;
  const line = Math.max(1.2, s * 0.035);
  const bounce = options.bounce * s * 0.02;
  ctx.save();
  ctx.translate(x, y - bounce * s * 0.01);
  const bodyY = -s * 0.34;
  const headY = -s * 0.66;
  const headR = s * 0.24;

  ctx.fillStyle = C.moss;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = line;

  ctx.beginPath();
  ctx.ellipse(-s * 0.02, bodyY, s * 0.27, s * 0.23, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (const dx of [-0.13, 0.1]) {
    ctx.beginPath();
    ctx.ellipse(dx * s + s * 0.02, -s * 0.14, s * 0.075, s * 0.11, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = C.moss;
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(-0.19 * s, headY - 0.16 * s, s * 0.095, 0, Math.PI * 2);
  ctx.arc(0.21 * s, headY - 0.18 * s, s * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = C.moss;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(s * 0.025, headY, headR, headR * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = C.moss;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(s * 0.2, headY + s * 0.04, s * 0.12, s * 0.085, 0.05, 0, Math.PI * 2);
  ctx.fillStyle = "#a9c96b";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.arc(s * 0.17, headY + s * 0.025, s * 0.018, 0, Math.PI * 2);
  ctx.arc(s * 0.237, headY + s * 0.025, s * 0.018, 0, Math.PI * 2);
  ctx.fill();

  const eyeY = headY - s * 0.08;
  for (const dx of [0.045, 0.145]) {
    ctx.beginPath();
    ctx.arc(dx * s, eyeY, s * 0.055, 0, Math.PI * 2);
    ctx.fillStyle = C.paper;
    ctx.fill();
    ctx.lineWidth = Math.max(1, line * 0.8);
    ctx.stroke();
    ctx.beginPath();
    if (options.blink) {
      ctx.moveTo(dx * s - s * 0.03, eyeY);
      ctx.lineTo(dx * s + s * 0.03, eyeY);
      ctx.stroke();
    } else {
      ctx.arc(dx * s + s * 0.018, eyeY + s * 0.005, s * 0.022, 0, Math.PI * 2);
      ctx.fillStyle = C.ink;
      ctx.fill();
    }
  }

  ctx.beginPath();
  ctx.moveTo(s * 0.1, headY + s * 0.18);
  ctx.quadraticCurveTo(s * 0.16, headY + s * 0.21, s * 0.22, headY + s * 0.17);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.lineCap = "round";
  ctx.stroke();

  if (options.goggles) {
    ctx.beginPath();
    ctx.moveTo(-0.2 * s, headY - s * 0.16);
    ctx.quadraticCurveTo(s * 0.02, headY - s * 0.24, s * 0.23, headY - s * 0.17);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.stroke();
    for (const dx of [-0.08, 0.09]) {
      ctx.beginPath();
      ctx.arc(dx * s, headY - s * 0.2, s * 0.07, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(246, 238, 219, 0.75)";
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, s * 0.028);
      ctx.strokeStyle = C.ink;
      ctx.stroke();
    }
  }

  ctx.beginPath();
  ctx.moveTo(-s * 0.02, -s * 0.12);
  ctx.lineTo(-s * 0.1, 0);
  ctx.moveTo(s * 0.06, -s * 0.12);
  ctx.lineTo(s * 0.14, 0);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, line * 0.9);
  ctx.stroke();
  ctx.restore();
}

function drawTnt(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size * 0.62;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = C.tomato;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.4, s * 0.07);
  roundRect(ctx, -s * 0.5, -s * 0.42, s, s * 0.84, s * 0.07);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.1);
  ctx.lineTo(s * 0.5, -s * 0.1);
  ctx.moveTo(-s * 0.5, s * 0.16);
  ctx.lineTo(s * 0.5, s * 0.16);
  ctx.strokeStyle = "rgba(44, 36, 27, 0.55)";
  ctx.lineWidth = Math.max(1, s * 0.045);
  ctx.stroke();
  ctx.fillStyle = C.paper;
  ctx.font = `700 ${Math.max(7, s * 0.26)}px Fredoka, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TNT", 0, s * 0.01);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.quadraticCurveTo(s * 0.18, -s * 0.62, s * 0.04, -s * 0.74);
  ctx.strokeStyle = C.paper2;
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawSpring(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.6, s * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const px = -s * 0.42 + s * 0.84 * t;
    const py = (i % 2 === 0 ? -1 : 1) * s * 0.26;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = C.moss2;
  roundRect(ctx, -s * 0.5, s * 0.3, s, s * 0.18, s * 0.05);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.stroke();
  ctx.fillStyle = C.paper2;
  roundRect(ctx, -s * 0.48, -s * 0.42, s * 0.96, s * 0.16, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSpringCup(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = C.paper2;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, s * 0.1);
  roundRect(ctx, -s * 0.5, -s * 0.16, s, s * 0.32, s * 0.08);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDetacher(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = C.moss2;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, s * 0.12);
  roundRect(ctx, -s * 0.5, -s * 0.24, s, s * 0.48, s * 0.1);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, 0);
  ctx.lineTo(s * 0.18, 0);
  ctx.setLineDash([s * 0.12, s * 0.12]);
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.strokeStyle = C.tomato;
  ctx.stroke();
  ctx.restore();
}

function drawRope(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
) {
  ctx.save();
  ctx.strokeStyle = C.inkSoft;
  ctx.lineWidth = Math.max(1.2, width);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + Math.abs(x2 - x1) * 0.08, x2, y2);
  ctx.stroke();
  ctx.strokeStyle = C.paper2;
  ctx.lineWidth = Math.max(0.7, width * 0.45);
  ctx.setLineDash([width * 2, width * 2]);
  ctx.stroke();
  ctx.restore();
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  kind: PartKind,
  x: number,
  y: number,
  size: number,
  spin: number,
  time: number,
  firing: boolean,
  quarter = 0,
  scale = 1,
) {
  const s = size * scale;
  if (isWheelKind(kind)) {
    drawWheel(ctx, x, y, s, spin, kind);
    return;
  }
  if (kind === "balloon") {
    drawBalloon(ctx, x, y, s, time);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-quarter * Math.PI) / 2);
  if (kind === "frame") drawFrame(ctx, 0, 0, s);
  else if (kind === "metal") drawMetal(ctx, 0, 0, s);
  else if (kind === "ballast") drawBallast(ctx, 0, 0, s);
  else if (kind === "glass") drawGlassBlock(ctx, 0, 0, s);
  else if (kind === "engineSmall") drawEngine(ctx, 0, 0, s, "small");
  else if (kind === "engine") drawEngine(ctx, 0, 0, s, "medium");
  else if (kind === "engineBig") drawEngine(ctx, 0, 0, s, "big");
  else if (kind === "rocket") drawRocket(ctx, 0, 0, s, firing, time);
  else if (kind === "wing") drawWing(ctx, 0, 0, s);
  else if (kind === "tail") drawTail(ctx, 0, 0, s);
  else if (kind === "tnt") drawTnt(ctx, 0, 0, s);
  else if (kind === "spring") drawSpring(ctx, 0, 0, s);
  else if (kind === "detacher") drawDetacher(ctx, 0, 0, s);
  else if (kind === "rope") {
    // Ropes are drawn as links between anchors, not as a grid part.
  } else drawUmbrella(ctx, 0, 0, s);
  ctx.restore();
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, alpha: number) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, width, width * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(44, 36, 27, ${alpha})`;
  ctx.fill();
  ctx.restore();
}

function drawCake(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number) {
  const w = scale * 1.5;
  const h = scale * 1.15;
  const line = Math.max(1.6, scale * 0.055);
  ctx.save();
  ctx.translate(x, y);
  drawShadow(ctx, 0, 0, w * 0.65, 0.16);

  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.7, w * 0.14, 0, 0, Math.PI * 2);
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = line;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-w / 2, -h * 0.48, w, h * 0.48, scale * 0.12);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-w * 0.36, -h * 0.9, w * 0.72, h * 0.46, scale * 0.1);
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.42);
  ctx.quadraticCurveTo(-w * 0.3, -h * 0.33, -w * 0.1, -h * 0.45);
  ctx.quadraticCurveTo(w * 0.1, -h * 0.57, w * 0.3, -h * 0.4);
  ctx.quadraticCurveTo(w * 0.43, -h * 0.32, w / 2, -h * 0.42);
  ctx.strokeStyle = C.tomato;
  ctx.lineWidth = Math.max(3, scale * 0.14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.84);
  ctx.quadraticCurveTo(-w * 0.15, -h * 0.76, 0, -h * 0.87);
  ctx.quadraticCurveTo(w * 0.16, -h * 0.97, w * 0.36, -h * 0.82);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -h * 0.9);
  ctx.lineTo(0, -h * 1.17);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(2, scale * 0.045);
  ctx.stroke();
  const flicker = 1 + Math.sin(time * 8) * 0.1;
  ctx.beginPath();
  ctx.ellipse(0, -h * 1.2, scale * 0.055 * flicker, scale * 0.09 * flicker, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#f3d58b";
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, scale * 0.025);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -h * 0.97, scale * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, scale * 0.03);
  ctx.stroke();
  ctx.restore();
}

function drawGrassTufts(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
  camera: Camera,
  w: number,
  zoom: number,
  toScreenY: (worldY: number) => number,
  centerX: number,
) {
  const startWorld = camera.x - (centerX / zoom) - 2;
  const endWorld = camera.x + ((w - centerX) / zoom) + 2;
  ctx.save();
  ctx.strokeStyle = C.moss2;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let wx = Math.floor(startWorld); wx <= endWorld; wx += 1) {
    if (hash(wx * 3.7) < 0.5) continue;
    const sx = centerX + (wx - camera.x) * zoom;
    const sy = toScreenY(terrain.height(wx));
    const lean = (hash(wx * 9.1) - 0.5) * 4;
    ctx.beginPath();
    ctx.moveTo(sx - 2, sy + 2);
    ctx.lineTo(sx + lean, sy - 5 - hash(wx) * 4);
    ctx.moveTo(sx + 2, sy + 2);
    ctx.lineTo(sx + lean + 3, sy - 3 - hash(wx * 2) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function getBuildLayout(w: number, h: number, insets: Insets): BuildLayout {
  const availW = Math.max(240, w - 26);
  const availH = Math.max(220, h - insets.top - insets.bottom);
  const cell = clamp(Math.min(availW / 9.4, availH / 8.4), 28, 64);
  const pad = cell * 0.66;
  const header = cell * 0.52;
  const paperW = GRID_COLS * cell + pad * 2;
  const paperH = GRID_ROWS * cell + pad * 2 + header;
  const paperX = (w - paperW) / 2;
  const paperY = insets.top + Math.max(0, (availH - paperH) / 2);
  return {
    cell,
    paper: { x: paperX, y: paperY, w: paperW, h: paperH },
    grid: {
      x: paperX + pad,
      y: paperY + pad + header,
      w: GRID_COLS * cell,
      h: GRID_ROWS * cell,
    },
  };
}

export function cellAt(
  layout: BuildLayout,
  x: number,
  y: number,
): { col: number; row: number } | null {
  const col = Math.floor((x - layout.grid.x) / layout.cell);
  const row = Math.floor((y - layout.grid.y) / layout.cell);
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  return { col, row };
}

export function drawBuild(ctx: CanvasRenderingContext2D, w: number, h: number, view: BuildView, insets: Insets) {
  const { cell, paper, grid } = getBuildLayout(w, h, insets);
  const time = view.reduced ? 0 : view.time;

  ctx.save();
  ctx.fillStyle = C.wall;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(44, 36, 27, 0.055)";
  ctx.lineWidth = 2;
  for (let x = 60; x < w; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 30, h);
    ctx.stroke();
  }

  drawShadow(ctx, paper.x + 10, paper.y + paper.h + 3, paper.w * 0.5, 0.14);

  roundRect(ctx, paper.x, paper.y, paper.w, paper.h, cell * 0.16);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, cell * 0.045);
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  ctx.fillStyle = "rgba(227, 211, 180, 0.9)";
  ctx.strokeStyle = "rgba(44, 36, 27, 0.2)";
  ctx.lineWidth = 1.2;
  for (const [tx, rot] of [
    [paper.x + cell * 0.6, -0.12],
    [paper.x + paper.w - cell * 1.4, 0.1],
  ]) {
    ctx.save();
    ctx.translate(tx + cell * 0.4, paper.y - cell * 0.02);
    ctx.rotate(rot);
    ctx.fillRect(-cell * 0.42, 0, cell * 0.84, cell * 0.22);
    ctx.strokeRect(-cell * 0.42, 0, cell * 0.84, cell * 0.22);
    ctx.restore();
  }

  ctx.fillStyle = C.inkSoft;
  ctx.font = `600 ${Math.max(11, cell * 0.24)}px ${"Fredoka"}, "Noto Sans CJK SC", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `${t(view.level.nameKey)} · ${t("build.sheetTitle")}`,
    paper.x + cell * 0.66,
    paper.y + cell * 0.5,
  );

  ctx.strokeStyle = "rgba(44, 36, 27, 0.13)";
  ctx.lineWidth = 1;
  for (let c = 0; c <= GRID_COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(grid.x + c * cell, grid.y);
    ctx.lineTo(grid.x + c * cell, grid.y + grid.h);
    ctx.stroke();
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(grid.x, grid.y + r * cell);
    ctx.lineTo(grid.x + grid.w, grid.y + r * cell);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(44, 36, 27, 0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(grid.x, grid.y, grid.w, grid.h);

  if (view.parts.length === 0) {
    ctx.save();
    ctx.strokeStyle = "rgba(85, 116, 37, 0.36)";
    ctx.lineWidth = Math.max(1.6, cell * 0.03);
    ctx.setLineDash([cell * 0.12, cell * 0.1]);
    for (const [col, row] of [
      [2, 2],
      [3, 2],
      [4, 2],
      [2, 3],
      [4, 3],
    ]) {
      roundRect(
        ctx,
        grid.x + col * cell + cell * 0.12,
        grid.y + row * cell + cell * 0.12,
        cell * 0.76,
        cell * 0.76,
        cell * 0.08,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  const hoverCell = view.hover;
  let hoverValid = false;
  let hoverLabel = "";
  if (hoverCell) {
    const structureHere = view.parts.find(
      (part) =>
        isStructureKind(part.kind) && part.col === hoverCell.col && part.row === hoverCell.row,
    );
    const engineHere = view.parts.find(
      (part) => isEngineKind(part.kind) && part.col === hoverCell.col && part.row === hoverCell.row,
    );
    const topHere = view.parts.find(
      (part) => isTopMountedKind(part.kind) && part.col === hoverCell.col && part.row === hoverCell.row,
    );
    const wheelHere = view.parts.find(
      (part) => isWheelKind(part.kind) && part.col === hoverCell.col && part.row === hoverCell.row,
    );
    const rocketHere = view.parts.find(
      (part) => part.kind === "rocket" && part.col === hoverCell.col && part.row === hoverCell.row,
    );
    const gearHere = view.parts.find(
      (part) =>
        (part.kind === "tnt" ||
          part.kind === "spring" ||
          part.kind === "detacher" ||
          part.kind === "rope") &&
        part.col === hoverCell.col &&
        part.row === hoverCell.row,
    );
    const hasPart = Boolean(
      structureHere || engineHere || topHere || wheelHere || rocketHere || gearHere,
    );
    const selected = view.selected;
    const issue = (kind: PartKind) => {
      const key = placementIssue(view.parts, kind, hoverCell.col, hoverCell.row, view.placementRot);
      return key ? t(key, { name: t(PARTS[kind].nameKey) }) : "";
    };

    if (!selected) {
      hoverValid = !hasPart;
      hoverLabel = hasPart ? t("render.takeBack") : "";
    } else if (isStructureKind(selected)) {
      hoverValid = !hasPart;
      hoverLabel = hasPart ? t("render.takeBack") : "";
    } else if (isEngineKind(selected)) {
      hoverValid = engineHere ? true : !hasPart && !issue(selected);
      hoverLabel = engineHere
        ? t("render.takeBack")
        : hasPart
          ? t("render.engineInside")
          : issue(selected);
    } else if (selected === "rope") {
      hoverValid = hasPart;
      hoverLabel = hasPart ? "" : t("render.ropeAnchor");
    } else if (isWheelKind(selected) || selected === "rocket" || selected === "tnt" || selected === "spring" || selected === "detacher") {
      const removable = wheelHere || rocketHere || gearHere || topHere;
      hoverValid = removable ? true : !hasPart && !issue(selected);
      hoverLabel = removable
        ? t("render.takeBack")
        : structureHere || engineHere
          ? t("render.notInside")
          : issue(selected);
    } else {
      const removable = topHere || wheelHere || rocketHere || gearHere;
      hoverValid = removable ? true : !hasPart && !issue(selected);
      hoverLabel = removable
        ? t("render.takeBack")
        : structureHere || engineHere
          ? t("render.mountTop")
          : issue(selected);
    }

    ctx.save();
    roundRect(
      ctx,
      grid.x + hoverCell.col * cell + 2,
      grid.y + hoverCell.row * cell + 2,
      cell - 4,
      cell - 4,
      cell * 0.1,
    );
    ctx.fillStyle = hoverValid ? "rgba(127, 166, 63, 0.2)" : "rgba(184, 67, 44, 0.14)";
    ctx.fill();
    ctx.strokeStyle = hoverValid ? C.moss2 : C.tomato;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    if (hoverLabel) {
      ctx.save();
      ctx.fillStyle = C.tomato;
      ctx.font = `600 ${Math.max(10, cell * 0.2)}px "Noto Sans CJK SC", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(hoverLabel, grid.x + (hoverCell.col + 0.5) * cell, grid.y + (hoverCell.row + 1) * cell + 4);
      ctx.restore();
    }
  }

  const ordered = [...view.parts].sort((a, b) => {
    const rank = (kind: PartKind) =>
      isStructureKind(kind) ? 0 : isEngineKind(kind) ? 1 : isWheelKind(kind) ? 2 : 3;
    return rank(a.kind) - rank(b.kind) || a.row - b.row || a.col - b.col;
  });
  const cellCentre = (col: number, row: number) => ({
    x: grid.x + (col + 0.5) * cell,
    y: grid.y + (row + 0.5) * cell,
  });
  for (const part of ordered) {
    if (part.kind === "rope") continue;
    const { x, y } = cellCentre(part.col, part.row);
    const quarter = part.rot ?? 0;
    if (isEngineKind(part.kind)) {
      drawPart(ctx, part.kind, x, y, cell, 0, time, false, quarter, 0.5);
    } else if (isTopMountedKind(part.kind) || part.kind === "rocket") {
      drawPart(ctx, part.kind, x, y, cell, 0, time, false, quarter, 0.8);
    } else {
      drawPart(ctx, part.kind, x, y, cell, 0, time, false, quarter);
    }
  }
  const power = analyzeBuild(view.parts);
  for (const wheel of power.wheelDrive) {
    const part = view.parts[wheel.index];
    if (!part || !isWheelKind(part.kind)) continue;
    const centre = cellCentre(part.col, part.row);
    const radius = Math.max(5, (wheel.radius / CELL) * cell + 3);
    ctx.save();
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = wheel.driven
      ? C.moss2
      : wheel.driveRatio > 0
        ? C.tomato
        : "rgba(44, 36, 27, 0.25)";
    ctx.lineWidth = wheel.driven ? 2.6 : 1.6;
    if (!wheel.driven) ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.restore();
  }
  for (const part of view.parts) {
    if (part.kind !== "rope" || part.linkCol === undefined || part.linkRow === undefined) continue;
    const a = cellCentre(part.col, part.row);
    const b = cellCentre(part.linkCol, part.linkRow);
    drawRope(ctx, a.x, a.y, b.x, b.y, Math.max(1.2, cell * 0.045));
  }

  if (hoverCell && view.selected && hoverValid) {
    const x = grid.x + (hoverCell.col + 0.5) * cell;
    const y = grid.y + (hoverCell.row + 0.5) * cell;
    ctx.save();
    ctx.globalAlpha = 0.6;
    if (isEngineKind(view.selected)) {
      drawPart(ctx, view.selected, x, y, cell, 0, time, false, view.placementRot, 0.5);
    } else if (isTopMountedKind(view.selected) || view.selected === "rocket") {
      drawPart(ctx, view.selected, x, y, cell, 0, time, false, view.placementRot, 0.8);
    } else if (view.selected === "rope") {
      // The second click is the anchor; no ghost for a link part.
    } else {
      drawPart(ctx, view.selected, x, y, cell, 0, time, false, view.placementRot);
    }
    ctx.restore();
  }

  const seat = findSeat(view.parts);
  if (seat) {
    const x = grid.x + (seat.col + 0.5) * cell;
    const y = grid.y + seat.row * cell + cell * 0.08;
    drawPig(ctx, x, y, cell * 0.9, {
      blink: !view.reduced && Math.sin(time * 1.7) > 0.985,
      goggles: true,
      bounce: Math.sin(time * 2.2),
    });
  }

  ctx.fillStyle = "rgba(101, 85, 64, 0.82)";
  ctx.font = `500 ${Math.max(10, cell * 0.2)}px "Noto Sans CJK SC", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(
    t("render.footer"),
    grid.x + grid.w / 2,
    paper.y + paper.h - cell * 0.43,
  );
  ctx.restore();
}

function drawMenuSceneBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  reduced: boolean,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, C.skyTop);
  sky.addColorStop(0.58, C.skyMid);
  sky.addColorStop(1, "#eee3c9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.73;
  const sunY = h * 0.2;
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(w, h) * 0.075, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(243, 213, 139, 0.62)";
  ctx.fill();

  const drift = reduced ? 0 : time * 5;
  ctx.fillStyle = "rgba(252, 247, 235, 0.85)";
  ctx.strokeStyle = "rgba(44, 36, 27, 0.09)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const baseX = ((i * 0.27 + 0.08) * w + drift * (0.3 + i * 0.06)) % (w + 340) - 170;
    const baseY = h * (0.13 + (i % 3) * 0.07);
    const size = 26 + (i % 3) * 12;
    ctx.beginPath();
    ctx.ellipse(baseX, baseY, size * 1.7, size * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(baseX + size * 0.9, baseY - size * 0.2, size, size * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(baseX - size * 0.8, baseY - size * 0.1, size * 0.9, size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const groundY = h * 0.7;
  ctx.beginPath();
  ctx.moveTo(-20, h + 20);
  ctx.lineTo(-20, groundY);
  for (let x = -20; x <= w + 20; x += 24) {
    const y = groundY + Math.sin(x * 0.004 + 1.2) * 24 + Math.sin(x * 0.011) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 20, h + 20);
  ctx.closePath();
  ctx.fillStyle = C.dirt;
  ctx.fill();
  ctx.strokeStyle = C.moss2;
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-20, groundY - 50);
  for (let x = -20; x <= w + 20; x += 30) {
    const y = groundY - 70 + Math.sin(x * 0.006 + 0.6) * 45 + Math.sin(x * 0.002) * 26;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 20, h);
  ctx.lineTo(-20, h);
  ctx.closePath();
  ctx.fillStyle = "rgba(184, 201, 159, 0.7)";
  ctx.fill();

  for (let i = 0; i < 10; i++) {
    const x = hash(i * 4.3) * w;
    const y = groundY + 26 + hash(i * 2.1) * 54;
    const r = 8 + hash(i * 7.7) * 14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(85, 116, 37, 0.2)";
    ctx.fill();
  }
}

export function drawMenuScene(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, reduced: boolean) {
  drawMenuSceneBase(ctx, w, h, time, reduced);
  const groundY = h * 0.7 + Math.sin(0) * 20;
  const cartX = w * 0.5;
  const cartSize = clamp(w * 0.075, 42, 74);
  const sceneTime = reduced ? 0 : time;

  drawShadow(ctx, cartX, groundY + 3, cartSize * 1.5, 0.16);
  ctx.save();
  ctx.translate(cartX, groundY - cartSize * 1.02);
  drawFrame(ctx, -cartSize, 0, cartSize);
  drawFrame(ctx, 0, 0, cartSize);
  drawFrame(ctx, cartSize, 0, cartSize);
  drawWheel(ctx, -cartSize, cartSize * 0.6, cartSize, 0);
  drawWheel(ctx, cartSize, cartSize * 0.6, cartSize, 0);
  drawEngine(ctx, cartSize, 0, cartSize * 0.5, "medium");
  drawBalloon(ctx, -cartSize, -cartSize, cartSize * 1.15, sceneTime);
  drawPig(ctx, 0, -cartSize * 0.42, cartSize * 1.05, {
    blink: !reduced && Math.sin(sceneTime * 1.7) > 0.985,
    goggles: true,
    bounce: Math.sin(sceneTime * 2.1),
  });
  ctx.restore();

}

function toScreenFactory(w: number, zoom: number, camera: Camera, groundY: number) {
  return {
    x: (worldX: number) => w / 2 + (worldX - camera.x) * zoom,
    y: (worldY: number) => groundY - (worldY - camera.y) * zoom,
    zoom,
    camera,
    w,
  };
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: WorldView,
  insets: Insets,
) {
  const { terrain, vehicle, camera, level } = view;
  const animTime = view.reduced ? 0 : view.time;
  const availH = Math.max(240, h - insets.top - insets.bottom);
  const zoom =
    w < 640
      ? clamp(Math.min(w / 8, availH / 6.8), 32, 60)
      : clamp(Math.min(w / 17, availH / 7.4), 34, 72);
  const groundScreenY = insets.top + availH * 0.69;
  const centerX = w / 2;
  const screen = toScreenFactory(w, zoom, camera, groundScreenY);
  const sx = screen.x;
  const sy = screen.y;

  const sky = ctx.createLinearGradient(0, insets.top, 0, groundScreenY + 80);
  sky.addColorStop(0, C.skyTop);
  sky.addColorStop(0.62, C.skyMid);
  sky.addColorStop(1, "#f2e7cf");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.82;
  const sunY = insets.top + Math.min(120, availH * 0.18);
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(52, w * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(243, 213, 139, 0.55)";
  ctx.fill();

  const cloudShift = view.reduced ? 0 : view.time * 4;
  ctx.fillStyle = "rgba(252, 247, 235, 0.7)";
  for (let i = 0; i < 4; i++) {
    const cloudX = ((i * 0.31 + 0.1) * w - (camera.x * 4) % (w + 280) + cloudShift) % (w + 280) - 140;
    const cloudY = insets.top + 30 + (i % 2) * 46;
    ctx.beginPath();
    ctx.ellipse(cloudX, cloudY, 46, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX + 28, cloudY - 9, 28, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX - 30, cloudY - 4, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const farOffset = -camera.x * zoom * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, groundScreenY + 10);
  for (let x = 0; x <= w; x += 24) {
    const y =
      groundScreenY -
      availH * 0.29 +
      Math.sin((x - farOffset) * 0.006) * 38 +
      Math.sin((x - farOffset) * 0.013 + 1.3) * 18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = C.hillsFar;
  ctx.fill();

  const nearOffset = -camera.x * zoom * 0.26;
  ctx.beginPath();
  ctx.moveTo(0, groundScreenY + 30);
  for (let x = 0; x <= w; x += 22) {
    const y =
      groundScreenY -
      availH * 0.2 +
      Math.sin((x - nearOffset) * 0.008 + 2.2) * 31 +
      Math.sin((x - nearOffset) * 0.017) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = C.hillsNear;
  ctx.fill();

  for (let i = 0; i < 8; i++) {
    const treeWorld = level.spawnX - 6 + i * 8.4 + hash(i * 2.7) * 3;
    const bx = sx(treeWorld);
    if (bx < -70 || bx > w + 70) continue;
    const by = sy(terrain.height(treeWorld));
    const trunkH = zoom * (0.5 + hash(i * 4.1) * 0.25);
    const crown = zoom * (0.26 + hash(i * 7.3) * 0.12);
    ctx.fillStyle = "rgba(156, 104, 47, 0.65)";
    ctx.fillRect(bx - zoom * 0.035, by - trunkH, zoom * 0.07, trunkH);
    ctx.fillStyle = "rgba(123, 156, 84, 0.8)";
    ctx.beginPath();
    ctx.arc(bx, by - trunkH - crown * 0.5, crown, 0, Math.PI * 2);
    ctx.arc(bx - crown * 0.65, by - trunkH - crown * 0.15, crown * 0.66, 0, Math.PI * 2);
    ctx.arc(bx + crown * 0.62, by - trunkH - crown * 0.2, crown * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const points: Array<[number, number]> = [];
  for (let px = -20; px <= w + 20; px += 12) {
    const wx = camera.x + (px - centerX) / zoom;
    points.push([px, sy(terrain.height(wx))]);
  }
  ctx.beginPath();
  ctx.moveTo(-20, h + 20);
  for (const [px, py] of points) ctx.lineTo(px, py);
  ctx.lineTo(w + 20, h + 20);
  ctx.closePath();
  const dirt = ctx.createLinearGradient(0, groundScreenY, 0, h);
  dirt.addColorStop(0, C.dirt);
  dirt.addColorStop(1, C.dirtDeep);
  ctx.fillStyle = dirt;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [px, py] of points) ctx.lineTo(px, py);
  ctx.strokeStyle = C.moss2;
  ctx.lineWidth = Math.max(10, zoom * 0.28);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = C.moss;
  ctx.lineWidth = Math.max(5, zoom * 0.14);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const wx = Math.floor(camera.x) - 6 + i * 5 + hash(i * 7.1) * 3;
    const stoneX = sx(wx);
    if (stoneX < -20 || stoneX > w + 20) continue;
    const stoneY = sy(terrain.height(wx)) + 28 + hash(i * 3.3) * 90;
    ctx.beginPath();
    ctx.ellipse(stoneX, stoneY, 6 + hash(i) * 8, 3 + hash(i * 2) * 3, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(44, 36, 27, 0.12)";
    ctx.fill();
  }

  drawGrassTufts(ctx, terrain, camera, w, zoom, (worldY) => sy(worldY), centerX);

  const goalScreenX = sx(level.goalX);
  const goalScreenY = sy(terrain.height(level.goalX));
  if (goalScreenX > -200 && goalScreenX < w + 200) {
    drawCake(ctx, goalScreenX, goalScreenY, zoom * 0.92, animTime);
  }

  for (const star of view.stars) {
    if (star.collected) continue;
    const starX = sx(star.x);
    if (starX < -40 || starX > w + 40) continue;
    const bob = view.reduced ? 0 : Math.sin(view.time * 2.8 + star.x) * zoom * 0.06;
    drawStarShape(ctx, starX, sy(star.y) - zoom * 0.3 + bob, zoom * 0.27, animTime * 0.7, true);
  }

  const groundHere = terrain.height(vehicle.x);
  const heightAbove = Math.max(0, vehicle.y - groundHere);
  const shadowAlpha = clamp(0.22 - heightAbove * 0.035, 0.03, 0.2);
  const shadowY = sy(groundHere) + zoom * 0.03;
  drawShadow(ctx, sx(vehicle.x), shadowY, zoom * 0.85, shadowAlpha);

  for (const particle of view.particles) {
    if (particle.kind === "confetti") continue;
    const px = sx(particle.x);
    const py = sy(particle.y);
    if (px < -30 || px > w + 30) continue;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.beginPath();
    if (particle.kind === "smoke") {
      ctx.arc(px, py, particle.size * (1.6 - alpha * 0.6) * zoom, 0, Math.PI * 2);
    } else {
      ctx.arc(px, py, particle.size * zoom, 0, Math.PI * 2);
    }
    ctx.fillStyle = particle.color.replace("ALPHA", alpha.toFixed(2));
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sx(vehicle.x), sy(vehicle.y));
  ctx.rotate(-vehicle.angle);
  const cellPx = CELL * zoom;
  const ordered = [...vehicle.parts].sort((a, b) => {
    const rank = (kind: PartKind) =>
      isStructureKind(kind) ? 0 : isEngineKind(kind) ? 1 : isWheelKind(kind) ? 2 : 3;
    return rank(a.kind) - rank(b.kind);
  });
  const firing = view.rocketOn && !view.won;
  const cosBody = Math.cos(vehicle.angle);
  const sinBody = Math.sin(vehicle.angle);
  const bodyLocal = (body: { getPosition(): { x: number; y: number } }) => {
    const position = body.getPosition();
    const dx = position.x - vehicle.x;
    const dy = position.y - vehicle.y;
    return {
      x: (dx * cosBody + dy * sinBody) * zoom,
      y: -(-dx * sinBody + dy * cosBody) * zoom,
    };
  };
  for (const part of ordered) {
    if (
      part.kind === "balloon" ||
      part.kind === "rope" ||
      part.destroyed ||
      (!part.body && !isWheelKind(part.kind) && part.kind !== "spring")
    ) {
      continue;
    }
    if (isWheelKind(part.kind)) {
      if (!part.wheelBody) continue;
      const local = bodyLocal(part.wheelBody);
      ctx.save();
      ctx.translate(local.x, local.y);
      drawPart(ctx, part.kind, 0, 0, cellPx, part.spin, animTime, firing, part.quarter);
      ctx.restore();
      continue;
    }
    let x = part.ox * zoom;
    let y = -part.oy * zoom;
    let extraAngle = 0;
    if (part.body) {
      const local = bodyLocal(part.body);
      x = local.x;
      y = local.y;
      extraAngle = part.body.getAngle() - vehicle.angle;
    }
    ctx.save();
    if (isDeviceKind(part.kind) && !part.active) ctx.globalAlpha = 0.3;
    ctx.translate(x, y);
    if (extraAngle) ctx.rotate(-extraAngle);
    if (isEngineKind(part.kind)) {
      drawPart(ctx, part.kind, 0, 0, cellPx, 0, animTime, firing, part.quarter, 0.5);
    } else if (isTopMountedKind(part.kind) || part.kind === "rocket") {
      drawPart(ctx, part.kind, 0, 0, cellPx, 0, animTime, firing, part.quarter, 0.8);
    } else {
      drawPart(ctx, part.kind, 0, 0, cellPx, part.spin, animTime, firing, part.quarter);
    }
    if (part.cupBody) {
      const cup = bodyLocal(part.cupBody);
      ctx.save();
      ctx.translate(cup.x - x, cup.y - y);
      drawSpringCup(ctx, 0, 0, cellPx);
      ctx.restore();
    }
    ctx.restore();
  }
  for (const rope of vehicle.ropes) {
    const anchorA = rope.aBody.getWorldPoint(rope.localA);
    const anchorB = rope.bBody.getWorldPoint(rope.localB);
    const ax = (anchorA.x - vehicle.x) * cosBody + (anchorA.y - vehicle.y) * sinBody;
    const ay = -(anchorA.x - vehicle.x) * sinBody + (anchorA.y - vehicle.y) * cosBody;
    const bx = (anchorB.x - vehicle.x) * cosBody + (anchorB.y - vehicle.y) * sinBody;
    const by = -(anchorB.x - vehicle.x) * sinBody + (anchorB.y - vehicle.y) * cosBody;
    drawRope(ctx, ax * zoom, -ay * zoom, bx * zoom, -by * zoom, Math.max(2.4, zoom * 0.07));
  }
  const cosAngle = Math.cos(vehicle.angle);
  const sinAngle = Math.sin(vehicle.angle);
  for (const part of vehicle.balloons) {
    if (!part.balloonBody) continue;
    const position = part.balloonBody.getPosition();
    const dx = position.x - vehicle.x;
    const dy = position.y - vehicle.y;
    const localX = dx * cosAngle + dy * sinAngle;
    const localY = -dx * sinAngle + dy * cosAngle;
    drawTetheredBalloon(
      ctx,
      part.ox * zoom,
      -part.oy * zoom,
      localX * zoom,
      -localY * zoom,
      BALLOON_RADIUS * zoom,
      animTime,
      part.active,
    );
  }
  drawPig(ctx, vehicle.seat.x * zoom, -vehicle.seat.y * zoom, cellPx * 0.94, {
    blink: !view.reduced && Math.sin(view.time * 1.9 + 1.3) > 0.985,
    goggles: true,
    bounce: view.reduced ? 0 : Math.sin(view.time * 3),
  });
  ctx.restore();

  for (const particle of view.particles) {
    if (particle.kind !== "confetti") continue;
    const px = sx(particle.x);
    const py = sy(particle.y);
    if (px < -30 || px > w + 30) continue;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(particle.angle);
    ctx.fillStyle = particle.color.replace("ALPHA", alpha.toFixed(2));
    ctx.fillRect(-particle.size * zoom * 0.5, -particle.size * zoom * 0.28, particle.size * zoom, particle.size * zoom * 0.56);
    ctx.restore();
  }

  const vignette = ctx.createLinearGradient(0, h - insets.bottom - 80, 0, h);
  vignette.addColorStop(0, "rgba(44, 36, 27, 0)");
  vignette.addColorStop(1, "rgba(44, 36, 27, 0.12)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, h - insets.bottom - 80, w, insets.bottom + 80);

  if (view.debug) drawAeroDebug(ctx, insets, vehicle.telemetry);
}
