import type { Place, Point } from "../map/place";
import { createSim, readSim, stepSim, type Controls, type Snapshot, type Tuning } from "./sim";

/**
 * Test drives: the car driven by a script, the same every time, so a change to the Tuning can be watched
 * and measured against the last (the Test drives page, `drives.html`). Pure: the sim and the map's types only.
 */

/** Each step of a Test drive, as the game's frames are: 60 a second. */
export const DT = 1 / 60;

/** One frame of a Test drive: when, what the script pressed, and the car then. */
export interface Frame {
  t: number;
  controls: Controls;
  snap: Snapshot;
}

/** A gear change in a drive: when, from and to, and the revs just before and once the new gear has caught. */
export interface Shift {
  t: number;
  from: number;
  to: number;
  rpmBefore: number;
  rpmAfter: number;
}

/** What a Launch measured. A time is null when the drive never got there. */
export interface LaunchMeasures {
  to60: number | null;
  to100: number | null;
  /** The speed at the end, km/h, and how far it went, metres. */
  endKmh: number;
  metres: number;
  /** In the first two seconds, how much faster the rear tyres turned than the road went, km/h, at most. */
  launchSpinKmh: number;
  shifts: Shift[];
}

const KMH = 3.6;
const LONG = 1000;

/** The drag strip: a straight, flat tarmac road a kilometre long with no wall, the car at its start. */
export const dragStrip: Place = {
  paths: [
    {
      name: "the drag strip",
      points: Array.from({ length: LONG / 2 + 1 }, (_, i): Point => [-LONG / 2 + i * 2, 0]),
      closed: false,
      width: 16,
      curb: 0,
      grass: 0,
    },
  ],
  grassGrip: 0.55,
  cones: [],
  ground: "concrete",
  spawn: { x: -LONG / 2 + 20, y: 0, yaw: 0 },
};

const NONE: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: true, shiftUp: false, shiftDown: false };

/** How long the Launch runs, seconds. */
export const LAUNCH_SECONDS = 15;
/** How close under the redline the Launch shifts up, rpm, and how long after a shift before the next. */
export const LAUNCH_SHIFT = { underRedline: 200, settle: 0.5 };

/**
 * Launch and shifts: from a standstill on the drag strip, full Throttle (the High band) with Manual gears,
 * shifting up with a flick as the revs come within `LAUNCH_SHIFT.underRedline` of the redline, the way a
 * Player would, for `LAUNCH_SECONDS`.
 */
export const launch = (tuning: Tuning): { frames: Frame[]; measures: LaunchMeasures } => {
  const redline = tuning.engines[tuning.car.engine]!.redlineRpm;
  const top = tuning.car.gearbox.ratios.length;
  let sim = createSim(tuning, dragStrip, dragStrip.spawn);
  const frames: Frame[] = [];
  let lastShift = -Infinity;
  let flicked = false;
  for (let i = 1; i <= Math.round(LAUNCH_SECONDS / DT); i++) {
    const t = i * DT;
    const before = readSim(sim);
    // A flick is one frame on, then off, so the Driver sees a fresh press for each.
    const wants: boolean = !flicked && before.engine.gear >= 1 && before.engine.gear < top && before.engine.rpm >= redline - LAUNCH_SHIFT.underRedline && t - lastShift >= LAUNCH_SHIFT.settle;
    if (wants) lastShift = t;
    flicked = wants;
    const controls: Controls = { ...NONE, throttle: 1, shiftUp: wants };
    sim = stepSim(sim, controls, DT);
    frames.push({ t, controls, snap: readSim(sim) });
  }
  return { frames, measures: measureLaunch(frames, tuning) };
};

/** What a Launch's frames show: its times to 60 and 100 km/h, end speed and distance, the launch's wheel spin, each shift. */
export const measureLaunch = (frames: Frame[], tuning: Tuning): LaunchMeasures => {
  const when = (kmh: number) => {
    const t = frames.find((f) => f.snap.speed * KMH >= kmh)?.t;
    return t === undefined ? null : round(t, 2);
  };
  const r = tuning.car.wheelRadius;
  const launchSpinKmh = Math.max(
    0,
    ...frames.filter((f) => f.t <= 2).map((f) => ((f.snap.wheels.rearLeft.spin + f.snap.wheels.rearRight.spin) / 2) * r * KMH - f.snap.velocity.forward * KMH),
  );
  const shifts: Shift[] = [];
  for (let i = 1; i < frames.length; i++) {
    const [a, b] = [frames[i - 1]!.snap.engine.gear, frames[i]!.snap.engine.gear];
    if (b === a) continue;
    const at = frames[i]!.t;
    const after = frames.find((f) => f.t >= at + 0.6) ?? frames.at(-1)!;
    shifts.push({ t: round(at, 2), from: a, to: b, rpmBefore: Math.round(frames[i - 1]!.snap.engine.rpm), rpmAfter: Math.round(after.snap.engine.rpm) });
  }
  const last = frames.at(-1)!.snap;
  return {
    to60: when(60),
    to100: when(100),
    endKmh: round(last.speed * KMH, 1),
    metres: round(last.position.x - dragStrip.spawn.x, 1),
    launchSpinKmh: round(launchSpinKmh, 1),
    shifts,
  };
};

const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;
