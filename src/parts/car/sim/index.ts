import { onCurb, type Place } from "../../map/place";
import { advance, putDown, spawnBody, wheelPlaces, WHEELS, type Body, type Wheel, type WheelName } from "./car";
import { drive, startingGear, type Seen } from "./driver";
import { RPM } from "./engine";

export { footprint, type Footprint } from "./car";
import { driftAngle, meterAtRest, stepMeter, type MeterState } from "./meter";

/** One engine: its revs, flywheel, friction, and torque curve as [rpm, Nm] points. */
export interface Engine {
  idleRpm: number;
  redlineRpm: number;
  inertia: number;
  frictionNm: number;
  frictionPerKrpm: number;
  /** The extra drag of a closed throttle, Nm per 1,000 rpm, gone at full throttle: engine braking. */
  pumpingPerKrpm: number;
  curve: number[][];
}

/** Every number that sets how the car and the Driver behave; see src/tuning.json. */
export interface Tuning {
  car: {
    mass: number;
    yawInertia: number;
    wheelbase: number;
    /** The share of the car's weight on the front wheels, 0 to 1. */
    frontWeight: number;
    trackWidth: number;
    /** The front's share of the weight moved sideways in a turn, 0 to 1: above frontWeight, the car understeers. */
    rollFront: number;
    cgHeight: number;
    wheelRadius: number;
    wheelInertia: number;
    /** The front wheels' full lock at a crawl, degrees. */
    steerLockDeg: number;
    /** How fast the front wheels turn toward the wheel, degrees a second; twice that back to centre or toward the slide. */
    steerSpeedDeg: number;
    /** Up to this speed, m/s, a crawl, the whole lock is there at once; above it steerGripDeg sets how far the fronts turn. */
    steerFullLockSpeed: number;
    /** Past this much slip at the rear axle, degrees, the back counts as sliding: the steering then lets the fronts follow it (counter-steer). */
    steerSlipDeg: number;
    /** At speed, how far past the way the front axle travels the Player's full wheel may still turn the fronts, degrees: near the tyres' peak slip, so full lock corners at the limit of grip. */
    steerGripDeg: number;
    /** How the slip a Steer button asks for grows as the wheel is wound: 0, all of steerGripDeg at once; 1, in step with the wheel, so a tap is a nudge. */
    steerGripEase: number;
    /** All four service brakes at full pedal, Nm, shared front and rear by brakeBias. */
    brakeNm: number;
    brakeBias: number;
    /** The slope's pull: how much of its weight pulls the car down a climb, a descent or a bank; 1 is real, 0 none. */
    slopePull: number;
    /** Anti-lock: the most a front wheel slips on the Brake (0.1 is a tenth slower than its road), so it still steers; 0 is off. */
    absSlip: number;
    /** The same in a slide the Player let loose, where all the Brake is on the fronts (0.2: a fifth slower), so the Brake and Steer together still turn the car; 0 locks them there. */
    absSlideSlip: number;
    /** Anti-lock on the rears: the most a rear wheel slips on the Brake, as absSlip is the fronts'; 0 is off. Never for the Handbrake. */
    absRearSlip: number;
    /** Each rear wheel's handbrake, Nm. */
    handbrakeNm: number;
    /** Which of the engines is fitted. */
    engine: string;
    /** One ratio for each forward gear, first to top: a car has as many gears as it has ratios here. */
    gearbox: { ratios: number[]; reverse: number; finalDrive: number; efficiency: number };
    /** The most torque the clutch passes fully engaged, Nm. */
    clutchNm: number;
    /** "locked" turns both rear wheels together; "open" lets them differ. Anything else is refused. */
    diff: string;
    airDrag: number;
    rollingResistance: number;
    /** Below this speed, with no throttle, the car rests. */
    crawlSpeed: number;
    /** Drift Lab's tyre (decision 0005). */
    tyre: {
      /** The peak force as a share of the load, front tyres. */
      grip: number;
      /** A rear tyre's grip as a share of a front one's. */
      rearGrip: number;
      /** The slip, in degrees of slip angle, where the force peaks. */
      peakSlipDeg: number;
      /** Past the peak the force eases down to this share of the peak and holds there. */
      slideGrip: number;
      /**
       * Below this speed, m/s, each tyre's side force is capped so it can't overshoot and flip every
       * substep: full below half of it, fading out by it, so a drift never feels it. 0 turns it off.
       */
      clampSpeed: number;
      /** The cap, as a share of the side force that would stop the tyre's sideways slide in one substep. */
      clampShare: number;
      /** How much of the road's grip concrete gives, 0 to 1. */
      concreteGrip: number;
    };
  };
  driver: {
    /** How fast a held Steer button winds the wheel, in full locks per second. */
    steerWindPerSecond: number;
    /** How fast the wheel springs back when let go or turns toward a slide, in full locks per second: at least twice the wind, so the front wheels' own 2x is felt. */
    steerReturnPerSecond: number;
    pedalInPerSecond: number;
    pedalOutPerSecond: number;
    /** The clutch lets go below clutchOffRpm and grips fully from biteRpm. */
    clutchOffRpm: number;
    biteRpm: number;
    upshiftRpm: number;
    downshiftRpm: number;
    /** How long a shift keeps the clutch out and the throttle cut, seconds. */
    shiftSeconds: number;
    /** How long Brake is held at a standstill before the Driver puts it in reverse, seconds. */
    reverseHoldSeconds: number;
    /** How long after a shift before the Driver shifts again, seconds, so it never hunts. */
    settleSeconds: number;
    /** How fast the clutch comes back in after a shift or the Handbrake, fully in per second. */
    clutchInPerSecond: number;
    /** How fast the clutch snaps back in when a Clutch kick is let go onto Throttle, fully in per second. */
    kickInPerSecond: number;
    /** On a light Throttle (the Low band) the Driver slips the clutch to hold the revs about here, in the engine's power band, until the road catches up. */
    launchRpm: number;
    /** On the Low band the Driver opens the throttle this far (0..1) while the revs are low... */
    lowThrottle: number;
    /** ...and eases it off to keep the revs under this, rpm, so Low pulls briskly but never screams. */
    lowRevCap: number;
    /** In a Line lock the clutch bites around these revs, so a Burnout revs first and then breaks the rears loose. 0: this car has no Line lock. */
    burnoutRpm: number;
    /** A circle Burnout (Brake and Throttle in first with a Steer button held): the Driver eases the front brakes to hold the car at about this speed, m/s, so it swings round its nose. It begins under twice this. 0: none. */
    burnoutCircleSpeed: number;
    /** Mid-shift, how far the revs may fall short of the new gear's before the Driver's blip is full throttle, rpm: smaller blips harder. */
    blipRpm: number;
    /** A Held turn (decision 0027): a Steer button kept held at speed, with the Throttle down, throws the back out and holds it there, so the car turns more; in a slide the Player started too. */
    heldTurn: {
      /** How far the back is held out, degrees of Drift angle. 0: this car has none. */
      deg: number;
      /** How long the button is held before it begins, seconds: less is a turn on grip. */
      afterSeconds: number;
      /** How long it then takes to ask for the whole angle, seconds. */
      buildSeconds: number;
      /** None at the first speed or slower, all of it from the second, m/s. */
      fromSpeed: number;
      fullSpeed: number;
      /** How hard the fronts bite as the back is thrown out, times their grip in it, fading to none as the back reaches `deg`: more throws it out sooner. 1: no harder. */
      throwGrip: number;
      /** How much better than their own the tyres hold in it, all four, so the path tightens as well as the nose: 1.2 is a fifth. 1: no better. */
      grip: number;
      /**
       * How long a tap of the Brake arms tap and hold steering, seconds after it is let go (DSM-57): only then does a held button
       * begin a Held turn and the wheel wind as this car's own. A Held turn begun goes on while the button is held. 0: always armed.
       */
      armSeconds: number;
      /** How the wheel is wound while unarmed: as the drift car's (the Coupé's), in place of `steerWindPerSecond` and `car.steerGripEase`. */
      unarmed: { steerWindPerSecond: number; steerGripEase: number };
    };
    /** The Driver's helps (decision 0005), each 0 to 1, acting only at the edge. */
    helps: {
      /** The self-aligning steer and the spin guard act only faster than this, m/s. */
      fromSpeed: number;
      /** Self-aligning steer: let go in a slide, the front wheels line up this much with the way they travel. */
      selfAlign: number;
      /** The spin guard: past spinGuardDeg of body slip, how much it eases the throttle and steers toward the slide. */
      spinGuard: number;
      spinGuardDeg: number;
      /** The wheelspin limit: the throttle is cut as the rears spin this much faster than the road. 1 is off. */
      wheelspinLimit: number;
      /** The wheelspin limit stands aside past this much body slip, degrees, and for tractionHoldSeconds after a Clutch kick or the Handbrake, so a Drift once started is the Player's. */
      tractionOffDeg: number;
      tractionHoldSeconds: number;
      /** Driving on grip, the rears hold this much better than their own grip, as a road car's stability control keeps its tail in line; back to their own as they are let loose, and again over tractionHoldSeconds once they grip. Off with the wheelspin limit. 1 is off. */
      roadRearGrip: number;
      /** A Feint: the wheel swung across after no more than feintSeconds on the other side, faster than feintSpeed m/s, also lets the rears loose. 0: this car has no Feint. */
      feintSeconds: number;
      feintSpeed: number;
      /**
       * A road car's stability help, 0 to 1: driving on grip, past stabilityDeg of the rear axle's slip, how much it
       * eases the throttle and steers toward the slide, so a slide the Player did not ask for is caught at a few
       * degrees. Once the Player lets the rears loose (a Clutch kick, the Handbrake) it stands aside, the spin guard
       * above is the only one, and the slide is the Player's until the rears are back under stabilityDeg. 0 is off.
       */
      stability: number;
      stabilityDeg: number;
      /** A road car's Brake override: the Throttle is all shut by this much Brake (0.3 is the Light band), and in a slide too. 0 shuts it only by the Brake's own share, and not once the rears are loose. */
      overrideAt: number;
    };
  };
  /** The tyre wall: each of the car's corners pushed back by a soft spring and damper, and dragged along it. */
  wall: {
    /** Newtons for each metre a corner is in the wall. */
    stiffness: number;
    /** Newtons for each m/s a corner moves into it; it only ever pushes, so it soaks up most of the hit. */
    damping: number;
    /** The scrape along the wall, as a share of its push. */
    friction: number;
    /** The most a corner sinks into the tyres, metres, however hard the hit: less than the tyres drawn are deep. */
    give: number;
  };
  meter: {
    /** Below this speed, m/s, there is no Drift angle. */
    minSpeed: number;
    /** A Drift starts past these, carries on past the lower carry-on ones, degrees and m/s. */
    startAngleDeg: number;
    startSpeed: number;
    carryAngleDeg: number;
    carrySpeed: number;
    /** How long the angle may dip below carrying on before the Drift ends, seconds. */
    graceSeconds: number;
    /** Past this Drift angle it is a spin, and the Drift ends, degrees. */
    spinLimitDeg: number;
    /** Points a second for each degree of Drift angle at each m/s. */
    scoreRate: number;
  };
  engines: Record<string, Engine>;
}

