import { WebGLRenderer } from "three";
import { figure } from "../../design/styles";
import tuning from "../../tuning.json";
import { makeCarView } from "./carView";

const m = (v: number) => `${+v.toFixed(2)} m`;

/** The car's section: the game's own model on a turntable, dragged round, steered and rolled. */
export const showCar = (root: HTMLElement) => {
  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">The car</h3>
        <p class="section-lede">The game's own model from <code>src/parts/car/model.ts</code>. Drag it round with a finger or the mouse.</p>
      </div>
      <div class="car-view" data-testid="car-view"><span class="hint">Drag to turn it round</span></div>
      <div class="knobs">
        <div class="knob">
          <label for="steer">Steer</label><output for="steer" data-testid="steer-out">straight</output>
          <input id="steer" data-testid="steer" type="range" min="-1" max="1" step="0.01" value="0" />
          <div class="row-of">
            <button type="button" class="primary is-tonal" data-steer="1">Full left</button>
            <button type="button" class="primary is-tonal" data-steer="0">Straight</button>
            <button type="button" class="primary is-tonal" data-steer="-1">Full right</button>
          </div>
        </div>
        <div class="knob">
          <label for="roll">Wheels roll at</label><output for="roll" data-testid="roll-out">0 km/h</output>
          <input id="roll" data-testid="roll" type="range" min="-30" max="120" step="1" value="0" />
          <div class="row-of">
            <button type="button" class="primary is-tonal" data-roll="10">Walk it on</button>
            <button type="button" class="primary is-tonal" data-roll="0">Stop</button>
            <button type="button" class="primary is-tonal" data-roll="-10">Back</button>
          </div>
        </div>
      </div>
      <div class="figures" data-testid="car-figures" style="margin-top: var(--space-5, 24px)"></div>
    </section>`;
  const $ = <E extends Element = HTMLElement>(id: string) => root.querySelector<E>(`[data-testid="${id}"]`)!;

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
  for (const b of root.querySelectorAll<HTMLButtonElement>("[data-steer]"))
    b.addEventListener("click", () => ((steer.value = b.dataset.steer!), showSteer()));
  for (const b of root.querySelectorAll<HTMLButtonElement>("[data-roll]"))
    b.addEventListener("click", () => ((roll.value = b.dataset.roll!), showRoll()));

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    view.roll(Number(roll.value) / 3.6, dt);
    renderer.render(view.scene, view.camera);
  });
};
