import { WebGLRenderer } from "three";
import { createChaseView } from "./parts/hud/chaseView";
import { createControls } from "./parts/hud/controls";
import { createGauges } from "./parts/hud/gauges";
import { playsOnKeys } from "./parts/hud/device";
import { createFoot } from "./parts/hud/foot";
import { createHop } from "./parts/hud/hop";
import { mountHud } from "./parts/hud/hud";
import { createPedals, pedalsOf } from "./parts/hud/pedals";
import { createPause } from "./parts/hud/pause";
import { lockLandscapeOnFirstTouch } from "./landscape";
import { stopZoom } from "./noZoom";
import { setUpInstall, stayAwake } from "./install";
import { startCar, theCars } from "./parts/car/cars";
import type { Tuning } from "./parts/car/sim";
import { theTrack } from "./parts/map/drawn";
import { createRecorder, recordingText } from "./recording";
import { createSound, type Store } from "./sound";
import { browserMic, createVoice } from "./voice";
import { createScene } from "./view/scene";
import { createWorld, hop, hopOf, readWorld, resetWorld, startingIn, stepWorld } from "./world";

// On the dev server, a road saved on the Map page (mapRoads.ts), a Screen layout saved on the HUD page
// (hudLayout.ts), or a car's numbers saved on the Test drives page (tuningSave.ts: the Road car's tuning.json, or
// the cars file, cars.json, for the rest), loads the game again with it.
import.meta.hot?.on("map:roads", () => location.reload());
import.meta.hot?.on("hud:layout", () => location.reload());
import.meta.hot?.on("tuning:saved", () => location.reload());
import.meta.hot?.on("cars:saved", () => location.reload());

stopZoom();
lockLandscapeOnFirstTouch();
const hud = mountHud(document.body);
setUpInstall(hud.install, hud.installAsk);
stayAwake();

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

// The world: every car, each with a sim of its own, and the Player, who starts in the first at the spawn
// and may get out, walk to the Garage and get into another (world.ts).
// The address may name the car to start in (`/?car=coupe`); none named, the one cars.json starts in, the Muscle car.
let world = createWorld(theTrack, startingIn(startingIn(theCars, startCar), new URLSearchParams(location.search).get("car")));
/** The car the Player is in, or on foot the one they left: the one the Gauges, the Sound and a Recording are of. */
const mine = () => {
  const seen = readWorld(world);
  return seen.cars[seen.last]!;
};
const redlineOf = (tuning: Tuning) => tuning.engines[tuning.car.engine]!.redlineRpm;

const view = createScene(theTrack, innerWidth / innerHeight, world.cars);
const fit = () => {
  renderer.setSize(innerWidth, innerHeight);
  view.resize(innerWidth / innerHeight);
};
addEventListener("resize", fit);
fit();

let last = performance.now();
let first = true;

const recorder = createRecorder(mine().spec.tuning);
// Reset car: the car the Player is in, or left, back at the spawn as new with them in it, and every other car in its bay.
const reset = () => {
  world = resetWorld(world);
  first = true;
  recorder.reset();
};

