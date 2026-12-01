import type { Place } from "../place";
import { engineTorque, ratio, RPM } from "./engine";
import type { Driven, Engine, Tuning } from "./index";
import { tyreForce } from "./tyre";
import { settleSpin } from "./wheel";

export const WHEELS = ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const;
export type WheelName = (typeof WHEELS)[number];

/** The car between substeps. World frame is ISO (x, y on the ground, +y left, +yaw counter-clockwise). */
export interface Body {
  x: number;
  y: number;
  yaw: number;
  /** World velocity, m/s. */
  vx: number;
  vy: number;
  yawRate: number;
  /** Each wheel's spin, rad/s, forward +. */
  spin: Record<WheelName, number>;
  /** The front wheels' angle, radians (+ left): they turn toward the wheel at a rate, so it is kept between substeps. */
  steer: number;
  /** The engine's spin, rad/s, and whether the clutch is gripping it to the gearbox without slipping. */
  engineSpin: number;
  clutchLocked: boolean;
  /** The chassis's acceleration (forward, left), smoothed, which moves the load between the wheels. */
  ax: number;
  ay: number;
  wheels: Record<WheelName, Wheel>;
}

export interface Wheel {
  spin: number;
  slipRatio: number;
  slipAngle: number;
  grip: number;
  load: number;
  /** The tyre's force on the car in the chassis frame (forward, left), newtons. */
  fx: number;
  fy: number;
  surface: "tarmac" | "grass";
}

const G = 9.81;
// How quickly the load follows the acceleration, seconds.
const LOAD_LAG = 0.05;

const still: Wheel = { spin: 0, slipRatio: 0, slipAngle: 0, grip: 0, load: 0, fx: 0, fy: 0, surface: "tarmac" };

/** A car at a place, travelling at `speed` in the direction `travel` (radians), its wheels rolling with it. */
export const spawnBody = (car: Tuning["car"], engine: Engine, gear: number, x: number, y: number, yaw: number, speed: number, travel = yaw): Body => {
  const spin = (speed * Math.cos(travel - yaw)) / car.wheelRadius;
  const shaft = spin * ratio(car.gearbox, gear);
  return {
    x, y, yaw,
    vx: speed * Math.cos(travel),
    vy: speed * Math.sin(travel),
    yawRate: 0,
    spin: { frontLeft: spin, frontRight: spin, rearLeft: spin, rearRight: spin },
    steer: 0,
    engineSpin: Math.max(engine.idleRpm / RPM, shaft),
    clutchLocked: shaft * RPM > engine.idleRpm,
    ax: 0, ay: 0,
    wheels: { frontLeft: { ...still, spin }, frontRight: { ...still, spin }, rearLeft: { ...still, spin }, rearRight: { ...still, spin } },
  };
};

const DEG = Math.PI / 180;

/**
 * The front wheels' angle, radians (+ left), for the wheel `steer` (-1..1) with the front axle
 * travelling at (forward, left) m/s. At a crawl the whole lock is there. At speed a real driver
 * winds on only as much as the tyres can use, so the lock shrinks with speed and the wheels turn
 * no further than about the tyres' peak slip angle past the way the front axle is travelling: held
 * full over, the car corners at the limit of its grip instead of ploughing on with the fronts scrubbing.
 * The limit only ever takes lock away, never turns the wheels against the Player, and steering
 * towards the slide (counter-steer) has all of it.
 */
export const steerAngle = (car: Tuning["car"], steer: number, forward: number, left: number) => {
  const lock = car.steerLockDeg * DEG;
  const want = steer * lock;
  const speed = Math.abs(forward);
  if (want === 0 || speed <= car.steerFullLockSpeed) return want;
  // Reversing, the front axle's line of travel is measured end for end, so the same limit holds.
  const travel = Math.atan2(forward < 0 ? -left : left, speed);
  const allow = Math.max(car.steerSlipDeg * DEG, lock * (car.steerFullLockSpeed / speed) ** 2);
  return want > 0 ? Math.min(want, Math.max(0, travel + allow)) : Math.max(want, Math.min(0, travel - allow));
};

