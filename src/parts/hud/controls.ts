import type { Controls } from "../car/sim";

/**
 * A button held by any finger on it: each finger counts until it lifts, so a second one never cancels
 * the first. `alsoDown` is anything else that holds it (Throttle: a finger slid from the Clutch kick);
 * its `show` is the one place the button's pressed look is set.
 */
const holdable = (el: HTMLElement, alsoDown = () => false) => {
  const fingers = new Set<number>();
  const show = () => el.classList.toggle("down", fingers.size > 0 || alsoDown());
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
  return Object.assign(() => (fingers.size > 0 ? 1 : 0), { show });
};

/**
 * The Clutch kick button, and the slide from it onto Throttle (decision 0007). A finger down on it is
 * the kick held (the Driver dips the clutch and holds full throttle); slid down onto Throttle, that
 * finger lets the kick go and holds Throttle instead, so the Driver snaps the clutch in. Once on
 * Throttle it stays Throttle until it lifts: sliding back up never kicks again. Lifted without the
 * slide, the kick just ends, and the Driver lets the clutch back in gently.
 */
const kicking = (kick: HTMLElement, throttle: HTMLElement, showThrottle: () => void) => {
  // Each finger that started on the button: whether it has slid onto Throttle.
  const fingers = new Map<number, boolean>();
  const onThrottle = (x: number, y: number) => {
    const r = throttle.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const kicked = () => [...fingers.values()].some((on) => !on);
  const slid = () => [...fingers.values()].some((on) => on);
  const show = () => {
    kick.classList.toggle("down", kicked());
    showThrottle();
  };
  kick.addEventListener("pointerdown", (e) => {
    fingers.set(e.pointerId, false);
    // The slide's moves keep coming here once the finger leaves the button.
    try {
      kick.setPointerCapture(e.pointerId);
    } catch {}
    show();
  });
  kick.addEventListener("pointermove", (e) => {
    if (fingers.get(e.pointerId) !== false || !onThrottle(e.clientX, e.clientY)) return;
    fingers.set(e.pointerId, true);
    show();
  });
  for (const end of ["pointerup", "pointercancel"] as const)
    kick.addEventListener(end, (e) => {
      fingers.delete(e.pointerId);
      show();
    });
  return { kick: kicked, throttle: () => (slid() ? 1 : 0) };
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
  clutchKick: HTMLElement;
  brake: HTMLElement;
  handbrake: HTMLElement;
  reset: HTMLElement;
  shiftUp: HTMLElement;
  shiftDown: HTMLElement;
  settings: HTMLElement;
  sheet: HTMLElement;
  manualGears: HTMLInputElement;
  closeSettings: HTMLElement;
}

const MANUAL_KEY = "drift-sim.manualGears";

/**
 * The Player's controls from the Steer buttons, the Pedals, the shift buttons and the keys, as plain
 * on and off: the Driver, inside the simulation, winds the wheel and eases the pedals. Steering is
 * +1 left. With Manual gears on, ▲ ▼ (or E and Q) shift. C is the Clutch kick: held, it kicks; let
 * go with W held, that is the slide onto Throttle, the snap.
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

  // Manual gears is the Player's setting, kept on this phone; its shift buttons show only when it is on.
  // A phone that blocks saved settings just starts in automatic gears each time.
  const saved = (() => {
    try {
      return localStorage.getItem(MANUAL_KEY);
    } catch {
      return null;
    }
  })();
  let manual = saved === "on";
  const showManual = () => {
    b.manualGears.checked = manual;
    b.shiftUp.hidden = !manual;
    b.shiftDown.hidden = !manual;
  };
  showManual();
  b.manualGears.addEventListener("change", () => {
    manual = b.manualGears.checked;
    try {
      localStorage.setItem(MANUAL_KEY, manual ? "on" : "off");
    } catch {}
    showManual();
  });
  b.settings.addEventListener("pointerdown", () => (b.sheet.hidden = false));
  b.closeSettings.addEventListener("click", () => (b.sheet.hidden = true));

  const steer = steering(b.steerLeft, b.steerRight);
  // Throttle looks pressed while any finger holds it, its own or one slid from the Clutch kick.
  let slidOn = () => 0;
  const throttle = holdable(b.throttle, () => slidOn() === 1);
  const kick = kicking(b.clutchKick, b.throttle, throttle.show);
  slidOn = kick.throttle;
  const brake = holdable(b.brake);
  const handbrake = holdable(b.handbrake);
  const up = holdable(b.shiftUp);
  const down = holdable(b.shiftDown);
  const key = (...names: string[]) => (names.some((n) => keys.has(n)) ? 1 : 0);

  return {
    read: (): Controls => ({
      steer: steer() || key("a", "arrowleft") - key("d", "arrowright"),
      throttle: Math.max(throttle(), kick.throttle(), key("w", "arrowup")),
      brake: Math.max(brake(), key("s", "arrowdown")),
      handbrake: Math.max(handbrake(), key(" ")),
      clutchKick: kick.kick() || key("c") === 1,
      manualGears: manual,
      shiftUp: manual && (up() === 1 || key("e") === 1),
      shiftDown: manual && (down() === 1 || key("q") === 1),
    }),
  };
};
