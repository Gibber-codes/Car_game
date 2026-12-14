/**
 * One thumb per side, slid between its buttons (decision 0011): which button a thumb is on, and
 * whether it just made a Gear flick, what Throttle the right pad sends, and how hard the Brake presses.
 * Pure, so the tests read it without a page.
 */
export interface Box {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far off its side's buttons a thumb still holds the nearest one, px. Further, it holds nothing. */
export const REACH = 40;

/**
 * A Gear flick: a thumb lifted at the end of a swipe at least `px` up or down within its last `ms`, and
 * at least twice as far up or down as across. Only a lift ends one, so a quick slide up onto the
 * Handbrake, held, is never a shift. First guesses.
 */
export const FLICK = { px: 40, ms: 150 };

const away = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));

/** The button a thumb at (x, y) holds: the one it is on, else the nearest within `REACH`, else none. */
export const pick = (boxes: readonly Box[], x: number, y: number): string | null => {
  let best: string | null = null;
  let near = REACH;
  for (const b of boxes) {
    const d = away(b, x, y);
    if (d <= near) [best, near] = [b.id, d];
  }
  return best;
};

export interface Sample {
  x: number;
  y: number;
  /** ms */
  t: number;
}

/** Whether a thumb's moves, oldest first and the last where it lifted, were a Gear flick, and which way. */
export const flickOf = (path: readonly Sample[]): "up" | "down" | null => {
  const last = path.at(-1);
  if (!last) return null;
  // Where the thumb was `ms` before it lifted: a phone reports a still thumb only when it moves again.
  const first = path.findLast((s) => s.t <= last.t - FLICK.ms) ?? path[0]!;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  if (Math.abs(dy) < FLICK.px || Math.abs(dy) < 2 * Math.abs(dx)) return null;
  return dy < 0 ? "up" : "down";
};

/**
 * The light Throttle the Handbrake button sends with the Handbrake itself. The one thumb has left the
 * Throttle to pull it, and the Handbrake holds the clutch out, so without this the engine would fall to
 * idle and letting go would bog. It only keeps the engine revving: at a standstill the Driver holds the
 * revs at launchRpm, so letting go pulls away as from rest; on the move it holds them about 4,300, so
 * letting go onto the Throttle snaps the clutch in. What the Throttle's Low band sent, when it had bands
 * (until 2026-12-09); under half, which is where the Driver reads a light Throttle. Space on the keys
 * sends none: there W is its own key.
 */
export const HAND_REVS = 0.35;

/**
 * The Throttle the right pad sends, from which of its buttons a finger holds. The Throttle is one plain
 * button (Gabriel, 2026-12-09: "just make it the gas button"): on or off, full wherever the thumb is on
 * it, as W is on the keys. The Clutch kick sends none of its own, since the Driver revs a kick with no
 * Throttle to the limiter, as C does on the keys; the Handbrake sends `HAND_REVS`.
 */
export const gasOf = (held: { throttle: boolean; handbrake: boolean }): number => (held.throttle ? 1 : held.handbrake ? HAND_REVS : 0);

export type Band = "low" | "mid" | "high";

/**
 * Where a banded button's lines sit, each a share of its height from its bottom, 0 to 100: its lowest
 * Band runs up to `low`, its middle one up to `mid`, its top one above. Only the Brake is banded. Placed
 * on the HUD page (the Screen layout's `bands`).
 */
export interface Bands {
  low: number;
  mid: number;
}
export const THIRDS: Bands = { low: 33.33, mid: 66.67 };

/** A banded button's band for a thumb at height `y` on it; just below it the lowest, just above it the top one. */
export const bandAt = (b: Pick<Box, "top" | "bottom">, y: number, lines: Bands = THIRDS): Band => {
  const up = ((b.bottom - y) / Math.max(b.bottom - b.top, 1)) * 100;
  return up < lines.low ? "low" : up < lines.mid ? "mid" : "high";
};

/**
 * How hard the Brake presses in each of its three Bands: Light at the bottom, Firm in the middle, Hard
 * on top. Firm and Hard are past the
 * half the Driver needs to reverse at a standstill or hold a Line lock. First guesses.
 */
export const BRAKE = { low: 0.3, mid: 0.6, high: 1 };

export const brakeAt = (b: Pick<Box, "top" | "bottom">, y: number, lines: Bands = THIRDS) => BRAKE[bandAt(b, y, lines)];

/** How far up a banded button is lit for `band`: to its top line. */
export const fillAt = (band: Band, lines: Bands = THIRDS) => (band === "high" ? "100%" : `${lines[band]}%`);

