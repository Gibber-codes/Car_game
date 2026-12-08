import { ratio, RPM } from "./engine";
import type { Controls, Driven, Engine, Tuning } from "./index";

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const DEG = Math.PI / 180;
// The spin guard comes in over this much body slip past where it starts, radians, so it never jolts.
const GUARD_RAMP = 10 * DEG;
// The wheelspin limit has the throttle all gone by this much slip past the limit.
const WHEELSPIN_BAND = 0.1;
// On a light Throttle the clutch goes from out to right out over this many rpm, centred on launchRpm.
const LAUNCH_BAND = 500;
// On a light Throttle the Driver eases the throttle shut over this many rpm below lowRevCap.
const LOW_EASE = 600;

/**
 * What the Driver can see of the car: its speed along where it points (m/s, forward +), its whole
 * speed and the engine's spin; the line each axle travels along against where the car points and
 * the car's body slip (radians, + travelling left of where it points); and how much faster the rear
 * wheels turn than the road (0 rolling, 1 twice as fast).
 */
export interface Seen {
  forward: number;
  speed: number;
  engineSpin: number;
  frontTravel: number;
  rearTravel: number;
  bodySlip: number;
  rearSpin: number;
}

type Helps = Tuning["driver"]["helps"];

/** Which way the back slides, +1 left, -1 right, or 0 while the rear travels within the tyres' peak slip: as the front wheels' turnWheels sees it. */
const slideOf = (car: Tuning["car"], seen: Seen) => (seen.forward > 0 && Math.abs(seen.rearTravel) > car.steerSlipDeg * DEG ? Math.sign(seen.rearTravel) : 0);

/**
 * Self-aligning steer: where the wheel goes when the Player lets go (-1..1), and how fast as a share
 * of the return rate. Like caster, the front wheels line up with the way the front axle travels, so
 * the fronts stop pushing the nose away from the slide; in a slide that is counter-steer. They line
 * up all the way: part way would leave them sliding past their peak, pushing the nose further out.
 * The `selfAlign` knob is how strongly they are pulled there, so how fast; 0 is off (back to centre).
 * Only at the edge, faster than the helps' fromSpeed: it comes in over steerSlipDeg to twice it of rear slip, where the front wheels'
 * turnWheels counts the car as sliding, so in normal driving the wheel springs back to centre as before.
 * Drift hold (DSM-7) builds on this: the Driver keeping the counter-steer that holds a Drift in line.
 */
export const selfAlign = (helps: Helps, car: Tuning["car"], seen: Seen) => {
  const peak = car.steerSlipDeg * DEG;
  const edge = seen.forward > 0 && seen.speed > helps.fromSpeed && helps.selfAlign > 0 ? clamp01((Math.abs(seen.rearTravel) - peak) / peak) : 0;
  const to = Math.max(-1, Math.min(1, (edge * seen.frontTravel) / (car.steerLockDeg * DEG))) + 0;
  return { to, rate: 1 - edge * (1 - Math.min(1, helps.selfAlign)) };
};

/** The spin guard: how much of the Player's steer and throttle it takes over, 0..1, only past spinGuardDeg of body slip. */
const spinGuard = (helps: Helps, seen: Seen, gear: number) => {
  if (gear < 1 || seen.speed <= helps.fromSpeed) return 0;
  return helps.spinGuard * clamp01((Math.abs(seen.bodySlip) - helps.spinGuardDeg * DEG) / GUARD_RAMP);
};

/** The wheelspin limit: the most throttle the Driver lets through as the rears spin faster than the road; 1 or more is off. */
const wheelspinCap = (helps: Helps, seen: Seen, loose: number) =>
  helps.wheelspinLimit >= 1 || loose > 0 ? 1 : clamp01(1 - (seen.rearSpin - helps.wheelspinLimit) / WHEELSPIN_BAND);

