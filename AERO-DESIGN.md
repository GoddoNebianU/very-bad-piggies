# Aerodynamics for the Bad Piggies workshop

This document specifies the buoyancy, drag, wing, tail, and propeller model that
`src/aero.ts` and `src/physics.ts` implement. It also records why the previous
model failed. Every constant named here is exported from `src/aero.ts` and used
by the simulation; there is no second set of numbers in the renderer.

## 1. Units and scale

| Quantity | Value | Notes |
| --- | --- | --- |
| Length | metre (m) | one build cell is `CELL = 0.62 m` |
| Time | second (s) | fixed physics step `1/60 s` |
| Mass | kilogram (kg) | part masses from `src/parts.ts` |
| Gravity | `g = 15.5 m/s²` | exaggerated game gravity, unchanged |
| Air density | `ρ = 2.8 kg/m³` | tuned game atmosphere (2.3 × Earth sea level) |
| Helium density | `ρ_He = 0.166 kg/m³` | at 1 atm, 0 °C |
| Render scale | `zoom` px/m | 34–72 px/m, chosen by `src/render.ts` |

Why `ρ = 2.8` instead of 1.225? The game's masses and envelopes are toy-scale
(a cart is 3–4 m long, a balloon envelope is about 1.2 m across) while gravity is
1.58 × Earth. Sea-level air cannot lift a 3 kg cart with two 1 m balloons and
cannot give a 1.5 m² wing useful lift below 15 m/s. A denser, explicitly tuned
atmosphere keeps *real* formulas (`F_b = ρVg`, `L = ½ρv²SC_L`) and makes the
toy-scale parts behave like the cartoon. Every aerodynamic force in the game
uses this one density, so the model stays internally consistent.

Derived constants:

- Balloon radius `R = 0.62 m`; volume `V = 4/3πR³ = 0.998 m³`.
- Balloon frontal area `A_b = πR² = 1.208 m²`; drag coefficient `C_D,b = 0.47`.
- Wing area `S_w = 0.75 m²` per wing; tail area `S_t = 0.90 m²`.
- Wing mounting incidence `i_w = 2.5°` (the envelope is rigged nose-up even when
  the chassis is level, as on a real high-wing light aircraft).

## 2. Buoyancy

For one balloon:

```
F_buoy = ρ_air · V · g                     (upward, at the envelope centre)
m_He   = ρ_He · V                           (helium carried by the envelope)
m_env  = PARTS.balloon.mass = 0.14 kg       (skin, string, mount ring)
F_net  = F_buoy − (m_He + m_env) · g
```

Numbers: `F_buoy = 2.8 · 0.998 · 15.5 = 43.32 N`,
`m_He = 0.1657 kg`, `F_net = 43.32 − (0.1657 + 0.14) · 15.5 = 38.58 N`.

Two balloons therefore lift about `77.2 N`, i.e. 4.98 kg of vehicle. The lightest
cart that can actually mount two balloons needs two frames (one mount cell per
frame): `1.8 + 1.2 + 0.55 + 0.28 = 3.83 kg` → `59.4 N`, so it climbs at about
`4.6 m/s²` before drag. Balloons stack
linearly: `n` active balloons give `n · F_buoy` at their own centres. A balloon
that is switched off with the number keys contributes no buoyancy (it hangs on
its tether and still adds drag and mass).

The helium is a real body mass: `m_He` is part of the balloon body, not the
chassis, so the chassis total mass used for `(F_buoy − m g)/m` includes it once.

### 2.1 Tether / connection model

Each balloon is a **separate dynamic body** with a `DistanceJoint` (massless
rigid rope, length `1.15 m`) from the balloon mount cell on the chassis to the
envelope centre. The joint reacts at the mount point, so:

- the upward buoyant force acts at the envelope centre, not the chassis centre;
- the rope can swing and the balloon can lead or lag the cart;
- the reaction on the chassis is applied at the mount point, producing a
  genuine moment `r × F` when the mount is not directly above the centre of
  mass;
- several balloons on different cells give different moments and the chassis
  hangs level only if the net moment is zero.

