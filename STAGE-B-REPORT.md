# Stage B — Campaign, levels and builder UX

Campaign commit: `1c0b79c6d00b4bdc30e12f641fe1364dcd6aa60a`
Parent: `d455b7e75705ec26d54ea3a259386fe51af37cff`

## Delivered

- **24 playable levels, 3 zones × 8**: Mud Flats, Rust Gully, Cloud Steps.
  Every level has its own terrain, inventory, three star crates, recommended
  blueprint, three goals, a brief and two tutorial bullets.
- **Three stars per level**: reach the cake, collect all three star crates, and
  meet a third condition — a time limit (21 levels), a mass limit
  (Ballast Climb, ≤ 12 kg) or a part limit (TNT Tunnel ≤ 8, Weight Limit ≤ 6).
- **Campaign map**: zone-grouped level cards with focus badges, per-zone stars,
  total campaign stars, lock state, current-level highlight and saved best stars.
  Unlock remains sequential; clearing with any star count opens the next level.
- **Builder UX**: a part sheet with mass, torque, power, gear, drive share,
  radius, rolling resistance, weld strength or balloon lift; goal line in the HUD;
  a collapsible “Pig notes” guide; hover mounting reasons and driven-wheel rings
  retained from Stage A; result dialog lists every goal as Done / Missed.
- **Blueprint save/retry**: layouts are written to
  `piggies-workshop/builds/v1` on every placement, load on re-entry and survive a
  reload. “Use blueprint” still restores the recommended layout; retry starts
  the same cart again.
- **EN/中文 parity** for zones, 24 level names/blurbs/hints, goals, tutorials,
  part stats, map and result copy.

## Tutorial order

| # | Level | New idea | Third star |
| --- | --- | --- | --- |
| 1 | Push Off | pig power, three-frame chassis | time 0:30 |
| 2 | Engine Drop | engine inside a hollow frame | time 0:12 |
| 3 | Powered Pair | powered wheel vs normal wheel | time 0:10 |
| 4 | Idler Run | small wheel as a free-rolling idler | time 0:12 |
| 5 | Twin Torque | stacked small engines | time 0:11 |
| 6 | Glass Ceiling | glass insulates; keep it off the axle row | time 0:10 |
| 7 | Spring Link | spring conducts torque along its axis | time 0:13 |
| 8 | Mud Flat Finale | stack + route around glass | time 0:11 |
| 9 | Ballast Climb | low ballast and a big engine | mass ≤ 12 kg |
| 10 | Metal Ridge | metal welds survive rough ground | time 0:11 |
| 11 | Detacher Drop | detacher sheds its own dead weight | time 0:12 |
| 12 | TNT Tunnel | TNT on an edge, metal survives | parts ≤ 8 |
| 13 | Spring Launch | spring latch as a catapult | time 0:19 |
| 14 | Gear Train | two engines + spring bridge | time 0:10 |
| 15 | Weight Limit | a six-part budget | parts ≤ 6 |
| 16 | Rust Finale | stack, metal, ballast, spring jolt | time 0:11 |
| 17 | Balloon Lift | balloons over a gully | time 0:38 |
| 18 | Wing Note | one wing, tail, glide | time 0:10 |
| 19 | Umbrella Drop | umbrella slows a cliff fall | time 0:17 |
| 20 | Rocket Hop | one rocket burn over a gully | time 0:12 |
| 21 | Cloud Stairs | terraces with a heavy cart | time 0:10 |
| 22 | Sky Route | balloons lighten a long climb | time 0:15 |
| 23 | Pig Glide | pig power + wings, no engine | time 0:26 |
| 24 | Sky Finale | stacked engines, balloons, rocket | time 0:14 |

At least nine levels depend on pig power, stacked engines, a spring link or
routed torque: Push Off, Pig Glide (pig), Twin Torque, Mud Flat Finale,
Rust Finale, Sky Finale (two engines), Spring Link, Gear Train and Spring Launch
(spring). The playability test marks pig-source, ≥ 2 engines and spring layouts.

## Verification

Run on the campaign commit:

```bash
bun run check   # tsc --noEmit: pass
bun test        # 54 pass, 0 fail, 7 files, 27,921 assertions
bun run build   # 16 modules, JS 386.60 kB (100.75 gzip), CSS 24.62 kB (5.84 gzip)
```

- `tests/levels.test.ts` validates zone/level counts, unique ids, goal shape,
  terrain ordering, crate placement, blueprint grid/mounts/connectivity,
  inventory counts and mobility.
- It also simulates every recommended blueprint at the fixed 60 Hz step with
  full throttle and the documented manual presses, asserting finish, all three
  crates and the third star condition. This is what keeps all 24 levels playable.
- Unlock progression is tested with an empty, partial and complete save.
- Existing Stage A power, material, device and aero tests still pass; the flight
  tests now use a fixed Stage A flight rig instead of campaign data.
- Browser QA in the built `dist/` at 1280×720 and 390×844: map, workshop, run HUD,
  coach overlay, goal result breakdown, EN ↔ 中文, and build persistence across a
  reload. Screenshots: `campaign.png`, `campaign-mobile.png`, `workshop.png`,
  `workshop-mobile.png`, `run.png`, `solution-rocket.png`, `solution-balloon.png`.

## Research sources

- GameFAQs guide: three stars = reach the map piece, hit the star box, and finish
  within a time limit — <https://gamefaqs.gamespot.com/pc/681995-bad-piggies/faqs/65041>
- Pocket Gamer three-star guides (per-level goals) —
  <https://www.pocketgamer.com/bad-piggies/bad-piggies-3-star-level-guide-ground-hog-day-levels-1-1-to-1-12>
- Bad Piggies Wiki, episode/level totals —
  <https://badpiggies.fandom.com/wiki/Bad_Piggies>
- NamuWiki episode structure: 12 regular plus 3 cave levels per chapter —
  <https://en.namu.wiki/w/%EB%B0%B0%EB%93%9C%20%ED%94%BC%EA%B8%B0%EC%8A%A4>
- Angry Birds Wiki, When Pigs Fly episode description —
  <https://angrybirds.fandom.com/wiki/When_Pigs_Fly>

The zones are original remakes in that spirit; names, terrain and levels are not
copied from Rovio.

## Unresolved / known limits

- TNT and detachers are taught and available, but no recommended solution needs
  them to finish; they remain optional tools for the crate/time stars. Making
  them mandatory would need destructible terrain or a vehicle-splitting goal.
- Balloons cannot be popped, so a balloon level is tuned for two envelopes rather
  than a player-controlled vent/pop sequence. Lift still has to be balanced.
- Time stars are tuned against full throttle (~25% headroom over the autopilot).
  A player who leaves the default 62% auto-throttle may miss a tight time star;
  the HUD shows the clock and the goal line.
- Unused legacy screenshots (`menu.png`, `menu-zh.png`, older debug captures)
  are still in `screenshots/`; the README no longer references them.
