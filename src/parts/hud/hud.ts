import "./hud.css";
import type { Buttons } from "./controls";
import type { GaugeParts } from "./gauges";

const MARKUP = `
  <div class="btn steer left" data-testid="steer-left" aria-label="Steer left">◀</div>
  <div class="btn steer right" data-testid="steer-right" aria-label="Steer right">▶</div>
  <div class="btn handbrake" data-testid="handbrake">Handbrake</div>
  <div class="btn brake" data-testid="brake">Brake</div>
  <div class="btn throttle" data-testid="throttle">Throttle</div>
  <div class="btn kick" data-testid="clutch-kick">Clutch kick</div>
  <div class="btn shift down" data-testid="shift-down" aria-label="Shift down" hidden>▼</div>
  <div class="btn shift up" data-testid="shift-up" aria-label="Shift up" hidden>▲</div>
  <div class="btn reset" data-testid="reset" role="button">Reset car</div>
  <div class="btn settings-btn" data-testid="settings" role="button">Settings</div>
  <div class="gauges">
    <div class="speed" data-testid="speed">0 km/h</div>
    <div class="revs" data-testid="rpm" data-rpm="0"><div></div></div>
    <div class="gear" data-testid="gear">1</div>
  </div>
  <div class="drift-meter" data-testid="drift-meter" hidden>
    <div><small>Angle</small> <span data-testid="drift-angle">0°</span></div>
    <div class="drift-score" data-testid="drift-score">0</div>
    <div><small>Speed</small> <span data-testid="drift-speed">0 km/h</span></div>
  </div>
  <div class="sheet" data-testid="settings-sheet" hidden>
    <div>
      <label><input type="checkbox" data-testid="manual-gears" /> Manual gears</label>
      <label><input type="checkbox" data-testid="sound" /> Sound</label>
      <div class="install" data-testid="install" hidden>
        <button type="button" data-testid="install-game">Install the game</button>
        <p data-testid="install-ios">To install: tap Share, then Add to Home Screen.</p>
      </div>
      <button type="button" data-testid="close-settings">Close settings</button>
    </div>
  </div>`;

/** Puts the HUD (the buttons, the Gauges, the Drift meter and the Settings sheet) at the start of `root`, and hands back its parts. */
export const mountHud = (root: HTMLElement) => {
  root.insertAdjacentHTML("afterbegin", MARKUP);
  const el = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;
  const buttons: Buttons = {
    steerLeft: el("steer-left"),
    steerRight: el("steer-right"),
    throttle: el("throttle"),
    clutchKick: el("clutch-kick"),
    brake: el("brake"),
    handbrake: el("handbrake"),
    reset: el("reset"),
    shiftUp: el("shift-up"),
    shiftDown: el("shift-down"),
    settings: el("settings"),
    sheet: el("settings-sheet"),
    manualGears: el<HTMLInputElement>("manual-gears"),
    closeSettings: el("close-settings"),
  };
  const gauges: GaugeParts = {
    speed: el("speed"),
    revs: el("rpm"),
    gear: el("gear"),
    meter: el("drift-meter"),
    driftAngle: el("drift-angle"),
    driftScore: el("drift-score"),
    driftSpeed: el("drift-speed"),
  };
  return {
    buttons,
    gauges,
    sound: el<HTMLInputElement>("sound"),
    install: { row: el("install"), button: el("install-game"), ios: el("install-ios") },
  };
};
