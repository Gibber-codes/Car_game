import type { Controls } from "./sim";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The Player's controls from the keys and the touch areas. A basic set for now (DSM-8 brings the
 * phone's full layout). Steering is +1 left: dragging the steering area left, or A / ←.
 */
export const createControls = (steerPad: HTMLElement, throttle: HTMLElement, brake: HTMLElement) => {
  const keys = new Set<string>();
  addEventListener("keydown", (e) => {
    keys.add(e.key.toLowerCase());
    if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());

  let touchSteer = 0;
  let steerTouch: { id: number; originX: number } | null = null;
  steerPad.addEventListener("pointerdown", (e) => {
    // The first thumb down keeps the steering; a stray finger or palm landing later is ignored.
    if (steerTouch) return;
    steerPad.setPointerCapture(e.pointerId);
    steerTouch = { id: e.pointerId, originX: e.clientX };
  });
  steerPad.addEventListener("pointermove", (e) => {
    if (steerTouch?.id !== e.pointerId) return;
    // A third of the area's width is full lock; left of where the thumb landed steers left (+).
    touchSteer = clamp((steerTouch.originX - e.clientX) / (steerPad.clientWidth / 3), -1, 1);
  });
  const letGo = (e: PointerEvent) => {
    if (steerTouch?.id !== e.pointerId) return;
    steerTouch = null;
    touchSteer = 0;
  };
  steerPad.addEventListener("pointerup", letGo);
  steerPad.addEventListener("pointercancel", letGo);

  const pedal = (el: HTMLElement) => {
    const held = new Set<number>();
    const show = () => el.classList.toggle("down", held.size > 0);
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      held.add(e.pointerId);
      show();
    });
    for (const end of ["pointerup", "pointercancel"] as const)
      el.addEventListener(end, (e) => {
        held.delete(e.pointerId);
        show();
      });
    return () => (held.size > 0 ? 1 : 0);
  };
  const throttleHeld = pedal(throttle);
  const brakeHeld = pedal(brake);

  const key = (...names: string[]) => (names.some((n) => keys.has(n)) ? 1 : 0);

  return {
    read: (): Controls => ({
      steer: clamp(touchSteer + key("a", "arrowleft") - key("d", "arrowright"), -1, 1),
      throttle: Math.max(throttleHeld(), key("w", "arrowup")),
      brake: Math.max(brakeHeld(), key("s", "arrowdown")),
      handbrake: key(" "),
      clutchKick: false,
      manualGears: false,
      shiftUp: false,
      shiftDown: false,
    }),
  };
};
