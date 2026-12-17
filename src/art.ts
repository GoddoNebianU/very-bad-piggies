import {
  isEdgeMountedKind, isEngineKind, isTopMountedKind, isWheelKind, wheelRadius,
  type PartKind, type WheelKind,
} from "./parts";

export const C = {
  ink: "#2c241b",
  inkSoft: "#655540",
  paper: "#f6eedb",
  paper2: "#ede0c6",
  paper3: "#e3d3b4",
  wood: "#e39a47",
  wood2: "#9c682f",
  steel: "#9aa3a0",
  steel2: "#6e7874",
  ballast: "#5b503f",
  ballast2: "#3f372c",
  glass: "#c7e0da",
  glass2: "#e6f2ee",
  moss: "#95ce3e",
  moss2: "#557425",
  tomato: "#e94e38",
};

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const hash = (n: number) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
};

export function roundRect(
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

export function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  filled: boolean,
) {
  ctx.save();
  starPath(ctx, cx, cy, radius, radius * 0.45, rotation);
  ctx.fillStyle = filled ? "#ffca31" : "rgba(44, 36, 27, 0.06)";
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

export function drawFrame(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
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

export function drawWheel(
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

export function drawEngine(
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

export function drawBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, time: number) {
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

export function drawTetheredBalloon(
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

export function drawPig(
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

export function drawSpringCup(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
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

export function drawRope(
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

function drawTank(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 0.5;
  const h = size * 1.0;
  ctx.save();
  ctx.translate(x, y);
  roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.35);
  ctx.fillStyle = C.steel;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  roundRect(ctx, -w * 0.32, -h * 0.34, w * 0.64, h * 0.62, w * 0.18);
  ctx.fillStyle = C.moss2;
  ctx.fill();
  ctx.strokeStyle = "rgba(246, 238, 219, 0.45)";
  ctx.lineWidth = Math.max(1, size * 0.026);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, -h * 0.2);
  ctx.lineTo(w * 0.32, -h * 0.2);
  ctx.moveTo(-w * 0.32, h * 0.12);
  ctx.lineTo(w * 0.32, h * 0.12);
  ctx.strokeStyle = "rgba(44, 36, 27, 0.32)";
  ctx.stroke();
  roundRect(ctx, -w * 0.2, -h * 0.56, w * 0.4, h * 0.1, w * 0.05);
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();
  ctx.restore();
}

function drawJet(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, firing: boolean, time: number) {
  const w = size * 0.82;
  const h = size * 0.36;
  ctx.save();
  ctx.translate(x, y);
  if (firing) {
    const flame = size * (0.4 + Math.sin(time * 40) * 0.1);
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, -h * 0.2);
    ctx.lineTo(-w * 0.46 - flame, 0);
    ctx.lineTo(-w * 0.46, h * 0.2);
    ctx.closePath();
    ctx.fillStyle = C.tomato;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.24);
  ctx.lineTo(w * 0.22, -h * 0.3);
  ctx.quadraticCurveTo(w * 0.52, 0, w * 0.22, h * 0.3);
  ctx.lineTo(-w * 0.46, h * 0.24);
  ctx.closePath();
  ctx.fillStyle = C.steel;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.042);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.1, 0, h * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.restore();
}

function drawBooster(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, firing: boolean, time: number) {
  const w = size * 0.42;
  const h = size * 0.92;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, -h * 0.36);
  ctx.quadraticCurveTo(w * 0.62, -h * 0.1, w * 0.62, h * 0.34);
  ctx.lineTo(-w * 0.62, h * 0.34);
  ctx.quadraticCurveTo(-w * 0.62, -h * 0.1, -w * 0.5, -h * 0.36);
  ctx.closePath();
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.fillStyle = C.tomato;
  ctx.fillRect(-w * 0.5, -h * 0.16, w, h * 0.18);
  ctx.fillStyle = C.moss2;
  ctx.beginPath();
  ctx.arc(0, -h * 0.42, w * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  if (firing) {
    const flame = size * (0.5 + Math.sin(time * 38) * 0.12);
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, h * 0.34);
    ctx.lineTo(0, h * 0.34 + flame);
    ctx.lineTo(w * 0.42, h * 0.34);
    ctx.closePath();
    ctx.fillStyle = C.tomato;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, h * 0.34);
    ctx.lineTo(0, h * 0.34 + flame * 0.55);
    ctx.lineTo(w * 0.2, h * 0.34);
    ctx.fillStyle = "#f3d58b";
    ctx.fill();
  }
  ctx.restore();
}

function drawMissile(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, firing: boolean, time: number) {
  const w = size * 0.95;
  const h = size * 0.38;
  ctx.save();
  ctx.translate(x, y);
  if (firing) {
    const flame = size * (0.55 + Math.sin(time * 45) * 0.14);
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -h * 0.16);
    ctx.lineTo(-w * 0.4 - flame, 0);
    ctx.lineTo(-w * 0.4, h * 0.16);
    ctx.closePath();
    ctx.fillStyle = C.tomato;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -h * 0.07);
    ctx.lineTo(-w * 0.4 - flame * 0.45, 0);
    ctx.lineTo(-w * 0.4, h * 0.07);
    ctx.fillStyle = "#f3d58b";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.28);
  ctx.lineTo(w * 0.2, -h * 0.32);
  ctx.quadraticCurveTo(w * 0.52, 0, w * 0.2, h * 0.32);
  ctx.lineTo(-w * 0.4, h * 0.28);
  ctx.closePath();
  ctx.fillStyle = C.paper2;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.04);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.2, -h * 0.32);
  ctx.quadraticCurveTo(w * 0.52, 0, w * 0.2, h * 0.32);
  ctx.closePath();
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.28);
  ctx.lineTo(-w * 0.5, -h * 0.52);
  ctx.lineTo(-w * 0.12, -h * 0.28);
  ctx.moveTo(-w * 0.3, h * 0.28);
  ctx.lineTo(-w * 0.5, h * 0.52);
  ctx.lineTo(-w * 0.12, h * 0.28);
  ctx.fillStyle = C.moss2;
  ctx.strokeStyle = C.ink;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.04, 0, h * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.restore();
}

