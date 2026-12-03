import "./hud.css";
import type { Buttons } from "./controls";
import type { GaugeParts } from "./gauges";
import saved from "./screenLayout.json";
import { BANDED, layoutCss, parseLayout, type ScreenLayout } from "./screenLayout";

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
    <div class="meter-bar revs" data-testid="rpm" data-rpm="0"><div></div><small>revs</small></div>
  </div>
  <div class="btn area kick" data-testid="clutch-kick">Clutch kick</div>
  <div class="btn reset" data-testid="reset" role="button">Reset car</div>
  <div class="btn settings-btn" data-testid="settings" role="button">Settings</div>
  <div class="btn record" data-testid="record" role="button">Record</div>
  <div class="gauges">
    <div class="speed" data-testid="speed">0 km/h</div>
    <div class="gear" data-testid="gear">1</div>
  </div>
  <div class="drift-meter" data-testid="drift-meter" hidden>
    <div><small>Angle</small> <span data-testid="drift-angle">0°</span></div>
    <div class="drift-score" data-testid="drift-score">0</div>
    <div><small>Speed</small> <span data-testid="drift-speed">0 km/h</span></div>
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

/**
 * Puts the HUD (the buttons, the Gauges, the Drift meter and the Settings sheet) at the start of `root`,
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
    reset: el("reset"),
    settings: el("settings"),
    sheet: el("settings-sheet"),
    manualGears: el<HTMLInputElement>("manual-gears"),
    brakeHands: el<HTMLInputElement>("brake-hands"),
    mirror: el<HTMLInputElement>("mirror"),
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
    buttons,
    gauges,
    sound: el<HTMLInputElement>("sound"),
    record: el("record"),
    install: { row: el("install"), button: el("install-game"), ios: el("install-ios") },
  };
};
