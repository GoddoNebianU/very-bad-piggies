import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { LEVELS } from "../src/levels";
import { chromium, type Browser, type Page } from "playwright";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BenchLayout {
  cell: number;
  paper: Rect;
  grid: Rect;
}

interface Snapshot {
  mode: string;
  partCount: number;
  program: unknown[];
  parts: unknown[];
  paused: boolean;
  levelIndex: number;
  time: number;
  x: number | null;
  bench: BenchLayout | null;
}

declare global {
  interface Window {
    __piggies?: () => Snapshot;
  }
}

interface DockReport {
  dock: Rect;
  overflow: string[];
  outside: string[];
  escaped: string[];
  small: string[];
}

const root = new URL("..", import.meta.url).pathname;
const shotDir = new URL("../screenshots/", import.meta.url).pathname;
// The screenshots are committed evidence of the current layout, so a plain run
// only reads them: SCREENSHOT=1 rewrites them.
const refreshShots = process.env.SCREENSHOT === "1";

const VIEWPORTS = [
  { width: 390, height: 844, buildShot: "mobile-390x844-build.png", runShot: "mobile-390x844-run.png" },
  { width: 360, height: 740, buildShot: "mobile-360x740-build.png", runShot: null },
  { width: 844, height: 390, buildShot: "mobile-844x390-build.png", runShot: "mobile-844x390-run.png" },
] as const;

interface ServerProcess {
  kill: () => void;
}

let server: ServerProcess | undefined;
let browser: Browser;
let baseUrl = "";

const centreHit = async (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const hit = document.elementFromPoint(px!, py!);
      return hit ? `${hit.tagName.toLowerCase()}#${hit.id}` : null;
    },
    [x, y],
  );

const openBuild = async (page: Page, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.goto(baseUrl);
  await page.locator(".level-card:not([disabled])").first().click();
  await page.waitForFunction(() => window.__piggies?.().mode === "build");
  await page.waitForFunction(() => window.__piggies?.().bench !== null);
  await page.evaluate(() => document.fonts.ready);
};

const capture = async (page: Page, file: string) => {
  if (refreshShots) await page.screenshot({ path: `${shotDir}${file}` });
};

