import type { Tuning } from "./index";

// Below this speed the slip is measured against it, so a slow or still wheel has no infinite slip (decision 0005).
const SLIP_FLOOR = 3;
// The reported slip ratio and angle are measured against at least this forward speed.
const SLOW = 1;
const DEG = Math.PI / 180;

/**
 * Drift Lab's curve, as a share of the peak force, at s = slip / peak slip: it rises as 1 - (1 - s)³
 * to the peak at s = 1, eases down to `slide` by s = 2, and holds there however far the tyre slides.
 * Its slope is 0 at both ends of the fall, so the force never jumps.
 */
const curve = (s: number, slide: number) => {
  if (s <= 1) return 1 - (1 - s) ** 3;
  if (s >= 2) return slide;
  const u = s - 1;
  return 1 - (1 - slide) * u * u * (3 - 2 * u);
};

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
 * One tyre's forces from its load, its speed along and across itself, and its spin (Drift Lab's tyre,
 * decision 0005). The slip along and across makes one vector, and the force points straight against
 * it, its size from one curve on how long the vector is: so a spinning or locked tyre, its slip
 * mostly along it, has little left to hold the car sideways. `surface` scales the grip (1 on tarmac,
 * less on grass); a rear tyre grips `rearGrip` of a front one. The force is in proportion to the load.
 */
export const tyreForce = (t: Tuning["car"]["tyre"], load: number, along: number, across: number, spin: number, radius: number, surface: number, rear: boolean): TyreForce => {
  if (load <= 0) return { fx: 0, fy: 0, slipRatio: 0, slipAngle: 0, grip: 0 };
  const roll = spin * radius;
  const slow = Math.max(Math.abs(along), SLOW);
  const slipRatio = (roll - along) / slow;
  const slipAngle = Math.atan2(across, slow);
  const scale = Math.max(Math.hypot(along, across), Math.abs(roll), SLIP_FLOOR);
  const sx = (along - roll) / scale;
  const sy = across / scale;
  const slip = Math.hypot(sx, sy);
  if (slip === 0) return { fx: 0, fy: 0, slipRatio, slipAngle, grip: 0 };
  const s = slip / (t.peakSlipDeg * DEG);
  const force = t.grip * (rear ? t.rearGrip : 1) * surface * load * curve(s, t.slideGrip);
  return { fx: (-force * sx) / slip, fy: (-force * sy) / slip, slipRatio, slipAngle, grip: Math.min(1, s) };
};
