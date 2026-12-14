import "./drives.css";
import { WebGLRenderer, type Mesh, type Object3D } from "three";
import type { Tuning } from "../parts/car/sim";
import { dragStrip, launch, type Frame, type LaunchMeasures } from "../parts/car/testDrive";
import { startCar, theCars } from "../parts/car/cars";
import { createScene } from "../view/scene";
import { allowed, changesOf, keyOf, knobGroups, knobsOf, rangeOf, read, withValue } from "./knobs";

const KMH = 3.6;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const num = (v: number) => +v.toPrecision(4);
const secs = (v: number | null) => (v === null ? "not reached" : `${v.toFixed(2)} s`);

type Run = { frames: Frame[]; measures: LaunchMeasures };

/** Frees a scene's meshes on the graphics card when a new run replaces it. */
const dispose = (root: Object3D) =>
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat()) mat?.dispose();
  });

/**
 * The Test drives page (`/drives.html`, on This hub's rail): the car does a scripted drive (the Launch,
 * `testDrive.ts`) and plays it back in 3D, beside what it measured against the saved car. The car is the one the
 * game starts in (`startCar`, the Muscle car). Its numbers can be changed beside it, which runs the drive again;
 * Save writes them where that car's are, which the game drives with: the cars file (`src/cars.json`, `carsSave`)
 * for a Garage car, `src/tuning.json` (`tuningSave`) for the Road car.
 */
