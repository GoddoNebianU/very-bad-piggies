# Stage C — worlds, fuel, programming and free control

Expansion commit: `1799f9fa9ae158b21dfc23ffdaf74a1ef8fa51f8`
Parent: `145448dabe451379a65c2a711f4e9743098fd863`

## Delivered

- **Six chapters across five physics worlds.** The existing 24 levels keep their
  ids and recommended carts, regrouped 4 per chapter: Earthworks and Ironworks
  on Earth, Moonbase on the Moon, Mars Outpost on Mars, Heaven's Gate in Heaven,
  and Inferno in Hell. The campaign map is chapter/world grouped, unlocks stay
  sequential, and per-level best stars still save.
- **World rules, not palettes.** `src/worlds.ts` drives gravity, air density,
  ground friction, wind and buoyancy. Physics, lift/drag, balloons and the
  renderer read the same object.

  | World | Gravity (m/s²) | Air density | Friction | Wind (m/s²) |
  | --- | --- | --- | --- | --- |
  | Earth | 15.5 | 2.80 | 0.86 | 0 |
  | Moon | 2.7 | 0.015 | 0.68 | 0 |
  | Mars | 5.9 | 0.55 | 0.74 | −1.25 ± 1.15 gust |
  | Heaven | 6.5 | 3.40 | 0.90 | +0.85 ± 0.50 gust |
  | Hell | 18.5 | 1.60 | 0.95 | −1.90 ± 1.40 gust |

  Same 10 m/s wing in Heaven makes 6.18× the lift it makes on Mars; a balloon's
  net lift turns negative in the Moon's near-vacuum.
- **Fuel.** Liquid tanks (3.2 kg) feed jets (0.52 kg/s, 86 m/s exhaust) and
  guided missiles (1.2 kg onboard, 0.45 kg/s, 96 m/s exhaust). Solid boosters carry 1.5 kg at 0.85 kg/s and 118 m/s exhaust.
  Burning updates each body's mass. A Mars fuel pod refills a dry tank once; the
  `gear-train` capture shows “Fuel pod: +0.6 kg” and the HUD liquid count.
- **Programmable missiles.** `src/program.ts` is a timed state machine for
  thrust, turn, stage, detonate and coast. The simulation applies thrust through
  the whole attached mass (no spurious torque), turns with torque/inertia, fires
  group-scoped detachers as stage joints, and detonates group-scoped TNT.
  `sky-finale` starts at 14.97 kg, drops 4.30 kg at the stage command, and
  finishes at 10.14 kg in 4.08 s. Its shipped program is thrust 2.5 s, turn
  0.35 s, stage G2, thrust 2.0 s, detonate G2.
- **Aerodynamics and propulsion.** Wings, tails and the new bio wing use the
  existing lift/stall/drag model with world density; the bio wing has more
  low-speed lift, more drag and an earlier stall. Propellers and rotors draw
  engine power through the same conductor network as wheels; a bio propeller
  flaps without an engine. Propeller thrust, rotor thrust and rotor reaction
  torque are live in the HUD/aero overlay.
- **Hazards and scene objects.** Lava burns wood but not metal/ballast, water
  drags and floats, gas vents lift, and the Hell volcano fires a radial blast
  once the cart crosses its trigger line. `src/scene.ts` holds the pure
  predicates; `render.ts` draws pools, vents, the cone and its eruption.
- **Control groups and free camera.** Parts take a group 1–6 in the workshop;
  group chips paint/clear membership and run chips toggle groups independently.
  The run view pans by drag, zooms by wheel/buttons/`+`/`-`, rotates by
  `Q`/`E`/buttons, and resets to the cart. `src/camera.ts` has the tested
  forward/inverse transforms.
- **Builder and UX.** A floating program timeline with action cycling, duration
  nudges, group targets and persistence; a group palette; a world/chapter HUD
  chip; fuel readout; scene-event toasts; new part art for tanks, jets, boosters,
  missiles, propellers, rotors and bio parts.

## Levels

All 24 existing ids are retained. The recommended blueprint autopilot still
finishes every level, collects all three crates and meets the third star under
its world and program. Tight cases were retuned:

- Moon and Heaven stars moved onto the actual flight paths.
- `sky-route` time star 15 → 18 s; `wing-note` 10 → 14 s; `sky-finale` 24 → 12 s
  after the missile stack was moved behind the cart.
- `metal-ridge` gained a second small engine so the Moon chapter teaches a
  two-engine drivetrain; `ballast-climb` carries a solid booster.

## Libraries

No new runtime dependencies. The existing planck.js + Canvas 2D stack already
covered rigid bodies and drawing; the new camera, program, group, fuel, world and
scene modules are small pure TypeScript (97–166 lines each) and adding a
dependency would have increased bundle/API surface rather than reducing code.
Vite, TypeScript and Bun remain the build/test stack.

## Verification

Run after the final edit:

```bash
bun run check   # tsc --noEmit: pass
bun test        # 79 pass, 0 fail, 13 files, 27,715 assertions
bun run build   # 22 modules; JS 435.53 kB (115.37 gzip), CSS 27.45 kB (6.49 gzip)
```

Focused tests:

- `tests/worlds.test.ts` — measured drop acceleration Earth vs Moon, lift ratio
  Heaven vs Mars vs Moon, balloon net lift, Mars wind drift, friction ordering.
- `tests/fuel.test.ts` — burn rate, thrust, refill cap, jet/booster consumption,
  mass loss, one-shot pod refill.
- `tests/program.test.ts` — ordered program execution, instant commands once,
  stage separation, inertia turn, group-scoped detonation.
- `tests/groups.test.ts` — 1–6 validation, independent toggles, set-state.
- `tests/camera.test.ts` — world/screen round-trip, pan/zoom/rotate, clamping.
- `tests/scene.test.ts` — bounds, pod proximity, volcano once-only trigger,
  lava detachment.
- `tests/power.test.ts` — engine-driven propeller, rotor and free bio propeller.
- Existing `levels.test.ts` / `flight.test.ts` now pass each world and program
  into the fixed-step autopilot.

Browser QA in the built `dist/` at 1280×720 and 390×844:

| Capture | Desktop | Mobile |
| --- | --- | --- |
| Earth | `world-earth.png` | `world-earth-mobile.png` |
| Moon | `world-moon.png` | `world-moon-mobile.png` |
| Mars | `world-mars.png` | `world-mars-mobile.png` |
| Heaven | `world-heaven.png` | `world-heaven-mobile.png` |
| Hell | `world-hell.png` | `world-hell-mobile.png` |
| Flying aircraft | `aircraft.png` | `aircraft-mobile.png` |
| Programmed missile/staging | `missile.png` | `missile-mobile.png` |
| Fuel refill | `fuel-refill.png` | `fuel-refill-mobile.png` |
| Volcano interaction | `volcano.png` | `volcano-mobile.png` |
| Groups + free camera | `groups-camera.png` | `groups-camera-mobile.png` |
| Program editor | `program-editor.png` | `program-editor-mobile.png` |

QA also verified program persistence across a reload and group membership saved
with the build; console had no page or console errors. The menu shows 24 cards
in 6 chapter blocks; chapter unlock chain remains covered by tests.

## Deliberately deferred

- No destructible terrain or vehicle-splitting goal; TNT/detachers remain
  optional tools except where the missile stage uses a detacher as a joint.
- No true 3D or orbital mechanics; worlds are 2-D regimes with wind/hazards.
- No audio assets for jets/rotors specifically; existing rocket/engine voices
  cover the new thrusters.
