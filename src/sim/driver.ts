import { ratio, RPM } from "./engine";
import type { Controls, Driven, Engine, Tuning } from "./index";

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** What the Driver can see of the car: its speed along where it points (m/s, forward +), its whole speed, and the engine's spin. */
export interface Seen {
  forward: number;
  speed: number;
  engineSpin: number;
}

/**
 * The Driver between the Player's buttons and the car. It winds the wheel and eases the pedals; works
 * the clutch (it bites with the revs, so a launch slips and the engine never stalls; dips for each
 * shift, blipping the throttle to match the revs, and for the Handbrake; and comes back in over a moment); chooses gears by the road's speed,
 * never by wheelspin, unless the Player has Manual gears; puts it in reverse when Brake is held at a
 * standstill; and does the Line lock for a Burnout.
 */
export const drive = (was: Driven, c: Controls, d: Tuning["driver"], car: Tuning["car"], engine: Engine, seen: Seen, h: number): Driven => {
  const rpm = seen.engineSpin * RPM;
  const stopped = seen.speed < car.crawlSpeed;
  // The revs the road turns the engine to in a gear, whatever the rear wheels are doing.
  const roadRpm = (g: number) => (Math.abs(seen.forward) / car.wheelRadius) * Math.abs(ratio(car.gearbox, g)) * RPM;
  let gear = was.gear;
  let shiftLeft = Math.max(0, was.shiftLeft - h);
  let sinceShift = was.sinceShift + h;
  const shift = (to: number) => {
    if (to === gear) return;
    gear = to;
    shiftLeft = d.shiftSeconds;
    sinceShift = 0;
  };

  const lineLock = gear >= 1 && stopped && c.throttle > 0.5 && c.brake > 0.5;

  if (c.manualGears) {
    // The Player's gear: reverse only from first at a standstill, never a downshift the road would over-rev.
    if (c.shiftUp && !was.upHeld) shift(gear < 0 ? (stopped ? 1 : gear) : Math.min(6, gear + 1));
    if (c.shiftDown && !was.downHeld) {
      if (gear > 1 && roadRpm(gear - 1) <= engine.redlineRpm * 1.02) shift(gear - 1);
      else if (gear === 1 && stopped) shift(-1);
    }
  } else if (gear >= 1 && shiftLeft === 0 && sinceShift >= d.settleSeconds && !lineLock && c.handbrake < 0.5) {
    if (gear < 6 && roadRpm(gear) > d.upshiftRpm) shift(gear + 1);
    else if (gear > 1 && roadRpm(gear) < d.downshiftRpm && roadRpm(gear - 1) < d.upshiftRpm) shift(gear - 1);
  }

  // Brake held alone at a standstill: after a moment, reverse. Throttle at a standstill: forward again.
  const brakeAlone = c.brake > 0.5 && c.throttle < 0.5;
  const stillFor = !c.manualGears && stopped && brakeAlone && gear >= 1 ? was.stillFor + h : 0;
  if (!c.manualGears) {
    if (stillFor >= d.reverseHoldSeconds) shift(-1);
    if (gear < 0 && stopped && c.throttle > 0.5 && c.brake < 0.5) shift(1);
  }

  // In the Driver's reverse the Brake button drives backwards and Throttle brakes; in Manual, the pedals stay as they are.
  const swapped = gear < 0 && !c.manualGears;
  const wantThrottle = swapped ? c.brake : c.throttle;
  const wantBrake = swapped ? c.throttle : c.brake;

  const pedal = (from: number, to: number) => toward(from, to, (to > from ? d.pedalInPerSecond : d.pedalOutPerSecond) * h);
  const returning = c.steer === 0 || Math.sign(c.steer) !== Math.sign(was.steer);
  const shifting = shiftLeft > 0;

  // The clutch bites as the revs rise between where it lets go and where it grips fully. For a Burnout
  // it lets the revs build first, then bites hard: from idle it would only bog the engine. Out at
  // once, back in gently.
  const bite = clamp01((rpm - d.clutchOffRpm) / (d.biteRpm - d.clutchOffRpm));
  const dump = clamp01((rpm - d.burnoutRpm + 500) / 1000);
  const target = shifting || c.handbrake > 0.5 || gear === 0 ? 0 : lineLock ? dump : bite;
  const clutch = target < was.clutch ? target : toward(was.clutch, target, d.clutchInPerSecond * h);

  return {
    steer: toward(was.steer, c.steer, (returning ? d.steerReturnPerSecond : d.steerWindPerSecond) * h),
    // Mid-shift, the clutch out, it blips the throttle to bring the revs up to the new gear's, so the
    // clutch bites without the engine dragging the rear wheels: a downshift under braking stays straight.
    throttle: shifting ? clamp01((roadRpm(gear) - rpm) / d.blipRpm) : pedal(was.throttle, wantThrottle),
    brake: pedal(was.brake, lineLock ? 1 : wantBrake),
    handbrake: c.handbrake,
    gear,
    clutch,
    lineLock,
    shiftLeft,
    sinceShift,
    stillFor,
    upHeld: c.shiftUp,
    downHeld: c.shiftDown,
  };
};

/** The gear a car starts in at a speed: the lowest that keeps the revs under the upshift point. */
export const startingGear = (car: Tuning["car"], d: Tuning["driver"], speed: number) => {
  for (let gear = 1; gear <= 6; gear++) {
    const rpm = (speed / car.wheelRadius) * ratio(car.gearbox, gear) * RPM;
    if (rpm <= d.upshiftRpm) return gear;
  }
  return 6;
};
