# 0011: One thumb per side, slid between its buttons

_2026-12-01. Gabriel, in chat: "control everything with your feet with one finger and everything with
your hands with the other"._

## What

- **The left thumb is the hands, the right thumb the feet.** Left: ◀ and ▶, with the Handbrake across
  both just above them. Right: Throttle, Brake beside it, the Clutch kick button above Throttle.
- **A thumb slides between its side's buttons without lifting** and holds whichever it is on, or the
  nearest within 40 px (`REACH` in `src/parts/hud/thumb.ts`); further off, it holds nothing. A thumb
  never presses the other side's buttons. This replaces 0007's rule that a thumb slid onto Throttle
  from the Clutch kick stays Throttle: sliding back up kicks again.
- **Brake with the steering**, a setting kept on the phone, trades the Brake and the Handbrake between
  the sides and places. Off by default.
- **The Gear flick is a swipe ended by a lift**: at least 40 px up or down in the last 150 ms before the
  thumb lifts, twice as far up or down as across (`FLICK`). Only with Manual gears. The ▲ ▼ buttons are
  gone, as 0007 planned.

## Why

- One thumb per side is how the two hands and the two feet work in a car, and a slide is quicker
  than a lift and a press.
- The flick ends on a lift because the Handbrake sits right above the steering: a quick slide up onto
  it is the same move as a flick until the thumb either stays or lifts. Yanking the Handbrake must
  never shift. The cost: shifting lifts the steering thumb for a moment. A thumb slid up onto the
  button above the steering holds it only once it has stayed there `FLICK.ms` (150 ms), so a flick
  that crosses it never pulls it; a press straight onto it holds at once.
- Each flick is handed to the game as one read with the shift on, so a long frame never drops one.

## What it leaves open

- `REACH` and `FLICK` are first guesses, to be settled on the phone. Mirror, the right thumb steering,
  was built on 2026-12-02, when Manual gears became the default; the HUD's layout data (`layout.ts`, layout A) is not yet read by the game.

## Addendum, 2026-12-02: areas, not buttons

_Gabriel: "change the buttons to areas on the screen", "just sections of the current set up"._ Each side's
half of the screen, below the top row, is cut into sections in the same places: ◀ and ▶ at the bottom
(30vh) with the Handbrake above them to the top row; Throttle at the outer bottom (46vh) with the Clutch
kick above it, and the Brake beside both, top to bottom. Edge to edge with 6 px gaps, see-through, a faint
edge and a small name. A thumb anywhere on its side now holds something. Brake with the steering and
Mirror move the sections as they moved the buttons. Each side takes its outer 36% of the width (`--side` in `hud.css`),
leaving the middle clear so the car is never behind an area (Gabriel, the same day).
