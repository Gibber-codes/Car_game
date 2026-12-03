import "./hud.css";
import type { Buttons } from "./controls";
import type { GaugeParts } from "./gauges";
import type { PauseParts } from "./pause";
import saved from "./screenLayout.json";
import { BANDED, layoutCss, parseLayout, rulers, shown, type ScreenLayout } from "./screenLayout";

const MARKUP = `
  <div class="pad pad-hands" aria-hidden="true">
    <div class="meter-bar clutch" data-testid="clutch" data-clutch="0"><div></div><small>clutch</small></div>
  </div>
  <div class="pad pad-feet" aria-hidden="true"></div>
  <div class="btn area steer left" data-testid="steer-left" aria-label="Steer left">◀</div>
  <div class="btn area steer right" data-testid="steer-right" aria-label="Steer right">▶</div>
  <div class="btn area handbrake slot-feet" data-testid="handbrake">Handbrake</div>
  <div class="btn area brake slot-hands" data-testid="brake" aria-label="Brake">
    <span class="band" data-band="high">Hard<small>brake</small></span>
    <span class="band" data-band="mid">Firm<small>brake</small></span>
    <span class="band" data-band="low">Light<small>brake</small></span>
  </div>
  <div class="btn area throttle" data-testid="throttle" aria-label="Throttle">
    <span class="band" data-band="high">High<small>burnout</small></span>
    <span class="band" data-band="mid">Mid<small>drift</small></span>
    <span class="band" data-band="low">Low<small>drive</small></span>
  </div>
  <div class="btn area kick" data-testid="clutch-kick">Clutch kick</div>
  <div class="btn pause-btn" data-testid="pause" role="button" aria-label="Pause"></div>
  <div class="rev-arc" data-testid="rpm" data-rpm="0" aria-hidden="true">
    <svg viewBox="0 0 120 120"><path class="track" pathLength="100" d="M14 120 A106 106 0 0 1 120 14" /><path class="redline" pathLength="100" d="M14 120 A106 106 0 0 1 120 14" /><path class="fill" pathLength="100" d="M14 120 A106 106 0 0 1 120 14" /></svg>
    <small>revs</small>
  </div>
  <div class="rulers" data-testid="rulers" aria-hidden="true"></div>
  <div class="pedals" data-testid="pedals" aria-hidden="true">
    <div class="pedal" data-pedal="clutch"><div></div><small>Clutch</small></div>
    <div class="pedal" data-pedal="brake"><div></div><small>Brake</small></div>
    <div class="pedal" data-pedal="gas"><div></div><small>Gas</small></div>
    <div class="lever" data-pedal="handbrake"><div></div><small>Hand</small></div>
  </div>
  <div class="gauges">
    <div class="speed" data-testid="speed">0 km/h</div>
    <div class="gear" data-testid="gear">1</div>
  </div>
  <div class="drift-meter" data-testid="drift-meter" hidden>
    <div><small>Angle</small> <span data-testid="drift-angle">0°</span></div>
    <div class="drift-score" data-testid="drift-score">0</div>
    <div><small>Speed</small> <span data-testid="drift-speed">0 km/h</span></div>
  </div>
  <div class="sheet pause-menu" data-testid="pause-menu" hidden>
    <div>
      <h2>Paused</h2>
      <button type="button" data-testid="resume">Resume</button>
      <button type="button" data-testid="reset">Reset car</button>
      <button type="button" class="record" data-testid="record">Record</button>
      <button type="button" data-testid="settings">Settings</button>
    </div>
  </div>
  <div class="sheet" data-testid="settings-sheet" hidden>
    <div>
      <label><input type="checkbox" data-testid="manual-gears" /> Manual gears (flick up or down on the steering to shift)</label>
      <label><input type="checkbox" data-testid="brake-hands" /> Brake with the steering, Handbrake with the pedals</label>
      <label><input type="checkbox" data-testid="mirror" /> Mirror: steer with the right thumb, pedals with the left</label>
      <label><input type="checkbox" data-testid="sound" /> Sound</label>
      <div class="install" data-testid="install" hidden>
        <button type="button" data-testid="install-game">Install the game</button>
        <p data-testid="install-ios">To install: tap Share, then Add to Home Screen.</p>
      </div>
      <button type="button" data-testid="close-settings">Close settings</button>
    </div>
  </div>`;