/**
 * The Driver between the Player's buttons and the car. It winds the wheel and eases the pedals; works
 * the clutch (it bites with the revs, so a launch slips and the engine never stalls; dips for each
 * shift, blipping the throttle to match the revs, and for the Handbrake; and comes back in over a moment),
 * but for the Clutch kick, which is the Player's; chooses gears by the road's speed,
 * never by wheelspin, unless the Player has Manual gears; puts it in reverse when Brake is held at a
 * standstill; and does the Line lock for a Burnout. Its helps (decision 0005) act only at the edge:
 * self-aligning steer when the Player lets go in a slide, the spin guard past spinGuardDeg of body
 * slip, and the wheelspin limit.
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

  // On the phone the Clutch kick and the Handbrake send their band as Throttle (decision 0011's addendum),
  // which only revs the engine: it never brakes in the Driver's reverse, changes gear or holds a Line lock.
  // Those read the Throttle pressed for itself.
  const pressed = c.clutchKick || c.handbrake > 0.5 ? 0 : c.throttle;
  const lineLock = gear >= 1 && stopped && pressed > 0.5 && c.brake > 0.5;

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
  const brakeAlone = c.brake > 0.5 && pressed < 0.5;
  const stillFor = !c.manualGears && stopped && brakeAlone && gear >= 1 ? was.stillFor + h : 0;
  if (!c.manualGears) {
    if (stillFor >= d.reverseHoldSeconds) shift(-1);
    if (gear < 0 && stopped && pressed > 0.5 && c.brake < 0.5) shift(1);
  }

  // In the Driver's reverse the Brake button drives backwards and Throttle brakes; in Manual, the pedals stay as they are.
  const swapped = gear < 0 && !c.manualGears;
  // Past the spin guard's angle it eases the throttle and steers toward the slide, on the Player's inputs.
  const guard = spinGuard(d.helps, seen, gear);
  // The Clutch kick button holds full throttle itself: the thumb has left Throttle to press it. In the
  // Driver's reverse it does nothing, since there Throttle is the brake and a snap would dump redline into reverse.
  const kick = c.clutchKick && !swapped;
  const wantBrake = swapped ? pressed : c.brake;
  const drivePedal = swapped ? c.brake : c.throttle;
  // A light Throttle (the Low band). Pulling away from a standstill, until the road turns the engine at
  // launchRpm, the Driver opens the throttle to lowThrottle, so the car gets going briskly instead of
  // crawling; after that it is the Player's own. In first in Manual gears, where the Driver never changes up,
  // it also eases shut toward lowRevCap, so held there the revs never scream and the car settles at a
  // steady speed (Gabriel, 2026-12-03: "low on the gas shouldn't be so slow but also shouldn't rev the
  // engine too high").
  const light = drivePedal > 0 && drivePedal < 0.5 && wantBrake < 0.5;
  // Only forwards: in reverse a light press backs up gently, as the Player asks.
  const launching = light && gear >= 1 && roadRpm(gear) < d.launchRpm && (stopped || roadRpm(gear) < engine.idleRpm || was.launching);
  const capped = c.manualGears && gear === 1 ? clamp01((d.lowRevCap - rpm) / LOW_EASE) : 1;
  // Past launchRpm in first the Driver hands the throttle back little by little, all of it by where the cap
  // begins to ease it shut, so the pull tails off with the revs instead of falling off a cliff (Gabriel's
  // recording, 2026-12-03: 0.59 g to 0.14 g in a tenth of a second, "this isn't like a smooth power band").
  const handBack = d.lowRevCap - LOW_EASE;
  // Only from a launch: rolling into a slow turn on Low the throttle stays the Player's own.
  const pulling = light && gear === 1 && (launching || (was.pulling && roadRpm(1) < handBack));
  const helped = launching ? 1 : pulling ? clamp01((handBack - roadRpm(1)) / Math.max(1, handBack - d.launchRpm)) : 0;
  const lowOpen = (drivePedal + (Math.max(drivePedal, d.lowThrottle) - drivePedal) * helped) * capped;
  // Held on a kick, the engine revs as hard as the band the thumb is in (the right pad's bands run across
  // all its columns, Gabriel 2026-12-03): less on each band down. C alone on the keys has no band: full.
  const kickOpen = c.throttle > 0 ? c.throttle : 1;
  // With the clutch held out by the Player (the kick, or the Handbrake, which dips it), the engine spins
  // free and any Throttle would reach the limiter, so the Driver revs it to a ceiling set by the band:
  // it settles at about 4,300 rpm on Low and 5,500 on Mid, and the limiter on High.
  const freeOpen = kick ? kickOpen : drivePedal;
  // Standing on the Handbrake on a light Throttle, only to launchRpm, so let go it pulls away as from rest
  // (Gabriel's recording, 2026-12-08: held at 4,300 rpm, the clutch snapped in there and the rears spun).
  const standing = stopped && c.handbrake > 0.5 && !kick && light;
  const freeCap = standing ? d.launchRpm : engine.idleRpm + (engine.redlineRpm - engine.idleRpm) * Math.sqrt(clamp01(freeOpen));
  const free = (kick || c.handbrake > 0.5) && freeOpen < 1 ? clamp01((freeCap - rpm) / LOW_EASE) : freeOpen;
  // Driving on grip, the Brake shuts the Throttle, as a road car's brake override does: on the phone the
  // Throttle thumb stays down while the other brakes, and the engine pushed against the brakes so the car
  // hardly slowed (Gabriel's recording, 2026-12-03: 0.2 g). Once the rears are loose it is the Player's
  // again, to brake against the Throttle in a Drift; and never in the Line lock, which is both held.
  const override = d.helps.wheelspinLimit >= 1 || was.loose > 0 || lineLock || kick || c.handbrake > 0.5 ? 0 : clamp01(wantBrake);
  const wantThrottle = (kick || c.handbrake > 0.5 ? free : light ? lowOpen : drivePedal) * (1 - guard) * (1 - override);
  const steerIn = c.steer + (Math.sign(seen.bodySlip) - c.steer) * guard;

  const pedal = (from: number, to: number) => toward(from, to, (to > from ? d.pedalInPerSecond : d.pedalOutPerSecond) * h);
  // Let go, the wheel goes where self-aligning steer puts it. Back toward centre, or toward the side
  // the back slides to, it turns at the return rate, quick enough that the front wheels' own 2x is felt.
  // Not while the Handbrake is held: it is pulled to swing the back out, and on the phone the steering thumb
  // is often off the wheel as it is, so the wheel goes back to centre (Gabriel's recording, 2026-12-08: the
  // fronts counter-steered 30° against the swing, "it should be spinning out my back end").
  const align = c.handbrake > 0.5 ? { to: 0, rate: 1 } : selfAlign(d.helps, car, seen);
  const steerTo = steerIn === 0 ? align.to : steerIn;
  const slide = slideOf(car, seen);
  const fast = steerIn === 0 || Math.sign(steerIn) !== Math.sign(was.steer) || (slide !== 0 && Math.sign(steerTo - was.steer) === slide);
  const steerRate = steerIn === 0 ? d.steerReturnPerSecond * align.rate : fast ? d.steerReturnPerSecond : d.steerWindPerSecond;
  const shifting = shiftLeft > 0;

  // The clutch bites as the revs rise between where it lets go and where it grips fully. For a Burnout
  // it lets the revs build first, then bites hard: from idle it would only bog the engine. Out at
  // once, back in gently. The Clutch kick is the Player's: held, the clutch is out. Let go onto
  // Throttle the Driver lets it in at once, as fast as the Throttle asks: on High it snaps in at
  // kickInPerSecond, dumping the flywheel's spin into the rears; on Low it comes in at a rate
  // between that and clutchInPerSecond, so it bites with less of a jolt (Gabriel's recording,
  // 2026-12-03: on Low it used to wait for revs the Throttle held at the limiter, and never came in).
  // Let go without Throttle it waits for the revs to fall and comes back in gently, as after a shift.
  // On a light Throttle (the Low band) the engine makes little low down, so the Driver slips the clutch
  // to hold the revs about launchRpm, in the power band, until the road catches up: the clutch eases
  // off as the revs fall below it and bites as they rise, and once the road turns the engine that fast
  // it is right out. Letting it out at idle instead lugged the engine at 900 rpm, and the car crept
  // (Gabriel's recording, 2026-12-03).
  // Rolling on Low, once the road turns the engine past idle, the clutch is right out in any gear, as a
  // driver lets it out once moving: the hold is only for pulling away (the review of 2026-12-03 found it
  // slipping at 16% for good in third).
  const rolling = light ? clamp01(roadRpm(gear) / engine.idleRpm) : 0;
  const bite = launching
    ? clamp01((rpm - d.launchRpm) / LAUNCH_BAND + 0.5)
    : Math.max(clamp01((rpm - d.clutchOffRpm) / (d.biteRpm - d.clutchOffRpm)), rolling);
  const dump = clamp01((rpm - d.burnoutRpm + 500) / 1000);
  // The Handbrake dips the clutch as the kick does, so with Throttle (its band, on the phone) the engine
  // revs free; let go onto Throttle, the clutch snaps back in as it does after a kick (Gabriel, 2026-12-03:
  // "id like the hand brake to rev the engine like the clutch").
  const handLetGo = c.handbrake < 0.5 && was.handbrake > 0.5 && gear >= 1;
  const letGo = (!kick && was.kickHeld) || handLetGo;
  // Let go without Throttle, the clutch stays out until the revs fall to the road's, so it comes back in
  // with no jolt; or to idle, where the road turns the engine slower than it idles and they fall no further;
  // or until the pedal that drives is pressed (Brake, once the Driver has put it in reverse).
  const settling = !kick && drivePedal === 0 && (letGo || was.settling) && rpm > Math.max(roadRpm(gear), engine.idleRpm) + d.blipRpm;
  const target = kick || settling || shifting || c.handbrake > 0.5 || gear === 0 ? 0 : lineLock ? dump : bite;
  const snapping = !kick && ((letGo && c.throttle > 0) || (was.snapping && was.clutch < target));
  // The snap's rate follows the Throttle on a curve: Low about 5 a second (a fifth of a second to come in),
  // Mid about 12, High kickInPerSecond. Low was 12: "see if it can release slower" (Gabriel, 2026-12-03).
  const snapRate = d.clutchInPerSecond * (d.kickInPerSecond / d.clutchInPerSecond) ** (clamp01(c.throttle) ** 2);
  const clutch = target < was.clutch ? target : toward(was.clutch, target, (snapping ? snapRate : d.clutchInPerSecond) * h);
  // Driving on grip the wheelspin limit keeps Throttle from lighting up the rears, as a road car's
  // traction control does; a Clutch kick, the Handbrake, a Feint or a slide lets them loose (decision 0012).
  // A Feint is the wheel swung across after only a moment on the other side; a correction out of a
  // held bend is not one. A slide counts only rolling forward faster than the tyres' slip floor, where
  // body slip means a slide and not a reverse or a crawl.
  const side = Math.sign(c.steer);
  const feint = side !== 0 && was.steerSide === -side && was.sideAge <= d.helps.feintSeconds && seen.speed > d.helps.feintSpeed;
  const sliding = seen.forward > car.tyre.clampSpeed && Math.abs(seen.bodySlip) > d.helps.tractionOffDeg * DEG;
  // Once loose, the rears stay lit while Throttle holds them spinning, however far round the car swings:
  // a donut goes past sideways, where body slip no longer counts as a slide (Gabriel's recording, 2026-12-02).
  const lit = was.loose > 0 && gear >= 1 && c.throttle > 0.5 && seen.rearSpin > d.helps.wheelspinLimit;
  const breaking = kick || snapping || feint || c.handbrake > 0.5 || lineLock || sliding || lit;
  const loose = breaking ? d.helps.tractionHoldSeconds : Math.max(0, was.loose - h);
  // Road grip comes off only for what the Player does: a Clutch kick, the Handbrake, a Feint, the Line
  // lock, or Throttle lighting up the rears (a donut on Throttle alone, Gabriel's recording of 2026-12-02).
  // A slide alone keeps it, so a car pushed a little too far is caught, not snapped into a spin; a slide
  // the Player started keeps it off for as long as it lasts.
  const freeing = kick || snapping || feint || c.handbrake > 0.5 || lineLock || lit || (sliding && was.freed > 0);
  const freed = freeing ? d.helps.tractionHoldSeconds : Math.max(0, was.freed - h);

  return {
    steer: toward(was.steer, steerTo, steerRate * h),
    // Mid-shift, the clutch out, it blips the throttle to bring the revs up to the new gear's, so the
    // clutch bites without the engine dragging the rear wheels: a downshift under braking stays straight.
    throttle: shifting ? clamp01((roadRpm(gear) - rpm) / d.blipRpm) : Math.min(pedal(was.throttle, wantThrottle), lineLock ? 1 : wheelspinCap(d.helps, seen, loose)),
    brake: pedal(was.brake, lineLock ? 1 : wantBrake),
    handbrake: c.handbrake,
    gear,
    clutch,
    lineLock,
    // Road grip, the rears held in line until the Player lets them loose; it comes back as `freed` runs out, never at a jump.
    rearGrip: d.helps.wheelspinLimit >= 1 ? 1 : 1 + (d.helps.roadRearGrip - 1) * clamp01(1 - freed / d.helps.tractionHoldSeconds),
    shiftLeft,
    sinceShift,
    stillFor,
    upHeld: c.shiftUp,
    downHeld: c.shiftDown,
    kickHeld: kick,
    snapping,
    launching,
    pulling,
    settling,
    loose,
    freed,
    steerSide: side || was.steerSide,
    sideAge: side !== 0 && side !== was.steerSide ? 0 : was.sideAge + h,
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
