import { WebGLRenderer } from "three";
import { createControls } from "./parts/hud/controls";
import { createGauges } from "./parts/hud/gauges";
import { lockLandscapeOnFirstTouch } from "./landscape";
import { figureEight } from "./parts/map/place";
import { createSim, readSim, stepSim, type Tuning } from "./parts/car/sim";
import tuning from "./tuning.json";
import { createSound, type Store } from "./sound";
import { createScene } from "./view/scene";

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

lockLandscapeOnFirstTouch();

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const view = createScene(figureEight, innerWidth / innerHeight, (tuning as Tuning).car);
const fit = () => {
  renderer.setSize(innerWidth, innerHeight);
  view.resize(innerWidth / innerHeight);
};
addEventListener("resize", fit);
fit();

const spawn = figureEight.spawn;
let sim = createSim(tuning as Tuning, figureEight, spawn);
let last = performance.now();
let first = true;

const reset = () => {
  sim = createSim(tuning as Tuning, figureEight, spawn);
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

// Sound: off until the Player turns it on in Settings, and kept on this phone. A phone blocking saved settings gets none kept.
const store: Store = (() => {
  try {
    return localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
})();
const sound = createSound(
  store,
  () => {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Ctx ? new Ctx() : null;
  },
  (tuning as Tuning).engines[tuning.car.engine]!.redlineRpm,
);
const soundBox = byTestId("sound") as HTMLInputElement;
soundBox.checked = sound.enabled();
soundBox.addEventListener("change", () => {
  sound.setEnabled(soundBox.checked);
  sound.unlock();
});
// Every kind of tap, captured, so a button that keeps its touch still counts: an iPhone lets sound start only
// from a lift (pointerup, touchend, click) or a key, never from a touch-down.
for (const tap of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(tap, () => sound.unlock(), { capture: true });
document.addEventListener("visibilitychange", () => sound.pause(document.hidden));

const frame = (now: number) => {
  // A long pause (a hidden tab) is not driven through all at once.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  sim = stepSim(sim, controls.read(), dt);
  const snap = readSim(sim);
  view.update(snap, first ? 0 : dt);
  first = false;
  gauges.show(snap);
  sound.update(snap);
  renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// A window for the phone tests and the console: read-only, but for thump(m/s), to hear a wall hit on demand.
Object.assign(window, { driftSim: { controls: () => controls.read(), snapshot: () => readSim(sim), thump: sound.thump } });
