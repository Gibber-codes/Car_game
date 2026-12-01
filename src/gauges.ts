import type { Snapshot } from "./sim";

/** The Gauges: the speed, the revs as a bar toward redline, and the gear (R, N or its number). */
export const createGauges = (speed: HTMLElement, revs: HTMLElement, gear: HTMLElement, redlineRpm: number) => {
  const bar = revs.firstElementChild as HTMLElement;
  return {
    show: (s: Snapshot) => {
      speed.textContent = `${Math.round(s.speed * 3.6)} km/h`;
      revs.dataset.rpm = String(Math.round(s.engine.rpm));
      bar.style.width = `${Math.min(100, (s.engine.rpm / redlineRpm) * 100)}%`;
      gear.textContent = s.engine.gear < 0 ? "R" : s.engine.gear === 0 ? "N" : String(s.engine.gear);
    },
  };
};
