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
 * What the screen reads off the car: the Gauges (speed, the gear as R, N or its number, the revs as an
 * arc round the screen's corner beside the Throttle toward redline, and the clutch as a bar up the left pad, full when it grips), and
 * the Drift meter (Drift angle, Drift score and speed), shown only during a Drift. `redlineRpm` is the
 * redline of the car the game starts in; `show` is told another car's, since the arc is filled toward the
 * redline of the car being driven.
 */
export const createGauges = (p: GaugeParts, redlineRpm: number) => {
  const arc = p.revs.querySelector<SVGPathElement>(".fill")!;
  const clutch = p.clutch.firstElementChild as HTMLElement;
  return {
    show: (s: Pick<Snapshot, "speed" | "engine" | "meter">, redline = redlineRpm) => {
      p.clutch.dataset.clutch = s.engine.clutch.toFixed(2);
      clutch.style.height = `${Math.round(s.engine.clutch * 100)}%`;
      const kmh = `${Math.round(s.speed * 3.6)} km/h`;
      p.speed.textContent = kmh;
      p.revs.dataset.rpm = String(Math.round(s.engine.rpm));
      // Round the arc from the bottom toward the screen's edge, green, then amber and red near redline.
      const share = Math.min(100, Math.max(0, (s.engine.rpm / redline) * 100));
      arc.style.strokeDasharray = `${share.toFixed(1)} 100`;
      arc.style.stroke = share < 70 ? "#5fd38a" : share < 88 ? "#e8b04b" : "#e06c6c";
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
