import "./hud.css";
import { CHASE_VIEWS, VIEW_NAMES } from "./chaseView";
import type { Buttons } from "./controls";
import type { FootParts } from "./foot";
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
  <div class="btn area handbrake" data-testid="handbrake">Handbrake</div>
  <div class="btn area brake" data-testid="brake" aria-label="Brake">
    <span class="band" data-band="high">Hard<small>brake</small></span>
    <span class="band" data-band="mid">Firm<small>brake</small></span>
    <span class="band" data-band="low">Light<small>brake</small></span>
  </div>
  <div class="btn area throttle" data-testid="throttle">Throttle</div>
  <div class="btn area kick" data-testid="clutch-kick">Clutch kick</div>
  <div class="foot" data-testid="foot">
    <div class="stick-zone" data-testid="stick-zone"><div class="stick" data-testid="stick" aria-hidden="true"><div class="knob"></div></div></div>
    <div class="look-zone" data-testid="look-zone"><span class="look-hint" aria-hidden="true">Drag to look</span></div>
  </div>
  <div class="key-guide" data-testid="key-guide" aria-hidden="true">
    <dl class="drive-keys"><dt>W S</dt><dd>Throttle, Brake</dd><dt>A D</dt><dd>Steer</dd><dt>Space</dt><dd>Handbrake</dd><dt>C</dt><dd>Clutch kick</dd><dt>E Q</dt><dd>Gear up, down</dd><dt>F</dt><dd>Get out</dd><dt>R</dt><dd>Reset car</dd><dt>Z</dt><dd>Camera view</dd><dt>Esc</dt><dd>Pause</dd></dl>
    <dl class="foot-keys"><dt>W S</dt><dd>Walk</dd><dt>A D</dt><dd>Turn</dd><dt>Click</dt><dd>Look with the mouse</dd><dt>F</dt><dd>Get in</dd><dt>Esc</dt><dd>Let the mouse go</dd></dl>
  </div>
  <div class="btn pause-btn" data-testid="pause" role="button" aria-label="Pause"></div>
  <div class="btn hop-btn" data-testid="hop" role="button"><span>Get out</span><small></small></div>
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
      <button type="button" data-testid="how-to-play">How to play</button>
    </div>
  </div>
  <div class="sheet install-ask" data-testid="install-ask" hidden>
    <div>
      <h2>Get the game</h2>
      <p>Put Drift Sim on your home screen: it opens full screen and plays with no signal.</p>
      <button type="button" data-testid="install-ask-install">Install the game</button>
      <p data-testid="install-ask-ios">Tap Share <span aria-hidden="true">⎋</span>, then <b>Add to Home Screen</b>.</p>
      <button type="button" class="quiet" data-testid="install-ask-later">Not now</button>
    </div>
  </div>
  <div class="sheet how-to-play" data-testid="how-to-play-sheet" hidden>
    <div>
      <h2>How to play</h2>
      <p>Hold the car sideways round the Stadium. The further sideways and the faster, the more a Drift scores.</p>
      <h3>Thumbs</h3>
      <ul>
        <li><b>Left thumb:</b> ◀ and ▶ steer. In the Muscle car, tap for a small turn and hold for a tight one; with the Throttle down above about 35 km/h, holding throws the back out into a Drift, and in a Drift it turns you tighter. Let go and it straightens up.</li>
        <li><b>Right thumb:</b> Brake, Clutch kick, Throttle and Handbrake, side by side. Slide between them without lifting.</li>
        <li><b>Throttle</b> is on or off: hold it anywhere for full power.</li>
        <li><b>Brake</b> presses harder the higher your thumb is on it. For reverse, see Gears.</li>
      </ul>
      <h3>Gears</h3>
      <ul>
        <li>The gear is shown beside the speed. With <b>Manual gears</b> on (Settings, on at first), flick a thumb up or down on the steering and lift to change up or down; E and Q on a keyboard. Stopped in first, a flick down is R: the Throttle backs up and the Brake stops; a flick up is first again.</li>
        <li>With Manual gears off, the car changes gear itself: hold the Brake, Firm or Hard, at a standstill for a moment and the gear shows R. Keep holding it to back up, and Throttle to stop; Throttle at a standstill goes forward again.</li>
      </ul>
      <h3>Handbrake</h3>
      <ul>
        <li>Locks the rear wheels, and holds the clutch out while it is held; its button keeps the engine revving a little, ready for when you let go.</li>
        <li>Pull it going into a corner to swing the back out, then let go and catch the slide with the steering and Throttle.</li>
      </ul>
      <h3>Burnouts</h3>
      <ul>
        <li>In the Muscle car or the Coupé, stopped or rolling slowly in first: hold Brake (Firm or Hard) and Throttle together and the rear tyres spin on the spot.</li>
        <li>Hold ◀ or ▶ as well and the car swings round its nose in a circle for as long as you hold them. Let go of the Brake to drive out of it.</li>
      </ul>
      <h3>Clutch kick</h3>
      <ul>
        <li>Hold it and the clutch dips: the engine revs free, up to the limiter.</li>
        <li>Slide your thumb across onto Throttle and the clutch snaps back in: the jolt of revs spins the rear wheels and kicks the back out into a Drift, or keeps one going when it runs out of steam.</li>
        <li>Lift off without sliding and the kick just ends, with no Throttle.</li>
      </ul>
      <h3>Cars and the Garage</h3>
      <ul>
        <li>The <b>Garage</b> is at the side of the Stadium, by the wall: behind you and to the left at the start. Four more cars stand in it.</li>
        <li>Stop, and tap <b>Get out</b> (or F). On foot you see through your own eyes: a thumb on the left half is a joystick that walks you, and a finger dragged on the right half looks around (on a keyboard, W and S walk, A and D turn, or drag with the mouse).</li>
        <li>Beside a car, tap <b>Get in</b>. Reset car puts you back at the start, in the car you last drove.</li>
        <li><b>Muscle car:</b> the one you start in: short, like a little roadster, and a drift car, with the Coupé's engine and locked diff. A quick left-right, a Clutch kick or the Handbrake lets its rears loose, and on the Handbrake its back swings out a touch quicker than the Coupé's.</li>
        <li><b>Road car:</b> the plain one. It grips and stays in line, until you pull the Handbrake or kick the clutch.</li>
        <li><b>Coupé:</b> the first drift car, made to hold sideways. A quick left-right, a Clutch kick or the Handbrake lets its rears loose.</li>
        <li><b>Hatchback:</b> light, with a small engine that needs its revs. Slow and tidy. It grips until you pull the Handbrake: then its back swings out quickly, and comes back by itself.</li>
        <li><b>Pickup:</b> tall, long and heavy, with a lazy engine. It leans and runs wide in a bend. It grips, and slides when you pull the Handbrake: slow to swing out, slow to come back.</li>
      </ul>
      <h3>Scoring</h3>
      <ul>
        <li>A Drift starts once you are sideways and quick; the meter at the top shows its angle, speed and score.</li>
        <li>It ends when you straighten up or slow down. A spin, or <b>any wheel on a red and white curb</b>, ends it and loses the score.</li>
        <li>After a spin or a curb, drive straight for a moment before the next Drift can start.</li>
      </ul>
      <h3>Keys</h3>
      <p>W A S D or the arrows drive, Space the Handbrake, Shift or C the Clutch kick, E and Q change gear, F gets out of the car and into one, R resets the car, Z changes the camera's view (also in Settings), Esc pauses.</p>
      <button type="button" data-testid="close-how-to-play">Back</button>
    </div>
  </div>
  <div class="sheet settings-sheet" data-testid="settings-sheet" hidden>
    <div>
      <label><input type="checkbox" data-testid="manual-gears" /> Manual gears (flick up or down on the steering to shift)</label>
      <label><input type="checkbox" data-testid="mirror" /> Mirror: steer with the right thumb, pedals with the left</label>
      <label><input type="checkbox" data-testid="sound" /> Sound</label>
      <div class="chase-view" data-testid="chase-view" role="group" aria-label="Camera view">
        <span>Camera</span>
        ${CHASE_VIEWS.map((v) => `<button type="button" data-testid="view-${v}" data-view="${v}" aria-pressed="${v === "behind"}">${VIEW_NAMES[v]}</button>`).join("")}
      </div>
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
 * each Pad, and up the side nearest it with the Brake's band lines too; one set for each way Mirror can be,
 * hud.css showing the one that is.
 */
