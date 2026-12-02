import type { Controls } from "../car/sim";
import { FLICK, flickOf, gasAt, pick, type Sample } from "./thumb";

/**
 * The thumbs on the buttons, one side each (decision 0011): the hands' side (the Steer buttons and the
 * Handbrake) and the feet's (the Pedals and the Clutch kick button). A finger belongs to the side it
 * touched first and holds whichever of that side's buttons it is on, so a thumb slides from one to the
 * next without lifting; slid well off the side's buttons, it holds nothing. Each finger counts until it
 * lifts, so a second never cancels the first. `onFlick` hears each Gear flick (a swipe up or down
 * ended by lifting the thumb) and the side it was on.
 */
const thumbs = (sides: () => HTMLElement[][], onFlick: (side: number, way: "up" | "down") => void) => {
  // Each finger, latest down last: its side, the button it holds, its latest moves for the flick.
  const fingers = new Map<number, { side: number; on: HTMLElement | null; slid: boolean; since: number; path: Sample[] }>();
  const every = sides().flat();
  const holding = () => new Set([...fingers.values()].map((f) => f.on));
  const show = () => {
    const held = holding();
    for (const el of every) el.classList.toggle("down", held.has(el));
  };
  const place = (f: { side: number; on: HTMLElement | null; slid: boolean; since: number }, x: number, y: number, t: number) => {
    const els = sides()[f.side]!;
    const boxes = els.map((el, i) => {
      const r = el.getBoundingClientRect();
      return { id: String(i), left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });
    const id = pick(boxes, x, y);
    const on = id === null ? null : els[Number(id)]!;
    if (on !== f.on) [f.on, f.slid, f.since] = [on, true, t];
  };
  for (const el of every) {
    el.addEventListener("pointerdown", (e) => {
      fingers.delete(e.pointerId);
      fingers.set(e.pointerId, {
        side: sides().findIndex((s) => s.includes(el)),
        on: el,
        slid: false,
        since: e.timeStamp,
        path: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }],
      });
      // The finger's moves keep coming here once it slides off this button, until it lifts.
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      show();
    });
    el.addEventListener("pointermove", (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      place(f, e.clientX, e.clientY, e.timeStamp);
      // Kept back to one sample older than a flick's length, which says where the thumb was then.
      const old = f.path.findLastIndex((p) => p.t <= e.timeStamp - FLICK.ms);
      f.path = [...f.path.slice(Math.max(old, 0)), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
      show();
    });
    el.addEventListener("pointerup", (e) => {
      const f = fingers.get(e.pointerId);
      const way = f && flickOf([...f.path, { x: e.clientX, y: e.clientY, t: e.timeStamp }]);
      if (f && way) onFlick(f.side, way);
    });
    for (const end of ["pointerup", "pointercancel"] as const)
      el.addEventListener(end, (e) => {
        fingers.delete(e.pointerId);
        show();
      });
  }
  return {
    /**
     * Whether a finger holds `el`; one slid onto it counts only after `settle` ms there, so a thumb
     * that only crosses it (a Gear flick up across the Handbrake) never pulls it.
     */
    holds: (el: HTMLElement, settle = 0) =>
      [...fingers.values()].some((f) => f.on === el && (!f.slid || performance.now() - f.since >= settle)) ? 1 : 0,
    /** How high the latest finger on `el` is now, px from the top of the screen, or null if none is on it. */
    heightOn: (el: HTMLElement) => [...fingers.values()].reverse().find((f) => f.on === el)?.path.at(-1)?.y ?? null,
    /** The latest finger down on any of `els`. */
    latest: (els: HTMLElement[]) => [...fingers.values()].reverse().find((f) => f.on !== null && els.includes(f.on))?.on,
  };
};

export interface Buttons {
  steerLeft: HTMLElement;
  steerRight: HTMLElement;
  throttle: HTMLElement;
  clutchKick: HTMLElement;
  brake: HTMLElement;
  handbrake: HTMLElement;
  reset: HTMLElement;
  settings: HTMLElement;
  sheet: HTMLElement;
  manualGears: HTMLInputElement;
  brakeHands: HTMLInputElement;
  mirror: HTMLInputElement;
  closeSettings: HTMLElement;
}

const MANUAL_KEY = "drift-sim.manualGears";
const BRAKE_HANDS_KEY = "drift-sim.brakeHands";
const MIRROR_KEY = "drift-sim.mirror";

/** A setting kept on this phone; one never set, or on a phone that blocks saved settings, is `fresh`. */
const kept = (key: string, fresh = false) => ({
  read: () => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? fresh : saved === "on";
    } catch {
      return fresh;
    }
  },
  write: (on: boolean) => {
    try {
      localStorage.setItem(key, on ? "on" : "off");
    } catch {}
  },
});

