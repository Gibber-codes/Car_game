# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed and gear under the pause button, placed by `layoutCss`, and the Drift meter in the top left, stacked; the revs as an arc round the screen's bottom corner beside the Throttle (`.rev-arc`),
  the clutch as a bar up the left pad's inner edge, both toward the screen's middle) and the Drift meter on screen, read from the sim's
  snapshot.
- `pedals.ts`: the pedals at the bottom middle (Clutch, Brake, Gas) and the Handbrake lever, a guide to
  how far each is down: `pedalsOf` (pure, `test/pedals.test.ts`) reads them from the snapshot's `driven`
  (the clutch pedal is down when the clutch is out); `createPedals` fills them. The HUD page feeds them
  the buttons straight. The buttons themselves are invisible (decision 0011, 2026-12-03): a light under
  each finger shows only on the Section (or band) it holds, and the clutch's bar is gone.
- `controls.ts`: the thumbs on the buttons into the Player's controls, plain on and off: one thumb
  per side (decision 0011), slid between its buttons; the Gear flick; Manual gears and Brake with the steering (both on by default: the right pad is Handbrake, Clutch kick, Throttle)
  and Mirror, kept on the phone; keys (W A S D or the arrows, E and Q the gears, Space the Handbrake, Shift or C the Clutch kick, R Reset car; `e2e/keys.spec.ts`). The Throttle's bands run across the right pad: on the Clutch kick and the Handbrake beside it, the thumb's band is sent as Throttle and lit alone (`lit-band`). The car's `sim/driver.ts`
  eases them and works the clutch.
- `thumb.ts`: pure: which button a thumb is on (`pick`, `REACH`), whether its swipe was a Gear
  flick (`flickOf`, `FLICK`), how far the Throttle opens by the band the thumb is in (`bandAt`, `gasAt`,
  `GAS`: Low, Mid and High, for driving, drifting and burnouts, split at the lines placed on the HUD page,
  `Bands`, thirds by default, `THIRDS`), how hard the Brake presses by its band the same way (`brakeAt`,
  `BRAKE`: Light, Firm, Hard; `fillAt` lights both up to the band's line), and
  on the Brake above ◀ and ▶, which way it steers by the thumb's side of their middle line (`steerAt`,
  `STEER`: a narrow straight strip on the line; ◀ and ▶ themselves are plain on and off);
  `test/thumb.test.ts` holds it.
- `pause.ts`: the pause menu (DSM-38): the pause button, or Esc, opens it and the game freezes
  (`main.ts` stops stepping, recording, the Voice and sound while `paused()`); Resume, Reset car and Record go back
  to the game, Settings opens the Settings sheet, whose Close goes back to the menu. The HUD page opens it
  too, without Esc, which is the editor's. Tried by `e2e/phone.spec.ts`.
- `hud.ts` and `hud.css`: the HUD's markup and look. The six controls are areas (`.area`), marked off
  by dotted lines, the Throttle in its three bands; in the game they are invisible, and `controls.ts` lights the Section (or band) under each finger (`.lit`, at `--fx`, `--fy`). `mountHud` puts
  it on a page, places its buttons from the Screen layout and hands back its parts and `place`; the game
  (`src/main.ts`) and the HUD page both mount it, so they draw the same. `hud.css` holds only the look.
- `screenLayout.ts`, `screenLayout.json`: the Screen layout (decision 0013): where each button sits and
  how big it is, as shares of the screen inside its safe area; the six areas (`hands` and `feet` are the
  Handbrake's and Brake's places, which Brake with the steering trades) and the pause button (`pause`; a
  file saved before it gets it in Reset car's corner, and its Reset car, Settings and Record are dropped).
  Each thumb's sections are one pad (`SIDES`, `padOf`), split by dotted lines where they meet (`dividers`)
  and rounded at the pad's corners (`corners`). A Pad is one object in the editor (glossary: Pad, Section,
  Divider): `padMoved` and `padSized` move it and size it by its rim, each Section keeping its share;
  `padDividers` finds its Dividers (one per line) and `dividerMoved` drags one, stopping at `SMALLEST`;
  `sizedInPad` sizes a Section from the side pane's numbers; `filled` grows Sections to close any gap in their Pad, on every load and every change. `bands` holds the Throttle's and the
  Brake's two lines (`BANDED`), shares of the button's height from its bottom, thirds when the file has
  none; `bandMoved` drags one (each band at least a thumb's `SMALLEST.h`), `bandLines` places their
  handles, `bandSlot` says which place holds the Brake. `hud.ts` puts them on the buttons as `data-low`
  and `data-mid`, which `controls.ts` reads. The file keeps each Pad's place and its
  Sections as shares of it (`pads`), the other parts flat; the line between ◀ and ▶ is locked in their middle (`steerCentred`, in `filled`; `padDividers` leaves it out); `rulers` gives the marks for the rulers at the screen's edges, which `hud.ts` draws (a bar along the bottom under each Pad and up the side beside it, a mark at each of its lines and up the side at the Throttle's and the Brake's band lines, since the buttons are invisible); `parseLayout` reads that and the flat form the
  editor sends. Pure: `parseLayout`, `layoutText`, `layoutCss` (its CSS, pads and lines
  too, mirrored too), `shown` (Mirror, its own inverse), `dragged`, `stick`, `overlaps`. `hudLayout.ts` beside `vite.config.ts` saves it (PUT `/api/hud/layout`, through
  the shared `savedJson.ts`); the game reloads with it.
- `editor.ts`, `editor.css`: the HUD page's editor, after the Map page's: the HUD on a phone-shaped
  screen (drawn at the phone's px size and scaled, with its safe area: the iPhones' notch and home-bar
  strips are shaded and kept clear as the game keeps them; on a phone, "This phone" is measured from the
  screen it is on), Move and size (1) and Press (2), a frame per button,
  a Pad's frame with grips on its rim when one of its Sections is picked, a 24 px handle on every
  Divider, grips on a picked button in no Pad, undo and redo, and a side pane with the buttons, the picked one's
  place as numbers and Try it. A press on a Section moves its whole Pad. Each finished change is saved; a built page can only press.
- `page.ts`: `showHud`, the HUD page (`/hud.html`): the editor with the HUD mounted in it, and under
  Try it sliders that fake speed, revs, gear and a Drift, a readout of what each button sends, and "The
  new layout (A)", which opens `showHudLayout` in a sheet.
- `layout.ts`: the new layout (A, decision 0007) as data, the one place a part's position and size
  live: points on an 844 × 390 phone, anchored to an edge, with Button size, Mirror and Manual gears
  (`hudBoxes`). Not yet read by the game; its build cards will. `layoutPage.ts` and `layout.css`:
  `showHudLayout`, its section on the Style guide and the HUD page (every class `la-`, so it never
  meets `hud.css`).

## Imports

Only types from the car's sim (`../car/sim`: `Controls`, `Snapshot`, `Tuning`); `page.ts` also reads
`src/tuning.json` for the redline, and the design pages' `src/design/styles.ts` (the design system and its icons). Never three.js, the map or `src/main.ts`, which wires these up.

## Tests

`npm test`: `test/screenLayout.test.ts` holds the Screen layout (its first places, the file's shape,
Mirror, dragging and sticking). The editor's drags have no test; try them on `/hud.html`. `test/hud.test.ts` keeps every part of the new layout on screen and clear of the others
at every Button size, mirrored or not. `npm run e2e`: the phone test presses the controls on a phone-sized screen, and `e2e/parts.spec.ts`
works the HUD page. Keep every button big
enough for a thumb.
