# Bad Piggies · Workshop

[简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![planck.js](https://img.shields.io/badge/planck.js-1.5-4B5563)](https://piqnt.com/planck.js/)
[![Canvas 2D](https://img.shields.io/badge/Canvas-2D-E34F26)](https://developer.mozilla.org/docs/Web/API/Canvas_API)

A Bun web remake of Bad Piggies: on an 8×6 workbench, bolt structural cells, wheels, engines, balloons, rockets, and wings into a cart, then run it over slopes, gullies, and summits to deliver the green pig to the cake. Twenty-four levels span six chapters across Earth, the Moon, Mars, Heaven and Hell, and each level scores three stars. Every visual and sound is generated in code. English is the default interface, with a persistent EN / 中文 switch.

![Campaign map](screenshots/campaign.png)

![Hell and the volcano](screenshots/world-hell.png)

![Programmed missile staging](screenshots/missile.png)

## Features

- **Six chapters, five worlds, one unlock chain** — Earthworks and Ironworks teach the chassis, engines, gearing and power routing; Moonbase flips to one-sixth gravity and solid boosters; Mars Outpost adds thin air, crosswinds, liquid fuel and a refill depot; Heaven's Gate uses dense air for propellers and lift; Inferno finishes with heavy gravity, a live volcano, gas and a programmable missile. The chapter map shows stars per chapter; clearing a level unlocks the next.
- **Five physics regimes, not five palettes** — gravity runs 2.7 m/s² on the Moon to 18.5 m/s² in Hell, air density 0.015 to 3.4, ground friction 0.68 to 0.95, and Mars/Hell carry gusting crosswinds. Wings, balloons, propellers and drag all read the same per-world values.
- **Fuel, refills and staged boosters** — liquid tanks feed jets and guided missiles, solid boosters carry their own propellant, and a fuel pod on the route refills whatever tank is dry. Burned propellant leaves the mass; a detacher between booster and body is a real stage joint.
- **Programmable flight** — a compact sequence editor orders thrust, turns, staging and detonation. A missile follows the program with inertia, so turns are torques, not teleports. The Sky Finale blueprint runs thrust → turn → stage → thrust → detonate and drops its booster stage behind the cart.
- **Propellers, rotors and biotech** — the engine network can drive a top propeller or a lifting rotor; a living bio wing trades low-speed lift for drag and an early stall; a bio propeller flaps without an engine. Wings and tails still stall past their critical angle.
- **Hazards interact with the build** — lava burns wood but not metal, water drags and floats, gas vents push everything up, and the Hell volcano fires a radial blast once the cart crosses its trigger line.
- **Control groups and a free camera** — paint any part into groups 1–6 in the workshop, then toggle a group independently during a run. Drag to pan, wheel or buttons to zoom, and Q/E or buttons to rotate the whole run view.
- **Three stars, three goals** — each level awards one star for reaching the cake, one for collecting all three star crates, and one for finishing under a time limit or inside a build limit (mass or part count). The result dialog lists every goal, and the best star count is saved per level.
- **Recommended blueprints and auto-saved builds** — every level ships with a drivable layout, keystrokes included ("Space at the gully", "F on the spring bridge"). "Use blueprint" lays it out in one click, and any custom layout is written to `localStorage` as you edit.
- **Twenty-seven part kinds in five categories** — structure, power, aero, biotech and gadgets. Wood, metal, ballast, and glass cells trade mass against weld strength and blast resistance; engines fit inside hollow cells; three wheel classes clip to cell edges; balloons, umbrellas, wings, tails, propellers, rotors and bio parts mount on top; tanks, jets, boosters and missiles clip to the outside. Parts rotate in 90° steps.
- **Three distinct engines and a real drivetrain** — the small engine is light and slow-revving, the medium is the all-rounder, and the big engine is heavy with twice the torque. Stacking engines adds torque and power, while the slowest gear sets the cart's top speed. The builder reports source, power, torque, top speed, mass, and driven wheels live.
- **Power has to travel** — wood, metal, and ballast cells conduct torque; glass insulates; air gaps break the circuit; ropes and gadgets do not conduct; a spring conducts only along its two ends with 15% loss. Normal wheels put down 55% of their share, powered wheels 100%, and small wheels are idlers. With no drive engine, the pig pedals.
- **Directional mounting** — engines cannot face backwards, springs mount only by their ends, rockets cannot exhaust into a solid neighbour, and every wrong mount is refused with a reason while valid cells snap green.
- **Real rigid-body physics** — planck.js (a Box2D port) runs at a fixed 60Hz step. Engine torque drives the wheels through the network, wheel friction limits traction, rolling resistance slows the cart, balloons pull upward with world density, rockets and jets burn fuel, propellers and rotors convert engine power into thrust, wings trade speed for lift and drag, umbrellas catch air, and tails steady the nose. Total mass, center of gravity, fuel burn and wheelbase all change the result.
- **Star crates** — three crates wait along each course; they are collected by proximity to the cart or the pig, and collecting all three is one of the level's three stars.
- **Live part switches and groups** — the Parts panel toggles devices mid-run; `1`–`6` activate a control group when that group exists, and group chips in the run dock show which groups are live.
- **A builder that explains itself** — hover cells turn green or red with the exact mounting reason, driven wheels get a ring, and the power strip updates on every placement. Selecting a part shows its mass, torque, gear, drive share, weld strength or lift in the part sheet.
- **Pig notes and compact goals** — a collapsible guide carries the level hint and two short tutorial bullets; the HUD summarises the three stars as cake, crates and the third condition.
- **English by default, Chinese on demand** — a visible EN / 中文 switch in the top bar and in the result dialog updates every string immediately, persists to `localStorage`, and sets `document.documentElement.lang`. No reload needed. Chapter names, level briefs, goals, tutorials and part stats are all translated.
- **Procedural art and audio** — Canvas 2D draws paper, ink, moss, and tomato red; WebAudio synthesizes engine, rocket, star, win, and lose sounds. No textures, sprite sheets, or audio files.
- **Keyboard, mouse, and touch** — place parts by tapping cells or by moving a cursor with the arrow keys; drive with the arrow keys or on-screen buttons; drag the run view to pan, wheel/`+`/`-` to zoom, and `Q`/`E` to rotate. The campaign map, builder and run dock reflow from 390×844 to desktop.
- **Lightweight static build** — no UI framework. Vite outputs a relative-path bundle that works from a GitHub Pages project subpath.
- **Accessibility details** — Chinese and English `aria-label`s, `aria-live` announcements, and `prefers-reduced-motion` support.

![Workshop](screenshots/workshop.png)

![Rocket hop](screenshots/solution-rocket.png)

![Balloon lift](screenshots/solution-balloon.png)

## Campaign

Each chapter adds one idea at a time, then asks for it combined with the last.

| Chapter | World | Levels | Teaches |
| --- | --- | --- | --- |
| 1 · Earthworks | Earth | Push Off, Engine Drop, Powered Pair, Idler Run | Pig power, engines in hollow cells, powered vs normal vs small wheels |
| 2 · Ironworks | Earth | Twin Torque, Glass Ceiling, Spring Link, Mud Flat Finale | Stacked torque, glass insulation, spring links, routed power |
| 3 · Moonbase | Moon | Ballast Climb, Metal Ridge, Detacher Drop, TNT Tunnel | Low gravity, solid boosters, heavy ballast, metal welds, detachers and TNT |
| 4 · Mars Outpost | Mars | Spring Launch, Gear Train, Weight Limit, Rust Finale | Thin air, crosswinds, liquid fuel, a refill pod, gear trains and part budgets |
| 5 · Heavens Gate | Heaven | Balloon Lift, Wing Note, Pig Glide, Rocket Hop | Dense air, balloons, propellers, wings, bio wings and pig-only flight |
| 6 · Inferno | Hell | Cloud Stairs, Sky Route, Umbrella Drop, Sky Finale | Heavy gravity, volcano, gas, water, umbrellas, control groups, programmed missile and staging |

Star rules follow the original structure: one star for the cake, one for all three star crates, and one for a time or build target shown in the workshop. The map opens at the next playable chapter. Use the numbered buttons to switch chapters.

## Controls

### Build

| Input | Action |
| --- | --- |
| Drag from the tray or select a part and click a cell | Green + marks show valid mounts. Click a placed part to take it back. Press `Esc` to cancel a drag. |
| Arrow keys / `W` `A` `S` `D` | Move the cell cursor |
| `Enter` / `Space` | Place at the cursor |
| `R` or the rotate button | Rotate the part 90° |
| `Esc` | Clear the current selection |
| Right click / `Delete` / `Backspace` | Remove a part and return unsupported attachments to inventory |
| `Ctrl` / `⌘` + `Z` | Undo an edit, including clearing, loading a blueprint, assigning groups or changing a program |
| `Ctrl` / `⌘` + `Shift` + `Z` | Redo |
| Clear / Use blueprint / Test run | Empty the bench / load the recommended parts and flight program / start a run |

The workshop keeps up to 80 edits while you test a level. Switching levels or reloading restores the saved design and starts a fresh history.

### Test run

| Input | Action |
| --- | --- |
| `→` / `D` or the on-screen right arrow | Accelerate (62% default throttle, full while held) |
| `←` / `A` or the on-screen left arrow | Brake / reverse (−58% throttle) |
| `P` or the pause button | Pause or resume. Switching tabs pauses the run. |
| `Space` | Fire a rocket |
| `1`–`6` | Toggle control group 1–6 when the build has one; otherwise toggle the matching device |
| `Q` / `E` | Rotate the camera left / right |
| `+` / `-` | Zoom the camera in / out |
| Drag / wheel | Pan / zoom the camera |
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
bun test
bun run build   # vite build
```

Browser tests use Playwright Chromium. Install it with `bunx playwright install chromium` if needed. The suite covers phone layouts in both orientations, saved designs, edit history and pausing. Campaign tests replay all 24 blueprints with the live run rules and verify all three goals in each level. Run `bun run screenshots` to refresh the mobile layout screenshots.

## Project structure

```text
.
├── index.html          # Menu, HUD, parts box, run dock, result dialog
├── src/
│   ├── main.ts         # Game state, input and level transitions
│   ├── campaign.ts     # Chapter navigation and progress
│   ├── inventory-drag.ts # Mouse and touch drag handling
│   ├── workshop.ts     # Placement preview, edit history and launch validation
│   ├── storage.ts      # Persistent saves
│   ├── program-editor.ts # Flight program editor
│   ├── run.ts          # Timing, pickups, finish and star scoring
│   ├── art.ts          # Drawing functions for parts, vehicles and scenery
│   ├── menu-scene.ts   # Chapter scenery
│   ├── campaign.css    # Chapter navigation styles
│   ├── i18n.ts         # EN / 中文 dictionary, locale persistence, static DOM translation
│   ├── aero.ts         # Air density, balloons, airfoils, drag, thrust constants
│   ├── physics.ts      # planck.js world, terrain sampling, vehicle assembly, stepping
│   ├── render.ts       # Canvas 2D scene, cart, terrain, particles, build view
│   ├── levels.ts       # 24 levels in 6 world chapters: terrain, crates, goals, tutorials, blueprints
│   ├── worlds.ts       # Earth/Moon/Mars/Heaven/Hell gravity, air, friction and wind
│   ├── fuel.ts         # solid/liquid propellant, burn and refill
│   ├── program.ts      # timed thrust/turn/stage/detonate state machine
│   ├── groups.ts       # independent 1–6 control groups
│   ├── camera.ts       # pan, zoom and rotate transforms
│   ├── scene.ts        # hazards, volcano triggers and fuel pods
│   ├── parts.ts        # Part definitions, categories, mass, wheel and engine ratings, icons
│   ├── power.ts        # Power network: conduction, path loss, wheel shares, stats
│   ├── build-rules.ts  # Shared placement/mount rules for hover, clicks and validation
│   ├── audio.ts        # WebAudio synthesis and engine sound
│   └── style.css       # Design tokens, layout, responsive rules, motion
├── AERO-DESIGN.md      # Buoyancy, wing/tail, drag and thrust design + acceptance matrix
├── STAGE-A-REPORT.md   # Engine, drivetrain, wheel and mounting design, sources, measurements
├── tests/              # bun test: physics, power, mounting, aero, campaign data and solutions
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
- Levels unlock in order: clearing the previous level (even with zero stars) writes progress. Progress key: `piggies-workshop/progress/v1`; language key: `piggies-workshop/lang/v1`; per-level builds key: `piggies-workshop/builds/v1`.
- Each level declares three `goals`: finish, all three crates, and a third of kind `time` (seconds), `mass` (kg) or `parts` (count). The third star is checked against the run clock or the current build; mass and part budgets are shown before launch.
- `RECOMMENDED_PRESSES` stores the manual presses the recommended solution expects (rocket, spring, detacher, TNT). The playability test replays them; the level hints tell the player the same keys.

## License

[MIT](./LICENSE) © 2026 GoddoNebianU

A non-commercial practice remake in tribute to Rovio's Bad Piggies. Not affiliated with Rovio; the art, sounds, and levels here are original.
