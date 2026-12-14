/**
 * Scene objects: hazards and fuel depots a level can place independently of
 * the terrain. All effects are pure data; physics reads them each step.
 */

export type HazardKind = "lava" | "water" | "gas" | "wind" | "volcano";

export interface HazardSpec {
  kind: HazardKind;
  /** World-space centre. */
  x: number;
  y?: number;
  w: number;
  h: number;
  /** Force or damage multiplier. */
  strength?: number;
  /** Volcano only: starting blow when the vehicle passes this x. */
  triggerX?: number;
  /** Volcano only: blast radius. */
  radius?: number;
  /** Volcano only: fires at most once when true. Default true. */
  once?: boolean;
}

export interface FuelPodSpec {
  x: number;
  y?: number;
  radius?: number;
  /** Solid propellant added, kg. */
  solid?: number;
  /** Liquid propellant added, kg. */
  liquid?: number;
}

export interface SceneEvent {
  type: "volcano" | "refill" | "lava" | "gas";
  x: number;
  y: number;
  amount?: number;
}

export interface SceneState {
  hazards: HazardSpec[];
  pods: Array<FuelPodSpec & { solid: number; liquid: number }>;
  triggered: Set<number>;
  events: SceneEvent[];
}

export const createSceneState = (
  hazards: HazardSpec[] = [],
  pods: FuelPodSpec[] = [],
): SceneState => ({
  hazards: hazards.map((hazard) => ({ ...hazard })),
  pods: pods.map((pod) => ({
    ...pod,
    solid: pod.solid ?? 0,
    liquid: pod.liquid ?? 0,
  })),
  triggered: new Set(),
  events: [],
});

export const hazardBounds = (hazard: HazardSpec): { left: number; right: number; bottom: number; top: number } => {
  const y = hazard.y ?? 0;
  return {
    left: hazard.x - hazard.w / 2,
    right: hazard.x + hazard.w / 2,
    bottom: y,
    top: y + hazard.h,
  };
};

export const hazardContains = (hazard: HazardSpec, x: number, y: number): boolean => {
  const bounds = hazardBounds(hazard);
  return x >= bounds.left && x <= bounds.right && y >= bounds.bottom && y <= bounds.top;
};

/** Fuel pod distance uses a generous body radius so a drive-by refills. */
export const fuelPodReached = (pod: FuelPodSpec, x: number, y: number): boolean => {
  const radius = pod.radius ?? 1.5;
  const dy = y - (pod.y ?? y);
  return Math.hypot(x - pod.x, dy) <= radius;
};

export const volcanoReady = (
  hazard: HazardSpec,
  index: number,
  state: SceneState,
  x: number,
): boolean => {
  if (hazard.kind !== "volcano") return false;
  if (hazard.once !== false && state.triggered.has(index)) return false;
  return x >= (hazard.triggerX ?? hazard.x);
};

export const takeSceneEvents = (state: SceneState): SceneEvent[] => {
  const events = state.events;
  state.events = [];
  return events;
};
