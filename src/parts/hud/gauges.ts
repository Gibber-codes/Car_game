import type { Snapshot } from "../car/sim";

export interface GaugeParts {
  speed: HTMLElement;
  revs: HTMLElement;
  gear: HTMLElement;
  meter: HTMLElement;
  driftAngle: HTMLElement;
  driftScore: HTMLElement;
  driftSpeed: HTMLElement;
}

/**
 * What the screen reads off the car: the Gauges (speed, the revs as a bar toward redline, the gear as
 * R, N or its number), and the Drift meter (Drift angle, Drift score and speed), shown only during a Drift.
 */
export const createGauges = (p: GaugeParts, redlineRpm: number) => {
  const bar = p.revs.firstElementChild as HTMLElement;
  return {
    show: (s: Pick<Snapshot, "speed" | "engine" | "meter">) => {
      const kmh = `${Math.round(s.speed * 3.6)} km/h`;
      p.speed.textContent = kmh;
      p.revs.dataset.rpm = String(Math.round(s.engine.rpm));
      bar.style.width = `${Math.min(100, (s.engine.rpm / redlineRpm) * 100)}%`;
      p.gear.textContent = s.engine.gear < 0 ? "R" : s.engine.gear === 0 ? "N" : String(s.engine.gear);
      p.meter.hidden = !s.meter.active;
      if (s.meter.active) {
        p.driftAngle.textContent = `${Math.round((Math.abs(s.meter.angle) * 180) / Math.PI)}°`;
        p.driftScore.textContent = String(Math.round(s.meter.score));
        p.driftSpeed.textContent = kmh;
      }
    },
  };
};
