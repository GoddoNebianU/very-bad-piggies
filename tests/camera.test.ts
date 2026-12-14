import { describe, expect, test } from "bun:test";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  clampZoom,
  defaultCamera,
  panCamera,
  resetCamera,
  rotateCamera,
  screenToWorld,
  worldToScreen,
  zoomCamera,
} from "../src/camera";

const view = { w: 1280, h: 720, originX: 640, originY: 420 };

describe("free camera", () => {
  test("world and screen transforms round-trip with zoom and rotation", () => {
    const camera = { x: 12, y: 4, zoom: 1.7, rot: 0.6 };
    for (const [wx, wy] of [
      [0, 0],
      [12, 4],
      [-8, 9],
      [40, -3],
    ]) {
      const screen = worldToScreen(camera, view, wx, wy);
      const world = screenToWorld(camera, view, screen.x, screen.y);
      expect(world.x).toBeCloseTo(wx, 6);
      expect(world.y).toBeCloseTo(wy, 6);
    }
  });

  test("pan, zoom and rotate are independent and clamped", () => {
    const camera = defaultCamera(0, 0);
    panCamera(camera, 100, 0);
    expect(camera.x).toBeLessThan(0);
    expect(camera.zoom).toBe(1);
    zoomCamera(camera, 10);
    expect(camera.zoom).toBe(MAX_ZOOM);
    zoomCamera(camera, 0.0001);
    expect(camera.zoom).toBe(MIN_ZOOM);
    rotateCamera(camera, Math.PI * 2);
    expect(camera.rot).toBeCloseTo(0, 6);
    rotateCamera(camera, Math.PI / 2);
    expect(camera.rot).toBeCloseTo(Math.PI / 2, 6);
    resetCamera(camera, 3, 5);
    expect(camera).toEqual({ x: 3, y: 5, zoom: 1, rot: 0 });
    expect(clampZoom(99)).toBe(MAX_ZOOM);
  });
});
