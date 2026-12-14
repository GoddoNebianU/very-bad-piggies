/**
 * Fuel and propellant. Solid fuel lives inside a booster; liquid fuel lives in
 * tanks and feeds jets and guided missiles. One burn model is shared by the
 * simulation, the UI and the tests.
 */

export type FuelType = "solid" | "liquid";

export interface FuelTank {
  fuel: number;
  capacity: number;
  type: FuelType;
}

/** Tank tare masses and capacities, kg. */
export const LIQUID_TANK_DRY_MASS = 0.35;
export const LIQUID_TANK_CAPACITY = 3.2;
export const BOOSTER_DRY_MASS = 0.4;
export const BOOSTER_CAPACITY = 1.5;
export const MISSILE_DRY_MASS = 0.55;
export const MISSILE_CAPACITY = 1.2;
export const JET_DRY_MASS = 0.6;

/**
 * Effective exhaust velocities. Thrust (N) = mass flow (kg/s) × velocity (m/s).
 * The values are game-scaled to match the toy-sized world.
 */
export const JET_EXHAUST = 86;
export const BOOSTER_EXHAUST = 118;
export const MISSILE_EXHAUST = 96;

/** Full-throttle mass flows, kg/s. */
export const JET_BURN_RATE = 0.52;
export const BOOSTER_BURN_RATE = 0.85;
export const MISSILE_BURN_RATE = 0.45;

export const fuelMass = (type: FuelType, fuel: number): number => {
  const capacity = type === "solid" ? BOOSTER_CAPACITY : LIQUID_TANK_CAPACITY;
  return Math.max(0, Math.min(capacity, fuel));
};

export const fullTank = (type: FuelType, capacity = type === "solid" ? BOOSTER_CAPACITY : LIQUID_TANK_CAPACITY): FuelTank => ({
  fuel: capacity,
  capacity,
  type,
});

/**
 * Burn fuel for one step. Returns the mass actually consumed and the remaining
 * propellant. Throttle and dt are clamped so a large frame cannot go negative.
 */
export const burnFuel = (
  tank: FuelTank,
  massFlow: number,
  dt: number,
  throttle = 1,
): { burned: number; remaining: number } => {
  const demand = Math.max(0, massFlow) * Math.max(0, throttle) * Math.max(0, dt);
  const burned = Math.min(tank.fuel, demand);
  tank.fuel = Math.max(0, tank.fuel - burned);
  return { burned, remaining: tank.fuel };
};

/** Thrust produced by burning `burned` kg over `dt` seconds. */
export const burnThrust = (burned: number, dt: number, exhaust: number): number => {
  if (!(dt > 0) || burned <= 0) return 0;
  return (burned / dt) * exhaust;
};

/** Add fuel to a tank, returning the amount accepted. */
export const refillTank = (tank: FuelTank, amount: number): number => {
  const room = Math.max(0, tank.capacity - tank.fuel);
  const accepted = Math.min(room, Math.max(0, amount));
  tank.fuel += accepted;
  return accepted;
};

/** Fraction of a tank that is full, 0..1. */
export const fuelFraction = (tank: FuelTank): number =>
  tank.capacity > 0 ? Math.max(0, Math.min(1, tank.fuel / tank.capacity)) : 0;

/** Total thrust available from a full burn, used by the builder readout. */
export const ratedImpulse = (type: FuelType): number => {
  if (type === "solid") return BOOSTER_CAPACITY * BOOSTER_EXHAUST;
  if (type === "liquid") return LIQUID_TANK_CAPACITY * JET_EXHAUST;
  return MISSILE_CAPACITY * MISSILE_EXHAUST;
};
