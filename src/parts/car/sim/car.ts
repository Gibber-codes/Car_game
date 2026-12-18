import { groundFor, heightAt, pastBarrier, surfaceAt, type Place, type Surface } from "../../map/place";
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
  /** How high the ground under its middle is, metres: the car rides the road's height, and its slope pulls on it (slopePull). */
  z: number;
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
  /** The tyre wall: whether any corner touches it, which of the four do, and the fastest a corner struck it this substep, m/s (0 if none did). */
  wall: { touching: boolean; corners: readonly boolean[]; hit: number };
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
  /** How fast the tread moves over the ground it touches, m/s: 0 rolling straight, more sliding sideways, spinning or locked. */
  rub: number;
  surface: Surface;
  /** How high the ground under it is, metres. */
  z: number;
}

const G = 9.81;
// How quickly the load follows the acceleration, seconds.
const LOAD_LAG = 0.05;

const still: Wheel = { spin: 0, slipRatio: 0, slipAngle: 0, grip: 0, load: 0, fx: 0, fy: 0, rub: 0, surface: "tarmac", z: 0 };

/** Where each wheel sits from the centre of mass, metres (forward, to the left): the front axle is nearer when the front is heavier. */
export const wheelPlaces = (car: Pick<Tuning["car"], "wheelbase" | "frontWeight" | "trackWidth">): Record<WheelName, readonly [number, number]> => {
  const toFront = car.wheelbase * (1 - car.frontWeight), toRear = car.wheelbase * car.frontWeight, half = car.trackWidth / 2;
  return { frontLeft: [toFront, half], frontRight: [toFront, -half], rearLeft: [-toRear, half], rearRight: [-toRear, -half] };
};

/** A car at a place, travelling at `speed` in the direction `travel` (radians), its wheels rolling with it. */
export const spawnBody = (car: Tuning["car"], engine: Engine, gear: number, x: number, y: number, yaw: number, speed: number, travel = yaw): Body => {
  const spin = (speed * Math.cos(travel - yaw)) / car.wheelRadius;
  const shaft = spin * ratio(car.gearbox, gear);
  return {
    x, y, z: 0, yaw,
    vx: speed * Math.cos(travel),
    vy: speed * Math.sin(travel),
    yawRate: 0,
    spin: { frontLeft: spin, frontRight: spin, rearLeft: spin, rearRight: spin },
    steer: 0,
    engineSpin: Math.max(engine.idleRpm / RPM, shaft),
    clutchLocked: shaft * RPM > engine.idleRpm,
    ax: 0, ay: 0,
    wheels: { frontLeft: { ...still, spin }, frontRight: { ...still, spin }, rearLeft: { ...still, spin }, rearRight: { ...still, spin } },
    wall: { touching: false, corners: [false, false, false, false], hit: 0 },
  };
};

/**
 * The car stood on the place's ground where it is: its own height and each wheel's, from the map. Where
 * one road passes over another, it is the ground nearest the height the car was at (`b.z`), so it stays
 * on the road it is on.
 */
export const onGround = (b: Body, car: Tuning["car"], place: Place): Body => {
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  const at = wheelPlaces(car);
  const wheels = {} as Record<WheelName, Wheel>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    wheels[name] = { ...b.wheels[name], z: heightAt(place, b.x + px * cos - py * sin, b.y + px * sin + py * cos, b.z) };
  }
  return { ...b, z: heightAt(place, b.x, b.y, b.z), wheels };
};

/**
 * The car put down on the place's ground where it is: on the ground nearest `about` metres up, or the
 * lowest there if not given, each wheel on its own ground and knowing what it stands on.
 */
export const putDown = (b: Body, car: Tuning["car"], place: Place, about?: number): Body => {
  const down = onGround({ ...b, z: groundFor(place, b.x, b.y, about) }, car, place);
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  const at = wheelPlaces(car);
  const wheels = {} as Record<WheelName, Wheel>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    wheels[name] = { ...down.wheels[name], surface: surfaceAt(place, b.x + px * cos - py * sin, b.y + px * sin + py * cos, down.wheels[name].z) };
  }
  return { ...down, wheels };
};

const DEG = Math.PI / 180;

/**
 * The front wheels' angle, radians (+ left), for the wheel `steer` (-1..1) with the front axle
 * travelling at (forward, left) m/s. A real driver winds on only as much as the tyres can use, so
 * the wheels turn no further than steerGripDeg (about the tyres' peak slip) past the way the front
 * axle is travelling: held full over, the car corners at the limit of its grip instead of ploughing on
 * with the fronts scrubbing, and as it comes round the lock follows, all of it in a turn tight enough.
 * Only at a crawl (steerFullLockSpeed) is the whole lock there at once: a tyre barely moving has no line of travel to go by.
 * With steerGripEase the slip asked for grows as the wheel is wound, so a tap of a Steer button is a nudge and
 * a held one builds to the whole turn in the time the wheel takes to wind; 0 gives all of it at once.
 * The limit only ever takes lock away, never turns the wheels against the Player, and steering
 * towards the slide (counter-steer) has all of it.
 */