/** The Player's controls for one frame: steer -1, 0 or +1 (+1 left), each pedal 0 or 1, and the Clutch kick held. */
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

/** The controls as the car feels them, after the Driver: the wheel -1..1 (+1 left), each pedal 0..1, the gear and clutch. */
export interface Driven {
  steer: number;
  throttle: number;
  brake: number;
  handbrake: number;
  /** -1 reverse, 0 neutral, 1 to the car's top gear (as many as its gearbox has ratios). */
  gear: number;
  /** 0 out, 1 fully engaged. */
  clutch: number;
  lineLock: boolean;
  /** How much better than their own the rears grip: the Driver's road grip (helps.roadRearGrip), 1 once let loose. */
  rearGrip: number;
  /** The same for the fronts: more than 1 only in a Held turn. */
  frontGrip: number;
  /** Seconds left that the road grip stays off after the Player lets the rears loose (a Clutch kick, the Handbrake, a Feint, the Line lock). */
  freed: number;
  /** The Driver's own memory: time left in a shift, time braked at a standstill, the shift buttons last substep. */
  shiftLeft: number;
  sinceShift: number;
  stillFor: number;
  upHeld: boolean;
  downHeld: boolean;
  /** The Clutch kick held last substep; the clutch snapping in after one let go onto Throttle, or waiting for the revs to fall after one let go without. */
  kickHeld: boolean;
  snapping: boolean;
  /** Pulling away from a standstill on the Low band, until the road turns the engine at launchRpm: the Driver opens the throttle to lowThrottle. */
  launching: boolean;
  /** Pulling away on a light Throttle in first, from the launch until the throttle is all handed back. */
  pulling: boolean;
  settling: boolean;
  /** Seconds left that the wheelspin limit stands aside after a Clutch kick, the Handbrake or a slide. */
  loose: number;
  /** The side the wheel was last turned to (+1 left, -1 right, 0 never), and seconds since it came onto that side, for the Feint. */
  steerSide: number;
  sideAge: number;
  /** Seconds a Steer button has been held on that side, 0 once let go; how much of a Held turn is asked for (-1..1, + left); and whether the Driver is holding the car in one, or bringing it back in line after. */
  steerHeld: number;
  turn: number;
  holding: boolean;
  /** Seconds left that a tap of the Brake keeps tap and hold steering armed (DSM-57), and how the wheel's ask grows as it is wound now (`car.steerGripEase`, or the unarmed one). */
  armLeft: number;
  steerGripEase: number;
}