/**
 * The Player's controls from the thumbs and the keys, as plain on and off but for the Throttle, which
 * opens by how high the thumb is on it (`gasAt`): the Driver, inside the
 * simulation, winds the wheel and eases the pedals. Steering is +1 left. With Manual gears on, a Gear
 * flick on the hands' side (or E and Q) shifts. C is the Clutch kick: held, it kicks; let go with W
 * held, that is the slide onto Throttle, the snap.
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

  // Manual gears, on by default: the Gear flick on the hands' side shifts only when it is on.
  const manualKept = kept(MANUAL_KEY, true);
  let manual = manualKept.read();
  b.manualGears.checked = manual;
  b.manualGears.addEventListener("change", () => {
    manual = b.manualGears.checked;
    manualKept.write(manual);
  });
  // Brake with the hands: the Brake and the Handbrake trade sides, and places.
  const brakeKept = kept(BRAKE_HANDS_KEY);
  let brakeHands = brakeKept.read();
  const showBrakes = () => {
    b.brakeHands.checked = brakeHands;
    b.handbrake.classList.toggle("slot-hands", !brakeHands);
    b.handbrake.classList.toggle("slot-feet", brakeHands);
    b.brake.classList.toggle("slot-hands", brakeHands);
    b.brake.classList.toggle("slot-feet", !brakeHands);
  };
  showBrakes();
  b.brakeHands.addEventListener("change", () => {
    brakeHands = b.brakeHands.checked;
    brakeKept.write(brakeHands);
    showBrakes();
  });
  // Mirror: the hands' side and the feet's trade halves of the screen, so the right thumb steers.
  const mirrorKept = kept(MIRROR_KEY);
  const showSides = (on: boolean) => {
    b.mirror.checked = on;
    document.body.classList.toggle("mirror", on);
  };
  showSides(mirrorKept.read());
  b.mirror.addEventListener("change", () => {
    mirrorKept.write(b.mirror.checked);
    showSides(b.mirror.checked);
  });
  b.settings.addEventListener("pointerdown", () => (b.sheet.hidden = false));
  b.closeSettings.addEventListener("click", () => (b.sheet.hidden = true));

  const HANDS = 0;
  // Each Gear flick is owed to the game as one read with the shift on, then one with it off, so the
  // Driver sees a fresh press for every flick, however long the frames.
  const owed = { up: 0, down: 0 };
  const gave = { up: false, down: false };
  const touch = thumbs(
    () => [
      [b.steerLeft, b.steerRight, brakeHands ? b.brake : b.handbrake],
      [b.throttle, b.clutchKick, brakeHands ? b.handbrake : b.brake],
    ],
    (side, way) => {
      if (side === HANDS && manual) owed[way]++;
    },
  );
  const steering = () => {
    const on = touch.latest([b.steerLeft, b.steerRight]);
    return on === b.steerLeft ? 1 : on === b.steerRight ? -1 : 0;
  };
  const flicked = (way: "up" | "down", take: boolean) => {
    if (!take) return gave[way];
    gave[way] = !gave[way] && owed[way] > 0;
    if (gave[way]) owed[way]--;
    return gave[way];
  };
  // The button above the steering: a thumb crossing it on a flick up must not pull it.
  const above = () => (brakeHands ? b.brake : b.handbrake);
  const settle = (el: HTMLElement) => (el === above() ? FLICK.ms : 0);
  const key = (...names: string[]) => (names.some((n) => keys.has(n)) ? 1 : 0);
  // How far the thumb opens the Throttle by how high it is on it, shown as the button's fill.
  const gas = () => {
    const y = touch.heightOn(b.throttle);
    const open = y === null ? 0 : gasAt(b.throttle.getBoundingClientRect(), y);
    b.throttle.style.setProperty("--gas", `${Math.round(open * 100)}%`);
    return open;
  };

  const controls = (take: boolean): Controls => ({
    steer: steering() || key("a", "arrowleft") - key("d", "arrowright"),
    throttle: Math.max(gas(), key("w", "arrowup")),
    brake: Math.max(touch.holds(b.brake, settle(b.brake)), key("s", "arrowdown")),
    handbrake: Math.max(touch.holds(b.handbrake, settle(b.handbrake)), key(" ")),
    clutchKick: touch.holds(b.clutchKick) === 1 || key("c") === 1,
    manualGears: manual,
    shiftUp: manual && (flicked("up", take) || key("e") === 1),
    shiftDown: manual && (flicked("down", take) || key("q") === 1),
  });
  return {
    /** The controls for the next step of the game: each Gear flick is handed over once. */
    read: () => controls(true),
    /** The same, for a look from outside (the phone tests, the console), taking nothing. */
    peek: () => controls(false),
  };
};
