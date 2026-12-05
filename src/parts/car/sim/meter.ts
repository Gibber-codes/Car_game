import type { Tuning } from "./index";

/**
 * The Drift angle: between where the car points and where it travels, radians, + when it travels to
 * the left of where it points. Taken from its speed along and across itself, so it never wraps until
 * past 180°; below a walking pace there is none.
 */
export const driftAngle = (forward: number, left: number, m: Tuning["meter"]) =>
  Math.hypot(forward, left) < m.minSpeed ? 0 : Math.atan2(left, forward);

/**
 * The Drift meter between substeps: whether a Drift is on, its score, how long a dip may still last,
 * and whether a new Drift may start (armed by driving straight, going forwards).
 */
export interface MeterState {
  active: boolean;
  score: number;
  graceLeft: number;
  armed: boolean;
}

export const meterAtRest: MeterState = { active: false, score: 0, graceLeft: 0, armed: true };

const DEG = Math.PI / 180;

/**
 * One substep of the Drift meter. A Drift starts past the start angle and speed, going forwards, once
 * the car has driven straight since its last spin or reverse (so swinging round from backwards never
 * scores). It carries on while it stays past the lower carry-on angle and speed, or for the grace time
 * below them (a wobble, or swinging from a left Drift to a right one); ends then, at once on a spin past
 * the limit, or when the car is too slow for a Drift angle. While it lasts the score grows with the
 * angle (degrees) times the speed (m/s), grace included; it goes back to 0 at the end. A wheel on a
 * curb (`kerbed`) ends it at once, its score lost, and disarms the meter as a spin does.
 */
export const stepMeter = (was: MeterState, forward: number, left: number, m: Tuning["meter"], h: number, kerbed = false): MeterState => {
  if (kerbed) return { ...meterAtRest, armed: false };
  const speed = Math.hypot(forward, left);
  const angle = Math.abs(driftAngle(forward, left, m)) / DEG;
  if (speed < m.minSpeed) return meterAtRest;
  // A spin ends a Drift and disarms the meter until the car drives straight again.
  if (angle > m.spinLimitDeg) return { ...meterAtRest, armed: false };
  const armed = was.armed || angle < m.startAngleDeg;
  const points = angle * speed * m.scoreRate * h;
  if (!was.active) {
    // Travelling backwards, nothing starts, and the meter stays disarmed.
    if (forward < 0) return { ...meterAtRest, armed: false };
    if (!armed || angle < m.startAngleDeg || speed < m.startSpeed) return { ...meterAtRest, armed };
    return { active: true, score: points, graceLeft: m.graceSeconds, armed };
  }
  const wide = angle >= m.carryAngleDeg && speed >= m.carrySpeed;
  const graceLeft = wide ? m.graceSeconds : was.graceLeft - h;
  if (graceLeft <= 0) return { ...meterAtRest, armed };
  return { active: true, score: was.score + points, graceLeft, armed };
};