/** Where the car starts: metres, radians (ISO: +y left, +yaw counter-clockwise), and m/s forward. */
export interface Spawn {
  x: number;
  y: number;
  yaw: number;
  /** About how high it starts, metres, where one road passes over another: the ground nearest this is the one it is put on. The lowest there if left out. */
  z?: number;
  speed?: number;
  /** Which way it is travelling, radians, if not where it points: a car spawned already sliding. */
  travel?: number;
}

export interface Sim {
  readonly tuning: Tuning;
  readonly place: Place;
  readonly body: Body;
  /** The body one substep ago, so the view can draw between substeps. */
  readonly previous: Body;
  readonly driven: Driven;
  readonly meter: MeterState;
  /** Seconds of frame time not yet simulated, always less than one substep. */
  readonly carry: number;
  /** The fastest the car struck the wall in the last step, m/s, 0 if it didn't. */
  readonly impact: number;
}

/** The wall as the sound hears it. */
export interface WallContact {
  /** Whether a corner of the car is in the wall now. */
  touching: boolean;
  /** The speed, m/s, the car struck the wall at, if it struck it this frame; 0 if not. */
  impact: number;
}

export interface Snapshot {
  position: { x: number; y: number };
  /** How high the ground under the car's middle is, metres: 0 on flat ground. Each wheel's own is its `z`. */
  height: number;
  yaw: number;
  yawRate: number;
  /** The front wheels' angle, radians (+ left). */
  steerAngle: number;
  /** How fast the car is going, m/s, whichever way. */
  speed: number;
  /** Its speed along where it points (forward +) and across it (left +), m/s. */
  velocity: { forward: number; left: number };
  driven: Driven;
  wheels: Record<WheelName, Wheel>;
  engine: { rpm: number; gear: number; clutch: number; lineLock: boolean };
  /** The Drift meter: whether a Drift is on, its Drift angle (radians, + travelling left of where it points), speed (m/s) and score. */
  meter: { active: boolean; angle: number; speed: number; score: number };
  /** The body's acceleration along and across where it points (forward +, left +), m/s², smoothed as the load moves: the body leans with it. */
  accel: { forward: number; left: number };
  wall: WallContact;
  /** Where to draw the car: part way from the last substep to this one, by the frame time not yet simulated. */
  drawn: { x: number; y: number; z: number; yaw: number };
}

