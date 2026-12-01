import type { Place } from "../place";
import type { Driven, Tuning } from "./index";
import { tyreForce } from "./tyre";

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

export const spawnBody = (car: Tuning["car"], x: number, y: number, yaw: number, speed: number): Body => {
  const spin = speed / car.wheelRadius;
  return {
    x, y, yaw,
    vx: speed * Math.cos(yaw),
    vy: speed * Math.sin(yaw),
    yawRate: 0,
    spin: { frontLeft: spin, frontRight: spin, rearLeft: spin, rearRight: spin },
    ax: 0, ay: 0,
    wheels: { frontLeft: { ...still, spin }, frontRight: { ...still, spin }, rearLeft: { ...still, spin }, rearRight: { ...still, spin } },
  };
};

const onTarmac = (place: Place, x: number, y: number) => Math.abs(x) <= place.tarmac.halfLength && Math.abs(y) <= place.tarmac.halfWidth;

/** One substep of the car: loads, tyres, wheel spin and the body, in that order. */
export const advance = (b: Body, car: Tuning["car"], place: Place, c: Driven, h: number): Body => {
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
  const load: Record<WheelName, number> = {
    frontLeft: Math.max(0, front / 2 - toRight * car.frontWeight),
    frontRight: Math.max(0, front / 2 + toRight * car.frontWeight),
    rearLeft: Math.max(0, rear / 2 - toRight * (1 - car.frontWeight)),
    rearRight: Math.max(0, rear / 2 + toRight * (1 - car.frontWeight)),
  };

  const steer = (c.steer * car.steerLockDeg * Math.PI) / 180;
  const r = car.wheelRadius;
  // Until DSM-3's engine, the throttle turns the rear wheels with a torque, capped by a power.
  const rearSpin = (b.spin.rearLeft + b.spin.rearRight) / 2;
  const drive = c.throttle * Math.min(car.driveNm, car.drivePowerW / Math.max(Math.abs(rearSpin), 1));

  let fx = 0, fy = 0, mz = 0;
  const spin = { ...b.spin };
  const wheels = {} as Record<WheelName, Wheel>;
  for (const name of WHEELS) {
    const [px, py] = at[name];
    const isFront = name.startsWith("front");
    const delta = isFront ? steer : 0;
    // The wheel's ground speed in the chassis frame, then along and across the tyre.
    const vx = forward - b.yawRate * py;
    const vy = left + b.yawRate * px;
    const dc = Math.cos(delta), ds = Math.sin(delta);
    const along = vx * dc + vy * ds;
    const across = -vx * ds + vy * dc;
    const wx = b.x + px * cos - py * sin;
    const wy = b.y + px * sin + py * cos;
    const grass = !onTarmac(place, wx, wy);
    const surface = grass ? place.grassGrip : 1;
    const tyre = tyreForce(car.tyre, load[name], along, across, b.spin[name], r, surface);

    // The wheel's spin, solved against how fast the tyre's force grows with it: a wheel this light
    // would overshoot and chatter if simply stepped. Past the tyre's peak the force no longer grows,
    // and the wheel is free to spin up or lock.
    const nudge = (0.01 * Math.max(Math.abs(along), 1)) / r;
    const nudged = tyreForce(car.tyre, load[name], along, across, b.spin[name] + nudge, r, surface);
    const stiffness = Math.max(0, (nudged.fx - tyre.fx) / nudge);
    const torque = (isFront ? 0 : drive / 2) - tyre.fx * r;
    const change = torque / (car.wheelInertia / h + r * stiffness);
    let w = b.spin[name] + change;
    const tyreFx = tyre.fx + stiffness * change;
    // Brakes and rolling resistance slow the wheel and can stop it, never turn it backwards.
    const service = c.brake * car.brakeNm * (isFront ? car.brakeBias : 1 - car.brakeBias) / 2;
    const hand = isFront ? 0 : c.handbrake * car.handbrakeNm;
    const slow = ((service + hand + car.rollingResistance * load[name] * r) / car.wheelInertia) * h;
    w = Math.abs(w) <= slow ? 0 : w - Math.sign(w) * slow;
    spin[name] = w;

    // The tyre's force back in the chassis frame, and its turn about the centre of mass.
    const cx = tyreFx * dc - tyre.fy * ds;
    const cy = tyreFx * ds + tyre.fy * dc;
    fx += cx;
    fy += cy;
    mz += px * cy - py * cx;
    wheels[name] = { spin: w, slipRatio: tyre.slipRatio, slipAngle: tyre.slipAngle, grip: tyre.grip, load: load[name], fx: cx, fy: cy, surface: grass ? "grass" : "tarmac" };
  }

  const speed = Math.hypot(forward, left);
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
    vx, vy, yawRate, spin,
    ax: b.ax + (ax - b.ax) * lag,
    ay: b.ay + (ay - b.ay) * lag,
    wheels,
  };
};