A revolute joint would pin the envelope rigidly to the frame and transmit no
sensible moment arm; a rope is both what the art shows and what makes the
pendulum behaviour plausible.

### 2.2 Why the old balloon code was wrong

Old code: `applyForceToCenter(Vec2(0, BALLOON_LIFT * n))`, `BALLOON_LIFT = 55`.
Three independent defects:

1. **No buoyancy, just a number.** 55 N does not come from `ρVg`, so it cannot
   scale with balloon size, air density, or gas. For a level-2 recommended cart
   of about 8.5 kg the weight is ≈ 132 N; two balloons gave 110 N. The cart never
   left the ground.
2. **Applied at the centre of mass.** `applyForceToCenter` produces exactly zero
   torque, no matter where the balloon is drawn. The balloon therefore could not
   pull one end up, could not pendulum, and gave no feedback to the chassis.
3. **Rigid drawing with no body.** The envelope was drawn as a chassis fixture,
   so it rotated with the chassis around the chassis origin. That is the
   "vertical pivot" the player sees: the balloon is not floating, it is welded to
   a rotating cart. The new model gives it its own body, tether, mass, and drag.

## 3. Drag

Every body gets quadratic drag, opposing its velocity relative to air:

```
F_d = ½ · ρ · C_d · A · |v| · v
```

| Body | `C_d·A` (m²) | Applied at |
| --- | --- | --- |
| chassis (frames, engine, pig) | 0.096 | chassis centre |
| each balloon | 0.47 · 1.208 = 0.568 | envelope centre |
| each wheel | 0.020 | wheel centre |
| each umbrella (active) | 1.00 | umbrella mount |
| wing/tail | from `C_d(α)` below | surface mount |

The chassis area is the 2-D frontal area (`≈0.24 m²` × `C_d = 0.4`), summed once
for the whole chassis. This replaces the old linear `0.8·speed` umbrella-only
drag.

## 4. Wings and tail

### 4.1 Local airflow and angle of attack

For a wing, the chord angle includes the mounting incidence; the tail has none:

```
θ_c = body.angle + quarter·π/2 + (wing ? WING_INCIDENCE : 0)
```

with chord unit vector `c = (cos θ_c, sin θ_c)` and normal
`n = (−sin θ_c, cos θ_c)`:

```
w   = −(velocity of the surface through the air)      (air relative to surface)
v_c = w · c
v_n = w · n
α   = atan2(v_n, |v_c|)
```

`α` is positive when the relative wind arrives from below the chord, i.e. when
the wing is pitched nose-up into the airflow. The surface velocity is sampled
with `body.getLinearVelocityFromWorldPoint(point)`, so pitch rate automatically
changes the local angle of attack — this is the physical source of pitch damping.

### 4.2 Lift and drag coefficients

Linear region (`|α| ≤ α_stall`):

```
C_L(α) = C_L0 + C_Lα · α
C_D(α) = C_D0 + k · C_L²
```

Post-stall (`α_stall < |α| < π/2`) the lift is blended over `Δα = 0.35 rad`
toward the flat-plate value `2 sin|α| cos|α|`, so lift peaks at the stall angle
and decays instead of growing forever:

```
t      = smoothstep((|α| − α_stall) / 0.35)
C_L    = sign(α) · [ (1−t)·(C_L0 + C_Lα·α_stall) + t·(2 sin|α| cos|α|) ]
C_D    = C_D0 + k·C_L² + 0.9·t·sin²|α|
```

| Surface | `S` (m²) | `C_L0` | `C_Lα` /rad | stall | `C_D0` | `k` |
| --- | --- | --- | --- | --- | --- | --- |
| wing | 0.75 | +0.20 (cambered) | 5.0 | 14° | 0.022 | 0.055 |
| tail | 0.90 | −0.15 (elevator trim down) | 4.0 | 16° | 0.030 | 0.050 |

### 4.3 Force direction and application point

```
q      = ½ ρ |w|²
L      = q · S · C_L
D      = q · S · C_D
ŵ      = w / |w|
liftDir = (−ŵ_y, ŵ_x)                    (ŵ rotated −90°)
if liftDir · n < 0: liftDir = −liftDir   (choose the side the chord faces)
F      = L · liftDir + D · ŵ
```