/**
 * How much of the low-speed clamp is on at this speed (decision 0005, from Drift Lab): all of it below
 * half the Tuning's clampSpeed, easing to none by clampSpeed, so a drift never feels it.
 */
const lowSpeedClamp = (tyre: Tuning["car"]["tyre"], speed: number) => {
  if (speed >= tyre.clampSpeed) return 0;
  const u = Math.max(0, (speed - tyre.clampSpeed / 2) / (tyre.clampSpeed / 2));
  return 1 - u * u * (3 - 2 * u);
};

/**
 * The front wheels' angle after a substep of `h` seconds, turning from `was` toward `want` (radians,
 * + left) at steerSpeedDeg a second, and twice that back to centre or toward the side the back is
 * sliding to, so a slide can always be caught. `slide` is the rear axle's sideways speed (m/s, + left);
 * it counts as sliding once the rear's line of travel is past the tyres' peak slip (steerSlipDeg), so
 * a tight turn at a crawl is not a slide. Reversing, it is measured end for end, as in steerAngle.
 */
export const turnWheels = (car: Tuning["car"], was: number, want: number, forward: number, slide: number, h: number) => {
  const gap = want - was;
  if (gap === 0) return was;
  const way = Math.sign(gap);
  const rear = Math.atan2(forward < 0 ? -slide : slide, Math.abs(forward));
  const sliding = Math.abs(rear) > car.steerSlipDeg * DEG ? Math.sign(rear) : 0;
  const fast = want === 0 || way === sliding;
  const step = car.steerSpeedDeg * DEG * (fast ? 2 : 1) * h;
  return Math.abs(gap) <= step ? want : was + way * step;
};

const onTarmac = (place: Place, x: number, y: number) => Math.abs(x) <= place.tarmac.halfLength && Math.abs(y) <= place.tarmac.halfWidth;

