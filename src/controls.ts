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

/**
 * The two Steer buttons as one: a finger steers toward whichever side of the gap between them it
 * is on, so a thumb rocked from ◀ to ▶ without lifting steers right. The latest finger down wins.
 */
const steering = (left: HTMLElement, right: HTMLElement) => {
  const fingers = new Map<number, number>();
  const side = (x: number) => {
    const gap = (left.getBoundingClientRect().right + right.getBoundingClientRect().left) / 2;
    return x < gap ? 1 : -1;
  };
  const current = () => [...fingers.values()].at(-1) ?? 0;
  const show = () => {
    left.classList.toggle("down", current() === 1);
    right.classList.toggle("down", current() === -1);
  };
  for (const el of [left, right]) {
    el.addEventListener("pointerdown", (e) => {
      fingers.delete(e.pointerId);
      fingers.set(e.pointerId, side(e.clientX));
      // A touch keeps sending its moves here, even off the button, until it lifts.
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      show();
    });
    el.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, side(e.clientX));
      show();
    });
    for (const end of ["pointerup", "pointercancel"] as const)
      el.addEventListener(end, (e) => {
        fingers.delete(e.pointerId);
        show();
      });
  }
  return current;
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
  // On the touch itself, not a click: a phone sends no click while another finger is down.
  b.reset.addEventListener("pointerdown", onReset);

  const steer = steering(b.steerLeft, b.steerRight);
  const throttle = holdable(b.throttle);
  const brake = holdable(b.brake);
  const handbrake = holdable(b.handbrake);
  const key = (...names: string[]) => (names.some((n) => keys.has(n)) ? 1 : 0);

  return {
    read: (): Controls => ({
      steer: steer() || key("a", "arrowleft") - key("d", "arrowright"),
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
