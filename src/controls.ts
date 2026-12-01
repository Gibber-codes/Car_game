import type { Controls } from "./sim";

/** A button held by any finger on it: each finger counts until it lifts, so a second one never cancels the first. */
const holdable = (el: HTMLElement) => {
  const fingers = new Set<number>();
  const show = () => el.classList.toggle("down", fingers.size > 0);
  el.addEventListener("pointerdown", (e) => {
    fingers.add(e.pointerId);
    // Keeps the lift coming here if the finger slides off; a button that can't capture still works.
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    show();
  });
  for (const end of ["pointerup", "pointercancel"] as const)
    el.addEventListener(end, (e) => {
      fingers.delete(e.pointerId);
      show();
    });
  return () => (fingers.size > 0 ? 1 : 0);
};

export interface Buttons {
  steerLeft: HTMLElement;
  steerRight: HTMLElement;
  throttle: HTMLElement;
  brake: HTMLElement;
  handbrake: HTMLElement;
  reset: HTMLElement;
}

/**
 * The Player's controls from the Steer buttons, the Pedals and the keys, as plain on and off: the
 * Driver, inside the simulation, winds the wheel and eases the pedals. Steering is +1 left.
 */
export const createControls = (b: Buttons, onReset: () => void) => {
  const keys = new Set<string>();
  addEventListener("keydown", (e) => {
    keys.add(e.key.toLowerCase());
    if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
    if (e.key.toLowerCase() === "r") onReset();
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  b.reset.addEventListener("click", onReset);

  const left = holdable(b.steerLeft);
  const right = holdable(b.steerRight);
  const throttle = holdable(b.throttle);
  const brake = holdable(b.brake);
  const handbrake = holdable(b.handbrake);
  const key = (...names: string[]) => (names.some((n) => keys.has(n)) ? 1 : 0);

  return {
    read: (): Controls => ({
      steer: Math.max(left(), key("a", "arrowleft")) - Math.max(right(), key("d", "arrowright")),
      throttle: Math.max(throttle(), key("w", "arrowup")),
      brake: Math.max(brake(), key("s", "arrowdown")),
      handbrake: Math.max(handbrake(), key(" ")),
      clutchKick: false,
      manualGears: false,
      shiftUp: false,
      shiftDown: false,
    }),
  };
};
