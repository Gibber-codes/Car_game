import type { Tuning } from "./index";

/** Pacejka's Magic Formula: the force a tyre makes at slip x, peaking at D. */
const magic = (b: number, c: number, d: number, e: number, x: number) => {
  const bx = b * x;
  return d * Math.sin(c * Math.atan(bx - e * (bx - Math.atan(bx))));
};

// Below this forward speed the slip is measured against it, so a slow or still wheel has no infinite slip.
const SLOW = 1;

export interface TyreForce {
  /** Along the tyre (forward +) and across it (left +), in newtons. */
  fx: number;
  fy: number;
  slipRatio: number;
  /** Radians; positive when the tyre is sliding to its left. */
  slipAngle: number;
  /** How much of the tyre's grip is used, 0 to 1. */
  grip: number;
}

/**
 * One tyre's forces from its load, its speed along and across itself, and its spin. `surface`
 * scales the grip (1 on tarmac, less on grass). The combined slip shares one friction ellipse.
 */
export const tyreForce = (t: Tuning["car"]["tyre"], load: number, along: number, across: number, spin: number, radius: number, surface: number): TyreForce => {
  if (load <= 0) return { fx: 0, fy: 0, slipRatio: 0, slipAngle: 0, grip: 0 };
  const speed = Math.max(Math.abs(along), SLOW);
  const slipRatio = (spin * radius - along) / speed;
  const slipAngle = Math.atan2(across, speed);
  // Heavier-loaded tyres grip a little less per newton; at the reference load the grip is the base.
  const sensitivity = Math.pow(load / t.refLoad, -t.loadSensitivity) * surface;
  const dLong = t.muLong * sensitivity * load;
  const dLat = t.muLat * sensitivity * load;
  const fxPure = magic(t.bLong, t.cLong, dLong, t.eLong, slipRatio);
  const fyPure = magic(t.bLat, t.cLat, dLat, t.eLat, -slipAngle);
  const used = Math.hypot(fxPure / dLong, fyPure / dLat);
  const scale = used > 1 ? 1 / used : 1;
  return { fx: fxPure * scale, fy: fyPure * scale, slipRatio, slipAngle, grip: Math.min(1, used) };
};
