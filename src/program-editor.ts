import { GROUP_COUNT } from "./groups";
import { t } from "./i18n";
import { adjustDuration, cycleAction, type ProgramStep } from "./program";

function stepLabel(step: ProgramStep) {
  const action = t(`program.${step.action}`);
  if (step.action === "stage" || step.action === "detonate") {
    return step.target ? `${action} ${t("program.group", { value: step.target })}` : action;
  }
  return `${action} ${t("program.seconds", { value: step.duration.toFixed(1) })}`;
}

export function createProgramEditor(panel: HTMLElement, onChange: (steps: ProgramStep[]) => void) {
  const summary = panel.querySelector<HTMLElement>("#programSummary")!;
  const list = panel.querySelector<HTMLElement>("#programSteps")!;
  let steps: ProgramStep[] = [];

  panel.querySelector("#programAdd")!.addEventListener("click", () => {
    onChange([...steps, { action: "thrust", duration: 1, power: 1 }]);
    list.scrollLeft = list.scrollWidth;
  });
  panel.querySelector("#programClear")!.addEventListener("click", () => {
    if (steps.length) onChange([]);
  });
  list.addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    const { stepAction, stepMinus, stepPlus, stepTarget, stepRemove } = button.dataset;
    const index = Number(stepAction ?? stepMinus ?? stepPlus ?? stepTarget ?? stepRemove);
    const step = steps[index];
    if (!step) return;
    if (stepRemove !== undefined) {
      onChange(steps.filter((_, i) => i !== index));
      return;
    }
    let next: ProgramStep;
    if (stepAction !== undefined) next = cycleAction(step);
    else if (stepTarget !== undefined) next = { ...step, target: ((step.target ?? 0) % GROUP_COUNT) + 1 };
    else next = adjustDuration(step, stepMinus === undefined ? 0.1 : -0.1);
    onChange(steps.map((original, i) => i === index ? next : original));
  });

  return function render(stepsToShow: ProgramStep[]) {
    steps = stepsToShow;
    summary.textContent = String(steps.length);
    list.innerHTML = steps.map((step, index) => {
      const label = stepLabel(step);
      const aria = t("program.stepAria", { n: index + 1, action: label, seconds: step.duration.toFixed(1) });
      const instant = step.action === "stage" || step.action === "detonate";
      const controls = instant
        ? `<button class="program-nudge" type="button" data-step-target="${index}" aria-label="${t("group.title")}">G${step.target ?? "∗"}</button>`
        : `<button class="program-nudge" type="button" data-step-minus="${index}" aria-label="−0.1 s">−</button>
           <button class="program-nudge" type="button" data-step-plus="${index}" aria-label="+0.1 s">+</button>`;
      return `<div class="program-step">
        <button class="program-action" type="button" data-step-action="${index}" aria-label="${aria}">${label}</button>
        ${controls}
        <button class="program-nudge" type="button" data-step-remove="${index}" aria-label="${t("program.remove")}">×</button>
      </div>`;
    }).join("");
  };
}
