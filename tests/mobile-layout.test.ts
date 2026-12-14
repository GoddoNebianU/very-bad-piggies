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

const root = new URL("..", import.meta.url).pathname;
const shotDir = new URL("../screenshots/", import.meta.url).pathname;

const VIEWPORTS = [
  { width: 390, height: 844, shot: "mobile-390x844.png" },
  { width: 360, height: 740, shot: "mobile-360x740.png" },
  { width: 844, height: 390, shot: "mobile-844x390.png" },
  { width: 1280, height: 800, shot: "mobile-desktop-1280x800.png" },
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
};

beforeAll(async () => {
  mkdirSync(shotDir, { recursive: true });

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
  for (const { width, height, shot } of VIEWPORTS) {
    test(`${width}x${height}: dock never covers the bench`, async () => {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      try {
        await openBuild(page, width, height);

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
        const misses: string[] = [];
        for (let row = 0; row < 6; row += 1) {
          for (let col = 0; col < 8; col += 1) {
            const hit = await centreHit(page, grid.x + (col + 0.5) * cell, grid.y + (row + 0.5) * cell);
            if (hit !== "canvas#stage") misses.push(`${col},${row} -> ${hit}`);
          }
        }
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

        await page.screenshot({ path: `${shotDir}${shot}` });

        // A tap on a bench cell must place a part, proving the cell is usable.
        await page.mouse.click(grid.x + cell / 2, grid.y + cell / 2);
        await page.waitForFunction(
          (before) => (window.__piggies?.().partCount ?? 0) > before,
          geometry.partCount,
        );
      } finally {
        await context.close();
      }
    }, 60_000);
  }

  test("desktop keeps the full-width bottom dock", async () => {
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
    } finally {
      await context.close();
    }
  }, 60_000);
});
