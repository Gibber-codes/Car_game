/**
 * On foot, first person (Gabriel, 2026-12-11: "a joystick ... and on the right side of the screen ... look
 * around"): what a finger on the joystick and one dragged on the look pad ask of the Player. Pure, in screen
 * pixels: x to the right, y down.
 */

/** The joystick: how far the knob goes from its middle, px, and the share of that in its middle that does nothing. */
export const STICK = { radius: 56, dead: 0.15 };

/** The look pad: radians the view turns for each pixel a finger drags. Across most of a phone (450 px) is about half way round. */
export const LOOK = { perPx: 0.0045 };

/**
 * The joystick's push for a finger (dx, dy) px from where it came down: \`walk\` +1 forwards (up the screen),
 * \`side\` +1 to the Player's left; nothing inside the dead middle, then growing to 1 at the rim, and never
 * past it. \`knob\` is where to draw the knob, held on the rim.
 */
export const stickOf = (dx: number, dy: number) => {
  const far = Math.hypot(dx, dy);
  const out = Math.min(far, STICK.radius);
  const knob = far > STICK.radius ? { x: (dx * out) / far, y: (dy * out) / far } : { x: dx, y: dy };
  const push = Math.max(0, (out / STICK.radius - STICK.dead) / (1 - STICK.dead));
  if (push === 0) return { walk: 0, side: 0, knob };
  // Plus 0 turns a -0 into 0, so straight up is no step to either side.
  return { walk: (-dy / far) * push + 0, side: (-dx / far) * push + 0, knob };
};

/** The view turned by a finger dragged (dx, dy) px on the look pad: right turns right (+ is left), up looks up. */
export const lookOf = (dx: number, dy: number) => ({ turnBy: -dx * LOOK.perPx, pitchBy: -dy * LOOK.perPx });

/** The mouse on a computer, its pointer locked: radians the view turns for each pixel it moves, finer than a finger's, as a mouse moves further. */
export const MOUSE = { perPx: 0.0025 };

/** The view turned by the mouse moved (dx, dy) px: right turns right, up looks up, as a finger's drag does. */
export const mouseLookOf = (dx: number, dy: number) => ({ turnBy: -dx * MOUSE.perPx + 0, pitchBy: -dy * MOUSE.perPx + 0 });