export const showDrives = (root: HTMLElement) => {
  const spec = theCars.find((c) => c.id === startCar)!;
  /** The Road car's numbers are tuning.json's; every other car's are its own in the cars file. */
  const save = spec === theCars[0] ? { route: "/api/tuning", file: "tuning.json", event: "tuning:saved", car: {} } : { route: "/api/cars", file: "cars.json", event: "cars:saved", car: { car: spec.id } };
  const drawn = (t: Tuning) => [{ look: spec.look, tuning: t }];
  let base: Tuning = spec.tuning;
  let now = base;
  let baseRun: Run = launch(base);
  let run: Run = baseRun;
  /** This tab, as its Saves are signed, so another Test drives tab knows the save was not its own. */
  const me = `drives-${Math.random().toString(36).slice(2, 10)}`;
  /** The file changed from outside this page while numbers here were unsaved. */
  let stale = false;

  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">Test drives</h3>
        <p class="section-lede">The ${esc(spec.name)}, the car the game starts in, drives itself, the same way every time. Change its numbers on the right and the drive runs again, measured against the saved car. Save puts them in the game.</p>
      </div>
      <div class="drives-pick">
        <label>Drive <select data-testid="drive"><option value="launch">Launch and shifts: full Throttle from a standstill, shifting near the redline, 15 s on a straight</option></select></label>
      </div>
      <div class="drives-layout">
      <div class="drives-left">
      <div class="drives-stage">
        <div class="drives-view" data-testid="drives-view">
          <div class="drives-readout" data-testid="readout"></div>
        </div>
        <div class="drives-play">
          <button type="button" class="primary" data-testid="play">Pause</button>
          <button type="button" class="primary is-tonal" data-testid="restart">From the start</button>
          <input type="range" data-testid="scrub" min="0" step="1" value="0" aria-label="Where in the drive" />
          <select data-testid="rate" aria-label="Playback speed"><option value="0.25">¼ speed</option><option value="0.5">½ speed</option><option value="1" selected>Real speed</option></select>
          <select data-testid="cam" aria-label="Camera"><option value="chase">Chase cam</option><option value="side">From the side</option></select>
        </div>
      </div>
      <div class="drives-results">
        <div><h4>What it measured</h4><table class="drives-table" data-testid="measures"></table></div>
        <div><h4>Speed</h4><svg class="drives-chart" data-testid="chart" viewBox="0 0 400 200" preserveAspectRatio="none"></svg>
          <p class="drives-key"><span class="is-saved">— saved car</span> <span class="is-now">— this car</span></p></div>
      </div>
      </div>
      <div class="drives-right">
        <div class="drives-actions">
          <h4>The ${esc(spec.name)}'s numbers</h4>
          <button type="button" class="primary" data-testid="save" disabled>Save to the game</button>
          <button type="button" class="primary is-tonal" data-testid="put-back" disabled>Put them back</button>
          <span class="drives-status" data-testid="save-status" role="status"></span>
        </div>
        <div class="drives-knobs" data-testid="knobs"></div>
      </div>
      </div>
    </section>`;
  const $ = <E extends Element = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;

  // The 3D view: the game's own scene on the drag strip, built again for each run so its tyre marks start clean.
  const box = $("drives-view");
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  box.prepend(renderer.domElement);
  let view = createScene(dragStrip, 16 / 9, drawn(now));
  const fit = () => {
    const { width, height } = box.getBoundingClientRect();
    renderer.setSize(width, height, false);
    view.resize(width / Math.max(1, height));
  };
  new ResizeObserver(fit).observe(box);

  // Playback: the frame shown, by the drive's own time, at the chosen speed.
  let at = 0;
  let playing = true;
  let lastNow = performance.now();
  let shownIndex = -1;
  const scrub = $<HTMLInputElement>("scrub");
  const show = (i: number) => {
    const f = run.frames[i]!;
    const dt = shownIndex >= 0 && i > shownIndex ? f.t - run.frames[shownIndex]!.t : 0;
    view.update(f.snap, dt);
    if ($<HTMLSelectElement>("cam").value === "side") {
      const { x, y, z } = f.snap.drawn;
      view.camera.position.set(x - 3, z + 1.6, -(y - 11));
      view.camera.lookAt(x, z + 0.7, -y);
    }
    renderer.render(view.scene, view.camera);
    shownIndex = i;
    const s = f.snap;
    $("readout").innerHTML = `<b>${f.t.toFixed(1)} s</b><span>${Math.round(s.speed * KMH)} km/h</span><span>gear ${s.engine.gear}</span><span>${Math.round(s.engine.rpm)} rpm</span><span>clutch ${Math.round(s.engine.clutch * 100)}%</span>`;
    scrub.value = String(i);
    playhead(f.t);
  };
  const frame = (t: number) => {
    const rate = Number($<HTMLSelectElement>("rate").value);
    if (playing) at += ((t - lastNow) / 1000) * rate;
    lastNow = t;
    const end = run.frames.at(-1)!.t;
    if (at >= end) {
      at = end;
      setPlaying(false);
    }
    const i = Math.min(run.frames.length - 1, Math.max(0, Math.round(at / (run.frames[0]!.t || 1)) - 1));
    if (i !== shownIndex) show(i);
    requestAnimationFrame(frame);
  };
  const setPlaying = (on: boolean) => {
    playing = on;
    $("play").textContent = on ? "Pause" : "Play";
  };
  const restart = () => {
    dispose(view.scene);
    view = createScene(dragStrip, 16 / 9, drawn(now));
    fit();
    at = 0;
    shownIndex = -1;
    scrub.max = String(run.frames.length - 1);
    setPlaying(true);
  };
  $("play").addEventListener("click", () => {
    if (!playing && at >= run.frames.at(-1)!.t) return restart();
    setPlaying(!playing);
  });
  $("restart").addEventListener("click", restart);
  scrub.addEventListener("input", () => {
    setPlaying(false);
    at = run.frames[Number(scrub.value)]!.t;
  });
  $("cam").addEventListener("change", () => {
    shownIndex = -1;
  });

  // What it measured, the saved car beside this one, and the speed of both against time.
  const measures = () => {
    const [a, b] = [baseRun.measures, run.measures];
    const changed = now !== base;
    const row = (name: string, x: string, y: string) => `<tr><th>${name}</th><td>${x}</td>${changed ? `<td class="${x === y ? "" : "is-changed"}">${y}</td>` : ""}</tr>`;
    const shifts = (m: LaunchMeasures) => m.shifts.map((s) => `${s.from}→${s.to} at ${s.t.toFixed(1)} s: ${s.rpmBefore} → ${s.rpmAfter} rpm`).join("<br>") || "none";
    $("measures").innerHTML =
      `<tr><th></th><td><b>Saved car</b></td>${changed ? "<td><b>This car</b></td>" : ""}</tr>` +
      row("0–60 km/h", secs(a.to60), secs(b.to60)) +
      row("0–100 km/h", secs(a.to100), secs(b.to100)) +
      row("Speed at 15 s", `${a.endKmh} km/h`, `${b.endKmh} km/h`) +
      row("Distance", `${a.metres} m`, `${b.metres} m`) +
      row("Wheel spin at the launch", `${a.launchSpinKmh} km/h`, `${b.launchSpinKmh} km/h`) +
      row("Shifts", shifts(a), shifts(b));
  };
  const chart = () => {
    const top = Math.max(...[...baseRun.frames, ...run.frames].map((f) => f.snap.speed * KMH), 1);
    const end = run.frames.at(-1)!.t;
    const line = (r: Run) => r.frames.filter((_, i) => i % 6 === 0).map((f) => `${((f.t / end) * 400).toFixed(1)},${(200 - ((f.snap.speed * KMH) / top) * 190).toFixed(1)}`).join(" ");
    const grid = [50, 100, 150, 200].filter((k) => k < top).map((k) => `<line class="grid" x1="0" x2="400" y1="${200 - (k / top) * 190}" y2="${200 - (k / top) * 190}"/><text x="4" y="${196 - (k / top) * 190}">${k}</text>`).join("");
    $("chart").innerHTML = `${grid}<polyline class="is-saved" points="${line(baseRun)}"/>${now !== base ? `<polyline class="is-now" points="${line(run)}"/>` : ""}<line class="playhead" x1="0" x2="0" y1="0" y2="200"/>`;
  };
  const playhead = (t: number) => {
    const x = ((t / run.frames.at(-1)!.t) * 400).toFixed(1);
    const l = root.querySelector(".drives-chart .playhead");
    l?.setAttribute("x1", x);
    l?.setAttribute("x2", x);
  };

  // The car's numbers: a slider and a field each; any change runs the drive again.
  const knobsHtml = () =>
    knobGroups(base).map(
      (g) => `<fieldset><legend>${g.title}</legend>${g.knobs
        .map((k) => {
          const [v, s] = [read(now, k.path), read(base, k.path)];
          const { min, max, step } = rangeOf(k, s);
          return `<div class="drives-knob${v !== s ? " is-changed" : ""}" title="${esc(k.about)}">
            <label for="k-${keyOf(k)}">${k.name}</label>
            <input type="number" data-knob="${keyOf(k)}" value="${num(v)}" step="any" aria-label="${esc(k.name)}" />
            <input type="range" id="k-${keyOf(k)}" data-knob="${keyOf(k)}" min="${min}" max="${max}" step="${step}" value="${v}" />
            <small>saved ${num(s)}</small>
          </div>`;
        })
        .join("")}</fieldset>`,
    ).join("");
  // Save waits while a field holds a number it refused: what it would save is not what the page shows.
  const buttons = () => {
    $<HTMLButtonElement>("save").disabled = now === base || !!root.querySelector(".drives-knob.is-invalid");
    $<HTMLButtonElement>("put-back").disabled = now === base;
  };
  const drawKnobs = () => {
    $("knobs").innerHTML = knobsHtml();
    buttons();
  };
  let pending = 0;
  const rerun = () => {
    clearTimeout(pending);
    pending = window.setTimeout(() => {
      run = launch(now);
      measures();
      chart();
      restart();
    }, 120);
  };
  $("knobs").addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const k = knobsOf(base).find((x) => keyOf(x) === el.dataset.knob);
    const v = Number(el.value);
    if (!k) return;
    // A number past the knob's limits is refused: the car is left as it was, and the field says why.
    const ok = !!el.value.trim() && allowed(k, v);
    el.setCustomValidity(ok ? "" : `From ${k.limits[0]} to ${k.limits[1]}`);
    el.closest(".drives-knob")!.classList.toggle("is-invalid", !ok);
    $("save-status").textContent = ok ? "" : `${k.name}: from ${k.limits[0]} to ${k.limits[1]}.`;
    if (!ok) return buttons();
    now = withValue(now, k.path, v);
    // Back to every saved number, it is the saved car again.
    if (!changesOf(base, now).length) now = base;
    // The other control of the pair follows; the one being moved keeps its place.
    for (const other of root.querySelectorAll<HTMLInputElement>(`[data-knob="${el.dataset.knob}"]`)) if (other !== el) {
      other.value = String(other.type === "number" ? num(v) : v);
      other.setCustomValidity("");
    }
    el.closest(".drives-knob")!.classList.toggle("is-changed", v !== read(base, k.path));
    buttons();
    rerun();
  });
  $("put-back").addEventListener("click", () => {
    clearTimeout(pending);
    now = base;
    run = baseRun;
    drawKnobs();
    measures();
    chart();
    restart();
  });
  $("save").addEventListener("click", async () => {
    $("save-status").textContent = "Saving…";
    // What is sent: a number changed while the answer is waited for is not in it, and stays unsaved.
    const sent = now;
    try {
      // Only the knobs changed: the server puts them into the file as it is now, keeping any other change.
      const res = await fetch(save.route, { method: "PUT", headers: { "Content-Type": "application/json", "x-drives-page": me }, body: JSON.stringify({ ...save.car, changes: changesOf(base, sent) }) });
      const out = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return void ($("save-status").textContent = `Not saved: ${out.error ?? res.status}`);
      // The drive of these numbers, not the last one shown, which a change still waiting to run may not be.
      clearTimeout(pending);
      // The file had changes from outside this page, which the Save kept: load it whole, so the saved car is the file's.
      // Not over a number changed since: it would be lost, so the next Save loads it.
      const more = changesOf(sent, now).length > 0;
      if (stale && !more) return location.reload();
      base = sent;
      baseRun = run = launch(sent);
      if (more) run = launch(now);
      else now = base;
      drawKnobs();
      measures();
      chart();
      $("save-status").textContent = more ? "Saved, but not what you changed since: Save again to keep it." : "Saved: the game drives with these numbers now.";
    } catch {
      $("save-status").textContent = "Not saved: no dev server.";
    }
  });

  // The file saved by someone else (a hand edit, a pull, another Test drives tab): load it, unless numbers
  // here are unsaved; then the Save keeps those changes and loads the file after.
  import.meta.hot?.on(save.event, ({ by }: { by: string }) => {
    if (by === me) return;
    if (now === base) return location.reload();
    stale = true;
    $("save-status").textContent = `${save.file} changed outside this page: Save keeps those changes and then loads them; until then the drive here uses the numbers it opened with.`;
  });

  drawKnobs();
  measures();
  chart();
  restart();
  fit();
  requestAnimationFrame(frame);
  // For the tests and the console: what was run and what it measured.
  Object.assign(window, { drives: { car: spec.id, measures: () => run.measures, tuning: () => now } });
};
