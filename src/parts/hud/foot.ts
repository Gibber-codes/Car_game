import { lookOf, mouseLookOf, STICK, stickOf } from "./stick";

/** The parts of the screen on foot (`mountHud`'s `foot`): the joystick's half, its ring and knob, and the look pad's half. */
export interface FootParts {
  stickZone: HTMLElement;
  stick: HTMLElement;
  knob: HTMLElement;
  look: HTMLElement;
}

/**
 * On foot, first person (Gabriel, 2026-12-11): a finger down anywhere on the joystick's half of the screen
 * (the left, or the right with Mirror) puts the joystick under it and walks the Player by how far it is
 * pushed (`stickOf`); a finger dragged on the other half looks about (`lookOf`), and so does a mouse held
 * down on it. `read` gives what was asked since the last read: the push as it stands, and the look dragged
 * since, which it then lets go of, so a drag is turned by once. Shown only on foot (hud.css's `.on-foot`).
 *
 * On a computer (`keys()`, device.ts) the keys walk, and a click anywhere locks the mouse to look about with,
 * as a PC game does, until Esc lets it go; there is no joystick.
 */
export const createFoot = (p: FootParts, keys: () => boolean = () => false) => {
  let stickFinger: number | null = null;
  let from = { x: 0, y: 0 };
  let push = { walk: 0, side: 0 };
  const looking = new Map<number, { x: number; y: number }>();
  let dragged = { x: 0, y: 0 };
  let moused = { x: 0, y: 0 };

  /** On a computer a click locks the mouse to look with, and nothing else; true when it did. */
  const lockMouse = (e: PointerEvent) => {
    if (!keys()) return false;
    e.preventDefault();
    if (!document.pointerLockElement) void Promise.resolve(document.body.requestPointerLock?.()).catch(() => {});
    return true;
  };
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement) moused = { x: moused.x + e.movementX, y: moused.y + e.movementY };
  });

  const rest = () => {
    stickFinger = null;
    push = { walk: 0, side: 0 };
    p.stick.classList.remove("held");
    p.stick.style.removeProperty("left");
    p.stick.style.removeProperty("top");
    p.knob.style.setProperty("--kx", "0px");
    p.knob.style.setProperty("--ky", "0px");
  };
  rest();

  p.stickZone.addEventListener("pointerdown", (e) => {
    if (lockMouse(e) || stickFinger !== null) return;
    e.preventDefault();
    stickFinger = e.pointerId;
    p.stickZone.setPointerCapture?.(e.pointerId);
    const zone = p.stickZone.getBoundingClientRect();
    from = { x: e.clientX, y: e.clientY };
    // The ring comes to the finger, so the thumb need not find it.
    p.stick.style.left = `${e.clientX - zone.left}px`;
    p.stick.style.top = `${e.clientY - zone.top}px`;
    p.stick.classList.add("held");
  });
  p.stickZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stickFinger) return;
    const s = stickOf(e.clientX - from.x, e.clientY - from.y);
    push = { walk: s.walk, side: s.side };
    p.knob.style.setProperty("--kx", `${s.knob.x}px`);
    p.knob.style.setProperty("--ky", `${s.knob.y}px`);
  });
  const lift = (e: PointerEvent) => {
    if (e.pointerId === stickFinger) rest();
  };
  p.stickZone.addEventListener("pointerup", lift);
  p.stickZone.addEventListener("pointercancel", lift);

  p.look.addEventListener("pointerdown", (e) => {
    if (lockMouse(e)) return;
    e.preventDefault();
    p.look.setPointerCapture?.(e.pointerId);
    looking.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  p.look.addEventListener("pointermove", (e) => {
    const was = looking.get(e.pointerId);
    if (!was) return;
    dragged = { x: dragged.x + e.clientX - was.x, y: dragged.y + e.clientY - was.y };
    looking.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  const unlook = (e: PointerEvent) => void looking.delete(e.pointerId);
  p.look.addEventListener("pointerup", unlook);
  p.look.addEventListener("pointercancel", unlook);

  return {
    /** The joystick's push now, and the look dragged since the last read (let go of once read). */
    read: () => {
      const look = lookOf(dragged.x, dragged.y);
      const mouse = mouseLookOf(moused.x, moused.y);
      dragged = { x: 0, y: 0 };
      moused = { x: 0, y: 0 };
      return { ...push, turnBy: look.turnBy + mouse.turnBy + 0, pitchBy: look.pitchBy + mouse.pitchBy + 0 };
    },
    /** Back in a car: the joystick at rest and nothing owed. */
    reset: () => {
      rest();
      looking.clear();
      dragged = { x: 0, y: 0 };
      moused = { x: 0, y: 0 };
      // Back in a car the mouse is the page's again.
      if (document.pointerLockElement) document.exitPointerLock?.();
    },
    /** The joystick's size, for the page's CSS. */
    radius: STICK.radius,
  };
};