export const steerAngle = (car: Tuning["car"], steer: number, forward: number, left: number, gripEase = car.steerGripEase) => {
  const lock = car.steerLockDeg * DEG;
  const want = steer * lock;
  const speed = Math.abs(forward);
  if (want === 0 || speed <= car.steerFullLockSpeed) return want;
  // Reversing, the front axle's line of travel is measured end for end, so the same limit holds.
  const travel = Math.atan2(forward < 0 ? -left : left, speed);
  const allow = car.steerGripDeg * DEG * (gripEase > 0 ? Math.abs(steer) ** gripEase : 1);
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


/** One substep of the car: loads, the engine and clutch, tyres and wheel spin, and the body, in that order. */
export const advance = (b: Body, car: Tuning["car"], engine: Engine, place: Place, c: Driven, h: number, wall?: Tuning["wall"]): Body => {
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  const forward = b.vx * cos + b.vy * sin;
  const left = -b.vx * sin + b.vy * cos;

  const at = wheelPlaces(car);
  const toFront = at.frontLeft[0], toRear = -at.rearLeft[0];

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

  const steer = turnWheels(car, b.steer, steerAngle(car, c.steer, forward, left + b.yawRate * toFront, c.steerGripEase ?? car.steerGripEase), forward, left - b.yawRate * toRear, h);
  const r = car.wheelRadius;
  // The Player has let the rears loose (a Clutch kick, the Handbrake, a Feint, the Line lock): the Driver's road grip is off.
  const letLoose = c.freed > 0;

  // Each tyre's place on the ground and how fast it moves along and across itself.
  const tyres = {} as Record<WheelName, { along: number; across: number; dc: number; ds: number; surface: Surface; grip: number; hold: number; fx: (s: number) => number }>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    const isFront = name.startsWith("front");
    const delta = isFront ? steer : 0;
    const vx = forward - b.yawRate * py;
    const vy = left + b.yawRate * px;
    const dc = Math.cos(delta), ds = Math.sin(delta);
    const along = vx * dc + vy * ds;
    const across = -vx * ds + vy * dc;
    // The ground at the wheel's own height: a road passing over or under it is not what it stands on.
    const surface = surfaceAt(place, b.x + px * cos - py * sin, b.y + px * sin + py * cos, b.wheels[name].z);
    // The rears also take the Driver's road grip (decision 0014), until the Player lets them loose, and all four a Held turn's (decision 0027).
    const grip = (surface === "tarmac" ? 1 : surface === "concrete" ? car.tyre.concreteGrip : place.grassGrip) * (isFront ? c.frontGrip : c.rearGrip);
    // With the Line lock all the braking is on the fronts, so the rears are free to spin; so it is in a slide
    // the Player let loose, so the still-rolling rears pull the car straight.
    const service = c.lineLock || letLoose
      ? isFront ? (c.brake * car.brakeNm) / 2 : 0
      : (c.brake * car.brakeNm * (isFront ? car.brakeBias : 1 - car.brakeBias)) / 2;
    const hand = isFront ? 0 : c.handbrake * car.handbrakeNm;
    const hold = service + hand + car.rollingResistance * load[name] * r;
    tyres[name] = { along, across, dc, ds, surface, grip, hold, fx: (s) => tyreForce(car.tyre, load[name], along, across, s, r, grip, !isFront).fx };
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
  // The fronts' Anti-lock, let slip a little more in a slide the Player let loose (decision 0026).
  const abs = letLoose ? car.absSlideSlip : car.absSlip;
  for (const name of ["frontLeft", "frontRight"] as const) {
    const t = tyres[name];
    spin[name] = settleSpin(b.spin[name], 0, t.hold, car.wheelInertia, h, r, t.fx);
    // Anti-lock: on the Brake a front wheel is let slip no more than that, so it still steers. The
    // brake is eased, never the wheel pushed: it turns no faster than it would with the brake let go.
    // Not under clampSpeed, where a wheel must be held to stop the car, nor in the Line lock.
    const least = (t.along * (1 - abs)) / r;
    if (abs > 0 && c.brake > 0 && !c.lineLock && t.along > car.tyre.clampSpeed && spin[name] < least)
      spin[name] = Math.min(least, settleSpin(b.spin[name], 0, car.rollingResistance * load[name] * r, car.wheelInertia, h, r, t.fx));
  }
  // Anti-lock on the rears (car.absRearSlip, 0 is off): as on the fronts, the Brake is eased so a rear wheel
  // slips no more than this, never the wheel pushed. Not for the Handbrake, which is there to lock them, nor
  // the Line lock, nor a slide the Player let loose (decision 0018).
  const rearAbs = car.absRearSlip > 0 && c.brake > 0 && c.handbrake === 0 && !c.lineLock && !letLoose;
  const rolling = (name: WheelName) => car.rollingResistance * load[name] * r;
  /** The rear wheels' spins this substep under a drive torque, with a flywheel's inertia added to them. */
  const rears = (drive: number, flywheel: number) => {
    if (car.diff === "locked") {
      // A locked diff turns both rear wheels together: one axle, both tyres gripping it.
      const solve = (hold: number) => settleSpin(
        (b.spin.rearLeft + b.spin.rearRight) / 2, drive, hold,
        2 * car.wheelInertia + flywheel, h, r, (s) => tyres.rearLeft.fx(s) + tyres.rearRight.fx(s),
      );
      let axle = solve(tyres.rearLeft.hold + tyres.rearRight.hold);
      const along = (tyres.rearLeft.along + tyres.rearRight.along) / 2;
      const least = (along * (1 - car.absRearSlip)) / r;
      if (rearAbs && along > car.tyre.clampSpeed && axle < least) axle = Math.min(least, solve(rolling("rearLeft") + rolling("rearRight")));
      return { rearLeft: axle, rearRight: axle };
    }
    const one = (name: "rearLeft" | "rearRight") => {
      const t = tyres[name];
      const solve = (hold: number) => settleSpin(b.spin[name], drive / 2, hold, car.wheelInertia + flywheel / 2, h, r, t.fx);
      const spun = solve(t.hold);
      const least = (t.along * (1 - car.absRearSlip)) / r;
      return rearAbs && t.along > car.tyre.clampSpeed && spun < least ? Math.min(least, solve(rolling(name))) : spun;
    };
    return { rearLeft: one("rearLeft"), rearRight: one("rearRight") };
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
    const tyre = tyreForce(car.tyre, load[name], t.along, t.across, spin[name], r, t.grip, name.startsWith("rear"));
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
    wheels[name] = { spin: spin[name], slipRatio: tyre.slipRatio, slipAngle: tyre.slipAngle, grip: tyre.grip, load: load[name], fx: cx, fy: cy, rub: Math.hypot(t.along - spin[name] * r, t.across), surface: t.surface, z: 0 };
  }

  fx -= car.airDrag * forward * speed;
  fy -= car.airDrag * left * speed;
  const ax = fx / car.mass, ay = fy / car.mass;

  let vx = b.vx + (ax * cos - ay * sin) * h;
  let vy = b.vy + (ax * sin + ay * cos) * h;
  let yawRate = b.yawRate + (mz / car.yawInertia) * h;

  const hit = wall ? pushOff(b, car, place, wall) : { fx: 0, fy: 0, mz: 0, corners: NO_CORNERS, hit: 0 };
  vx += (hit.fx / car.mass) * h;
  vy += (hit.fy / car.mass) * h;
  yawRate += (hit.mz / car.yawInertia) * h;

  // The slope's pull (decision 0019): the ground under the four wheels leans the car, nose up or down and
  // to one side, and its weight pulls it down that lean. It is not counted in ax and ay, which move the
  // load between the wheels: that is the tyres' doing, as it is on a banked bend.
  const down = slopePull(b, car);
  vx += (down.forward * cos - down.left * sin) * h;
  vy += (down.forward * sin + down.left * cos) * h;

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
  let x = b.x + vx * h, y = b.y + vy * h;
  // The tyres' bump stop: however hard the hit, no corner ends deeper in the wall or a bumper than the
  // wall's give. A corner past it puts the car back to the give and loses its speed into the barrier.
  if (wall)
    for (const [rx, ry] of cornerOffsets(car, yaw)) {
      const past = pastBarrier(place, x + rx, y + ry, b.z, [x, y]);
      if (past.depth <= wall.give) continue;
      x += (past.depth - wall.give) * past.nx;
      y += (past.depth - wall.give) * past.ny;
      const toward = -(vx * past.nx + vy * past.ny);
      if (toward > 0) {
        vx += toward * past.nx;
        vy += toward * past.ny;
      }
    }
  const lag = Math.min(1, h / LOAD_LAG);
  return onGround({
    x, y, z: b.z, yaw,
    vx, vy, yawRate, spin, steer,
    engineSpin, clutchLocked,
    ax: b.ax + (ax - b.ax) * lag,
    ay: b.ay + (ay - b.ay) * lag,
    wheels,
    wall: { touching: hit.corners.some(Boolean), corners: hit.corners, hit: hit.hit },
  }, car, place);
};

// No ground counts as steeper than this, rise over run: a wheel on a bank, or one a step above the others.
const STEEPEST = 0.7;

/**
 * The acceleration the ground's lean gives the car, m/s² (forward, left): the slope's pull. From the
 * height under each wheel, so a climb holds it back, a descent hurries it, and a bank pulls it to the
 * low side. The Tuning's `car.slopePull` scales it: 1 is the weight's own pull, 0 none.
 */
export const slopePull = (b: Body, car: Tuning["car"]) => {
  const w = b.wheels;
  const lean = (rise: number, run: number) => {
    const slope = Math.max(-STEEPEST, Math.min(STEEPEST, rise / run));
    return (-car.slopePull * G * slope) / Math.hypot(1, slope);
  };
  return {
    forward: lean((w.frontLeft.z + w.frontRight.z - w.rearLeft.z - w.rearRight.z) / 2, car.wheelbase),
    left: lean((w.frontLeft.z + w.rearLeft.z - w.frontRight.z - w.rearRight.z) / 2, car.trackWidth),
  };
};

const NO_CORNERS: readonly boolean[] = [false, false, false, false];
/** A corner that has struck the wall counts as touching it until it is this far clear, metres, so a scrape doesn't thump over and over. */
const LEAVE_WALL = 0.05;

/** How far the body runs past each axle to its bumper, metres. */
const OVERHANG = 0.8;

/** The body's box from the centre of mass, metres: `front` ahead of it (+), `back` behind it (-), `half` its width. */
export interface Footprint {
  front: number;
  back: number;
  half: number;
}

/**
 * The body's box: the bumpers 0.8 m past each axle, the sides at the track. The one box for every car: it
 * is what hits the wall (`cornerOffsets`), and what the game parks and draws a car by, so they agree.
 */
export const footprint = (car: Pick<Tuning["car"], "wheelbase" | "frontWeight" | "trackWidth">): Footprint => ({
  front: car.wheelbase * (1 - car.frontWeight) + OVERHANG,
  back: -(car.wheelbase * car.frontWeight + OVERHANG),
  half: car.trackWidth / 2,
});

/** The body's four corners from the centre of mass, world frame, at heading `yaw`: the corners of its `footprint`. */
const cornerOffsets = (car: Tuning["car"], yaw: number) => {
  const { front, back, half } = footprint(car);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return ([[front, half], [front, -half], [back, half], [back, -half]] as const).map(([cx, cy]) => [cx * cos - cy * sin, cx * sin + cy * cos] as const);
};

/**
 * The tyre wall's and the bumpers' push on the car (`pastBarrier`, from the map), world frame: each
 * corner of the body that is in one is pushed back square to it by a spring and a damper that only ever pushes, so a hit soaks up most
 * of the speed and gives a little back, and is dragged along the face by the scrape. Each corner is
 * tracked on its own, so the back striking after the nose is a hit of its own; `hit` is the fastest a
 * corner struck this substep, m/s, 0 if none did.
 */
const pushOff = (b: Body, car: Tuning["car"], place: Place, wall: Tuning["wall"]) => {
  let fx = 0, fy = 0, mz = 0, hit = 0;
  const corners = cornerOffsets(car, b.yaw).map(([rx, ry], k) => {
    // By the car's height: a barrier up on a raised road is nothing to a car beneath it.
    const { depth, nx, ny } = pastBarrier(place, b.x + rx, b.y + ry, b.z, [b.x, b.y]);
    const was = b.wall.corners[k] ?? false;
    const vx = b.vx - b.yawRate * ry, vy = b.vy + b.yawRate * rx;
    const toward = -(vx * nx + vy * ny);
    if (depth < 0) return was && depth > -LEAVE_WALL;
    if (!was) hit = Math.max(hit, toward);
    const push = Math.max(0, wall.stiffness * depth + wall.damping * toward);
    // The scrape, against the corner's slide along the face.
    const tx = vx + toward * nx, ty = vy + toward * ny;
    const slide = Math.hypot(tx, ty);
    const scrape = slide > 0.05 ? (wall.friction * push) / slide : 0;
    const px = push * nx - scrape * tx, py = push * ny - scrape * ty;
    fx += px;
    fy += py;
    mz += rx * py - ry * px;
    return true;
  });
  return { fx, fy, mz, corners, hit };
};
