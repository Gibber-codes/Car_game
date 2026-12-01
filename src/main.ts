import { WebGLRenderer } from "three";
import { createControls } from "./controls";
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

const view = createScene(driftPad, innerWidth / innerHeight);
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
  },
  reset,
);
const speedo = byTestId("speed");

const frame = (now: number) => {
  // A long pause (a hidden tab) is not driven through all at once.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  sim = stepSim(sim, controls.read(), dt);
  const snap = readSim(sim);
  view.update(snap, first ? 0 : dt);
  first = false;
  speedo.textContent = `${Math.round(snap.speed * 3.6)} km/h`;
  renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// A read-only window for the phone tests and for looking in from the console.
Object.assign(window, { driftSim: { controls: () => controls.read(), snapshot: () => readSim(sim) } });
