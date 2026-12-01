import type { Controls, Driven, Tuning } from "./index";

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

/**
 * The Driver between the Player's buttons and the car: it winds the wheel toward the Steer buttons'
 * target and springs it back, and eases Throttle and Brake in. The Handbrake is pulled at once.
 */
export const drive = (was: Driven, c: Controls, d: Tuning["driver"], h: number): Driven => {
  // Winding against the wheel's turn (or letting go) goes at the faster return rate.
  const returning = c.steer === 0 || Math.sign(c.steer) !== Math.sign(was.steer);
  const pedal = (from: number, to: number) => toward(from, to, (to > from ? d.pedalInPerSecond : d.pedalOutPerSecond) * h);
  return {
    steer: toward(was.steer, c.steer, (returning ? d.steerReturnPerSecond : d.steerWindPerSecond) * h),
    throttle: pedal(was.throttle, c.throttle),
    brake: pedal(was.brake, c.brake),
    handbrake: c.handbrake,
  };
};
