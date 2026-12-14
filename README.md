# Bad Piggies · Workshop

[简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![planck.js](https://img.shields.io/badge/planck.js-1.5-4B5563)](https://piqnt.com/planck.js/)
[![Canvas 2D](https://img.shields.io/badge/Canvas-2D-E34F26)](https://developer.mozilla.org/docs/Web/API/Canvas_API)

A Bun web remake of Bad Piggies: on an 8×6 workbench, bolt structural cells, wheels, engines, balloons, rockets, and wings into a cart, then run it over slopes, gullies, and summits to deliver the green pig to the cake. Five handcrafted levels track your best stars, and every visual and sound is generated in code. English is the default interface, with a persistent EN / 中文 switch.

![Level select](screenshots/menu.png)

## Features

- **Five handcrafted levels** — Mud Run, Gap Delivery, Summit Cake, Flight Slope, and Sky Route, each with its own terrain, stars, and recommended blueprint. Clearing a level unlocks the next.
- **Nineteen part kinds in four categories** — structure, power, aero, and gadgets. Wood, metal, ballast, and glass cells trade mass against weld strength and blast resistance; engines fit inside hollow cells; three wheel classes clip to cell edges; balloons, umbrellas, wings, and tails mount on top. Parts rotate in 90° steps.
- **Three distinct engines and a real drivetrain** — the small engine is light and slow-revving, the medium is the all-rounder, and the big engine is heavy with twice the torque. Stacking engines adds torque and power, while the slowest gear sets the cart's top speed. The builder reports source, power, torque, top speed, mass, and driven wheels live.
- **Power has to travel** — wood, metal, and ballast cells conduct torque; glass insulates; air gaps break the circuit; ropes and gadgets do not conduct; a spring conducts only along its two ends with 15% loss. Normal wheels put down 55% of their share, powered wheels 100%, and small wheels are idlers. With no drive engine, the pig pedals.
- **Directional mounting** — engines cannot face backwards, springs mount only by their ends, rockets cannot exhaust into a solid neighbour, and every wrong mount is refused with a reason while valid cells snap green.
- **Real rigid-body physics** — planck.js (a Box2D port) runs at a fixed 60Hz step. Engine torque drives the wheels through the network, wheel friction limits traction, rolling resistance slows the cart, balloons pull upward, rockets give a short burn, wings trade speed for lift and drag, umbrellas catch air, and tails steady the nose. Total mass, center of gravity, and wheelbase all change the result.
- **Recommended blueprints** — every level ships with a drivable layout. "Use blueprint" lays it out in one click; tweak it afterwards.
- **Three stars and best scores** — stars are collected by proximity to the cart or the pig; the best count is stored in `localStorage` and shown on level cards and the HUD.
- **Live part switches** — number keys `1`–`9` or the Parts panel toggle rockets, balloons, wings, and umbrellas mid-run.
- **A builder that explains itself** — hover cells turn green or red with the exact mounting reason, driven wheels get a ring, and the power strip updates on every placement.
- **English by default, Chinese on demand** — a visible EN / 中文 switch in the top bar and in the result dialog updates every string immediately, persists to `localStorage`, and sets `document.documentElement.lang`. No reload needed.
- **Procedural art and audio** — Canvas 2D draws paper, ink, moss, and tomato red; WebAudio synthesizes engine, rocket, star, win, and lose sounds. No textures, sprite sheets, or audio files.
- **Keyboard, mouse, and touch** — place parts by tapping cells or by moving a cursor with the arrow keys; drive with the arrow keys or on-screen buttons.
- **Lightweight static build** — no UI framework. Vite outputs a relative-path bundle that works from a GitHub Pages project subpath.
- **Accessibility details** — Chinese and English `aria-label`s, `aria-live` announcements, and `prefers-reduced-motion` support.

![Workshop](screenshots/workshop.png)

## Controls

### Build

| Input | Action |
| --- | --- |
| Click a part, then a cell | Place a part; click a placed part to take it back |
| Arrow keys / `W` `A` `S` `D` | Move the cell cursor |
| `Enter` / `Space` | Place at the cursor |
| `R` or the rotate button | Rotate the part 90° |
| `Esc` | Clear the current selection |
| Clear / Use blueprint / Test run | Empty the bench / load the recommended layout / start a run |

### Test run

| Input | Action |
| --- | --- |
| `→` / `D` or the on-screen right arrow | Accelerate (62% default throttle, full while held) |
| `←` / `A` or the on-screen left arrow | Brake / reverse (−58% throttle) |
| `Space` | Fire a rocket |
| `1`–`9` | Toggle the matching part |
| `R` | Restart the current run |
| `Esc` | Close the Parts panel; press again to return to the workshop |
| Parts / Try again / Back to workshop | Open live switches / retry / return to build mode |

The engine feeds itself throttle once a run starts. Reaching the level's `goalX` wins; falling 12 meters below the lowest terrain loses.

![Test run](screenshots/run.png)

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | [Bun](https://bun.sh) 1.4 (`vite build`, `Bun.serve`) |
| Language | TypeScript 5.7 (`strict`, `noUnusedLocals`, `noUnusedParameters`) |
| Physics | [planck.js](https://piqnt.com/planck.js/) 1.5, fixed 1/60s step |
| Rendering | Native Canvas 2D, fully procedural |
| Audio | WebAudio oscillators and noise |
| Styling | Plain CSS design tokens (paper, ink, moss, tomato) |
| Font | Fredoka woff2, emitted as a build asset |
| Storage | `localStorage` (star progress, sound, language) |
| Build | [Vite](https://vite.dev) 8.4 with `base: './'` |
| Deployment | GitHub Actions → GitHub Pages |
| UI framework | None |

## Quick start

Requires **Bun 1.4+**; Node.js is not needed.

```bash
bun install
bun run dev
```

Open <http://localhost:4173>. `dev` builds with Vite and starts the static server; `bun run serve` behaves the same. To build only:

```bash
bun run build   # Vite output in dist/
```

Override the port with `PORT` (default 4173). `server.js` serves `dist/` only — no API and no SPA fallback.

### GitHub Pages

Pushes to `main` trigger `.github/workflows/pages.yml`, which installs dependencies, runs the type check and Vite build, uploads `dist/`, and deploys with `actions/deploy-pages`. Vite's `base: './'` makes every asset URL relative, so the app works under `https://goddoNebianu.github.io/very-bad-piggies/`. Pages is configured with `build_type=workflow`; manual runs are available via `workflow_dispatch`.

## Verification

```bash
bun run check   # tsc --noEmit
bun run build   # vite build
```

Latest measured results:

- `bun run check`: passes with no TypeScript errors.
- `bun test`: 45 passing tests across 6 files, including power-path, mounting and measured-engine checks.
- `bun run build`: 16 modules; JS 349.81 kB (90.79 kB gzip), CSS 21.38 kB (5.17 kB gzip), HTML 10.83 kB (3.09 kB gzip), Fredoka woff2 29.73 kB.
- Language switch tested in Chromium at 1440×900: menu, workshop, run HUD, and result dialog all change EN ↔ 中文 immediately; the choice survives a reload and updates `document.documentElement.lang`.
- Workshop and run screenshots come from the built `dist/` rendered in Chromium at 1365×768; the earlier menu shots are 1440×900.

## Project structure

```text
.
├── index.html          # Menu, HUD, parts box, run dock, result dialog
├── src/
│   ├── main.ts         # State machine, build validation, input, level flow, saves
│   ├── i18n.ts         # EN / 中文 dictionary, locale persistence, static DOM translation
│   ├── aero.ts         # Air density, balloons, airfoils, drag, thrust constants
│   ├── physics.ts      # planck.js world, terrain sampling, vehicle assembly, stepping
│   ├── render.ts       # Canvas 2D scene, cart, terrain, particles, build view
│   ├── levels.ts       # Five levels: terrain, stars, inventory, blueprints
│   ├── parts.ts        # Part definitions, categories, mass, wheel and engine ratings, icons
│   ├── power.ts        # Power network: conduction, path loss, wheel shares, stats
│   ├── build-rules.ts  # Shared placement/mount rules for hover, clicks and validation
│   ├── audio.ts        # WebAudio synthesis and engine sound
│   └── style.css       # Design tokens, layout, responsive rules, motion
├── AERO-DESIGN.md      # Buoyancy, wing/tail, drag and thrust design + acceptance matrix
├── STAGE-A-REPORT.md   # Engine, drivetrain, wheel and mounting design, sources, measurements
├── tests/              # bun test: physics, power, mounting and aero checks
├── assets/fonts/       # Fredoka woff2
├── screenshots/        # Real runtime screenshots used above
├── server.js           # Static server for dist/
├── vite.config.ts      # base: './' for project-page assets
├── .github/workflows/pages.yml
└── dist/               # Build output (gitignored)
```

## Implementation notes

- Build grid is 8×6 with a 0.62m cell; gravity is 15.5m/s²; the cart is a planck.js body with revolute wheel joints.
- The physics world advances in fixed 1/60s steps; rendering only interpolates the camera, so results do not depend on refresh rate.
- Engines are rated at 4/8/16 N·m, 136/352/896 W and 34/44/56 rad/s. Torque is shared across driven wheels, capped by the power curve at speed, and limited by tyre friction. Wheel drive shares are 0.55 (normal), 1.0 (powered), 0 (small idler); rolling resistance is 0.03 / 0.025 / 0.012. Propeller thrust is 10 / 22 / 40 and lift-fan thrust 34 / 58 / 92. Balloons are real buoyant bodies on 1.15 m tethers (43.3 N of buoyancy, 38.6 N net lift each), wings use a 14° stall airfoil with 0.75 m² area, the tail is a 0.90 m² stabiliser, and rockets push 55 N. The full aero model is in `AERO-DESIGN.md`; the power rules are in `STAGE-A-REPORT.md`.
- Level terrain is a list of control points; `Terrain.height()` samples a cubic Catmull-Rom-style curve shared by rendering and collision.
- Levels unlock in order: clearing the previous level (even with zero stars) writes progress. Progress key: `piggies-workshop/progress/v1`; language key: `piggies-workshop/lang/v1`.

## License

[MIT](./LICENSE) © 2026 GoddoNebianU

A non-commercial practice remake in tribute to Rovio's Bad Piggies. Not affiliated with Rovio; the art, sounds, and levels here are original.