/** The Screen layout the game is drawn with: screenLayout.json, as placed on the HUD page's editor. */
export const savedLayout = (): ScreenLayout => parseLayout(saved);

const ACROSS = "(100% - var(--safe-l) - var(--safe-r))", DOWN = "(100% - var(--safe-t) - var(--safe-b))";
const at = (v: number) => +(v / 100).toFixed(4);
/**
 * The rulers at the screen's edges (`rulers`), as marks placed in the safe area: along the bottom for
 * each Pad, and up the side nearest it with the band lines too; one set for each way Mirror and Brake
 * with the steering can be, hud.css showing the one that is.
 */
const rulersHtml = (l: ScreenLayout, mirrored: boolean, brakeHands: boolean) =>
  rulers(l, brakeHands)
    .map((r) => {
      const x = (v: number) => `left: calc(var(--safe-l) + ${ACROSS} * ${at(v)})`;
      const y = (v: number) => `top: calc(var(--safe-t) + ${DOWN} * ${at(v)})`;
      const [a0, a1, d0, d1] = [r.across[0]!, r.across.at(-1)!, r.down[0]!, r.down.at(-1)!];
      const along = `<div class="ruler-bar across" style="${x(a0)}; width: calc(${ACROSS} * ${at(a1 - a0)})"></div>`;
      const up = `<div class="ruler-bar down ${r.edge}" style="${y(d0)}; height: calc(${DOWN} * ${at(d1 - d0)})"></div>`;
      const ticks = [
        ...r.across.map((v) => `<div class="ruler-tick across" data-at="${v}" style="${x(v)}"></div>`),
        ...[...r.down, ...r.bands].map((v) => `<div class="ruler-tick down ${r.edge}" data-at="${v}" style="${y(v)}"></div>`),
      ];
      return `<div class="ruler ${mirrored ? "mirrored" : "plain"} ${brakeHands ? "bh-on" : "bh-off"}" data-side="${r.side}">${along}${up}${ticks.join("")}</div>`;
    })
    .join("");

/**
 * Puts the HUD (the buttons, the Gauges, the Drift meter, the pause menu and the Settings sheet) at the start of `root`,
 * its buttons where the Screen layout places them, and hands back its parts and `place`, to move them.
 */
export const mountHud = (root: HTMLElement) => {
  root.insertAdjacentHTML("afterbegin", MARKUP);
  const sheet = document.createElement("style");
  sheet.dataset.screenLayout = "";
  document.head.append(sheet);
  const el = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;
  // The band lines go on their buttons too, where controls.ts reads them to tell which band a thumb is in.
  const place = (layout: ScreenLayout) => {
    sheet.textContent = layoutCss(layout);
    el("rulers").innerHTML = [false, true].flatMap((m) => [false, true].map((bh) => rulersHtml(m ? shown(layout, true) : layout, m, bh))).join("");
    for (const b of BANDED) Object.assign(el(b).dataset, { low: String(layout.bands[b].low), mid: String(layout.bands[b].mid) });
  };
  place(savedLayout());
  const buttons: Buttons = {
    steerLeft: el("steer-left"),
    steerRight: el("steer-right"),
    throttle: el("throttle"),
    clutchKick: el("clutch-kick"),
    brake: el("brake"),
    handbrake: el("handbrake"),
    manualGears: el<HTMLInputElement>("manual-gears"),
    brakeHands: el<HTMLInputElement>("brake-hands"),
    mirror: el<HTMLInputElement>("mirror"),
  };
  const pause: PauseParts = {
    button: el("pause"),
    menu: el("pause-menu"),
    resume: el("resume"),
    reset: el("reset"),
    record: el("record"),
    settings: el("settings"),
    sheet: el("settings-sheet"),
    closeSettings: el("close-settings"),
  };
  const gauges: GaugeParts = {
    speed: el("speed"),
    revs: el("rpm"),
    clutch: el("clutch"),
    gear: el("gear"),
    meter: el("drift-meter"),
    driftAngle: el("drift-angle"),
    driftScore: el("drift-score"),
    driftSpeed: el("drift-speed"),
  };
  return {
    place,
    /** The pedals and the Handbrake lever at the bottom (pedals.ts). */
    pedals: el("pedals"),
    buttons,
    gauges,
    pause,
    sound: el<HTMLInputElement>("sound"),
    record: el("record"),
    install: { row: el("install"), button: el("install-game"), ios: el("install-ios") },
  };
};
