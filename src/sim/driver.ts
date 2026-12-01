import { RPM } from "./engine";
import type { Controls, Driven, Engine, Tuning } from "./index";

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** What the Driver can see of the car: its speed along where it points (m/s, forward +) and the engine's spin. */
export interface Seen {
  forward: number;
  engineSpin: number;
}

/**
 * The Driver between the Player's buttons and the car. It winds the wheel and eases the pedals; works
 * the clutch (it bites with the revs, so a launch slips and the engine never stalls, and dips for
 * each shift and for the Handbrake); chooses gears by the revs unless the Player has Manual gears;
 * puts it in reverse when Brake is held at a standstill; and does the Line lock for a Burnout.
 */
export const drive = (was: Driven, c: Controls, d: Tuning["driver"], car: Tuning["car"], engine: Engine, seen: Seen, h: number): Driven => {
  const rpm = seen.engineSpin * RPM;
  const stopped = Math.abs(seen.forward) < car.crawlSpeed;
  let gear = was.gear;
  let shiftLeft = Math.max(0, was.shiftLeft - h);
  const shift = (to: number) => {
    if (to === gear) return;
    gear = to;
    shiftLeft = d.shiftSeconds;
  };

  if (c.manualGears) {
    if (c.shiftUp && !was.upHeld) shift(gear < 0 ? 1 : Math.min(6, gear + 1));
    if (c.shiftDown && !was.downHeld) shift(gear > 1 ? gear - 1 : stopped ? -1 : 1);
  } else if (gear >= 1 && shiftLeft === 0) {
    if (rpm > d.upshiftRpm && gear < 6) shift(gear + 1);
    else if (rpm < d.downshiftRpm && gear > 1) shift(gear - 1);
  }

  // Brake held alone at a standstill: after a moment, reverse. Throttle at a standstill: forward again.
  const brakeAlone = c.brake > 0.5 && c.throttle < 0.5;
  const stillFor = stopped && brakeAlone && gear >= 1 ? was.stillFor + h : 0;
  if (!c.manualGears && stillFor >= d.reverseHoldSeconds) shift(-1);
  if (gear < 0 && stopped && c.throttle > 0.5 && c.brake < 0.5) shift(1);

  // In reverse the Brake button drives backwards and Throttle brakes.
  const wantThrottle = gear < 0 ? c.brake : c.throttle;
  const wantBrake = gear < 0 ? c.throttle : c.brake;
  const lineLock = gear >= 1 && stopped && c.throttle > 0.5 && c.brake > 0.5;

  const pedal = (from: number, to: number) => toward(from, to, (to > from ? d.pedalInPerSecond : d.pedalOutPerSecond) * h);
  const returning = c.steer === 0 || Math.sign(c.steer) !== Math.sign(was.steer);
  const shifting = shiftLeft > 0;

  // The clutch bites as the revs rise between where it lets go and where it grips fully.
  const bite = clamp01((rpm - d.clutchOffRpm) / (d.biteRpm - d.clutchOffRpm));
  // For a Burnout it lets the clutch all the way out at once: a gentle bite never breaks the rears loose.
  const clutch = shifting || c.handbrake > 0.5 || gear === 0 ? 0 : lineLock ? 1 : bite;

  return {
    steer: toward(was.steer, c.steer, (returning ? d.steerReturnPerSecond : d.steerWindPerSecond) * h),
    throttle: shifting ? 0 : pedal(was.throttle, wantThrottle),
    brake: pedal(was.brake, lineLock ? 1 : wantBrake),
    handbrake: c.handbrake,
    gear,
    clutch,
    lineLock,
    shiftLeft,
    stillFor,
    upHeld: c.shiftUp,
    downHeld: c.shiftDown,
  };
};

/** The gear a car starts in at a speed: the lowest that keeps the revs under the upshift point. */
export const startingGear = (car: Tuning["car"], d: Tuning["driver"], speed: number) => {
  for (let gear = 1; gear <= 6; gear++) {
    const box = car.gearbox;
    const rpm = (speed / car.wheelRadius) * box.ratios[gear - 1]! * box.finalDrive * RPM;
    if (rpm <= d.upshiftRpm) return gear;
  }
  return 6;
};
