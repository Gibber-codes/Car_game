import { WebGLRenderer } from "three";
import { createControls } from "./controls";
import { createGauges } from "./gauges";
import { lockLandscapeOnFirstTouch } from "./landscape";
import { driftPad } from "./place";
import { createSim, readSim, stepSim, type Tuning } from "./sim";
import tuning from "./tuning.json";
import { createScene } from "./view/scene";

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

lockLandscapeOnFirstTouch();

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const view = createScene(driftPad, innerWidth / innerHeight, (tuning as Tuning).car);
const fit = () => {
  renderer.setSize(innerWidth, innerHeight);
  view.resize(innerWidth / innerHeight);
};
addEventListener("resize", fit);
fit();

const spawn = { x: -40, y: 0, yaw: 0 };
let sim = createSim(tuning as Tuning, driftPad, spawn);
let last = performance.now();
let first = true;

const reset = () => {
  sim = createSim(tuning as Tuning, driftPad, spawn);
  first = true;
};
const controls = createControls(
  {
    steerLeft: byTestId("steer-left"),
    steerRight: byTestId("steer-right"),
    throttle: byTestId("throttle"),
    brake: byTestId("brake"),
    handbrake: byTestId("handbrake"),
    reset: byTestId("reset"),
    shiftUp: byTestId("shift-up"),
    shiftDown: byTestId("shift-down"),
    settings: byTestId("settings"),
    sheet: byTestId("settings-sheet"),
    manualGears: byTestId("manual-gears") as HTMLInputElement,
    closeSettings: byTestId("close-settings"),
  },
  reset,
);
const gauges = createGauges(
  {
    speed: byTestId("speed"),
    revs: byTestId("rpm"),
    gear: byTestId("gear"),
    meter: byTestId("drift-meter"),
    driftAngle: byTestId("drift-angle"),
    driftScore: byTestId("drift-score"),
    driftSpeed: byTestId("drift-speed"),
  },
  (tuning as Tuning).engines[tuning.car.engine]!.redlineRpm,
);

const frame = (now: number) => {
  // A long pause (a hidden tab) is not driven through all at once.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  sim = stepSim(sim, controls.read(), dt);
  const snap = readSim(sim);
  view.update(snap, first ? 0 : dt);
  first = false;
  gauges.show(snap);
  renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// A read-only window for the phone tests and for looking in from the console.
Object.assign(window, { driftSim: { controls: () => controls.read(), snapshot: () => readSim(sim) } });