// The fixed substep keeps the result the same whatever the frame rate.
const SUBSTEP = 1 / 120;
// A frame counts for at most this long, seconds, so a hitch or a tab back slows the game instead of running hundreds of substeps.
const MAX_FRAME = 0.1;

const engineOf = (t: Tuning) => {
  const e = t.engines[t.car.engine];
  if (!e) throw new Error(`No engine "${t.car.engine}" in the Tuning`);
  return e;
};

export const createSim = (tuning: Tuning, place: Place, spawn: Spawn): Sim => {
  for (const [name, value] of Object.entries(spawn))
    if (!Number.isFinite(value)) throw new Error(`The spawn's ${name} is ${value}, not a number`);
  if (tuning.car.diff !== "locked" && tuning.car.diff !== "open") throw new Error(`No diff "${tuning.car.diff}": the Tuning's car.diff is "locked" or "open"`);
  if (!tuning.car.gearbox.ratios.length) throw new Error("The Tuning's car.gearbox has no ratios: a car needs a gear to drive in");
  const speed = spawn.speed ?? 0;
  const gear = startingGear(tuning.car, tuning.driver, speed);
  const body = putDown(spawnBody(tuning.car, engineOf(tuning), gear, spawn.x, spawn.y, spawn.yaw, speed, spawn.travel ?? spawn.yaw), tuning.car, place, spawn.z);
  const driven: Driven = {
    steer: 0, throttle: 0, brake: 0, handbrake: 0, gear, clutch: speed > 0 ? 1 : 0, lineLock: false, rearGrip: 1, frontGrip: 1, freed: 0,
    shiftLeft: 0, sinceShift: 10, stillFor: 0, upHeld: false, downHeld: false, kickHeld: false, snapping: false, launching: false, pulling: false, settling: false, loose: 0, steerSide: 0, sideAge: 0, steerHeld: 0, turn: 0, holding: false,
    armLeft: 0, steerGripEase: tuning.car.steerGripEase,
  };
  return { tuning, place, body, previous: body, driven, meter: meterAtRest, carry: 0, impact: 0 };
};

