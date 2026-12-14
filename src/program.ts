/**
 * Programmable flight. A program is a small list of timed commands; the missile
 * follows it with inertia. Pure state machine so tests and the editor share the
 * exact same semantics as the simulation.
 */

export type ProgramAction = "thrust" | "turn" | "stage" | "detonate" | "coast";

export interface ProgramStep {
  action: ProgramAction;
  /** Seconds the command is active. Instant actions may use 0. */
  duration: number;
  /** Thrust or turn strength, 0..1. */
  power?: number;
  /** Turn direction: -1 left, 1 right. */
  direction?: -1 | 1;
  /** Control group targeted by stage/detonate, 1..6. */
  target?: number;
}

export interface ProgramState {
  steps: ProgramStep[];
  index: number;
  elapsed: number;
  done: boolean;
}

export interface ProgramTick {
  step: ProgramStep;
  index: number;
  entered: boolean;
}

export const PROGRAM_ACTIONS: ProgramAction[] = [
  "thrust",
  "turn",
  "stage",
  "detonate",
  "coast",
];

export const DEFAULT_PROGRAM: ProgramStep[] = [
  { action: "thrust", duration: 2.4, power: 1 },
  { action: "turn", duration: 0.5, power: 0.55, direction: 1 },
  { action: "stage", duration: 0, target: 2 },
  { action: "thrust", duration: 1.8, power: 1 },
  { action: "detonate", duration: 0, target: 1 },
];

export const createProgramState = (steps: ProgramStep[]): ProgramState => ({
  steps: steps.length ? steps.map((step) => ({ ...step })) : [{ action: "coast", duration: 1 }],
  index: 0,
  elapsed: 0,
  done: false,
});

/**
 * Advance the program by `dt`. Continuous actions yield a tick every call;
 * instant actions yield a tick only when they are entered. Crossing several
 * steps in one frame is supported.
 */
export function advanceProgram(state: ProgramState, dt: number): ProgramTick[] {
  const ticks: ProgramTick[] = [];
  let remaining = Math.max(0, dt);
  let guard = 0;
  while (!state.done && guard++ < 256) {
    const step = state.steps[state.index];
    if (!step) {
      state.done = true;
      break;
    }
    const duration = Math.max(0, step.duration);
    const entered = state.elapsed <= 1e-9;
    if (duration <= 0) {
      ticks.push({ step, index: state.index, entered: true });
      state.index += 1;
      state.elapsed = 0;
      if (state.index >= state.steps.length) state.done = true;
      continue;
    }
    if (entered) ticks.push({ step, index: state.index, entered: true });
    const left = duration - state.elapsed;
    if (remaining < left) {
      state.elapsed += remaining;
      remaining = 0;
      if (!entered) ticks.push({ step, index: state.index, entered: false });
      break;
    }
    remaining -= left;
    state.index += 1;
    state.elapsed = 0;
    if (state.index >= state.steps.length) state.done = true;
    if (remaining <= 0) break;
  }
  return ticks;
}

/** The command that should affect thrust/turn this tick, if any. */
export const activeCommand = (ticks: ProgramTick[]): ProgramTick | null => {
  for (let index = ticks.length - 1; index >= 0; index--) {
    const tick = ticks[index];
    if (tick.step.action === "thrust" || tick.step.action === "turn" || tick.step.action === "coast") {
      return tick;
    }
  }
  return null;
};

export const cloneProgram = (steps: ProgramStep[] | undefined): ProgramStep[] =>
  (steps && steps.length ? steps : DEFAULT_PROGRAM).map((step) => ({ ...step }));

const clampDuration = (value: number) => Math.min(6, Math.max(0, Math.round(value * 10) / 10));

export const normalizeProgram = (value: unknown): ProgramStep[] => {
  if (!Array.isArray(value) || !value.length) return cloneProgram(DEFAULT_PROGRAM);
  const steps: ProgramStep[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const action = PROGRAM_ACTIONS.includes(raw.action as ProgramAction)
      ? (raw.action as ProgramAction)
      : "coast";
    const duration = Number(raw.duration);
    const step: ProgramStep = {
      action,
      duration: Number.isFinite(duration) ? clampDuration(duration) : 1,
    };
    const power = Number(raw.power);
    if (Number.isFinite(power)) step.power = Math.max(0, Math.min(1, power));
    if (raw.direction === -1 || raw.direction === 1) step.direction = raw.direction;
    const target = Number(raw.target);
    if (Number.isInteger(target) && target >= 1 && target <= 6) step.target = target;
    steps.push(step);
  }
  return steps.length ? steps : cloneProgram(DEFAULT_PROGRAM);
};

export const cycleAction = (step: ProgramStep): ProgramStep => {
  const index = PROGRAM_ACTIONS.indexOf(step.action);
  const action = PROGRAM_ACTIONS[(index + 1) % PROGRAM_ACTIONS.length];
  return {
    ...step,
    action,
    duration: action === "stage" || action === "detonate" ? 0 : step.duration || 1,
  };
};

export const adjustDuration = (step: ProgramStep, delta: number): ProgramStep => ({
  ...step,
  duration: clampDuration(Math.max(0.1, step.duration + delta)),
});