// Record: a drive sent to the dev server, which keeps it in recordings/ for Claude to read (DSM-6).
const recordBtn = hud.record;
const showRecord = (text: string, on = false) => {
  recordBtn.textContent = text;
  recordBtn.classList.toggle("on", on);
};
// The Voice (DSM-47): the microphone heard from Record to Stop, kept beside the Recording. Only on the dev
// server, the one place a Recording is kept, so the live game never asks for the microphone.
const voice = createVoice(import.meta.env.DEV ? browserMic : null);
const showRecording = () => showRecord(`● Stop${voice.listening() ? " · mic on" : voice.why() ? " · no mic" : ""}`, true);
const sendRecording = async () => {
  const rec = recorder.stop();
  const noVoice = voice.why();
  const heard = voice.stop();
  if (!rec) return showRecord("Record");
  showRecord("Saving…");
  try {
    const said = await heard;
    // A microphone that heard nothing leaves no file, so the Recording names none.
    if (!said) delete rec.voice;
    const res = await fetch("/api/recordings", { method: "POST", headers: { "Content-Type": "application/json" }, body: recordingText(rec) });
    const out = (await res.json().catch(() => ({}))) as { saved?: string; error?: string };
    if (!res.ok) showRecord(`Not saved: ${out.error ?? res.status}`);
    else if (!said) showRecord(noVoice ? `Saved, no voice: ${noVoice}` : "Saved");
    else {
      const sent = await fetch(`/api/recordings/voice?for=${encodeURIComponent(out.saved ?? "")}`, { method: "POST", headers: { "Content-Type": said.type || "audio/webm" }, body: said });
      const back = (await sent.json().catch(() => ({}))) as { error?: string };
      showRecord(sent.ok ? "Saved with voice" : `Saved, voice not saved: ${back.error ?? sent.status}`);
    }
  } catch {
    showRecord("Not saved: no dev server");
  }
  setTimeout(() => recorder.recording() || showRecord("Record"), 4000);
};
const toggleRecord = () => {
  if (recorder.recording()) return void sendRecording();
  // A Recording is one car's: the one being driven now, or on foot the one just left.
  recorder.start(mine().spec.tuning);
  showRecording();
  // The drive records at once; the Voice joins it when the Player allows the microphone, if they do.
  void voice.start(() => recorder.voiceBegan()).then(() => recorder.recording() && showRecording());
};
addEventListener("keydown", (e) => e.key.toLowerCase() === "v" && !e.repeat && toggleRecord());
const controls = createControls(hud.buttons, reset);
// The Chase cam's view, picked in Settings or cycled with Z.
createChaseView(hud.chaseView, { changed: view.setView, driving: () => world.person === null });
// The Gauges and the Sound are made with the first car's redline, and told each frame the redline of the car driven.
const gauges = createGauges(hud.gauges, redlineOf(mine().spec.tuning));
const pedals = createPedals(hud.pedals);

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
  redlineOf(mine().spec.tuning),
);
const soundBox = hud.sound;
soundBox.checked = sound.enabled();
soundBox.addEventListener("change", () => {
  sound.setEnabled(soundBox.checked);
  sound.unlock();
});
// Every kind of tap, captured, so a button that keeps its touch still counts: an iPhone lets sound start only
// from a lift (pointerup, touchend, click) or a key, never from a touch-down.
for (const tap of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(tap, () => sound.unlock(), { capture: true });
// The pause menu freezes the game: nothing is driven, recorded or heard until Resume.
const pause = createPause(hud.pause, {
  reset,
  record: toggleRecord,
  changed: (paused) => {
    sound.pause(paused || document.hidden);
    voice.pause(paused || document.hidden);
  },
});
document.addEventListener("visibilitychange", () => {
  sound.pause(document.hidden || pause.paused());
  voice.pause(document.hidden || pause.paused());
});

// The hop button, or F: out of the car when it is stopped, and on foot into the car beside the Player. Not while paused.
// On foot, first person: the joystick and the look pad (foot.ts).
// On a computer the keys and the mouse play it (device.ts): the Pads hidden, a click on foot locks the mouse to look with.
const onKeys = () => playsOnKeys((q) => matchMedia(q).matches);
hud.keys(onKeys());
for (const q of ["(any-pointer: fine)", "(any-pointer: coarse)"]) matchMedia(q).addEventListener?.("change", () => hud.keys(onKeys()));
const feet = createFoot(hud.foot, onKeys);
let wasOnFoot = false;

const hopButton = createHop(hud.hop, () => {
  if (!pause.paused()) world = hop(world);
});

const frame = (now: number) => {
  // A long pause (a hidden tab) is not driven through all at once.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (pause.paused()) {
    renderer.render(view.scene, view.camera);
    return requestAnimationFrame(frame);
  }
  const pressed = controls.read();
  // In a car the controls drive it; on foot the joystick walks the Player and the look pad turns their eyes,
  // the keys too (world.ts). Read every frame, so a drag in a car is not turned by on getting out.
  const asked = feet.read();
  world = stepWorld(world, pressed, dt, world.person ? asked : undefined);
  const seen = readWorld(world);
  // The car driven, or on foot the one left standing: what the Gauges, the Sound and a Recording follow.
  const { spec, snapshot: snap } = seen.cars[seen.last]!;
  const onFoot = seen.driving === null;
  // Past the longest drive it stops and saves by itself; and when the Player gets into a different car, since a Recording is one car's.
  if (recorder.recording() && !recorder.add(dt, pressed, snap, spec.tuning, onFoot)) void sendRecording();
  view.show(seen, first ? 0 : dt);
  first = false;
  const redlineRpm = redlineOf(spec.tuning);
  if (!onFoot && wasOnFoot) feet.reset();
  wasOnFoot = onFoot;
  hud.onFoot(onFoot);
  gauges.show(snap, redlineRpm);
  pedals.show(pedalsOf(snap.driven));
  hopButton.show(hopOf(world));
  sound.update(snap, { redlineRpm, onFoot });
  renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

/** The world as the phone tests read it: where each car is, which is driven (its id, null on foot), the Player on foot, and what the hop button would do. */
const worldSeen = () => {
  const seen = readWorld(world);
  const ask = hopOf(world);
  return {
    cars: seen.cars.map(({ spec, snapshot }) => ({ id: spec.id, name: spec.name, x: snapshot.position.x, y: snapshot.position.y, yaw: snapshot.yaw, speed: snapshot.speed })),
    driving: seen.driving === null ? null : seen.cars[seen.driving]!.spec.id,
    last: seen.cars[seen.last]!.spec.id,
    person: seen.person,
    hop: { can: ask.can, car: ask.car?.id ?? null, why: ask.why ?? null },
  };
};

// A window for the phone tests and the console: read-only, but for thump(m/s), to hear a wall hit on demand.
// `snapshot` is the car driven, or on foot the one last driven; `camera` is where the camera is, in the world's frame (z up).
const cameraSeen = () => ({ x: view.camera.position.x, y: -view.camera.position.z, z: view.camera.position.y });
Object.assign(window, { driftSim: { camera: cameraSeen, controls: () => controls.peek(), snapshot: () => mine().snapshot, world: worldSeen, effects: view.effects.seen, thump: sound.thump } });