/** 1 at a crawl, below the tyres' slip floor, fading to 0 at twice it. */
const crawl = (ahead: number, car: Tuning["car"]) => Math.min(1, Math.max(0, 2 - ahead / car.tyre.clampSpeed));

/** What the Driver sees of the car. */
const see = (b: Body, car: Tuning["car"]): Seen => {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  const forward = b.vx * c + b.vy * s;
  const left = -b.vx * s + b.vy * c;
  const ahead = Math.abs(forward);
  const roll = ((b.spin.rearLeft + b.spin.rearRight) / 2) * car.wheelRadius;
  // An open diff's rears turn apart, so each is measured against its own road (the inner slower in a turn, the
  // outer faster) and the one spinning least counts: in any turn on Throttle the inner one spins up, unloaded,
  // and the average read that as wheelspin, so the wheelspin limit shut the Throttle and the rears counted as
  // lit after the slide was over.
  const half = b.yawRate * (car.trackWidth / 2);
  const own = (spin: number, road: number) => (spin * car.wheelRadius - road) / Math.max(ahead, 3);
  return {
    forward,
    speed: Math.hypot(forward, left),
    engineSpin: b.engineSpin,
    frontTravel: Math.atan2(left + b.yawRate * car.wheelbase * (1 - car.frontWeight), ahead),
    rearTravel: Math.atan2(left - b.yawRate * car.wheelbase * car.frontWeight, ahead),
    bodySlip: Math.atan2(left, forward),
    slipRate: (b.ay * forward - b.ax * left) / Math.max(9, forward * forward + left * left) - b.yawRate,
    // Against at least the tyre's slip floor, so a launch from rest isn't counted as endless wheelspin;
    // and, at a crawl, against the outer rear wheel's road, since the locked diff turns the inner one
    // faster than its own in a turn: at full lock that read as wheelspin, and the throttle was held back
    // until the engine bogged (Gabriel's recording, 2026-12-02). Faster, the corners' grip was tuned
    // without it (decision 0012), so it fades out between the slip floor and twice it.
    rearSpin:
      car.diff === "open"
        ? Math.min(own(b.spin.rearLeft, forward - half), own(b.spin.rearRight, forward + half))
        : (roll - forward - Math.sign(forward) * crawl(ahead, car) * Math.abs(b.yawRate) * (car.trackWidth / 2)) / Math.max(ahead, 3),
  };
};

