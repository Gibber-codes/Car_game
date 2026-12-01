import "./layout.css";
import { hudBoxes, SCREEN, type ButtonSize, type HudBox } from "./layout";

const SECTION = `
  <section class="section" data-testid="hud-layout">
    <div class="section-head">
      <h3 class="section-title">The screen</h3>
      <p class="section-lede">The new HUD, layout A of decision 0007, on a phone on its side (844 × 390 points). Drawn from <code>src/parts/hud/layout.ts</code>: change a part's place there.</p>
    </div>
    <div class="la-choices">
      <span class="segmented" role="radiogroup" aria-label="Button size">
        <label class="segmented-option"><input type="radio" name="la-size" value="S" />S</label>
        <label class="segmented-option"><input type="radio" name="la-size" value="M" checked />M</label>
        <label class="segmented-option"><input type="radio" name="la-size" value="L" />L</label>
      </span>
      <span class="segmented" role="radiogroup" aria-label="Speed in">
        <label class="segmented-option"><input type="radio" name="la-units" value="mph" checked />mph</label>
        <label class="segmented-option"><input type="radio" name="la-units" value="km/h" />km/h</label>
      </span>
      <label class="la-choice"><span class="switch"><input type="checkbox" data-testid="la-mirror" /><span class="slider"></span></span>Mirror</label>
      <label class="la-choice"><span class="switch"><input type="checkbox" data-testid="la-manual-gears" /><span class="slider"></span></span>Manual gears</label>
      <label class="la-choice"><span class="switch"><input type="checkbox" data-testid="la-drifting" checked /><span class="slider"></span></span>During a Drift</label>
    </div>
    <div class="la-phone" data-testid="la-phone"><div class="la-car"></div><div class="la-hud" data-testid="la-hud"></div></div>
    <dl class="facts" data-testid="la-facts"></dl>
  </section>`;

const pct = (v: number, of: number) => `${+((100 * v) / of).toFixed(3)}%`;

const inner = (b: HudBox, units: string) => {
  const speed = units === "mph" ? "45" : "72";
  if (b.id === "gauges")
    return `<div class="la-gauges"><div class="la-gear">3</div><div><div class="la-revs"><i></i></div><div class="la-spd">${speed} <small>${units}</small></div></div></div>`;
  if (b.id === "driftMeter")
    return `<div class="la-meter"><span><small>Angle</small> 38°</span><span class="la-score">12 480</span><span><small>Speed</small> ${speed}</span></div>`;
  return `<div>${b.label}${b.hint ? `<small>${b.hint}</small>` : ""}</div>`;
};

/** The new layout's section: layout A drawn from layout.ts, with the Settings that move it (Button size, Mirror, Manual gears, units). */
export const showHudLayout = (root: HTMLElement) => {
  root.innerHTML = SECTION;
  const $ = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;
  const picked = (name: string) => root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
  const on = (id: string) => $<HTMLInputElement>(id).checked;
  const draw = () => {
    const units = picked("la-units");
    const boxes = hudBoxes({ size: picked("la-size") as ButtonSize, mirror: on("la-mirror"), manualGears: on("la-manual-gears"), drifting: on("la-drifting") });
    $("la-hud").innerHTML = boxes
      .map(
        (b) =>
          `<div class="la-part ${b.tone}" data-hud="${b.id}" title="${b.name}" style="left:${pct(b.x, SCREEN.width)};top:${pct(b.y, SCREEN.height)};width:${pct(b.w, SCREEN.width)};height:${pct(b.h, SCREEN.height)}">${inner(b, units)}</div>`,
      )
      .join("");
    $("la-facts").innerHTML = boxes
      .map((b) => {
        const which = b.id === "steerLeft" ? " ◀" : b.id === "steerRight" ? " ▶" : "";
        return `<div class="fact"><dt>${b.name}${which}</dt><dd>${Math.round(b.w)} × ${Math.round(b.h)} pt, ${Math.round(b.x)} from the left, ${Math.round(SCREEN.height - b.y - b.h)} up</dd></div>`;
      })
      .join("");
  };
  for (const input of root.querySelectorAll<HTMLInputElement>(".la-choices input")) input.addEventListener("change", draw);
  draw();
};
