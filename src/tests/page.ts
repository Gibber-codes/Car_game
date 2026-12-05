import "./tests.css";
import type { Kind, Run, TestResult } from "../../testRunner";

/** What each test file covers, in plain words; the car's first. A file not named here shows its own name. */
const ABOUT: Record<Kind, Record<string, string>> = {
  unit: {
    "sim.test.ts": "The car: engine, gears, grip, drifting, the Driver",
    "tyre.test.ts": "The car: the tyre's grip curve",
    "tilt.test.ts": "The car on tilted road",
    "effects.test.ts": "Tyre smoke and tyre marks",
    "view.test.ts": "The 3D view and the Chase cam",
    "place.test.ts": "The map under the car",
    "stadium.test.ts": "The Stadium and its 8",
    "roads.test.ts": "The roads you draw on the Map page",
    "screenLayout.test.ts": "HUD: where each button sits",
    "thumb.test.ts": "HUD: thumbs on the buttons",
    "hud.test.ts": "HUD: the new layout (A)",
    "pedals.test.ts": "HUD: the pedals",
    "sound.test.ts": "The Sound",
    "voice.test.ts": "The Voice",
    "recording.test.ts": "Recordings",
    "install.test.ts": "Installing on the home screen",
    "noZoom.test.ts": "No zooming on a phone",
    "design.test.ts": "The Style guide",
    "testRunner.test.ts": "This Tests page",
  },
  phone: {
    "phone.spec.ts": "The game on a phone: buttons, driving, Settings",
    "keys.spec.ts": "The keys",
    "effects.spec.ts": "Smoke and tyre marks in the game",
    "parts.spec.ts": "The part pages (Map, Car, HUD)",
    "design.spec.ts": "The Style guide",
  },
};

const order = (kind: Kind, files: string[]) => {
  const named = Object.keys(ABOUT[kind]);
  return [...files].sort((a, b) => (named.includes(a) ? named.indexOf(a) : 99) - (named.includes(b) ? named.indexOf(b) : 99) || a.localeCompare(b));
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const secs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
const MARK = { passed: "✓", failed: "✗", skipped: "–" } as const;

interface State {
  files: Record<Kind, string[]>;
  running: boolean;
  run?: Run;
}

/**
 * The Tests page (`/tests.html`, on This hub's rail): run the unit tests or the phone tests, all or one
 * file, and read how each test went, its failure in full. The dev server runs them (`testRunner.ts`).
 */
export const showTests = (root: HTMLElement) => {
  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">Tests</h3>
        <p class="section-lede">Run them here and read each one. The unit tests take a few seconds; the phone tests build the game and press its buttons, about four minutes.</p>
      </div>
      <div class="tests-bar">
        <button type="button" class="primary" data-run="unit" data-testid="run-unit">Run the unit tests</button>
        <button type="button" class="primary is-tonal" data-run="phone" data-testid="run-phone">Run the phone tests</button>
        <label><input type="checkbox" data-testid="only-failed" /> Only the failures</label>
        <span class="tests-status" data-testid="tests-status" role="status"></span>
      </div>
      <div data-testid="tests-files"></div>
    </section>`;
  const $ = <E extends Element = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;
  let state: State | undefined;
  let open = new Set<string>();
  let polling = false;

  const fileRow = (kind: Kind, file: string, results: TestResult[]) => {
    const mine = results.filter((r) => r.file === file);
    const failed = mine.filter((r) => r.status === "failed").length;
    const passed = mine.filter((r) => r.status === "passed").length;
    const onlyFailed = $<HTMLInputElement>("only-failed").checked;
    const shown = onlyFailed ? mine.filter((r) => r.status === "failed") : mine;
    if (onlyFailed && !failed) return "";
    const key = `${kind}/${file}`;
    const count = mine.length ? `<span class="tests-count${failed ? " is-bad" : ""}">${failed ? `${failed} failed, ` : ""}${passed} passed</span>` : "";
    let group = "";
    const rows = shown
      .map((r) => {
        const g = r.groups.join(" › ");
        const head = g && g !== group ? `<li class="tests-group">${esc(g)}</li>` : "";
        group = g;
        const why = r.failure ? `<pre class="tests-failure">${esc(r.failure)}</pre>` : "";
        return `${head}<li class="tests-test is-${r.status}"><span class="tests-mark">${MARK[r.status]}</span><span class="tests-name">${esc(r.name)}</span><span class="tests-ms">${secs(r.ms)}</span>${why}</li>`;
      })
      .join("");
    return `<details class="tests-file" data-key="${esc(key)}" ${open.has(key) || failed ? "open" : ""}>
      <summary><span class="tests-about">${esc(ABOUT[kind][file] ?? file)}</span><code>${esc(file)}</code>${count}
        <button type="button" class="primary is-tonal tests-one" data-run="${kind}" data-file="${esc(file)}" ${state?.running ? "disabled" : ""}>Run</button></summary>
      ${rows ? `<ul>${rows}</ul>` : `<p class="tests-none">Not run yet.</p>`}
    </details>`;
  };

  const draw = () => {
    if (!state) return;
    const { run, running } = state;
    for (const b of root.querySelectorAll<HTMLButtonElement>("[data-run]")) b.disabled = running;
    const results = run?.results ?? [];
    const failed = results.filter((r) => r.status === "failed").length;
    const what = run ? (run.kind === "unit" ? "unit tests" : "phone tests") : "";
    $("tests-status").textContent = running
      ? `Running the ${what}${run!.files.length ? ` (${run!.files.join(", ")})` : ""}…`
      : run?.error
        ? `The ${what} did not run: see below.`
        : run
          ? `${what[0]!.toUpperCase()}${what.slice(1)}: ${failed ? `${failed} failed, ` : ""}${results.length - failed} passed, in ${secs((run.endedAt ?? run.startedAt) - run.startedAt)}.`
          : "Nothing run yet since the dev server started.";
    $("tests-status").classList.toggle("is-bad", !running && (failed > 0 || !!run?.error));
    const section = (kind: Kind, title: string) => {
      const mine = run?.kind === kind ? results : [];
      return `<h4 class="tests-kind">${title}</h4>${order(kind, state!.files[kind]).map((f) => fileRow(kind, f, mine)).join("")}`;
    };
    const error = !running && run?.error ? `<pre class="tests-failure">${esc(run.error)}</pre>` : "";
    $("tests-files").innerHTML = error + section("unit", "Unit tests") + section("phone", "Phone tests");
  };

  const load = async () => {
    const res = await fetch("/api/tests");
    if (!res.ok) {
      $("tests-status").textContent = `The dev server would not answer: ${(await res.json().catch(() => ({}))).error ?? res.status}.`;
      return;
    }
    state = await res.json();
    draw();
    if (state!.running && !polling) {
      polling = true;
      setTimeout(() => {
        polling = false;
        void load();
      }, 1000);
    }
  };

  root.addEventListener("toggle", (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d.dataset.key) d.open ? open.add(d.dataset.key) : open.delete(d.dataset.key);
  }, true);
  root.addEventListener("click", async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("[data-run]");
    if (!b) return;
    e.preventDefault();
    const files = b.dataset.file ? [b.dataset.file] : undefined;
    if (files) open.add(`${b.dataset.run}/${files[0]}`);
    const res = await fetch("/api/tests/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: b.dataset.run, files }) });
    if (!res.ok) $("tests-status").textContent = `Not started: ${(await res.json().catch(() => ({}))).error ?? res.status}.`;
    await load();
  });
  $("only-failed").addEventListener("change", draw);
  void load();
};
