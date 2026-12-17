import type { WorldStar } from "./run";
import {
  C, clamp, hash, roundRect, drawStarShape, drawTetheredBalloon, drawPig, drawSpringCup,
  drawRope, drawPart, drawShadow, drawCake,
} from "./art";
import { BALLOON_RADIUS } from "./aero";
import { runFraming, worldToScreen } from "./camera";
import { t } from "./i18n";
import type { Level, PlacedPart } from "./levels";
import { GRID_COLS, GRID_ROWS, worldOfLevel } from "./levels";
import { groupHue } from "./groups";
import { WORLDS } from "./worlds";
import { CELL, Terrain, findSeat, type AeroTelemetry, type Vehicle } from "./physics";
import type { PowerAnalysis } from "./power";
import { planEdit, type BuildTools, type Cell } from "./workshop";
import {
  isDeviceKind,
  isEngineKind,
  isStructureKind,
  isWheelKind,
  PARTS,
  type PartKind,
} from "./parts";

export interface Insets {
  top: number;
  bottom: number;
  /** Space taken by a dock that sits beside the bench instead of below it. */
  right?: number;
}

export interface Camera {
  x: number;
  y: number;
  zoom?: number;
  rot?: number;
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

export interface BuildView extends BuildTools {
  level: Level;
  parts: PlacedPart[];
  power: PowerAnalysis;
  hover: Cell | null;
  mountHints: Cell[];
  time: number;
  reduced: boolean;
}

export interface BuildLayout {
  cell: number;
  paper: { x: number; y: number; w: number; h: number };
  grid: { x: number; y: number; w: number; h: number };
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

function drawGrassTufts(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
  project: (wx: number, wy: number) => { x: number; y: number },
  startWorld: number,
  endWorld: number,
  w: number,
  zoom: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, zoom * 0.03);
  ctx.lineCap = "round";
  for (let worldX = Math.floor(startWorld); worldX <= endWorld; worldX += 1) {
    if (hash(worldX * 3.7) < 0.5) continue;
    const point = project(worldX, terrain.height(worldX));
    if (point.x < -20 || point.x > w + 20) continue;
    const lean = (hash(worldX * 9.1) - 0.5) * 4;
    ctx.beginPath();
    ctx.moveTo(point.x - 2, point.y + 2);
    ctx.lineTo(point.x + lean, point.y - 5 - hash(worldX) * 4);
    ctx.moveTo(point.x + 2, point.y + 2);
    ctx.lineTo(point.x + lean + 3, point.y - 3 - hash(worldX * 2) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function getBuildLayout(w: number, h: number, insets: Insets): BuildLayout {
  const right = insets.right ?? 0;
  const availW = Math.max(160, w - right - 26);
  const availH = Math.max(1, h - insets.top - insets.bottom);
  const cell = clamp(Math.min(availW / 8.75, availH / 7.8), 1, 86);
  const pad = cell * 0.34;
  const header = cell * 0.84;
  const paperW = GRID_COLS * cell + pad * 2;
  const paperH = GRID_ROWS * cell + pad * 2 + header;
  const paperX = (w - right - paperW) / 2;
  const paperY = insets.top + Math.max(0, (availH - paperH) / 2);
  return {
    cell,
    paper: { x: paperX, y: paperY, w: paperW, h: paperH },
    grid: {
      x: paperX + pad,
      y: paperY + pad + header / 2,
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

const layer = (kind: PartKind) => isStructureKind(kind) ? 0 : isEngineKind(kind) ? 1 : isWheelKind(kind) ? 2 : 3;
let dots: CanvasPattern | null = null;

export function drawBuild(ctx: CanvasRenderingContext2D, w: number, h: number, view: BuildView, insets: Insets) {
  const { cell, paper, grid } = getBuildLayout(w, h, insets);
  const time = view.reduced ? 0 : view.time;

  ctx.save();
  const backdrop = ctx.createLinearGradient(0, 0, w * 0.45, h);
  backdrop.addColorStop(0, "#57b9c7");
  backdrop.addColorStop(1, "#287996");
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, w, h);
  if (!dots) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 24;
    const brush = tile.getContext("2d")!;
    brush.fillStyle = "rgba(255,255,255,.22)";
    brush.fillRect(8, 8, 2, 2);
    dots = ctx.createPattern(tile, "repeat");
  }
  if (dots) {
    ctx.fillStyle = dots;
    ctx.fillRect(0, 0, w, h);
  }

  roundRect(ctx, paper.x, paper.y + 5, paper.w, paper.h, cell * 0.26);
  ctx.fillStyle = "rgba(23,50,71,.5)";
  ctx.fill();
  roundRect(ctx, paper.x, paper.y, paper.w, paper.h, cell * 0.26);
  ctx.fillStyle = "#fff9e8";
  ctx.fill();
  ctx.lineWidth = Math.max(2, cell * 0.045);
  ctx.strokeStyle = C.ink;
  ctx.stroke();

  ctx.fillStyle = "#375e6c";
  ctx.font = `600 ${Math.max(10, cell * 0.28)}px Fredoka, "Noto Sans CJK SC", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillText(t("build.sheetTitle"), grid.x, paper.y + cell * 0.4);
  ctx.textAlign = "right";
  ctx.fillText(`${GRID_COLS} × ${GRID_ROWS}`, grid.x + grid.w, paper.y + cell * 0.4);

  ctx.fillStyle = "#e6f5f5";
  ctx.fillRect(grid.x, grid.y, grid.w, grid.h);
  ctx.strokeStyle = "#a5cbd3";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= GRID_COLS; c++) {
    ctx.moveTo(grid.x + c * cell, grid.y);
    ctx.lineTo(grid.x + c * cell, grid.y + grid.h);
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    ctx.moveTo(grid.x, grid.y + r * cell);
    ctx.lineTo(grid.x + grid.w, grid.y + r * cell);
  }
  ctx.stroke();
  ctx.strokeStyle = "#578699";
  ctx.lineWidth = 2;
  ctx.strokeRect(grid.x, grid.y, grid.w, grid.h);

  const hoverCell = view.hover;
  const edit = hoverCell ? planEdit(view.parts, view, hoverCell) : null;
  const cellCentre = (col: number, row: number) => ({
    x: grid.x + (col + 0.5) * cell,
    y: grid.y + (row + 0.5) * cell,
  });
  const drawMounted = (part: PlacedPart) => {
    const { x, y } = cellCentre(part.col, part.row);
    drawPart(ctx, part.kind, x, y, cell, 0, time, false, part.rot);
  };
  // Guide the opening build with real silhouettes. Stop as soon as the player improvises.
  const guided = view.level.id === "push-off" && view.parts.length < view.level.blueprint.length &&
    view.parts.every(p => view.level.blueprint.some(
      b => b.kind === p.kind && b.col === p.col && b.row === p.row,
    ));
  if (guided) {
    ctx.save();
    ctx.globalAlpha = 0.25;
    for (const part of view.level.blueprint) {
      if (!view.parts.some(p => p.col === part.col && p.row === part.row)) drawMounted(part);
    }
    ctx.restore();
  }
  if (hoverCell && edit) {
    const valid = edit.type !== "reject" && edit.type !== "remove";
    roundRect(ctx, grid.x + hoverCell.col * cell + 2, grid.y + hoverCell.row * cell + 2,
      cell - 4, cell - 4, cell * 0.1);
    ctx.fillStyle = valid ? "rgba(127, 196, 63, 0.3)" : "rgba(210, 67, 44, 0.18)";
    ctx.fill();
    ctx.strokeStyle = valid ? C.moss2 : C.tomato;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const ordered = [...view.parts].sort((a, b) => layer(a.kind) - layer(b.kind) || a.row - b.row || a.col - b.col);
  for (const part of ordered) {
    if (part.kind === "rope") continue;
    const { x, y } = cellCentre(part.col, part.row);
    drawMounted(part);
    if (part.group) {
      const badgeX = x - cell * 0.34;
      const badgeY = y - cell * 0.34;
      ctx.save();
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, Math.max(5, cell * 0.1), 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${groupHue(part.group)} 62% 46%)`;
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = C.paper;
      ctx.font = `700 ${Math.max(7, cell * 0.12)}px Fredoka, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(part.group), badgeX, badgeY + cell * 0.005);
      ctx.restore();
    }
  }
  const power = view.power;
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

  if (edit?.type === "add" && edit.part.kind !== "rope") {
    ctx.save();
    ctx.globalAlpha = 0.58;
    drawMounted(edit.part);
    ctx.restore();
  }
  if (view.ropeAnchor) {
    const a = cellCentre(view.ropeAnchor.col, view.ropeAnchor.row);
    if (hoverCell) {
      const b = cellCentre(hoverCell.col, hoverCell.row);
      drawRope(ctx, a.x, a.y, b.x, b.y, 2);
    }
    ctx.beginPath();
    ctx.arc(a.x, a.y, cell * 0.14, 0, 2 * Math.PI);
    ctx.fillStyle = C.tomato;
    ctx.fill();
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

  ctx.save();
  ctx.lineCap = "round";
  for (const { col, row } of view.mountHints) {
    if (hoverCell?.col === col && hoverCell.row === row) continue;
    if (guided && view.selected === "wheel" &&
        !view.level.blueprint.some(p => p.kind === "wheel" && p.col === col && p.row === row)) continue;
    const centre = cellCentre(col, row);
    const aboveSeat = seat && col === seat.col && row === seat.row - 1;
    const x = centre.x + (aboveSeat ? cell * 0.29 : 0);
    const y = centre.y - (aboveSeat ? cell * 0.29 : 0);
    const r = Math.max(5, cell * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#287e48";
    ctx.fill();
    ctx.strokeStyle = "#f6ffe3";
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.45, y);
    ctx.lineTo(x + r * 0.45, y);
    ctx.moveTo(x, y - r * 0.45);
    ctx.lineTo(x, y + r * 0.45);
    ctx.stroke();
  }
  ctx.restore();

  const affected = edit?.type === "reject" ? edit.kind ?? view.selected : null;
  const label = edit?.type === "reject" ? t(edit.issue, { name: affected ? t(PARTS[affected].nameKey) : "" })
    : edit?.type === "remove" ? t("render.takeBack")
    : view.groupPaint ? t("group.assignHint")
    : view.ropeAnchor ? t("build.tipRopeSecond")
    : guided && view.selected === "frame" ? t("render.guideFrame")
    : guided && view.selected === "wheel" ? t("render.guideWheel")
    : view.mountHints.length ? t("render.mounts")
    : t("render.footer");
  ctx.fillStyle = edit?.type === "reject" || edit?.type === "remove" ? "#aa3620" : "#375e6c";
  ctx.font = `600 ${Math.max(10, cell * 0.23)}px Fredoka, "Noto Sans CJK SC", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, grid.x + grid.w / 2, paper.y + paper.h - cell * 0.37, grid.w);
  ctx.restore();
}

function worldProjector(w: number, h: number, zoom: number, camera: Camera, groundY: number) {
  const cam = { x: camera.x, y: camera.y, zoom, rot: camera.rot ?? 0 };
  const view = { w, h, originX: w / 2, originY: groundY };
  return {
    cam,
    project: (worldX: number, worldY: number) => worldToScreen(cam, view, worldX, worldY),
  };
}

function drawWorldRect(
  ctx: CanvasRenderingContext2D,
  project: (wx: number, wy: number) => { x: number; y: number },
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
) {
  const corners = [
    project(x - width / 2, y),
    project(x + width / 2, y),
    project(x + width / 2, y + height),
    project(x - width / 2, y + height),
  ];
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let index = 1; index < corners.length; index++) ctx.lineTo(corners[index].x, corners[index].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHazards(
  ctx: CanvasRenderingContext2D,
  vehicle: Vehicle,
  project: (wx: number, wy: number) => { x: number; y: number },
  zoom: number,
  time: number,
) {
  for (const [index, hazard] of vehicle.scene.hazards.entries()) {
    const y = hazard.y ?? 0;
    if (hazard.kind === "lava") {
      drawWorldRect(ctx, project, hazard.x, y, hazard.w, hazard.h, "rgba(224, 86, 42, 0.72)");
      drawWorldRect(ctx, project, hazard.x, y + hazard.h * 0.45, hazard.w * 0.86, hazard.h * 0.25, "rgba(255, 196, 92, 0.6)");
      for (let index = 0; index < 5; index++) {
        const point = project(hazard.x + (hash(index * 3.1) - 0.5) * hazard.w * 0.7, y + hazard.h * 0.7);
        ctx.beginPath();
        ctx.arc(point.x, point.y, zoom * (0.03 + hash(index) * 0.03), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 225, 140, 0.7)";
        ctx.fill();
      }
    } else if (hazard.kind === "water") {
      drawWorldRect(ctx, project, hazard.x, y, hazard.w, hazard.h, "rgba(74, 139, 190, 0.5)");
      const wave = project(hazard.x, y + hazard.h);
      ctx.beginPath();
      ctx.ellipse(wave.x, wave.y, zoom * hazard.w * 0.3, zoom * 0.06, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(180, 224, 255, 0.6)";
      ctx.fill();
    } else if (hazard.kind === "gas") {
      for (let index = 0; index < 7; index++) {
        const point = project(
          hazard.x + (hash(index * 5.7) - 0.5) * hazard.w * 0.8,
          y + hash(index * 2.3) * hazard.h,
        );
        ctx.beginPath();
        ctx.arc(point.x, point.y + Math.sin(time + index) * 4, zoom * (0.08 + hash(index) * 0.1), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(160, 210, 120, 0.16)";
        ctx.fill();
      }
    } else if (hazard.kind === "wind") {
      for (let index = 0; index < 8; index++) {
        const point = project(
          hazard.x + (hash(index * 4.9) - 0.5) * hazard.w,
          y + hash(index * 8.1) * hazard.h,
        );
        ctx.beginPath();
        ctx.moveTo(point.x - zoom * 0.3, point.y);
        ctx.quadraticCurveTo(point.x, point.y - 4, point.x + zoom * 0.3, point.y);
        ctx.strokeStyle = "rgba(246, 238, 219, 0.28)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    } else if (hazard.kind === "volcano") {
      const tip = project(hazard.x, y + hazard.h);
      const left = project(hazard.x - hazard.w / 2, y);
      const right = project(hazard.x + hazard.w / 2, y);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(right.x, right.y);
      ctx.closePath();
      ctx.fillStyle = "#4a2a22";
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(tip.x, tip.y, zoom * 0.12, zoom * 0.05, 0, 0, Math.PI * 2);
      ctx.fillStyle = vehicle.scene.triggered.has(index) ? "#ffcf6a" : "#8a3b28";
      ctx.fill();
      if (vehicle.scene.triggered.has(index)) {
        for (let puff = 0; puff < 10; puff++) {
          const drift = ((time * 0.7 + puff * 0.37) % 1);
          const point = project(hazard.x + (hash(puff) - 0.5) * 2.4, y + hazard.h + drift * 5);
          ctx.beginPath();
          ctx.arc(point.x, point.y, zoom * (0.14 + drift * 0.18), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(180, 70, 40, ${0.45 * (1 - drift)})`;
          ctx.fill();
        }
      }
    }
  }
}

function drawFuelPods(
  ctx: CanvasRenderingContext2D,
  vehicle: Vehicle,
  project: (wx: number, wy: number) => { x: number; y: number },
  zoom: number,
) {
  for (const pod of vehicle.scene.pods) {
    if (pod.solid <= 0 && pod.liquid <= 0) continue;
    const point = project(pod.x, (pod.y ?? 0) + 0.45);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.beginPath();
    ctx.roundRect(-zoom * 0.18, -zoom * 0.26, zoom * 0.36, zoom * 0.52, zoom * 0.07);
    ctx.fillStyle = C.steel;
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pod.liquid > 0 ? C.moss2 : C.tomato;
    ctx.fillRect(-zoom * 0.12, -zoom * 0.1, zoom * 0.24, zoom * 0.24);
    ctx.fillStyle = C.paper;
    ctx.font = `700 ${Math.max(7, zoom * 0.11)}px Fredoka, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FUEL", 0, -zoom * 0.17);
    ctx.restore();
  }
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
  const availH = Math.max(1, h - insets.top - insets.bottom);
  const framing = runFraming(w, h, insets.top, insets.bottom);
  const zoom = framing.scale * (camera.zoom ?? 1);
  const groundScreenY = framing.originY;
  const world = worldOfLevel(level);
  const palette = WORLDS[world.id];
  const cameraZoom = zoom;
  const { cam, project } = worldProjector(w, h, cameraZoom, camera, groundScreenY);

  const sky = ctx.createLinearGradient(0, insets.top, 0, groundScreenY + 80);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.62, palette.skyMid);
  sky.addColorStop(1, palette.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.82;
  const sunY = insets.top + Math.min(120, availH * 0.18);
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(52, w * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = palette.sun;
  ctx.fill();

  const cloudShift = view.reduced ? 0 : view.time * 4;
  ctx.fillStyle = palette.haze;
  for (let i = 0; i < 4; i++) {
    const cloudX = ((i * 0.31 + 0.1) * w - (camera.x * 4) % (w + 280) + cloudShift) % (w + 280) - 140;
    const cloudY = insets.top + 30 + (i % 2) * 46;
    ctx.beginPath();
    ctx.ellipse(cloudX, cloudY, 46, 15, 0, 0, Math.PI * 2);
    ctx.moveTo(cloudX + 56, cloudY - 9);
    ctx.ellipse(cloudX + 28, cloudY - 9, 28, 13, 0, 0, Math.PI * 2);
    ctx.moveTo(cloudX - 6, cloudY - 4);
    ctx.ellipse(cloudX - 30, cloudY - 4, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const farOffset = -camera.x * zoom * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, groundScreenY + 10);
  for (let x = 0; x <= w + 24; x += 24) {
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
  ctx.fillStyle = palette.hillsFar;
  ctx.fill();

  const nearOffset = -camera.x * zoom * 0.26;
  ctx.beginPath();
  ctx.moveTo(0, groundScreenY + 30);
  for (let x = 0; x <= w + 22; x += 22) {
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
  ctx.fillStyle = palette.hillsNear;
  ctx.fill();

  const treeWorld = world.id === "earth" || world.id === "heaven";
  for (let i = 0; i < 10; i++) {
    const featureWorld = level.spawnX - 6 + i * 7.4 + hash(i * 2.7) * 3;
    const point = project(featureWorld, terrain.height(featureWorld));
    if (point.x < -70 || point.x > w + 70) continue;
    if (treeWorld) {
      const trunkH = cameraZoom * (0.5 + hash(i * 4.1) * 0.25);
      const crown = cameraZoom * (0.26 + hash(i * 7.3) * 0.12);
      ctx.fillStyle = "rgba(156, 104, 47, 0.65)";
      ctx.fillRect(point.x - cameraZoom * 0.035, point.y - trunkH, cameraZoom * 0.07, trunkH);
      ctx.fillStyle = palette.grass;
      ctx.beginPath();
      ctx.arc(point.x, point.y - trunkH - crown * 0.5, crown, 0, Math.PI * 2);
      ctx.moveTo(point.x + crown * 0.01, point.y - trunkH - crown * 0.15);
      ctx.arc(point.x - crown * 0.65, point.y - trunkH - crown * 0.15, crown * 0.66, 0, Math.PI * 2);
      ctx.moveTo(point.x + crown * 1.22, point.y - trunkH - crown * 0.2);
      ctx.arc(point.x + crown * 0.62, point.y - trunkH - crown * 0.2, crown * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const height = cameraZoom * (0.3 + hash(i * 4.1) * 0.55);
      ctx.beginPath();
      ctx.moveTo(point.x - cameraZoom * 0.18, point.y);
      ctx.lineTo(point.x, point.y - height);
      ctx.lineTo(point.x + cameraZoom * 0.18, point.y);
      ctx.closePath();
      ctx.fillStyle = palette.hillsNear;
      ctx.fill();
      ctx.strokeStyle = "rgba(44, 36, 27, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const points: Array<[number, number]> = [];
  for (let wx = Math.floor(camera.x - 90); wx <= camera.x + 90; wx += 2) {
    const point = project(wx, terrain.height(wx));
    points.push([point.x, point.y]);
  }
  ctx.beginPath();
  ctx.moveTo(points[0][0], h + 500);
  for (const [px, py] of points) ctx.lineTo(px, py);
  ctx.lineTo(points[points.length - 1][0], h + 500);
  ctx.closePath();
  const dirt = ctx.createLinearGradient(0, groundScreenY, 0, h);
  dirt.addColorStop(0, palette.ground);
  dirt.addColorStop(1, palette.groundDeep);
  ctx.fillStyle = dirt;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [px, py] of points) ctx.lineTo(px, py);
  ctx.strokeStyle = palette.grassDark;
  ctx.lineWidth = Math.max(10, cameraZoom * 0.28);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = palette.grass;
  ctx.lineWidth = Math.max(5, cameraZoom * 0.14);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const wx = Math.floor(camera.x) - 6 + i * 5 + hash(i * 7.1) * 3;
    const point = project(wx, terrain.height(wx) - 0.6 - hash(i * 3.3) * 1.2);
    if (point.x < -20 || point.x > w + 20) continue;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, 6 + hash(i) * 8, 3 + hash(i * 2) * 3, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(44, 36, 27, 0.12)";
    ctx.fill();
  }

  drawGrassTufts(
    ctx,
    terrain,
    project,
    camera.x - 60,
    camera.x + 60,
    w,
    cameraZoom,
    palette.grassDark,
  );
  drawHazards(ctx, vehicle, project, cameraZoom, animTime);
  drawFuelPods(ctx, vehicle, project, cameraZoom);

  const goalPoint = project(level.goalX, terrain.height(level.goalX));
  if (goalPoint.x > -200 && goalPoint.x < w + 200) {
    drawCake(ctx, goalPoint.x, goalPoint.y, cameraZoom * 0.92, animTime);
  }

  for (const star of view.stars) {
    if (star.collected) continue;
    const starPoint = project(star.x, star.y);
    if (starPoint.x < -40 || starPoint.x > w + 40) continue;
    const bob = view.reduced ? 0 : Math.sin(view.time * 2.8 + star.x) * cameraZoom * 0.06;
    drawStarShape(
      ctx,
      starPoint.x,
      starPoint.y - cameraZoom * 0.3 + bob,
      cameraZoom * 0.27,
      animTime * 0.7,
      true,
    );
  }

  const groundHere = terrain.height(vehicle.x);
  const heightAbove = Math.max(0, vehicle.y - groundHere);
  const shadowAlpha = clamp(0.22 - heightAbove * 0.035, 0.03, 0.2);
  const shadowPoint = project(vehicle.x, groundHere);
  drawShadow(ctx, shadowPoint.x, shadowPoint.y + cameraZoom * 0.03, cameraZoom * 0.85, shadowAlpha);

  for (const particle of view.particles) {
    if (particle.kind === "confetti") continue;
    const point = project(particle.x, particle.y);
    if (point.x < -30 || point.x > w + 30) continue;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.beginPath();
    if (particle.kind === "smoke") {
      ctx.arc(point.x, point.y, particle.size * (1.6 - alpha * 0.6) * cameraZoom, 0, Math.PI * 2);
    } else {
      ctx.arc(point.x, point.y, particle.size * cameraZoom, 0, Math.PI * 2);
    }
    ctx.fillStyle = particle.color.replace("ALPHA", alpha.toFixed(2));
    ctx.fill();
  }

  const vehiclePoint = project(vehicle.x, vehicle.y);
  ctx.save();
  ctx.translate(vehiclePoint.x, vehiclePoint.y);
  ctx.rotate(-cam.rot);
  ctx.rotate(-vehicle.angle);
  const cellPx = CELL * cameraZoom;
  const ordered = [...vehicle.parts].sort((a, b) => layer(a.kind) - layer(b.kind));
  const firing = (view.rocketOn || vehicle.programThrust > 0) && !view.won;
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
    drawPart(ctx, part.kind, 0, 0, cellPx, part.spin, animTime, firing, part.quarter);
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
  // The pickup sensor is at the rider's centre. Draw the feet on the supporting frame.
  const support = vehicle.parts[vehicle.seatIndex];
  const feet = support?.body && support.attached ? bodyLocal(support.body) : null;
  drawPig(ctx, feet?.x ?? vehicle.seat.x * zoom, feet ? feet.y - cellPx * 0.43 : -vehicle.seat.y * zoom, cellPx, {
    blink: !view.reduced && Math.sin(view.time * 1.9 + 1.3) > 0.985,
    goggles: true,
    bounce: view.reduced ? 0 : Math.sin(view.time * 3),
  });
  ctx.restore();

  for (const particle of view.particles) {
    if (particle.kind !== "confetti") continue;
    const point = project(particle.x, particle.y);
    if (point.x < -30 || point.x > w + 30) continue;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(particle.angle);
    ctx.fillStyle = particle.color.replace("ALPHA", alpha.toFixed(2));
    ctx.fillRect(
      -particle.size * cameraZoom * 0.5,
      -particle.size * cameraZoom * 0.28,
      particle.size * cameraZoom,
      particle.size * cameraZoom * 0.56,
    );
    ctx.restore();
  }

  const vignette = ctx.createLinearGradient(0, h - insets.bottom - 80, 0, h);
  vignette.addColorStop(0, "rgba(44, 36, 27, 0)");
  vignette.addColorStop(1, "rgba(44, 36, 27, 0.12)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, h - insets.bottom - 80, w, insets.bottom + 80);

  if (view.debug) drawAeroDebug(ctx, insets, vehicle.telemetry);
}