/** Whether any wheel stands on a curb, at its own ground's height: that ends a Drift. */
const kerbed = (b: Body, car: Tuning["car"], place: Place) => {
  const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), at = wheelPlaces(car);
  return WHEELS.some((name) => {
    const [px, py] = at[name];
    return onCurb(place, b.x + px * cos - py * sin, b.y + px * sin + py * cos, b.wheels[name].z);
  });
};

export const stepSim = (sim: Sim, controls: Controls, dt: number): Sim => {
  let { body, previous, driven, meter } = sim;
  // Only whole substeps run; what is left of the frame waits for the next one.
  let carry = sim.carry + Math.min(dt, MAX_FRAME);
  let impact = 0;
  while (carry >= SUBSTEP - 1e-9) {
    previous = body;
    const engine = engineOf(sim.tuning);
    const forward = body.vx * Math.cos(body.yaw) + body.vy * Math.sin(body.yaw);
    driven = drive(driven, controls, sim.tuning.driver, sim.tuning.car, engine, see(body, sim.tuning.car), SUBSTEP);
    body = advance(body, sim.tuning.car, engine, sim.place, driven, SUBSTEP, sim.tuning.wall);
    impact = Math.max(impact, body.wall.hit);
    const c = Math.cos(body.yaw), s = Math.sin(body.yaw);
    meter = stepMeter(meter, body.vx * c + body.vy * s, -body.vx * s + body.vy * c, sim.tuning.meter, SUBSTEP, kerbed(body, sim.tuning.car, sim.place));
    carry -= SUBSTEP;
  }
  return { ...sim, body, previous, driven, meter, carry: Math.max(0, carry), impact };
};

export const readSim = (sim: Sim): Snapshot => {
  const { body: b, previous: p } = sim;
  const a = sim.carry / SUBSTEP;
  const forward = b.vx * Math.cos(b.yaw) + b.vy * Math.sin(b.yaw);
  const left = -b.vx * Math.sin(b.yaw) + b.vy * Math.cos(b.yaw);
  return {
    position: { x: b.x, y: b.y },
    height: b.z,
    yaw: b.yaw,
    yawRate: b.yawRate,
    steerAngle: b.steer,
    speed: Math.hypot(b.vx, b.vy),
    velocity: { forward, left },
    driven: { ...sim.driven },
    wheels: b.wheels,
    meter: { active: sim.meter.active, angle: driftAngle(forward, left, sim.tuning.meter), speed: Math.hypot(forward, left), score: sim.meter.score },
    engine: { rpm: b.engineSpin * RPM, gear: sim.driven.gear, clutch: sim.driven.clutch, lineLock: sim.driven.lineLock },
    accel: { forward: b.ax, left: b.ay },
    wall: { touching: b.wall.touching, impact: sim.impact },
    drawn: { x: p.x + (b.x - p.x) * a, y: p.y + (b.y - p.y) * a, z: p.z + (b.z - p.z) * a, yaw: p.yaw + (b.yaw - p.yaw) * a },
  };
};
