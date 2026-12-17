import type { PartKind } from "./parts";
import type { Cell } from "./workshop";

interface Drag {
  pointer: number;
  kind: PartKind;
  startX: number;
  startY: number;
  moved: boolean;
}

/** Capture only after the drag threshold, leaving ordinary button clicks and keyboard activation intact. */
export function bindInventoryDrag(
  inventory: HTMLElement,
  hitTest: (event: PointerEvent) => Cell | null,
  preview: (kind: PartKind | null, cell: Cell | null) => void,
  drop: (kind: PartKind, cell: Cell) => void,
) {
  let drag: Drag | null = null;
  const ghost = document.createElement("div");
  ghost.className = "drag-part";
  ghost.setAttribute("aria-hidden", "true");
  ghost.hidden = true;
  document.body.append(ghost);

  function cancel() {
    const previous = drag;
    drag = null;
    if (!previous?.moved) return;
    if (inventory.hasPointerCapture(previous.pointer)) inventory.releasePointerCapture(previous.pointer);
    ghost.hidden = true;
    preview(null, null);
  }

  inventory.addEventListener("pointerdown", event => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-kind]");
    if (!button || button.disabled || event.button !== 0 || !event.isPrimary) return;
    cancel();
    drag = {
      pointer: event.pointerId,
      kind: button.dataset.kind as PartKind,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    ghost.replaceChildren(button.querySelector("svg")!.cloneNode(true));
  });

  window.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 7) return;
      // Leave horizontal swipes on a scrollable tray to the browser.
      if (event.pointerType === "touch" && !inventory.classList.contains("fits") &&
          Math.abs(event.clientX - drag.startX) > Math.abs(event.clientY - drag.startY)) {
        cancel();
        return;
      }
      inventory.setPointerCapture(event.pointerId);
      drag.moved = true;
    }
    const cell = hitTest(event);
    ghost.hidden = Boolean(cell);
    ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -65%)`;
    preview(drag.kind, cell);
  });

  // A native fling can swallow the first tap after a drop, even with pointer capture.
  inventory.addEventListener("touchmove", event => {
    if (drag?.moved && event.cancelable) event.preventDefault();
  }, { passive: false });

  window.addEventListener("pointerup", event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { kind, moved } = drag;
    cancel();
    const cell = moved && hitTest(event);
    if (cell) drop(kind, cell);
  });
  window.addEventListener("pointercancel", event => {
    if (drag?.pointer === event.pointerId) cancel();
  });
  inventory.addEventListener("lostpointercapture", event => {
    if (event.target === inventory && drag?.pointer === event.pointerId) cancel();
  });
  window.addEventListener("blur", cancel);
  window.addEventListener("resize", cancel);
  return cancel;
}