`F` is applied at the surface's world mount point with `body.applyForce`, not at
the centre of mass. Lift is therefore exactly perpendicular to the relative
wind, and any offset between the surface and the centre of mass produces a pitch
moment. The tail uses the same equations; its negative `C_L0` is a fixed
down-elevator trim: at zero AoA it pushes the tail down (nose up), and as AoA
grows its lift rises and pushes the tail up (nose down), which is the classic
stable horizontal-stabiliser loop. No artificial "leveling torque" is used.

### 4.4 Longitudinal trim of the flight blueprint

Level 4 ("Flight Slope") flies best with the tail behind the centre of mass and
the wings straddling it. The recommended blueprint is therefore:

```
frames 1..6, big engine in frame 3, wheels on 1 and 6,
tail on 1 (rear), wings on 3 and 4 (over the centre of mass), rocket on 5.
```

With the centre of mass at column 3.44:

- wing moment arm: `(−0.27 m and +0.35 m)` → net `0.06 m²` of moment area;
- tail arm: `−1.51 m`, area `0.90 m²`, so the trim condition is
  `0.06·C_L,w = 1.359·C_L,t`, i.e. `C_L,t = 0.044·C_L,w`;
- tail `C_L,t = −0.15 + 4.0·θ` and wing `C_L,w = 0.20 + 5.0·(θ + 2.5°)`;
- solving gives `θ_trim ≈ 2.55°` (nose-up), wing AoA `5.05°`,
  `C_L,w ≈ 0.64`, `C_L,t ≈ 0.03` (the tail is nearly unloaded at cruise);
- static stability derivative is `dM/dα < 0`: the tail's `S·arm·C_Lα` is
  5.4 m³/rad against the wing's residual `0.06·5 = 0.3`, so pitch disturbances
  are strongly restored.

The old blueprint had the wing at columns 2–3 (behind the centre of mass) and
the tail at column 4 (ahead of it). Both surfaces then produced nose-down
moments and there was no trim point: the aircraft could not be stable at any
positive angle of attack. This was a blueprint/trim problem in addition to the
force model, so the Flight Slope blueprint in `src/levels.ts` was corrected.

### 4.5 Why the old aircraft never flew

Four independent blockers, all removed in the new model:

1. **No angle of attack.** Old lift was
   `liftCoef · chordSpeed · |chordSpeed|` with the force always along world
   `+Y`. Pitch did not change lift, lift was not perpendicular to the relative
   wind, and there was no stall.
2. **Force at the centre of mass.** `applyForceToCenter` produced no pitching
   moment, so wings could not rotate the aircraft and the tail's separate fake
   `applyTorque` was the only pitch input.
3. **No propeller.** Engines only fed wheel motors (or vertical lift fans when
   rotated). Once the wheels left the ground there was no forward thrust.
4. **Too slow to fly.** The old wheel motor targeted 18 rad/s; with
   `r = 0.30 m` that caps ground speed at `18 · 0.30 = 5.4 m/s`. The old formula
   and the 144 N aircraft would need far more speed than that, so the aircraft
   was mathematically incapable of takeoff. The new wheel target is 48 rad/s
   (14.4 m/s), plus 40 N of propeller thrust.

## 5. Propeller and rocket thrust

Engines facing forward/backward (`quarter` 0 or 2) drive the wheels *and* act as
propellers. Thrust is applied along the chassis' local +x (nose) direction at
the engine mount:

| Engine | wheel torque (N·m) | propeller thrust (N) |
| --- | --- | --- |
| small | 3.0 | 10 |
| medium | 5.0 | 22 |
| big | 8.2 | 40 |

Thrust scales with throttle and is reversed for `quarter = 2`. Engines rotated
to 90°/270° keep their existing lift-fan behaviour (vertical thrust
34/58/92 N) and do not drive the wheels.

Rocket thrust is 55 N along the rocket facing for 1.35 s, unchanged in shape.

