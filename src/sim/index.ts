import type { Place } from "../place";
import { advance, spawnBody, type Body, type Wheel, type WheelName } from "./car";
import { drive } from "./driver";

/** Every number that sets how the car and the Driver behave; see src/tuning.json. */
export interface Tuning {
  car: {
    mass: number;
    yawInertia: number;
    wheelbase: number;
    /** The share of the car's weight on the front wheels, 0 to 1. */
    frontWeight: number;
    trackWidth: number;
    cgHeight: number;
    wheelRadius: number;
    wheelInertia: number;
    steerLockDeg: number;
    /** All four service brakes at full pedal, Nm, shared front and rear by brakeBias. */
    brakeNm: number;
    brakeBias: number;
    /** Each rear wheel's handbrake, Nm. */
    handbrakeNm: number;
    /** The throttle's torque at the rear wheels until DSM-3's engine, and the power that caps it. */
    driveNm: number;
    drivePowerW: number;
    airDrag: number;
    rollingResistance: number;
    /** Below this speed, with no throttle, the car rests. */
    crawlSpeed: number;
    tyre: {
      muLong: number;
      muLat: number;
      bLong: number;
      bLat: number;
      cLong: number;
      cLat: number;
      eLong: number;
      eLat: number;
      refLoad: number;
      loadSensitivity: number;
    };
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
  /** How fast the car is going, m/s, whichever way. */
  speed: number;
  /** Its speed along where it points (forward +) and across it (left +), m/s. */
  velocity: { forward: number; left: number };
  driven: Driven;
  wheels: Record<WheelName, Wheel>;
  /** Where to draw the car: part way from the last substep to this one, by the frame time not yet simulated. */
  drawn: { x: number; y: number; yaw: number };
}

// The fixed substep keeps the result the same whatever the frame rate.
const SUBSTEP = 1 / 120;

const atRest: Driven = { steer: 0, throttle: 0, brake: 0, handbrake: 0 };

export const createSim = (tuning: Tuning, place: Place, spawn: Spawn): Sim => {
  const body = spawnBody(tuning.car, spawn.x, spawn.y, spawn.yaw, spawn.speed ?? 0);
  return { tuning, place, body, previous: body, driven: atRest, carry: 0 };
};

export const stepSim = (sim: Sim, controls: Controls, dt: number): Sim => {
  let { body, previous, driven } = sim;
  // Only whole substeps run; what is left of the frame waits for the next one.
  let carry = sim.carry + dt;
  while (carry >= SUBSTEP - 1e-9) {
    previous = body;
    driven = drive(driven, controls, sim.tuning.driver, SUBSTEP);
    body = advance(body, sim.tuning.car, sim.place, driven, SUBSTEP);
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
    speed: Math.hypot(b.vx, b.vy),
    velocity: { forward: b.vx * Math.cos(b.yaw) + b.vy * Math.sin(b.yaw), left: -b.vx * Math.sin(b.yaw) + b.vy * Math.cos(b.yaw) },
    driven: { ...sim.driven },
    wheels: b.wheels,
    drawn: { x: p.x + (b.x - p.x) * a, y: p.y + (b.y - p.y) * a, yaw: p.yaw + (b.yaw - p.yaw) * a },
  };
};
