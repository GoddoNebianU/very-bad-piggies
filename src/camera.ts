/**
 * Free camera maths for the run view. The renderer and the input handlers use
 * the same transform, so panning, zooming and rotating stay consistent and
 * testable without a canvas.
 */

export interface Camera {
  x: number;
  y: number;
  /** 1 = fitted default zoom. */
  zoom: number;
  /** Clockwise scene rotation, radians. */
  rot: number;
}

export interface Viewport {
  w: number;
  h: number;
  /** Screen point the camera centre maps to. */
  originX: number;
  originY: number;
}

export const MIN_ZOOM = 0.45;
export const MAX_ZOOM = 2.8;

export const defaultCamera = (x: number, y: number): Camera => ({ x, y, zoom: 1, rot: 0 });

export const clampZoom = (zoom: number): number =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(zoom) ? zoom : 1));

/** World → screen. Screen y grows down, world y grows up. */
export const worldToScreen = (
  camera: Camera,
  view: Viewport,
  wx: number,
  wy: number,
): { x: number; y: number } => {
  const dx = wx - camera.x;
  const dy = wy - camera.y;
  const cos = Math.cos(camera.rot);
  const sin = Math.sin(camera.rot);
  return {
    x: view.originX + (dx * cos - dy * sin) * camera.zoom,
    y: view.originY - (dx * sin + dy * cos) * camera.zoom,
  };
};

/** Screen → world, the inverse of worldToScreen. */
export const screenToWorld = (
  camera: Camera,
  view: Viewport,
  sx: number,
  sy: number,
): { x: number; y: number } => {
  const px = (sx - view.originX) / camera.zoom;
  const py = -(sy - view.originY) / camera.zoom;
  const cos = Math.cos(camera.rot);
  const sin = Math.sin(camera.rot);
  return {
    x: camera.x + px * cos + py * sin,
    y: camera.y - px * sin + py * cos,
  };
};

/** Screen-space drag → world-space pan. `pixelsPerMeter` is the fitted zoom. */
export const panCamera = (
  camera: Camera,
  dxScreen: number,
  dyScreen: number,
  pixelsPerMeter = 50,
): void => {
  const cos = Math.cos(camera.rot);
  const sin = Math.sin(camera.rot);
  const scale = Math.max(1, pixelsPerMeter) * camera.zoom;
  const wx = dxScreen / scale;
  const wy = -dyScreen / scale;
  camera.x -= wx * cos + wy * sin;
  camera.y -= -wx * sin + wy * cos;
};

export const zoomCamera = (camera: Camera, factor: number): void => {
  camera.zoom = clampZoom(camera.zoom * factor);
};

export const rotateCamera = (camera: Camera, radians: number): void => {
  camera.rot += radians;
  const tau = Math.PI * 2;
  camera.rot = ((camera.rot % tau) + tau) % tau;
};

export const resetCamera = (camera: Camera, x: number, y: number): void => {
  camera.x = x;
  camera.y = y;
  camera.zoom = 1;
  camera.rot = 0;
};

/** Keep the launch area and the controls in the same coordinate system. */
export function runFraming(width: number, height: number, top: number, bottom: number) {
  const available = Math.max(1, height - top - bottom);
  const scale = Math.min(90, width / (width < 640 ? 8.2 : 15), available / 5.8);
  return {
    scale,
    originY: top + available * 0.65,
    lookAhead: Math.min(3.2, width * 0.13 / scale),
  };
}
