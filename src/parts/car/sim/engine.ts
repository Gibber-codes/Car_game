import type { Engine, Tuning } from "./index";

export const RPM = 60 / (2 * Math.PI);

/** The engine's torque at full throttle, Nm, read off its curve between points. */
export const fullTorque = (e: Engine, rpm: number) => {
  const curve = e.curve as [number, number][];
  if (rpm <= curve[0]![0]) return curve[0]![1];
  for (let i = 1; i < curve.length; i++) {
    const [r1, t1] = curve[i]!;
    if (rpm <= r1) {
      const [r0, t0] = curve[i - 1]!;
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return curve.at(-1)![1];
};

/**
 * What the engine turns its flywheel with: the throttle's share of the curve, less its own friction
 * and, as the throttle closes, the drag of pumping against it (engine braking); nothing past redline.
 */
export const engineTorque = (e: Engine, rpm: number, throttle: number) => {
  const drive = rpm >= e.redlineRpm ? 0 : throttle * fullTorque(e, rpm);
  const krpm = Math.max(0, rpm) / 1000;
  return drive - (e.frictionNm + e.frictionPerKrpm * krpm + (1 - throttle) * e.pumpingPerKrpm * krpm);
};

/** The whole ratio from the engine to the rear wheels in a gear: -1 reverse, 0 neutral, 1 to the gearbox's top (as many gears as it has ratios). */
export const ratio = (box: Tuning["car"]["gearbox"], gear: number) =>
  gear === 0 ? 0 : (gear < 0 ? box.reverse : box.ratios[gear - 1]!) * box.finalDrive;
