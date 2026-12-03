import type { Snapshot } from "../car/sim";

/** How far down each pedal and the Handbrake lever are, 0 (up) to 1 (down). */
export interface Pedals {
  clutch: number;
  brake: number;
  gas: number;
  handbrake: number;
}

const unit = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The pedals as the car's Driver works them, a guide to how hard the thumbs press (decision 0011,
 * 2026-12-02). The clutch pedal is down when the clutch is out: `clutch` is how much it grips.
 */
export const pedalsOf = (d: Pick<Snapshot["driven"], "throttle" | "brake" | "handbrake" | "clutch">): Pedals => ({
  clutch: unit(1 - d.clutch),
  brake: unit(d.brake),
  gas: unit(d.throttle),
  handbrake: unit(d.handbrake),
});

/** Shows `Pedals` on the HUD's pedals (hud.ts): each fills, and sinks a little, as far as it is down. */
export const createPedals = (root: HTMLElement) => {
  const parts = Object.fromEntries(
    (["clutch", "brake", "gas", "handbrake"] as const).map((k) => [k, root.querySelector<HTMLElement>(`[data-pedal="${k}"]`)!]),
  ) as Record<keyof Pedals, HTMLElement>;
  return {
    show: (p: Pedals) => {
      for (const k of Object.keys(parts) as (keyof Pedals)[]) {
        parts[k].style.setProperty("--down", String(+p[k].toFixed(2)));
        parts[k].dataset.down = p[k].toFixed(2);
      }
    },
  };
};
