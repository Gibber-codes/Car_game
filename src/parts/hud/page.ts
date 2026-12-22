import type { Tuning } from "../car/sim";
import tuning from "../../tuning.json";
import { loadIcons } from "../../design/styles";
import { createChaseView } from "./chaseView";
import { createControls } from "./controls";
import { createPause } from "./pause";
import { hudEditor } from "./editor";
import { createGauges } from "./gauges";
import { createPedals, pedalsOf } from "./pedals";
import { mountHud, savedLayout } from "./hud";
import { showHudLayout } from "./layoutPage";

const PANEL = `
  <div class="hud-bench" data-testid="hud-bench">
    <pre data-testid="sends">nothing pressed</pre>
    <label>Speed <output data-testid="fake-speed-out">0 km/h</output>
      <input type="range" data-testid="fake-speed" min="0" max="200" value="0" /></label>
    <label>Revs <output data-testid="fake-rpm-out">900 rpm</output>
      <input type="range" data-testid="fake-rpm" min="0" value="900" step="50" /></label>
    <label>Gear <output data-testid="fake-gear-out">1</output>
      <input type="range" data-testid="fake-gear" min="-1" max="6" value="1" /></label>
    <label class="row"><input type="checkbox" data-testid="fake-drift" /> A Drift is on</label>
    <label>Drift angle <output data-testid="fake-angle-out">30°</output>
      <input type="range" data-testid="fake-angle" min="0" max="90" value="30" /></label>
    <label>Drift score <output data-testid="fake-score-out">0</output>
      <input type="range" data-testid="fake-score" min="0" max="20000" step="100" value="0" /></label>
    <button type="button" class="ghost" data-testid="open-layout">The new layout (A) →</button>
  </div>`;

/**
 * The HUD page: the editor filling the window (editor.ts), with the HUD on a phone-shaped screen whose
 * buttons are moved and sized there on the dev server, and pressed anywhere. Under Try it, sliders fake
 * what the car would show, and the readout says what each button sends: the Throttle 1 or nothing, the
 * Brake by its band, the Clutch kick alone, and the Handbrake with the light Throttle that keeps the
 * engine revving (thumb.ts's `HAND_REVS`).
 */
export const showHud = (root: HTMLElement) => {
  const editor = hudEditor(root, savedLayout(), import.meta.env.DEV);
  void loadIcons().then(editor.useIcons);
  const hud = mountHud(editor.stage);
  editor.tryIt.insertAdjacentHTML("beforeend", PANEL);

  // The new layout (decision 0007), in a sheet over the bench: what the HUD is to become.
  root.insertAdjacentHTML("beforeend", `<div class="la-sheet" data-testid="layout-sheet" hidden><button type="button" class="primary is-tonal la-close" data-testid="close-layout">Back to the HUD</button><div></div></div>`);
  const sheet = root.querySelector<HTMLElement>('[data-testid="layout-sheet"]')!;
  showHudLayout(sheet.querySelector("div")!);
  root.querySelector('[data-testid="open-layout"]')!.addEventListener("click", () => (sheet.hidden = false));
  root.querySelector('[data-testid="close-layout"]')!.addEventListener("click", () => (sheet.hidden = true));
  const $ = <E extends HTMLElement = HTMLInputElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;

  const redline = (tuning as Tuning).engines[tuning.car.engine]!.redlineRpm;
  // The range's max is set before its value, or the browser clamps 900 to the default max of 100.
  $("fake-rpm").max = String(redline + 500);
  $("fake-rpm").value = "900";
  const gauges = createGauges(hud.gauges, redline);
  const controls = createControls(hud.buttons, () => {});
  // The pause menu opens here too, to see it; Esc stays the editor's.
  createPause(hud.pause, { reset: () => {}, keys: false });
  // Its Chase cam buttons pick and keep the view, with no camera here to move; no Z, which is the editor's undo with Ctrl.
  createChaseView(hud.chaseView, { changed: () => {}, driving: () => false });
  editor.use(hud);

  const gearName = (g: number) => (g < 0 ? "R" : g === 0 ? "N" : String(g));
  const show = () => {
    const kmh = Number($("fake-speed").value);
    const rpm = Number($("fake-rpm").value);
    const gear = Number($("fake-gear").value);
    const angle = Number($("fake-angle").value);
    const score = Number($("fake-score").value);
    $<HTMLElement>("fake-speed-out").textContent = `${kmh} km/h`;
    $<HTMLElement>("fake-rpm-out").textContent = `${rpm} rpm`;
    $<HTMLElement>("fake-gear-out").textContent = gearName(gear);
    $<HTMLElement>("fake-angle-out").textContent = `${angle}°`;
    $<HTMLElement>("fake-score-out").textContent = String(score);
    gauges.show({
      speed: kmh / 3.6,
      engine: { rpm, gear, clutch: 1, lineLock: false },
      meter: { active: $("fake-drift").checked, angle: (angle * Math.PI) / 180, speed: kmh / 3.6, score },
    });
  };
  for (const input of root.querySelectorAll<HTMLInputElement>(".hud-bench input")) input.addEventListener("input", show);
  show();

  // What the buttons send, as the car's Driver would get it.
  const sends = $<HTMLElement>("sends");
  const pedals = createPedals(hud.pedals);
  const tick = () => {
    const c = controls.read();
    // Here the pedals follow the buttons straight, with no Driver to ease them: a Clutch kick is the clutch out,
    // with no Gas (in the game the Driver revs it), and the Handbrake shows its light Throttle on the Gas.
    pedals.show(pedalsOf({ throttle: c.throttle, brake: c.brake, handbrake: c.handbrake, clutch: c.clutchKick ? 0 : 1 }));
    const on = Object.entries(c).filter(([k, v]) => k !== "manualGears" && v !== 0 && v !== false);
    sends.textContent = on.length ? on.map(([k, v]) => `${k} ${v === true ? "on" : v}`).join("\n") : "nothing pressed";
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