const inspectDock = (page: Page, selector: string, scrollers: string) =>
  page.evaluate(
    ([dockSelector, scrollerSelector]) => {
      const dock = document.querySelector<HTMLElement>(dockSelector!)!;
      const dockRect = dock.getBoundingClientRect();
      type Visible = HTMLElement & {
        checkVisibility?: (options?: { checkOpacity?: boolean; checkVisibilityCSS?: boolean }) => boolean;
      };
      const isVisible = (node: Visible) =>
        node.checkVisibility
          ? node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
          : node.getBoundingClientRect().width > 0;
      const label = (node: Element) => {
        const cls =
          typeof node.className === "string" && node.className.trim()
            ? `.${node.className.trim().replace(/\s+/g, ".")}`
            : "";
        return `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${cls}`;
      };
      // Clip to every scroll container between the element and the dock so
      // items scrolled out of a strip are not counted as escaping the dock.
      const clippedRect = (node: Element) => {
        const own = node.getBoundingClientRect();
        let left = own.left;
        let right = own.right;
        let top = own.top;
        let bottom = own.bottom;
        for (let parent = node.parentElement; parent && parent !== dock; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          const clipX = style.overflowX !== "visible";
          const clipY = style.overflowY !== "visible";
          if (!clipX && !clipY) continue;
          const box = parent.getBoundingClientRect();
          if (clipX) {
            left = Math.max(left, box.left);
            right = Math.min(right, box.right);
          }
          if (clipY) {
            top = Math.max(top, box.top);
            bottom = Math.min(bottom, box.bottom);
          }
          if (right <= left || bottom <= top) return null;
        }
        return { left, right, top, bottom };
      };

      const overflow: string[] = [];
      const outside: string[] = [];
      const small: string[] = [];
      const escaped: string[] = [];
      if (
        dockRect.left < -0.5 ||
        dockRect.right > window.innerWidth + 0.5 ||
        dockRect.top < -0.5 ||
        dockRect.bottom > window.innerHeight + 0.5
      ) {
        escaped.push(
          `dock [${dockRect.left.toFixed(1)},${dockRect.top.toFixed(1)},${dockRect.right.toFixed(1)},${dockRect.bottom.toFixed(1)}]`,
        );
      }
      for (const node of dock.querySelectorAll<Visible>("*")) {
        if (!isVisible(node)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;

        if (node.scrollWidth > node.clientWidth + 1) {
          const style = getComputedStyle(node);
          const designated =
            node.matches(scrollerSelector!) && (style.overflowX === "auto" || style.overflowX === "scroll");
          if (!designated) {
            overflow.push(`${label(node)} scrollWidth ${node.scrollWidth} > clientWidth ${node.clientWidth}`);
          }
        }

        const visible = clippedRect(node);
        if (
          visible &&
          (visible.left < dockRect.left - 0.5 ||
            visible.right > dockRect.right + 0.5 ||
            visible.top < dockRect.top - 0.5 ||
            visible.bottom > dockRect.bottom + 0.5)
        ) {
          outside.push(
            `${label(node)} [${visible.left.toFixed(1)},${visible.top.toFixed(1)},${visible.right.toFixed(1)},${visible.bottom.toFixed(1)}]`,
          );
        }

        if (
          visible &&
          (visible.left < -0.5 ||
            visible.right > window.innerWidth + 0.5 ||
            visible.top < -0.5 ||
            visible.bottom > window.innerHeight + 0.5)
        ) {
          escaped.push(
            `${label(node)} [${visible.left.toFixed(1)},${visible.top.toFixed(1)},${visible.right.toFixed(1)},${visible.bottom.toFixed(1)}]`,
          );
        }

        if (node.tagName === "BUTTON" && (rect.width < 43.5 || rect.height < 43.5)) {
          small.push(`${label(node)} ${rect.width.toFixed(1)}x${rect.height.toFixed(1)}`);
        }
      }

      return {
        dock: { x: dockRect.x, y: dockRect.y, w: dockRect.width, h: dockRect.height },
        overflow,
        outside,
        escaped,
        small,
      } satisfies DockReport;
    },
    [selector, scrollers],
  );

beforeAll(async () => {
  if (refreshShots) mkdirSync(shotDir, { recursive: true });

  const build = Bun.spawnSync(["bun", "run", "build"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (build.exitCode !== 0) {
    throw new Error(`bun run build failed:\n${build.stderr.toString()}`);
  }

  server = Bun.spawn(["bun", "server.js"], {
    cwd: root,
    env: { ...process.env, PORT: "0" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const reader = server.stdout.getReader();
  const decoder = new TextDecoder();
  let output = "";
  while (!output.includes("http://")) {
    const { value, done } = await reader.read();
    if (done) break;
    output += decoder.decode(value);
  }
  const url = output.match(/http:\/\/localhost:\d+/)?.[0];
  if (!url) throw new Error(`server.js did not report a URL:\n${output}`);
  baseUrl = url;

  browser = await chromium.launch();
}, 60_000);

afterAll(async () => {
  await browser?.close();
  server?.kill();
});

describe("build screen layout on phones", () => {
  for (const { width, height, buildShot, runShot } of VIEWPORTS) {
    const portrait = height > width;

    test(`${width}x${height}: dock fits, labels are whole and controls are tappable`, async () => {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      try {
        await openBuild(page, width, height);

        // Only the part-category and part strips scroll sideways. Everything
        // else in the dock, the stats line included, must fit without a cut.
        const buildDock = await inspectDock(page, "#buildDock", "#partTabs, #inventory");
        expect(buildDock.overflow).toEqual([]);
        expect(buildDock.outside).toEqual([]);
        expect(buildDock.escaped).toEqual([]);
        expect(buildDock.small).toEqual([]);
        if (portrait) {
          expect(buildDock.dock.h).toBeLessThanOrEqual(height * 0.34 + 0.5);
        } else {
          // The short-landscape build dock is a side rail, not a bottom sheet.
          expect(buildDock.dock.x).toBeGreaterThan(width / 2);
          expect(buildDock.dock.y).toBeLessThan(height / 4);
        }

        const geometry = await page.evaluate(() => {
          const dock = document.querySelector<HTMLElement>("#buildDock")!.getBoundingClientRect();
          const snapshot = window.__piggies!();
          const bench = snapshot.bench!;
          return {
            dock: { x: dock.x, y: dock.y, w: dock.width, h: dock.height },
            bench,
            partCount: snapshot.partCount,
          };
        });

        expect(geometry.bench).not.toBeNull();
        const paper = geometry.bench.paper;
        const overlapArea =
          Math.max(0, Math.min(paper.x + paper.w, geometry.dock.x + geometry.dock.w) - Math.max(paper.x, geometry.dock.x)) *
          Math.max(0, Math.min(paper.y + paper.h, geometry.dock.y + geometry.dock.h) - Math.max(paper.y, geometry.dock.y));
        expect(overlapArea).toBe(0);

        // Every cell centre must resolve to the canvas, not to a dock layer above it.
        const { grid, cell } = geometry.bench;
        const misses = await page.evaluate(
          ([gx, gy, size]) => {
            const missed: string[] = [];
            for (let row = 0; row < 6; row += 1) {
              for (let col = 0; col < 8; col += 1) {
                const hit = document.elementFromPoint(gx! + (col + 0.5) * size!, gy! + (row + 0.5) * size!);
                if (!hit || `${hit.tagName.toLowerCase()}#${hit.id}` !== "canvas#stage") {
                  missed.push(`${col},${row} -> ${hit ? `${hit.tagName.toLowerCase()}#${hit.id}` : "none"}`);
                }
              }
            }
            return missed;
          },
          [grid.x, grid.y, cell],
        );
        expect(misses).toEqual([]);

        // The dock actions must be on screen and receive their own taps.
        for (const id of ["clearBtn", "blueprintBtn", "launchBtn"]) {
          const action = await page.locator(`#${id}`).boundingBox();
          expect(action).not.toBeNull();
          expect(action!.y).toBeGreaterThanOrEqual(0);
          expect(action!.y + action!.height).toBeLessThanOrEqual(height);
          expect(await centreHit(page, action!.x + action!.width / 2, action!.y + action!.height / 2)).toBe(
            `button#${id}`,
          );
        }

        await capture(page, buildShot);

        // A tap on a bench cell must place a part, proving the cell is usable.
        await page.mouse.click(grid.x + cell / 2, grid.y + cell / 2);
        await page.waitForFunction(
          (before) => (window.__piggies?.().partCount ?? 0) > before,
          geometry.partCount,
        );

        // A launchable build proves the run dock without relying on empty state.
        await page.locator("#blueprintBtn").click();
        await page.waitForFunction(() => (window.__piggies?.().partCount ?? 0) > 0);
        await page.locator("#launchBtn").click();
        await page.waitForFunction(() => window.__piggies?.().mode === "run");

        // All visible controls must stay inside the dock.
        const runDock = await inspectDock(page, "#runDock", ".run-actions");
        expect(runDock.small).toEqual([]);
        expect(runDock.overflow).toEqual([]);
        expect(runDock.outside).toEqual([]);
        expect(runDock.escaped).toEqual([]);

        if (runShot) {
          await page.waitForTimeout(250);
          await capture(page, runShot);
        }
      } finally {
        await context.close();
      }
    }, 60_000);
  }

  test("desktop 1280x800 keeps the full-width bottom dock", async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await openBuild(page, 1280, 800);
      const dock = await page.evaluate(() => {
        const rect = document.querySelector<HTMLElement>("#buildDock")!.getBoundingClientRect();
        return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
      });
      expect(dock.x).toBe(0);
      expect(dock.w).toBe(1280);
      expect(dock.y).toBeGreaterThan(800 / 2);
      expect(dock.y + dock.h).toBe(800);

      // The phone rules must not leak onto the desktop: the inline hint and the
      // per-part stat sheet stay visible there.
      expect(await page.locator("#buildTip").isVisible()).toBe(true);
      expect(await page.locator("#partSheet").isVisible()).toBe(true);

      await capture(page, "mobile-desktop-1280x800.png");
    } finally {
      await context.close();
    }
  }, 60_000);
});

describe("workshop and run flow", () => {
  test("a small screen can edit, undo, reload, pause and return to the same cart", async () => {
    const page = await browser.newPage();
    const snapshot = () => page.evaluate(() => window.__piggies!());
    try {
      await openBuild(page, 320, 568);
      await page.keyboard.press("Enter");
      const single = await snapshot();
      expect(single.partCount).toBe(1);
      await page.locator("#blueprintBtn").click();
      const cart = await snapshot();
      expect(cart.partCount).toBe(5);
      await page.locator("#clearBtn").click();
      expect((await snapshot()).partCount).toBe(0);
      await page.locator("#undoBtn").click();
      expect((await snapshot()).parts).toEqual(cart.parts);
      await page.keyboard.press("Control+z");
      expect((await snapshot()).parts).toEqual(single.parts);
      await page.keyboard.press("Control+Shift+z");
      await page.reload();
      await page.locator(".level-card.is-current").click();
      expect((await snapshot()).partCount).toBe(5);
      expect(await page.locator("#undoBtn").isDisabled()).toBe(true);
      await page.locator("#launchBtn").click();
      await page.waitForFunction(() => window.__piggies!().time > 0.1);
      await page.keyboard.press("p");
      const paused = await snapshot();
      expect(paused.paused).toBe(true);
      await page.waitForTimeout(120);
      expect((await snapshot()).time).toBe(paused.time);
      expect((await snapshot()).x).toBe(paused.x);
      await page.locator("#resumeBtn").click();
      await page.waitForFunction(time => window.__piggies!().time > time, paused.time);
      await page.keyboard.press("Escape");
      expect((await snapshot()).mode).toBe("build");
      expect((await snapshot()).partCount).toBe(5);
    } finally {
      await page.close();
    }
  }, 20_000);

  test("a late save opens its chapter and restores the flight program on undo", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.goto(baseUrl);
      await page.evaluate(progress => {
        localStorage.setItem("piggies-workshop/progress/v1", JSON.stringify(progress));
      }, Object.fromEntries(LEVELS.slice(0, -1).map(level => [level.id, 3])));
      await page.reload();
      expect(await page.locator(".level-card.is-current").getAttribute("data-level")).toBe("23");
      await page.locator("[data-chapter='0']").click();
      await page.locator("[data-lang='zh']").click();
      expect(await page.locator(".level-card").first().getAttribute("data-level")).toBe("0");
      await page.locator("[data-chapter='5']").click();
      await page.locator(".level-card.is-current").click();
      await page.locator("#programPanel summary").click();
      await page.locator("#programClear").click();
      await page.locator("#programPanel summary").click();
      await page.locator("#blueprintBtn").click();
      expect(await page.evaluate(() => window.__piggies!().program)).toEqual(LEVELS.at(-1)!.program);
      await page.locator("#undoBtn").click();
      expect(await page.evaluate(() => window.__piggies!().program)).toEqual([]);
      await page.locator("#redoBtn").click();
      await page.reload();
      await page.locator(".level-card.is-current").click();
      const restored = await page.evaluate(() => window.__piggies!());
      expect(restored.program).toEqual(LEVELS.at(-1)!.program);
      expect(restored.partCount).toBe(LEVELS.at(-1)!.blueprint.length);
      await page.locator("#launchBtn").click();
      expect(await page.evaluate(() => window.__piggies!().mode)).toBe("run");
    } finally {
      await page.close();
    }
  }, 20_000);
});

describe("inventory gestures", () => {
  test("a drop is one edit, occupied cells reject drops and Escape cancels", async () => {
    const page = await browser.newPage();
    const snapshot = () => page.evaluate(() => window.__piggies!());
    try {
      await openBuild(page, 1280, 800);
      const { grid, cell } = (await snapshot()).bench!;
      const drag = async (col: number) => {
        await page.locator('[data-kind="frame"]').hover();
        await page.mouse.down();
        await page.mouse.move(grid.x + (col + 0.5) * cell, grid.y + 2.5 * cell, { steps: 6 });
      };
      await drag(2);
      await page.mouse.up();
      expect((await snapshot()).parts).toMatchObject([{ kind: "frame", col: 2, row: 2 }]);
      await drag(2);
      await page.mouse.up();
      await drag(3);
      await page.keyboard.press("Escape");
      await page.mouse.up();
      expect((await snapshot()).mode).toBe("build");
      expect((await snapshot()).partCount).toBe(1);
      await page.keyboard.press("Control+z");
      expect((await snapshot()).partCount).toBe(0);
      await page.keyboard.press("Control+y");
      await page.mouse.click(grid.x + 2.5 * cell, grid.y + 2.5 * cell, { button: "right" });
      expect((await snapshot()).partCount).toBe(0);
    } finally {
      await page.close();
    }
  }, 20_000);

  for (const [width, height] of [[390, 844], [844, 390]]) {
    test(`touch drag from tray to frame and wheel mounts at ${width}x${height}`, async () => {
      const page = await browser.newPage({ hasTouch: true });
      const snapshot = () => page.evaluate(() => window.__piggies!());
      try {
        await openBuild(page, width, height);
        const cdp = await page.context().newCDPSession(page);
        const drag = async (kind: string, row: number) => {
          const box = (await page.locator(`[data-kind="${kind}"]`).boundingBox())!;
          const { grid, cell } = (await snapshot()).bench!;
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          const dx = grid.x + cell * 2.5 - x;
          const dy = grid.y + cell * (row + 0.5) - y;
          await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          for (let i = 1; i <= 6; i++) {
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchMove", touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }],
            });
          }
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        };
        await drag("wheel", 3);
        expect((await snapshot()).partCount).toBe(0);
        await drag("frame", 2);
        await drag("wheel", 3);
        expect((await snapshot()).parts).toMatchObject([
          { kind: "frame", col: 2, row: 2 }, { kind: "wheel", col: 2, row: 3 },
        ]);
        expect(await page.locator(".drag-part").isVisible()).toBe(false);
        await page.locator("#undoBtn").tap();
        await page.waitForFunction(() => window.__piggies!().partCount === 1, undefined, { timeout: 1500 });
        expect((await snapshot()).partCount).toBe(1);
      } finally {
        await page.close();
      }
    }, 20_000);
  }
});
