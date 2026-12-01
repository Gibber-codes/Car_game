import type { Place } from "../place";
import { drive } from "./driver";

/** Every number that sets how the car and the Driver behave; see src/tuning.json. */
export interface Tuning {
  car: {
    wheelbase: number;
    steerLockDeg: number;
    throttleAccel: number;
    brakeDecel: number;
    rollingDrag: number;
    airDrag: number;
  };
  driver: {
    /** How fast a held Steer button winds the wheel, in full locks per second. */
    steerWindPerSecond: number;
    /** How fast the wheel springs back when let go, in full locks per second. */
    steerReturnPerSecond: number;
    pedalInPerSecond: number;
    pedalOutPerSecond: number;
  };
  meter: Record<string, unknown>;
}

/** The Player's controls for one frame: steer -1, 0 or +1 (+1 left), each pedal 0 or 1. */
export interface Controls {
  steer: number;
  throttle: number;
  brake: number;
  handbrake: number;
  clutchKick: boolean;
  manualGears: boolean;
  shiftUp: boolean;
  shiftDown: boolean;
}

/** The controls as the car feels them, after the Driver: the wheel -1..1 (+1 left) and each pedal 0..1. */
export interface Driven {
  steer: number;
  throttle: number;
  brake: number;
  handbrake: number;
}

/** Where the car starts: metres, radians (ISO: +y left, +yaw counter-clockwise), and m/s forward. */
export interface Spawn {
  x: number;
  y: number;
  yaw: number;
  speed?: number;
}

interface Body {
  x: number;
  y: number;
  yaw: number;
  speed: number;
  yawRate: number;
}

export interface Sim {
  readonly tuning: Tuning;
  readonly place: Place;
  readonly body: Body;
  /** The body one substep ago, so the view can draw between substeps. */
  readonly previous: Body;
  readonly driven: Driven;
  /** Seconds of frame time not yet simulated, always less than one substep. */
  readonly carry: number;
}

export interface Snapshot {
  position: { x: number; y: number };
  yaw: number;
  yawRate: number;
  speed: number;
  driven: Driven;
  /** Where to draw the car: part way from the last substep to this one, by the frame time not yet simulated. */
  drawn: { x: number; y: number; yaw: number };
}

// The fixed substep keeps the result the same whatever the frame rate.
const SUBSTEP = 1 / 120;

const atRest: Driven = { steer: 0, throttle: 0, brake: 0, handbrake: 0 };

export const createSim = (tuning: Tuning, place: Place, spawn: Spawn): Sim => {
  const body = { x: spawn.x, y: spawn.y, yaw: spawn.yaw, speed: spawn.speed ?? 0, yawRate: 0 };
  return { tuning, place, body, previous: body, driven: atRest, carry: 0 };
};

const advance = (b: Body, car: Tuning["car"], c: Driven, h: number): Body => {
  const steerAngle = c.steer * (car.steerLockDeg * Math.PI) / 180;
  const yawRate = (b.speed * Math.tan(steerAngle)) / car.wheelbase;
  const yaw = b.yaw + yawRate * h;
  // Forward only until DSM-3 brings gears and reverse; the brake and drag stop at rest, never past it.
  const push = c.throttle * car.throttleAccel;
  const hold = c.brake * car.brakeDecel + car.rollingDrag + car.airDrag * b.speed * b.speed;
  const speed = Math.max(0, b.speed + (push - hold) * h);
  return {
    x: b.x + speed * Math.cos(yaw) * h,
    y: b.y + speed * Math.sin(yaw) * h,
    yaw,
    speed,
    yawRate,
  };
};

export const stepSim = (sim: Sim, controls: Controls, dt: number): Sim => {
  let { body, previous, driven } = sim;
  // Only whole substeps run; what is left of the frame waits for the next one.
  let carry = sim.carry + dt;
  while (carry >= SUBSTEP - 1e-9) {
    previous = body;
    driven = drive(driven, controls, sim.tuning.driver, SUBSTEP);
    body = advance(body, sim.tuning.car, driven, SUBSTEP);
    carry -= SUBSTEP;
  }
  return { ...sim, body, previous, driven, carry: Math.max(0, carry) };
};

export const readSim = (sim: Sim): Snapshot => {
  const { body: b, previous: p } = sim;
  const a = sim.carry / SUBSTEP;
  return {
    position: { x: b.x, y: b.y },
    yaw: b.yaw,
    yawRate: b.yawRate,
    speed: b.speed,
    driven: { ...sim.driven },
    drawn: { x: p.x + (b.x - p.x) * a, y: p.y + (b.y - p.y) * a, yaw: p.yaw + (b.yaw - p.yaw) * a },
  };
};