const rulersHtml = (l: ScreenLayout, mirrored: boolean) =>
  rulers(l)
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
      return `<div class="ruler ${mirrored ? "mirrored" : "plain"}" data-side="${r.side}">${along}${up}${ticks.join("")}</div>`;
    })
    .join("");

/**
 * Puts the HUD (the buttons, the Gauges, the Drift meter, the pause menu and the Settings sheet) at the start of `root`,
 * its buttons where the Screen layout places them, and hands back its parts, `place`, to move them, and `onFoot`.
 */
export const mountHud = (root: HTMLElement) => {
  root.insertAdjacentHTML("afterbegin", MARKUP);
  const sheet = document.createElement("style");
  sheet.dataset.screenLayout = "";
  document.head.append(sheet);
  const el = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;
  // The Brake's band lines go on the button too, where controls.ts reads them to tell which band a thumb is in.
  const place = (layout: ScreenLayout) => {
    sheet.textContent = layoutCss(layout);
    el("rulers").innerHTML = [false, true].map((m) => rulersHtml(m ? shown(layout, true) : layout, m)).join("");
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
    help: el("how-to-play"),
    helpSheet: el("how-to-play-sheet"),
    closeHelp: el("close-how-to-play"),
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
    /** The Chase cam view's row in Settings, a button for each (chaseView.ts). */
    chaseView: el("chase-view"),
    record: el("record"),
    /** The hop button, Get out and Get in (hop.ts). */
    hop: el("hop"),
    /** On foot, the joystick and the look pad (foot.ts). */
    foot: { stickZone: el("stick-zone"), stick: el("stick"), knob: el("stick").querySelector<HTMLElement>(".knob")!, look: el("look-zone") } satisfies FootParts,
    /** The Player is out of the car, or back in one: on foot nothing of the car is shown (the Pads, the speed and gear, the revs, the pedals' guide, the Drift meter; hud.css), and the joystick and the look pad are. */
    onFoot: (on: boolean) => void root.classList.toggle("on-foot", on),
    /** Played on the keys and the mouse (a computer, device.ts): the Pads are hidden and the keys' guide shown in their place (hud.css). */
    keys: (on: boolean) => void root.classList.toggle("keys", on),
    install: { row: el("install"), button: el("install-game"), ios: el("install-ios") },
    /** The sheet that asks once, on a phone's first visit, to install the game. */
    installAsk: { sheet: el("install-ask"), install: el("install-ask-install"), ios: el("install-ask-ios"), later: el("install-ask-later") },
  };
};
