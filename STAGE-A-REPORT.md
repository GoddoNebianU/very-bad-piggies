# Stage A — Engines, drivetrain, wheels and mounting

Scope: make the mechanical core legible and physical without changing the five
levels' campaign structure. Stage B owns new levels and progression.

## What the original does (sources)

- Engines are the power source for the vehicle and power "all machines on the
  contraption", including some wheels; ordinary and metal wheels exist, and the
  metal wheel is the one engines drive. — [Giant Bomb wiki](https://giantbomb.com/wiki/Games/Bad_Piggies), [Bad Piggies Wiki: Wheel](https://badpiggies.fandom.com/wiki/Wheel)
- The engine family runs weakest/lightest to strongest/heaviest (electric,
  gearbox, V8); the V8 is heavy with high energy output and high speed. — [Speedrun.com parts guide](https://www.speedrun.com/b_p/guides/oj7gv), [Bad Piggies Wiki: V8 Engine](https://badpiggies.fandom.com/wiki/V8_Engine), [Bad Piggies Wiki: Motors](https://badpiggies.fandom.com/wiki/Motors)
- Springs are the flexible suspension part, and flexibility matters on hilly
  terrain. — [Bad Piggies Wiki: Game Physics](https://badpiggies.fandom.com/wiki/Game_Physics)
- Fan thrust, mass and acceleration are measurable and mass-dependent; the same
  drive force accelerates a heavier cart less. — [Wired: The physics of Bad Piggies](https://www.wired.com/2016/09/bad-piggies-best-science-game-didnt-know-science/)

The remake keeps the readable parts of that model and adds explicit numbers so
the player can see the result before a run.

## Engine model

Each engine is a torque source with a rated torque, peak power and free axle
speed. Torque is available up to `min(ratedTorque, power / axleSpeed)`, so power
limits acceleration at high speed. Engines in the same mechanical network add
torque and power; the slowest free speed in that network sets the gear limit.
A vertical engine (90° / 270°) is a lift fan: it produces vertical thrust and
does not drive the wheels. A 180° engine is refused as backwards.

| Engine | Mass | Torque | Power | Free axle speed | Gear top speed | Prop / lift thrust |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Small | 0.55 kg | 4 N·m | 136 W | 34 rad/s | 10.2 m/s | 10 / 34 N |
| Medium | 0.85 kg | 8 N·m | 352 W | 44 rad/s | 13.2 m/s | 22 / 58 N |
| Big | 1.25 kg | 16 N·m | 896 W | 56 rad/s | 16.8 m/s | 40 / 92 N |

Power is `torque × freeSpeed` at the rated point, so the power cap does not
throttle the engine below its gear speed; drag, rolling resistance and traction
decide the real top speed.

## Wheels

| Wheel | Radius | Mass | Drive share | Friction | Rolling resistance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wheel | 0.30 m | 0.60 kg | 0.55 | 1.15 | 0.030 |
| Small wheel | 0.18 m | 0.35 kg | 0 (idler) | 1.00 | 0.012 |
| Powered wheel | 0.30 m | 0.90 kg | 1.00 | 1.35 | 0.025 |

The normal wheel is a cheap rubber tyre that only puts down 55% of its torque
share. The powered wheel is the metal driven wheel: full torque share and more
grip, at extra mass. The small wheel is a light idler for casters and low
rolling resistance; it rolls but never drives, so a cart with only small wheels
cannot motor.

## Power transmission

The network is rebuilt from the live weld graph every step, so broken welds and
detached parts immediately stop torque.

| Part | Conducts torque? |
| --- | --- |
| Wood frame | Yes, no loss |
| Metal frame | Yes, no loss |
| Ballast | Yes, no loss |
| Glass | No (insulator) |
| Spring | Yes, only along its two ends, 15% loss |
| Engine | Source; attaches to the frame cell it sits in, does not bridge |
| Wheel | Load; normal 55%, powered 100%, small 0 |
| Air gap | No |
| Balloon, wing, tail, umbrella, rocket, TNT, detacher, rope | No |

A wheel is driven only if a path of conducting parts reaches a drive engine
through its mounting frame. With no drive engine aboard, the pig becomes the
source at the seat cell: 2.4 N·m, 26 W, 11 rad/s, 3.3 m/s gear top speed. If a
drive engine is present but blocked by glass or an air gap, the pig does **not**
silently take over; the builder shows "Engine blocked".

## Mounting rules

One shared validator (`src/build-rules.ts`) drives the hover colour, the click
handler and the pre-run check.

| Part | Rule |
| --- | --- |
| Structure | Empty cell; edge-connected into one chassis |
| Engine | Inside a hollow structure cell; 180° refused; one engine per cell |
| Wheel / powered wheel / small wheel | Empty cell adjacent to a structure on any side |
| Spring | Empty cell with a structure at one of its two axial ends; any structure on a side refuses the mount |
| Rocket | Empty cell adjacent to a structure; the cell behind the nozzle must not contain a solid part |
| TNT / detacher | Empty cell adjacent to a structure |
| Balloon / umbrella / wing / tail | Empty cell directly above a structure |
| Rope | Two placed anchors, at most four cells apart |

Valid cells turn green, invalid cells turn red with the exact reason, and the
same reason is toasted on click. `normalizeBuild` drops legacy parts that no
longer satisfy these rules, so saved builds cannot bypass them.

## Measured engine differences

Same three-frame chassis, two powered wheels, flat ground, full throttle. Ideal
figures come from `analyzeBuild`; measured figures come from the planck.js
simulation (`tests/power.test.ts` and the Stage A measurement run).

| Build | Mass | Torque | Power | Ideal top | Est. accel | v at 1 s | Distance at 2 s | v at 4 s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 small | 5.05 kg | 4.0 N·m | 136 W | 10.2 m/s | 2.64 m/s² | 3.56 m/s | 7.66 m | 9.17 m/s |
| 1 medium | 5.35 kg | 8.0 N·m | 352 W | 13.2 m/s | 4.98 m/s² | 6.99 m/s | 13.98 m | 13.10 m/s |
| 1 big | 5.75 kg | 16.0 N·m | 896 W | 16.8 m/s | 9.28 m/s² | 12.16 m/s | 22.76 m | 16.68 m/s |
| 2 big | 7.00 kg | 32.0 N·m | 1792 W | 16.8 m/s | 15.24 m/s² | 16.79 m/s | 26.67 m | 16.75 m/s |
| no engine (pig) | 4.50 kg | 2.4 N·m | 26 W | 3.3 m/s | 1.78 m/s² | 1.29 m/s | 3.31 m | 3.27 m/s |

Stacking two big engines doubles torque and power and sharply improves launch,
while keeping the same gear top speed. The extra mass is real, so the gain is
not free.

## Verification

- `bun run check` — passes.
- `bun test` — 45 tests across 6 files: power paths, mounting rules, engine
  differences, existing device/aero/material/flight baselines.
- `bun run build` — passes (16 modules).
- Browser run of the built `dist/` on Chromium:
  - Mud Run blueprint: stats `Engine ×1 · 194 W · 4.4 N·m · 13.2 m/s · 4.75 kg ·
    2/2`, reaches the cake in 7.35 s.
  - Removing the engine: stats switch to `Pig power · 14 W · 1.3 N·m ·
    3.3 m/s`; the cart moves (0.94 m/s after 1.8 s).
  - Engine swaps: small `75 W / 2.2 N·m / 10.2 m/s`; big `493 W / 8.8 N·m /
    16.8 m/s`; big + medium `686 W / 13.2 N·m / 13.2 m/s`; adding small to
    those three `761 W / 15.4 N·m / 10.2 m/s`.
  - Spring in a side cell: refused, parts unchanged, reason "A spring mounts
    only by its two ends"; spring above a frame: placed.
  - Engine at 180°: refused, parts unchanged, reason "The engine faces
    backwards"; rotated to 0°: placed.
  - Driven wheels show a green ring in the builder and are visible in the run.
- Screenshots: `screenshots/workshop.png`, `screenshots/run.png`.

## Unresolved / deliberate simplifications

- Normal wheels are assumed to accept 55% of engine torque; the original only
  drives specific metal/powered wheels. Keeping normal wheels partially driven
  preserves the existing five blueprints while making powered wheels clearly
  better.
- Engines are refused at 180° rather than driving in reverse; reverse driving
  is still available with the brake/reverse input.
- The pig is a source but not a separate rigid body or mass; it remains the
  seat marker.
- No fuel, heat, clutch or gearbox parts yet. Those belong to a later content
  stage.
- Glass is a structural cell and also a perfect insulator; no partial leakage.
