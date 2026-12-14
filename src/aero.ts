/**
 * Aerodynamics and buoyancy for the workshop.
 *
 * Every constant here is used by the simulation (see AERO-DESIGN.md). The
 * renderer and tests read the same values; there is no second parameter set.
 */

export const GRAVITY = 15.5;

/**
 * Tuned game atmosphere (2.3 x Earth sea level). Toy-scale envelopes and
 * wings are small while gravity is exaggerated; see AERO-DESIGN.md §1.
 */
export const AIR_DENSITY = 2.8;
export const HELIUM_DENSITY = 0.166;

export const BALLOON_RADIUS = 0.62;
export const BALLOON_VOLUME = (4 / 3) * Math.PI * BALLOON_RADIUS ** 3;
export const BALLOON_DRAG_CD = 0.47;
export const BALLOON_DRAG_AREA = Math.PI * BALLOON_RADIUS ** 2;
export const BALLOON_DRAG_CDA = BALLOON_DRAG_CD * BALLOON_DRAG_AREA;
export const BALLOON_ENVELOPE_MASS = 0.14;
export const BALLOON_HELIUM_MASS = HELIUM_DENSITY * BALLOON_VOLUME;
export const BALLOON_ROPE_LENGTH = 1.15;

export const CHASSIS_DRAG_CDA = 0.096;
export const WHEEL_DRAG_CDA = 0.02;
export const UMBRELLA_DRAG_CDA = 1.0;
export const ROCKET_THRUST = 72;

/** Standard 2-D strip airfoil data. */
export interface AirfoilSpec {
  /** Reference area, m². */
  area: number;
  /** Lift coefficient at zero angle of attack. */
  cl0: number;
  /** Lift slope, per radian. */
  clAlpha: number;
  /** Linear range, radians. */
  alphaStall: number;
  /** Zero-lift drag coefficient. */
  cd0: number;
  /** Induced-drag factor (Cd = Cd0 + k Cl²). */
  induced: number;
  /** Width of the post-stall blend, radians. */
  stallBlend: number;
}

export const WING_INCIDENCE = (2.5 * Math.PI) / 180;

export const WING: AirfoilSpec = {
  area: 0.75,
  cl0: 0.2,
  clAlpha: 5.0,
  alphaStall: (14 * Math.PI) / 180,
  cd0: 0.022,
  induced: 0.055,
  stallBlend: 0.35,
};

/** Living membrane wing: more lift at low speed, more drag, earlier stall. */
export const BIO_WING: AirfoilSpec = {
  area: 0.88,
  cl0: 0.34,
  clAlpha: 5.6,
  alphaStall: (12 * Math.PI) / 180,
  cd0: 0.034,
  induced: 0.064,
  stallBlend: 0.42,
};

export const TAIL: AirfoilSpec = {
  area: 0.9,
  cl0: -0.15,
  clAlpha: 4.0,
  alphaStall: (16 * Math.PI) / 180,
  cd0: 0.03,
  induced: 0.05,
  stallBlend: 0.35,
};

export const smoothstep = (value: number) => {
  const t = value <= 0 ? 0 : value >= 1 ? 1 : value;
  return t * t * (3 - 2 * t);
};

/** Lift coefficient with a linear region followed by a smooth stall decay. */
export function liftCoefficient(alpha: number, spec: AirfoilSpec = WING): number {
  const magnitude = Math.abs(alpha);
  if (magnitude <= spec.alphaStall) return spec.cl0 + spec.clAlpha * alpha;
  const sign = alpha < 0 ? -1 : 1;
  const blend = smoothstep((magnitude - spec.alphaStall) / spec.stallBlend);
  const peak = spec.cl0 + spec.clAlpha * spec.alphaStall;
  const flatPlate = 2 * Math.sin(magnitude) * Math.cos(magnitude);
  return sign * ((1 - blend) * peak + blend * flatPlate);
}

