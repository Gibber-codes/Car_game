/**
 * The HUD's layout, layout A of decision 0007: the same square, see-through buttons, where mobile drift
 * games put them. The one place to change where a part sits: the design page draws it from here, and
 * the game is to read it too when the layout's cards are built. Pure data and one pure function.
 *
 * Sizes are points on a reference phone on its side (an iPhone 14, 844 × 390), each part anchored to
 * an edge so it keeps its place on a wider or narrower phone.
 */

export const SCREEN = { width: 844, height: 390 } as const;

export const BUTTON_SIZES = ["S", "M", "L"] as const;
export type ButtonSize = (typeof BUTTON_SIZES)[number];
/** How much Button size scales a button, and its distance from the edges it sits against. */
export const BUTTON_SCALE: Record<ButtonSize, number> = { S: 0.85, M: 1, L: 1.15 };

export type HudTone = "plain" | "go" | "stop" | "hand" | "kick" | "panel";

export interface HudPart {
  id: string;
  /** Its glossary word. */
  name: string;
  /** What it shows on the screen. */
  label: string;
  tone: HudTone;
  /** The thumb's side it sits on (swapped by Mirror), "fixed-left" for one that stays top left, or "middle". */
  side: "left" | "right" | "fixed-left" | "middle";
  /** From its side's edge, points (ignored in the middle, where it is centred). */
  inset: number;
  /** From the bottom edge, or from the top. */
  bottom?: number;
  top?: number;
  w: number;
  h: number;
  /** Whether Button size scales it. The Gauges and the Drift meter stay as they are. */
  scales: boolean;
  /** Shown only during a Drift. */
  driftOnly?: boolean;
  /** What it adds with Manual gears on. */
  manualHint?: string;
}

const FLICK = "flick ↑ ↓ to shift";

export const HUD: readonly HudPart[] = [
  { id: "reset", name: "Reset", label: "⟲", tone: "plain", side: "fixed-left", inset: 34, top: 16, w: 31, h: 31, scales: true },
  { id: "settings", name: "Settings", label: "⚙", tone: "plain", side: "fixed-left", inset: 73, top: 16, w: 31, h: 31, scales: true },
  { id: "driftMeter", name: "Drift meter", label: "Angle 38° · 12 480 · 45 mph", tone: "panel", side: "middle", inset: 0, top: 16, w: 300, h: 50, scales: false, driftOnly: true },
  { id: "gauges", name: "Gauges", label: "3 · revs · 45 mph", tone: "panel", side: "middle", inset: 0, bottom: 16, w: 180, h: 56, scales: false },
  { id: "steerLeft", name: "Steer buttons", label: "◀", tone: "plain", side: "left", inset: 34, bottom: 20, w: 118, h: 117, scales: true, manualHint: FLICK },
  { id: "steerRight", name: "Steer buttons", label: "▶", tone: "plain", side: "left", inset: 165, bottom: 20, w: 118, h: 117, scales: true, manualHint: FLICK },
  { id: "throttle", name: "Throttle", label: "Throttle", tone: "go", side: "right", inset: 34, bottom: 20, w: 118, h: 172, scales: true },
  { id: "clutchKick", name: "Clutch kick button", label: "Clutch kick", tone: "kick", side: "right", inset: 34, bottom: 203, w: 118, h: 47, scales: true },
  { id: "brake", name: "Brake", label: "Brake", tone: "stop", side: "right", inset: 165, bottom: 20, w: 118, h: 109, scales: true },
  { id: "handbrake", name: "Handbrake", label: "Handbrake", tone: "hand", side: "right", inset: 165, bottom: 140, w: 118, h: 55, scales: true },
];

/** The Player's Settings that move the HUD, and whether a Drift is on (the Drift meter shows only then). */
export interface HudChoices {
  size: ButtonSize;
  mirror: boolean;
  manualGears: boolean;
  drifting: boolean;
}

/** A part placed on the reference screen: x and y from its top left, points. */
export interface HudBox {
  id: string;
  name: string;
  label: string;
  tone: HudTone;
  x: number;
  y: number;
  w: number;
  h: number;
  hint?: string;
}

/** Where each shown part sits on the reference screen, for the Player's choices. */
export const hudBoxes = (c: HudChoices, parts: readonly HudPart[] = HUD): HudBox[] => {
  const boxes = parts
    .filter((p) => !p.driftOnly || c.drifting)
    .map((p): HudBox => {
      const s = p.scales ? BUTTON_SCALE[c.size] : 1;
      const [w, h, inset] = [p.w * s, p.h * s, p.inset * s];
      const y = p.top !== undefined ? p.top * s : SCREEN.height - (p.bottom ?? 0) * s - h;
      const side = c.mirror && p.side === "left" ? "right" : c.mirror && p.side === "right" ? "left" : p.side;
      const x = side === "middle" ? (SCREEN.width - w) / 2 : side === "right" ? SCREEN.width - inset - w : inset;
      const box: HudBox = { id: p.id, name: p.name, label: p.label, tone: p.tone, x, y, w, h };
      if (c.manualGears && p.manualHint) box.hint = p.manualHint;
      return box;
    });
  // Mirrored, the Steer buttons move to the right thumb but ◀ stays on the left of ▶.
  if (c.mirror) {
    const l = boxes.find((b) => b.id === "steerLeft"), r = boxes.find((b) => b.id === "steerRight");
    if (l && r) [l.x, r.x] = [r.x, l.x];
  }
  return boxes;
};