/** One substep of the car: loads, the engine and clutch, tyres and wheel spin, and the body, in that order. */
export const advance = (b: Body, car: Tuning["car"], engine: Engine, place: Place, c: Driven, h: number): Body => {
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  const forward = b.vx * cos + b.vy * sin;
  const left = -b.vx * sin + b.vy * cos;

  // Where each wheel sits from the centre of mass: the front axle is nearer when the front is heavier.
  const toFront = car.wheelbase * (1 - car.frontWeight);
  const toRear = car.wheelbase * car.frontWeight;
  const half = car.trackWidth / 2;
  const at: Record<WheelName, [number, number]> = {
    frontLeft: [toFront, half], frontRight: [toFront, -half], rearLeft: [-toRear, half], rearRight: [-toRear, -half],
  };

  // Static loads, then weight moved back under acceleration and to the right-hand wheels in a left turn.
  const weight = car.mass * G;
  const toBack = (car.mass * b.ax * car.cgHeight) / car.wheelbase;
  const toRight = (car.mass * b.ay * car.cgHeight) / car.trackWidth;
  const front = weight * car.frontWeight - toBack;
  const rear = weight * (1 - car.frontWeight) + toBack;
  // The front's share of the sideways shift is set by how stiff its anti-roll bar is against the rear's;
  // a stiffer front loses grip there first, so the car understeers at the limit rather than spins.
  const load: Record<WheelName, number> = {
    frontLeft: Math.max(0, front / 2 - toRight * car.rollFront),
    frontRight: Math.max(0, front / 2 + toRight * car.rollFront),
    rearLeft: Math.max(0, rear / 2 - toRight * (1 - car.rollFront)),
    rearRight: Math.max(0, rear / 2 + toRight * (1 - car.rollFront)),
  };

  const steer = turnWheels(car, b.steer, steerAngle(car, c.steer, forward, left + b.yawRate * toFront), forward, left - b.yawRate * toRear, h);
  const r = car.wheelRadius;

  // Each tyre's place on the ground and how fast it moves along and across itself.
  const tyres = {} as Record<WheelName, { along: number; across: number; dc: number; ds: number; grass: boolean; hold: number; fx: (s: number) => number }>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    const isFront = name.startsWith("front");
    const delta = isFront ? steer : 0;
    const vx = forward - b.yawRate * py;
    const vy = left + b.yawRate * px;
    const dc = Math.cos(delta), ds = Math.sin(delta);
    const along = vx * dc + vy * ds;
    const across = -vx * ds + vy * dc;
    const grass = !onTarmac(place, b.x + px * cos - py * sin, b.y + px * sin + py * cos);
    const surface = grass ? place.grassGrip : 1;
    // With the Line lock all the braking is on the fronts, so the rears are free to spin.
    const service = c.lineLock
      ? isFront ? (c.brake * car.brakeNm) / 2 : 0
      : (c.brake * car.brakeNm * (isFront ? car.brakeBias : 1 - car.brakeBias)) / 2;
    const hand = isFront ? 0 : c.handbrake * car.handbrakeNm;
    const hold = service + hand + car.rollingResistance * load[name] * r;
    tyres[name] = { along, across, dc, ds, grass, hold, fx: (s) => tyreForce(car.tyre, load[name], along, across, s, r, surface, !isFront).fx };
  }

  // The engine, through the clutch and gearbox, to the rear wheels.
  const gearing = ratio(car.gearbox, c.gear);
  const eff = car.gearbox.efficiency;
  const torque = engineTorque(engine, b.engineSpin * RPM, c.throttle);
  const capacity = c.clutch * car.clutchNm;
  const shaftWas = ((b.spin.rearLeft + b.spin.rearRight) / 2) * gearing;
  const idle = engine.idleRpm / RPM;
  const redline = engine.redlineRpm / RPM;

  const spin = { ...b.spin };
  spin.frontLeft = settleSpin(b.spin.frontLeft, 0, tyres.frontLeft.hold, car.wheelInertia, h, r, tyres.frontLeft.fx);
  spin.frontRight = settleSpin(b.spin.frontRight, 0, tyres.frontRight.hold, car.wheelInertia, h, r, tyres.frontRight.fx);
  /** The rear wheels' spins this substep under a drive torque, with a flywheel's inertia added to them. */
  const rears = (drive: number, flywheel: number) => {
    if (car.diff === "locked") {
      // A locked diff turns both rear wheels together: one axle, both tyres gripping it.
      const axle = settleSpin(
        (b.spin.rearLeft + b.spin.rearRight) / 2, drive, tyres.rearLeft.hold + tyres.rearRight.hold,
        2 * car.wheelInertia + flywheel, h, r, (s) => tyres.rearLeft.fx(s) + tyres.rearRight.fx(s),
      );
      return { rearLeft: axle, rearRight: axle };
    }
    return {
      rearLeft: settleSpin(b.spin.rearLeft, drive / 2, tyres.rearLeft.hold, car.wheelInertia + flywheel / 2, h, r, tyres.rearLeft.fx),
      rearRight: settleSpin(b.spin.rearRight, drive / 2, tyres.rearRight.hold, car.wheelInertia + flywheel / 2, h, r, tyres.rearRight.fx),
    };
  };
  const shaftOf = (w: { rearLeft: number; rearRight: number }) => ((w.rearLeft + w.rearRight) / 2) * gearing;

  // The clutch, decided from both sides: first try it gripping, the engine and its flywheel turning
  // with the wheels. If that asks more torque than it can pass, or would stall or over-rev the engine,
  // it slips instead, passing all it can the way the engine pushes; a slip that would carry the wheels
  // past the engine's speed grips after all. Never snapping a speed into place keeps energy honest.
  let locked = false;
  let engineSpin = Math.min(Math.max(b.engineSpin + (torque / engine.inertia) * h, idle), redline);
  if (gearing === 0 || capacity === 0) Object.assign(spin, rears(0, 0));
  else {
    const flywheel = engine.inertia * gearing * gearing;
    const lockedRears = rears(torque * gearing * eff + (engine.inertia * (b.engineSpin - shaftWas) * gearing) / h, flywheel);
    const lockedShaft = shaftOf(lockedRears);
    const need = torque - (engine.inertia * (lockedShaft - b.engineSpin)) / h;
    const holds = Math.abs(need) <= capacity && Math.abs(lockedShaft) >= idle && Math.abs(lockedShaft) <= redline * 1.02;
    if (holds) {
      locked = true;
      engineSpin = lockedShaft;
      Object.assign(spin, lockedRears);
    } else {
      let pass = capacity * Math.sign(need || b.engineSpin - shaftWas);
      // Held up at idle, the engine passes no more than full throttle and its slowing flywheel give.
      const most = engineTorque(engine, b.engineSpin * RPM, 1) + (engine.inertia * (b.engineSpin - idle)) / h;
      if (pass > 0 && pass > most) pass = Math.max(0, most);
      const slipRears = rears(pass * gearing * eff, 0);
      const slipShaft = shaftOf(slipRears);
      const slipEngine = b.engineSpin + ((torque - pass) / engine.inertia) * h;
      const crossed = Math.sign(b.engineSpin - shaftWas) !== Math.sign(slipEngine - slipShaft);
      if (crossed && Math.abs(lockedShaft) >= idle && Math.abs(lockedShaft) <= redline * 1.02) {
        locked = true;
        engineSpin = lockedShaft;
        Object.assign(spin, lockedRears);
      } else {
        Object.assign(spin, slipRears);
        // Freed of the wheels, the engine idles rather than stalls, and the limiter holds it at redline.
        engineSpin = Math.min(Math.max(slipEngine, idle), redline);
      }
    }
  }
  const clutchLocked = locked;

  const speed = Math.hypot(forward, left);
  const clamp = lowSpeedClamp(car.tyre, speed);
  let fx = 0, fy = 0, mz = 0;
  const wheels = {} as Record<WheelName, Wheel>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    const t = tyres[name];
    // The tyre's grip at the spin the wheel ends at, so the car feels what the wheel does.
    const tyre = tyreForce(car.tyre, load[name], t.along, t.across, spin[name], r, t.grass ? place.grassGrip : 1, name.startsWith("rear"));
    let side = tyre.fy;
    if (clamp > 0) {
      // The force across the tyre that would stop its sideways slide in one substep: its share of the
      // car's mass, pushed both straight and round the centre of mass (the yaw it gives slows it too).
      const arm = px * t.dc + py * t.ds;
      const mass = (load[name] / weight) / (1 / car.mass + (arm * arm) / car.yawInertia);
      const cap = (car.tyre.clampShare * mass * Math.abs(t.across)) / h;
      side += (Math.max(-cap, Math.min(cap, side)) - side) * clamp;
    }
    const cx = tyre.fx * t.dc - side * t.ds;
    const cy = tyre.fx * t.ds + side * t.dc;
    fx += cx;
    fy += cy;
    mz += px * cy - py * cx;
    wheels[name] = { spin: spin[name], slipRatio: tyre.slipRatio, slipAngle: tyre.slipAngle, grip: tyre.grip, load: load[name], fx: cx, fy: cy, surface: t.grass ? "grass" : "tarmac" };
  }

  fx -= car.airDrag * forward * speed;
  fy -= car.airDrag * left * speed;
  const ax = fx / car.mass, ay = fy / car.mass;

  let vx = b.vx + (ax * cos - ay * sin) * h;
  let vy = b.vy + (ax * sin + ay * cos) * h;
  let yawRate = b.yawRate + (mz / car.yawInertia) * h;

  // At a crawl with no throttle the car rests: held still, wheels and all.
  if (Math.hypot(vx, vy) < car.crawlSpeed && c.throttle < 0.05) {
    vx = 0;
    vy = 0;
    yawRate = 0;
    for (const name of WHEELS) {
      spin[name] = 0;
      wheels[name] = { ...wheels[name], spin: 0 };
    }
  }

  const yaw = b.yaw + yawRate * h;
  const lag = Math.min(1, h / LOAD_LAG);
  return {
    x: b.x + vx * h,
    y: b.y + vy * h,
    yaw,
    vx, vy, yawRate, spin, steer,
    engineSpin, clutchLocked,
    ax: b.ax + (ax - b.ax) * lag,
    ay: b.ay + (ay - b.ay) * lag,
    wheels,
  };
};
