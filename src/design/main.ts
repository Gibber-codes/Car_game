import { WebGLRenderer } from "three";
import { figureEight } from "../place";
import tuning from "../tuning.json";
import { hudBoxes, SCREEN, type ButtonSize, type HudBox } from "../hud/layout";
import { createSim, readSim } from "../sim";
import { createScene } from "../view/scene";
import { makeCarView } from "./carView";
import { pathFacts, planOf } from "./plan";

// The design page: styled live from the hub's design system, which the dev server and the preview serve
// at /design-system/ from the hub's own folder (designSystem.ts). Not there, the links fail and the page is plain.
for (const sheet of ["tokens", "base", "components"]) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `/design-system/css/${sheet}.css`;
  document.head.append(link);
}

const $ = <E extends Element>(id: string) => document.querySelector<E>(`[data-testid="${id}"]`)!;
const figure = (value: string, key: string) => `<div class="figure"><span class="figure-v">${value}</span><span class="figure-k">${key}</span></div>`;
const m = (v: number) => `${+v.toFixed(2)} m`;

// The track.
const place = figureEight;
$("plan").innerHTML = planOf(place);
const facts = pathFacts(place);
$("track-figures").innerHTML = [
  place.wall ? figure(`${m(2 * place.wall.rx)} × ${m(2 * place.wall.ry)}`, "inside the tyre wall") : "",
  figure(`${facts.reduce((s, f) => s + f.length, 0)} m`, "of road, on the centrelines"),
  figure(`${place.paths.length}`, "paths"),
  figure(`${Math.round(place.grassGrip * 100)}%`, "of road grip on grass"),
].join("");
$("path-facts").innerHTML = facts
  .map((f) => {
    const edges = [f.curb ? `${m(f.curb)} curb` : "no curb", f.grass ? `${m(f.grass)} grass` : "no grass edge"].join(", ");
    return `<div class="fact"><dt>${f.name}</dt><dd>${m(f.width)} wide, ${f.length} m ${f.closed ? "round" : "long"}; ${edges}</dd></div>`;
  })
  .join("");

// The car.
const car = tuning.car;
$("car-figures").innerHTML = [
  figure(m(car.wheelbase), "wheelbase"),
  figure(m(car.trackWidth), "track"),
  figure(m(car.wheelRadius), "wheel radius"),
  figure(`${car.steerLockDeg}°`, "full lock"),
].join("");

const view = makeCarView(car);
const box = $<HTMLDivElement>("car-view");
const renderer = new WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
box.prepend(renderer.domElement);
const fit = () => {
  const { width, height } = box.getBoundingClientRect();
  renderer.setSize(width, height, false);
  view.resize(width / Math.max(1, height));
};
new ResizeObserver(fit).observe(box);
fit();

// Drag to turn it round: across turns, up and down tilts.
let drag: { id: number; x: number; y: number } | undefined;
box.addEventListener("pointerdown", (e) => {
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  box.setPointerCapture(e.pointerId);
});
box.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  view.orbit((e.clientX - drag.x) * 0.01, (e.clientY - drag.y) * 0.01);
  drag = { ...drag, x: e.clientX, y: e.clientY };
});
const letGo = (e: PointerEvent) => {
  if (drag?.id === e.pointerId) drag = undefined;
};
box.addEventListener("pointerup", letGo);
box.addEventListener("pointercancel", letGo);

// Steer and roll.
const steer = $<HTMLInputElement>("steer");
const roll = $<HTMLInputElement>("roll");
const showSteer = () => {
  const v = Number(steer.value);
  view.steer(v);
  const deg = Math.round(Math.abs(v) * car.steerLockDeg);
  $("steer-out").textContent = deg === 0 ? "straight" : `${deg}° ${v > 0 ? "left" : "right"}`;
};
const showRoll = () => ($("roll-out").textContent = `${roll.value} km/h`);
steer.addEventListener("input", showSteer);
roll.addEventListener("input", showRoll);
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-steer]"))
  b.addEventListener("click", () => ((steer.value = b.dataset.steer!), showSteer()));
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-roll]"))
  b.addEventListener("click", () => ((roll.value = b.dataset.roll!), showRoll()));

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  view.roll(Number(roll.value) / 3.6, dt);
  renderer.render(view.scene, view.camera);
});

// The screen: the game's own view from the Chase cam at the start, with the HUD's layout over it.
const phone = $<HTMLDivElement>("phone");
const game = createScene(place, SCREEN.width / SCREEN.height);
game.update(readSim(createSim(tuning, place, { ...place.spawn, speed: 12 })), 0);
const gameRenderer = new WebGLRenderer({ antialias: true });
gameRenderer.setPixelRatio(Math.min(devicePixelRatio, 2));
phone.prepend(gameRenderer.domElement);
const drawGame = () => {
  const { width, height } = phone.getBoundingClientRect();
  gameRenderer.setSize(width, height, false);
  game.resize(width / Math.max(1, height));
  gameRenderer.render(game.scene, game.camera);
};
new ResizeObserver(drawGame).observe(phone);

const picked = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;
const checked = (id: string) => $<HTMLInputElement>(id).checked;
const inner = (b: HudBox, units: string) => {
  const speed = units === "mph" ? "45" : "72";
  if (b.id === "gauges") return `<div class="gauges-in"><div class="gear">3</div><div><div class="revs"><i></i></div><div class="spd">${speed} <small>${units}</small></div></div></div>`;
  if (b.id === "driftMeter") return `<div class="meter-in"><span><small>Angle</small> 38°</span><span class="score">12 480</span><span><small>Speed</small> ${speed}</span></div>`;
  return `<div>${b.label}${b.hint ? `<small>${b.hint}</small>` : ""}</div>`;
};
const pct = (v: number, of: number) => `${+((100 * v) / of).toFixed(3)}%`;
const drawHud = () => {
  const units = picked("units");
  const choices = { size: picked("size") as ButtonSize, mirror: checked("mirror"), manualGears: checked("manual-gears"), drifting: checked("drifting") };
  const boxes = hudBoxes(choices);
  $("hud").innerHTML = boxes
    .map((b) => `<div class="hud-part ${b.tone}" data-hud="${b.id}" title="${b.name}" style="left:${pct(b.x, SCREEN.width)};top:${pct(b.y, SCREEN.height)};width:${pct(b.w, SCREEN.width)};height:${pct(b.h, SCREEN.height)}">${inner(b, units)}</div>`)
    .join("");
  $("hud-facts").innerHTML = boxes
    .map((b) => `<div class="fact"><dt>${b.name}${b.id.startsWith("steer") ? (b.id === "steerLeft" ? " ◀" : " ▶") : ""}</dt><dd>${Math.round(b.w)} × ${Math.round(b.h)} pt, ${Math.round(b.x)} from the left, ${Math.round(SCREEN.height - b.y - b.h)} up</dd></div>`)
    .join("");
};
for (const input of document.querySelectorAll<HTMLInputElement>(".hud-choices input")) input.addEventListener("change", drawHud);
drawHud();
