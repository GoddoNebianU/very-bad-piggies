import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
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

        // Camera controls and group chips wrap inside the dock; only the
        // action row may scroll sideways.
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
