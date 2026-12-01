/**
 * A wheel's spin at the end of a substep, solved so that its torques balance there: the drive, the
 * tyre's grip on the ground at that very spin, and a brake (with rolling resistance) that opposes
 * the spin and can hold the wheel still. Solving at the end, not stepping from the start, keeps a
 * wheel this light from overshooting and chattering, however hard the brake or the throttle.
 *
 * `tyreFx(spin)` is the tyre's force along itself at that spin, newtons, forward +.
 */
export const settleSpin = (was: number, drive: number, hold: number, inertia: number, h: number, radius: number, tyreFx: (spin: number) => number) => {
  const k = inertia / h;
  // The brake torque it would take to hold the wheel still this substep.
  const toHold = drive - radius * tyreFx(0) + k * was;
  if (Math.abs(toHold) <= hold) return 0;
  // Otherwise it turns the way the other torques push it, and the brake opposes it at full strength.
  const dir = Math.sign(toHold);
  const balance = (spin: number) => k * (spin - was) - drive + radius * tyreFx(spin) + dir * hold;
  let near = 0;
  let far = dir * (Math.abs(was) + 10);
  // A balance is always found within a few doublings; one that never comes means a number went bad.
  for (let tries = 0; Math.sign(balance(far)) !== dir; tries++) {
    if (tries > 60 || !Number.isFinite(far)) throw new Error(`A wheel's spin can't be solved: it was ${was}`);
    far *= 2;
  }
  for (let i = 0; i < 40; i++) {
    const mid = (near + far) / 2;
    if (Math.sign(balance(mid)) === dir) far = mid;
    else near = mid;
  }
  return (near + far) / 2;
};
