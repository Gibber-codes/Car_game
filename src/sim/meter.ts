import type { Tuning } from "./index";

/**
 * The Drift angle: between where the car points and where it travels, radians, + when it travels to
 * the left of where it points. Taken from its speed along and across itself, so it never wraps until
 * past 180°; below a walking pace there is none.
 */
export const driftAngle = (forward: number, left: number, m: Tuning["meter"]) =>
  Math.hypot(forward, left) < m.minSpeed ? 0 : Math.atan2(left, forward);

/** The Drift meter between substeps: whether a Drift is on, its score, and how long a dip may still last. */
export interface MeterState {
  active: boolean;
  score: number;
  graceLeft: number;
}

export const meterAtRest: MeterState = { active: false, score: 0, graceLeft: 0 };

const DEG = Math.PI / 180;

/**
 * One substep of the Drift meter. A Drift starts past the start angle and speed; carries on while it
 * stays past the lower carry-on ones, or for the grace time below them (a wobble, or swinging from a
 * left Drift to a right one); ends then, at once on a spin past the limit, or when the car stops. While
 * it lasts the score grows with the angle (degrees) times the speed (m/s); it goes back to 0 at the end.
 */
export const stepMeter = (was: MeterState, forward: number, left: number, m: Tuning["meter"], h: number): MeterState => {
  const speed = Math.hypot(forward, left);
  const angle = Math.abs(driftAngle(forward, left, m)) / DEG;
  if (angle > m.spinLimitDeg || speed < m.minSpeed) return meterAtRest;
  if (!was.active) {
    if (angle < m.startAngleDeg || speed < m.startSpeed) return meterAtRest;
    return { active: true, score: angle * speed * m.scoreRate * h, graceLeft: m.graceSeconds };
  }
  const wide = angle >= m.carryAngleDeg && speed >= m.carrySpeed;
  const graceLeft = wide ? m.graceSeconds : was.graceLeft - h;
  if (graceLeft <= 0) return meterAtRest;
  return { active: true, score: was.score + (wide ? angle * speed * m.scoreRate * h : 0), graceLeft };
};
