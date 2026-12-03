# 0013: The buttons are placed on the HUD page, in shares of the screen

_2026-12-02. Gabriel, in chat: "make the HUD a editor like the map one ... edit the button placement and
sizing"; he picked saving to a file in the game, and every button editable._

## What

- **Where each button sits and how big it is lives in `src/parts/hud/screenLayout.json`**, the Screen
  layout, which the game reads (`hud.ts` turns it into CSS). It is edited on the HUD page (`/hud.html`)
  on the dev server and saved through `PUT /api/hud/layout`, as the map is. The phone gets it with a deploy.
- **Places are shares of the screen inside its safe area (0 to 100), not px.** So a layout made on one
  phone keeps its shape on a wider or narrower one. The editor draws an 844 × 390 phone at its own px
  size, scaled, so fonts and the Gauges look as they do on the phone; two other phone sizes can be picked.
- **Mirror flips each thumb's area to its mirror place and trades ◀ and ▶**, so ◀ stays left of ▶.
  Done twice it gives the layout back, so a button moved on the mirrored screen maps back exactly.
- **The Handbrake's and the Brake's places are slots** (`hands`, `feet`): Brake with the steering
  still trades which button sits in each.
- Editable: the six areas and Reset car, Settings, Record. The Gauges and the Drift meter stay fixed.
- A button is at least 5% wide and 9% high (about 42 × 35 px on the reference phone). Overlaps are
  allowed but named in red, since a thumb on one holds only one of them.

## Why

The areas' places were CSS sums (`--side`, `--col`, `--gas-h`), changed by hand in code. Gabriel wants
to try placements by eye, as he draws the map.

## Left out

Button size (S, M, L) and layout A (decision 0007) are not yet joined to this; the Gauges and the Drift
meter are not placed here yet.

## Addendum, 2026-12-02: one pause button instead of the top row (DSM-38)

_Gabriel: "move all the settings and other actions to a pause menu"; he tapped one pause button, the game
freezing, and Resume, Reset car and Record in it._ The Screen layout's Reset car, Settings and Record
are one part, `pause`, placed and sized on the HUD page as they were. A file saved before takes the
pause button in Reset car's corner and drops the three. Settings is in the menu too, since the cog has
gone (Claude's call: the sheet could not be reached otherwise).

## Addendum, 2026-12-02: a Pad is one object, its Dividers dragged (DSM-37)

_Gabriel: "make each control pad its own object with the controls sectioned off inside", "drag the
barriers to resize the buttons inside the control pad"; grilled, yes to all._

- **A Pad is one object on the HUD page**: a press on any of its Sections moves the whole Pad, and its
  rim's grips size it, each Section keeping its share of it. A Section is no longer moved alone.
- **A Divider is dragged itself**: the dotted line between Sections has a 24 px handle; dragging it grows
  the Sections one side and shrinks the other, and it stops where one would pass `SMALLEST`.
- **The file keeps each Pad's place and its Sections as shares of it** (`pads` in `screenLayout.json`),
  so a Pad moved or sized by hand in the file carries its Sections. Reset car, Settings and Record stay
  shares of the screen. The flat form (every part a share of the screen) is still read: the editor sends it.
- Which Section sits where in a Pad is fixed. Editor only.
- **The Throttle's and the Brake's band lines are dragged too** (Gabriel, the same day: "make the bands
  inside the throttle draggable too and the brake"). Each keeps its two lines as shares of its height from
  the bottom (`bands` in the file, thirds when missing), and the game presses by them: a thumb's band, how
  far the Throttle opens and the Brake presses, and the fill. A band is never smaller than a thumb's 9% of
  the screen. The Brake's lines go with the Brake, whichever place Brake with the steering puts it in.