/** Drag coefficient: profile + induced drag, plus separated-flow drag. */
export function dragCoefficient(alpha: number, spec: AirfoilSpec = WING): number {
  const magnitude = Math.abs(alpha);
  const cl = liftCoefficient(alpha, spec);
  const blend =
    magnitude <= spec.alphaStall
      ? 0
      : smoothstep((magnitude - spec.alphaStall) / spec.stallBlend);
  return (
    spec.cd0 +
    spec.induced * cl * cl +
    0.9 * blend * Math.sin(magnitude) * Math.sin(magnitude)
  );
}

export interface AirfoilForces {
  /** Angle of attack, radians, positive when the chord is pitched up into the flow. */
  aoa: number;
  cl: number;
  cd: number;
  /** Lift magnitude, N. */
  lift: number;
  /** Drag magnitude, N. */
  drag: number;
  forceX: number;
  forceY: number;
}

/**
 * Lift and drag for a surface moving through still air.
 *
 * @param vx surface velocity x (world)
 * @param vy surface velocity y (world)
 * @param chordAngle chord direction in world space (radians)
 */
export function airfoilForces(
  vx: number,
  vy: number,
  chordAngle: number,
  spec: AirfoilSpec = WING,
  airDensity = AIR_DENSITY,
): AirfoilForces {
  const speed = Math.hypot(vx, vy);
  if (speed < 0.05) {
    return { aoa: 0, cl: spec.cl0, cd: spec.cd0, lift: 0, drag: 0, forceX: 0, forceY: 0 };
  }
  const cosA = Math.cos(chordAngle);
  const sinA = Math.sin(chordAngle);
  // Air velocity relative to the surface.
  const wx = -vx;
  const wy = -vy;
  const alongChord = wx * cosA + wy * sinA;
  const alongNormal = wx * -sinA + wy * cosA;
  const aoa = Math.atan2(alongNormal, Math.abs(alongChord) + 1e-9);
  const cl = liftCoefficient(aoa, spec);
  const cd = dragCoefficient(aoa, spec);
  const q = 0.5 * Math.max(0, airDensity) * speed * speed;
  const lift = q * spec.area * cl;
  const drag = q * spec.area * cd;

  const wxHat = wx / speed;
  const wyHat = wy / speed;
  let liftDirX = wyHat;
  let liftDirY = -wxHat;
  // Lift acts on the side of the chord that the normal points to.
  if (liftDirX * -sinA + liftDirY * cosA < 0) {
    liftDirX = -liftDirX;
    liftDirY = -liftDirY;
  }

  return {
    aoa,
    cl,
    cd,
    lift,
    drag,
    forceX: liftDirX * lift + wxHat * drag,
    forceY: liftDirY * lift + wyHat * drag,
  };
}

/** Quadratic drag, returning the force vector. */
export function quadraticDrag(
  vx: number,
  vy: number,
  cda: number,
  airDensity = AIR_DENSITY,
): { x: number; y: number } {
  const scale = -0.5 * Math.max(0, airDensity) * cda * Math.hypot(vx, vy);
  return { x: scale * vx, y: scale * vy };
}

/**
 * Buoyancy of one balloon envelope, N (upward). In a thinner atmosphere there
 * is less displaced air, so lift falls with the world's density.
 */
export const balloonBuoyancy = (
  airDensity = AIR_DENSITY,
  gravity = GRAVITY,
  buoyancy = 1,
): number => Math.max(0, airDensity) * BALLOON_VOLUME * gravity * buoyancy;

/** Net lift of one balloon after helium and envelope weight, N. */
export const balloonNetLift = (
  airDensity = AIR_DENSITY,
  gravity = GRAVITY,
  buoyancy = 1,
): number =>
  balloonBuoyancy(airDensity, gravity, buoyancy) -
  (BALLOON_HELIUM_MASS + BALLOON_ENVELOPE_MASS) * gravity;
