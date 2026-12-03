import type { Snapshot } from "../car/sim";

export interface GaugeParts {
  speed: HTMLElement;
  revs: HTMLElement;
  clutch: HTMLElement;
  gear: HTMLElement;
  meter: HTMLElement;
  driftAngle: HTMLElement;
  driftScore: HTMLElement;
  driftSpeed: HTMLElement;
}

/**
 * What the screen reads off the car: the Gauges (speed, the gear as R, N or its number, the revs as a
 * bar up the Throttle toward redline, and the clutch as a bar up the left pad, full when it grips), and
 * the Drift meter (Drift angle, Drift score and speed), shown only during a Drift.
 */
export const createGauges = (p: GaugeParts, redlineRpm: number) => {
  const bar = p.revs.firstElementChild as HTMLElement;
  const clutch = p.clutch.firstElementChild as HTMLElement;
  return {
    show: (s: Pick<Snapshot, "speed" | "engine" | "meter">) => {
      p.clutch.dataset.clutch = s.engine.clutch.toFixed(2);
      clutch.style.height = `${Math.round(s.engine.clutch * 100)}%`;
      const kmh = `${Math.round(s.speed * 3.6)} km/h`;
      p.speed.textContent = kmh;
      p.revs.dataset.rpm = String(Math.round(s.engine.rpm));
      // Cut down from the top, so its colours stay where the revs are: amber, then red near redline.
      bar.style.clipPath = `inset(${100 - Math.min(100, (s.engine.rpm / redlineRpm) * 100)}% 0 0 0)`;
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
