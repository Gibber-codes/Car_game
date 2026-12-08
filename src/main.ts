import { WebGLRenderer } from "three";
import { createControls } from "./parts/hud/controls";
import { createGauges } from "./parts/hud/gauges";
import { mountHud } from "./parts/hud/hud";
import { createPedals, pedalsOf } from "./parts/hud/pedals";
import { createPause } from "./parts/hud/pause";
import { lockLandscapeOnFirstTouch } from "./landscape";
import { stopZoom } from "./noZoom";
import { setUpInstall, stayAwake } from "./install";
import { theTrack } from "./parts/map/drawn";
import { createSim, readSim, stepSim, type Tuning } from "./parts/car/sim";
import tuning from "./tuning.json";
import { createRecorder, recordingText } from "./recording";
import { createSound, type Store } from "./sound";
import { browserMic, createVoice } from "./voice";
import { createScene } from "./view/scene";

// On the dev server, a road saved on the Map page (mapRoads.ts), a Screen layout saved on the HUD page
// (hudLayout.ts), or the car's numbers saved on the Test drives page (tuningSave.ts), loads the game again with it.
import.meta.hot?.on("map:roads", () => location.reload());
import.meta.hot?.on("hud:layout", () => location.reload());
import.meta.hot?.on("tuning:saved", () => location.reload());

stopZoom();
lockLandscapeOnFirstTouch();
const hud = mountHud(document.body);
setUpInstall(hud.install, hud.installAsk);
stayAwake();

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const view = createScene(theTrack, innerWidth / innerHeight, (tuning as Tuning).car);
const fit = () => {
  renderer.setSize(innerWidth, innerHeight);
  view.resize(innerWidth / innerHeight);
};
addEventListener("resize", fit);
fit();

const spawn = theTrack.spawn;
let sim = createSim(tuning as Tuning, theTrack, spawn);
let last = performance.now();
let first = true;

const recorder = createRecorder(tuning as Tuning);
const reset = () => {
  sim = createSim(tuning as Tuning, theTrack, spawn);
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
  recorder.start();
  showRecording();
  // The drive records at once; the Voice joins it when the Player allows the microphone, if they do.
  void voice.start(() => recorder.voiceBegan()).then(() => recorder.recording() && showRecording());
};
addEventListener("keydown", (e) => e.key.toLowerCase() === "v" && !e.repeat && toggleRecord());
const controls = createControls(hud.buttons, reset);
const gauges = createGauges(hud.gauges, (tuning as Tuning).engines[tuning.car.engine]!.redlineRpm);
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
  (tuning as Tuning).engines[tuning.car.engine]!.redlineRpm,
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

const frame = (now: number) => {
  // A long pause (a hidden tab) is not driven through all at once.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (pause.paused()) {
    renderer.render(view.scene, view.camera);
    return requestAnimationFrame(frame);
  }
  const pressed = controls.read();
  sim = stepSim(sim, pressed, dt);
  const snap = readSim(sim);
  // Past the longest drive it stops and saves by itself.
  if (recorder.recording() && !recorder.add(dt, pressed, snap)) void sendRecording();
  view.update(snap, first ? 0 : dt);
  first = false;
  gauges.show(snap);
  pedals.show(pedalsOf(snap.driven));
  sound.update(snap);
  renderer.render(view.scene, view.camera);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// A window for the phone tests and the console: read-only, but for thump(m/s), to hear a wall hit on demand.
Object.assign(window, { driftSim: { controls: () => controls.peek(), snapshot: () => readSim(sim), effects: view.effects.seen, thump: sound.thump } });