function drawPropeller(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  spin: number,
  time: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-spin * 0.2);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = C.ink;
  ctx.fill();
  for (let index = 0; index < 3; index++) {
    ctx.save();
    ctx.rotate((index * Math.PI * 2) / 3 + time * 0.4);
    ctx.beginPath();
    ctx.ellipse(size * 0.3, 0, size * 0.3, size * 0.09, 0.35, 0, Math.PI * 2);
    ctx.fillStyle = index === 0 ? C.moss : C.paper2;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawRotor(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, spin: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(-size * 0.05, -size * 0.24, size * 0.1, size * 0.44);
  ctx.fillStyle = C.ink;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.26, size * 0.5, size * 0.055, Math.sin(time * 2) * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(246, 238, 219, 0.7)";
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = C.moss2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  void spin;
}

function drawBioWing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const w = size * 1.04;
  const h = size * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, h * 0.12);
  ctx.quadraticCurveTo(-w * 0.18, -h * 0.7, w * 0.5, -h * 0.18);
  ctx.quadraticCurveTo(w * 0.24, h * 0.5, -w * 0.16, h * 0.42);
  ctx.closePath();
  ctx.fillStyle = C.moss;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  ctx.strokeStyle = C.ink;
  ctx.stroke();
  ctx.strokeStyle = "rgba(44, 36, 27, 0.4)";
  ctx.lineWidth = Math.max(1, size * 0.02);
  for (let index = -1; index <= 1; index++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.4, -h * 0.12);
    ctx.quadraticCurveTo(w * 0.06, h * 0.02, -w * 0.3, h * (0.08 + index * 0.1));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(w * 0.42, -h * 0.15, size * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.restore();
}

function drawBioProp(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = C.tomato;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();
  for (let index = 0; index < 4; index++) {
    ctx.save();
    ctx.rotate((index * Math.PI) / 2 + Math.sin(time * 6) * 0.12);
    ctx.beginPath();
    ctx.ellipse(size * 0.24, 0, size * 0.24, size * 0.13, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = index % 2 === 0 ? C.moss : "#a9c96b";
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(1, size * 0.026);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawPart(
  ctx: CanvasRenderingContext2D,
  kind: PartKind,
  x: number,
  y: number,
  size: number,
  spin: number,
  time: number,
  firing: boolean,
  quarter = 0,
) {
  const scale = isEngineKind(kind) ? 0.5 : kind === "missile" ? 1.15 : kind === "booster" ? 0.95 :
    isTopMountedKind(kind) || isEdgeMountedKind(kind) ? 0.8 : 1;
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
  else if (kind === "tankLiquid") drawTank(ctx, 0, 0, s);
  else if (kind === "jet") drawJet(ctx, 0, 0, s, firing, time);
  else if (kind === "booster") drawBooster(ctx, 0, 0, s, firing, time);
  else if (kind === "missile") drawMissile(ctx, 0, 0, s, firing, time);
  else if (kind === "propeller") drawPropeller(ctx, 0, 0, s, spin, time);
  else if (kind === "rotor") drawRotor(ctx, 0, 0, s, spin, time);
  else if (kind === "bioWing") drawBioWing(ctx, 0, 0, s);
  else if (kind === "bioProp") drawBioProp(ctx, 0, 0, s, time);
  else if (kind === "rope") {
    // Ropes are drawn as links between anchors, not as a grid part.
  } else drawUmbrella(ctx, 0, 0, s);
  ctx.restore();
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, alpha: number) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, width, width * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(44, 36, 27, ${alpha})`;
  ctx.fill();
  ctx.restore();
}

export function drawCake(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number) {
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