### 5.1 Takeoff estimate for level 4

Mass (chassis + wheels) = 9.30 kg → weight 144.2 N.

- Wheel target speed is 48 rad/s at `r = 0.30 m` → 14.4 m/s top speed.
- Ground thrust: two wheel joints at 8.2 N·m / 0.30 m ≈ 54.7 N plus 40 N prop
  ≈ 95 N; minus ≈ 10 N drag at 10 m/s → ≈ 9.1 m/s².
- On the ground the tail trim adds about 28 N of download, so the wing must
  beat 144 N of weight plus that download. Trim wing lift is
  `q · 1.5 · 0.64`; at 12 m/s that is ≈ 194 N, giving ≈ 22 N of net lift after
  the tail, so rotation happens around 11.5–12 m/s.
- Measured: on a flat test runway the aircraft is airborne at **19 m / 2.3 s**;
  on level 4's ridge it launches off the drop at **x ≈ 16.8 m** and is still
  airborne at the goal with **6–12 m** of clearance depending on throttle.
  Tests assert takeoff before 40 m.

## 6. Parameter summary

| Parameter | Symbol | Value |
| --- | --- | --- |
| air density | ρ | 2.8 kg/m³ |
| helium density | ρ_He | 0.166 kg/m³ |
| gravity | g | 15.5 m/s² |
| balloon radius / volume | R / V | 0.62 m / 0.998 m³ |
| balloon envelope mass | m_env | 0.14 kg |
| balloon helium mass | m_He | 0.166 kg |
| balloon rope length | l | 1.15 m |
| balloon buoyancy / net lift | F_b / F_net | 43.32 N / 38.58 N |
| wing area / tail area | S_w / S_t | 0.75 / 0.90 m² |
| wing incidence | i_w | 2.5° |
| wing CL0 / CLα / stall | | 0.20 / 5.0 / 14° |
| tail CL0 / CLα / stall | | −0.15 / 4.0 / 16° |
| wheel target speed | | 48 rad/s (14.4 m/s) |
| chassis / wheel / balloon CdA | | 0.096 / 0.02 / 0.568 m² |
| engine prop thrust | | 10 / 22 / 40 N |
| rocket thrust | | 55 N |

## 7. Debug overlay

Press `G` in a run (or toggle **Aero data** in the run dock) to show:

```
airspeed m/s   angle of attack deg   lift N   drag N
net buoyancy N   total mass kg   thrust N   T/W
```

The values come from `Vehicle.telemetry`, recomputed from the same forces that
are applied to the bodies in the last fixed step. Rendering only reads them.

## 8. Quantitative acceptance matrix

All checks are automated in `tests/aero.test.ts` and `tests/physics.test.ts`
(`bun test`), with no DOM:

| # | Check | Pass criterion |
| --- | --- | --- |
| 1 | Balloon vertical acceleration vs `(F_buoy−mg)/m` | < 5% error |
| 2 | Balloon mounted off-centre | angular acceleration sign matches `r×F` |
| 3 | Wing lift at 10 m/s, 5° AoA | < 5% from `½ρv²SC_L` |
| 4 | Stall at 30° | `C_L` < 50% of linear extrapolation |
| 5 | Unpowered glide at 12 m/s | < 6.7 m drop over 20 m (ratio ≥ 3:1) |
| 6 | Level-4 blueprint takeoff | leaves ground before 40 m, keeps flying |
| 7 | All four recommended blueprints | assemble and simulate finitely, still move |

## 9. Known limitations

- Balloons are **sensor bodies** (no collision with terrain or the cart), so a
  balloon can visually pass through a hill; the rope keeps it attached. This is
  deliberate: non-sensor balloon bodies snag on the chain terrain and yank the
  cart violently.
- The atmosphere is a tuned game constant, not Earth sea level; see §1.
- Wings use a 2-D strip model with a single effective area; spanwise flow,
  downwash from one wing onto the tail, and compressibility are not modelled.
- The pig's mass is included in the chassis through the frame masses; there is
  no separate seated-pig body.
- The propeller is a thrust force, not a spinning flow field.
