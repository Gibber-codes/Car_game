import type { Tuning } from "../car/sim";
import tuning from "../../tuning.json";
import { createControls } from "./controls";
import { createGauges } from "./gauges";
import { mountHud } from "./hud";
import { showHudLayout } from "./layoutPage";

const PANEL = `
  <div class="hud-bench" data-testid="hud-bench">
    <button type="button" data-testid="open-layout">The new layout (A) →</button>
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
  </div>`;

/** The HUD alone, over a plain screen: sliders fake what the car would show, and the readout says what each button sends. */
export const showHud = (root: HTMLElement) => {
  const hud = mountHud(root);
  root.insertAdjacentHTML("beforeend", PANEL);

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
  const tick = () => {
    const c = controls.read();
    const on = Object.entries(c).filter(([k, v]) => k !== "manualGears" && v !== 0 && v !== false);
    sends.textContent = on.length ? on.map(([k, v]) => `${k} ${v === true ? "on" : v}`).join("\n") : "nothing pressed";
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
