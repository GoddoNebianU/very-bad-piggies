/**
 * Device parameters for the stage-1 topology devices (D18, D19, D26, D27).
 *
 * All values are SI and come from DEVICES-DESIGN.md §4.1, §4.8–§4.10. The
 * spring energy target (30 J at 0.12 m) is made consistent by treating the
 * first stage as a base spring that bottoms out at 0.04 m; the bump stop adds
 * k2 * (compression - 0.04). See STAGE1-REPORT.md for the derivation.
 */

/** D18 TNT. */
export const TNT_MASS = 0.8;
export const TNT_IMPULSE = 26; // N·s at r = 0
export const TNT_FALLOFF = 0.9; // m
export const TNT_RADIUS = 2.5; // m
export const TNT_TRIGGER_IMPULSE = 3; // N·s contact impulse
export const TNT_MAX_DELTA_V = 30; // m/s per body
export const TNT_CHAIN_DELAY = 0.05; // s

/** Weld/blast break impulses, N·s. */
export const WELD_BREAK_WOOD = 12;
export const WELD_BREAK_METAL = 36; // 3 × wood
export const WELD_BREAK_BALLAST = 48; // 4 × wood
export const WELD_BREAK_GLASS = 4.2; // 0.35 × wood
export const BLAST_BREAK_WOOD = 8;
export const BLAST_BREAK_METAL = 18;
export const BLAST_BREAK_BALLAST = 24;
export const BLAST_BREAK_GLASS = 3;

/** D19 spring. */
export const SPRING_MASS = 0.35;
export const SPRING_TRAVEL = 0.12; // m
export const SPRING_L0 = 0.34; // m
export const SPRING_K1 = 1500; // N/m, ride stage
export const SPRING_K2 = 9000; // N/m, bump stop / launcher
export const SPRING_KNEE = 0.04; // m
export const SPRING_DAMPING = 15; // N·s/m
export const SPRING_RELEASE_COOLDOWN = 0.7; // s
export const SPRING_BODY_MASS = 0.3;
export const SPRING_CUP_MASS = 0.05;

/** D26 detacher. */
export const DETACHER_MASS = 0.12;
export const DETACHER_IMPULSE = 0.5; // N·s per side

/** D27 rope. */
export const ROPE_MASS = 0.08;
export const ROPE_BREAK_TENSION = 400; // N
export const ROPE_SLACK = 0.02; // m added to the measured span
export const ROPE_MAX_SPAN = 4; // cells

/** Radial impulse of one TNT at distance r, N·s. */
export function blastImpulse(distance: number): number {
  if (!Number.isFinite(distance) || distance > TNT_RADIUS) return 0;
  return TNT_IMPULSE * Math.exp(-Math.max(0, distance) / TNT_FALLOFF);
}

/** Impulse actually applied to a body, capped at TNT_MAX_DELTA_V. */
export function blastImpulseForBody(distance: number, mass: number): number {
  const impulse = blastImpulse(distance);
  if (!(mass > 0)) return 0;
  return Math.min(impulse, TNT_MAX_DELTA_V * mass);
}

/** Two-stage spring force (N), positive when pushing the ends apart. */
export function springForce(compression: number, rate = 0): number {
  const c = Math.max(0, compression);
  const elastic =
    SPRING_K1 * Math.min(c, SPRING_KNEE) + SPRING_K2 * Math.max(0, c - SPRING_KNEE);
  return elastic + SPRING_DAMPING * Math.max(0, rate);
}

/** Elastic energy (J) stored at a compression. Exactly 30 J at 0.12 m. */
export function springPotential(compression: number): number {
  const c = Math.max(0, compression);
  const base = Math.min(c, SPRING_KNEE);
  const bump = Math.max(0, c - SPRING_KNEE);
  return 0.5 * SPRING_K1 * base * base + 0.5 * SPRING_K2 * bump * bump;
}

/** Relative release speed (m/s) for a load of `mass` kg from energy E. */
export function springReleaseSpeed(compression: number, mass: number): number {
  if (!(mass > 0)) return 0;
  return Math.sqrt((2 * springPotential(compression)) / mass);
}

/**
 * Latch-release impulse for two bodies of mass a and b. The impulse leaves
 * E = J² / (2 m_red) in relative kinetic energy.
 */
export function springReleaseImpulse(
  compression: number,
  massA: number,
  massB: number,
): number {
  if (!(massA > 0) || !(massB > 0)) return 0;
  const reduced = (massA * massB) / (massA + massB);
  return Math.sqrt(2 * springPotential(compression) * reduced);
}
