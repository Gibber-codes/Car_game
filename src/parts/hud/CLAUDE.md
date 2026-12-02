# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed, rpm, gear) and the Drift meter on screen, read from the sim's
  snapshot.
- `controls.ts`: the thumbs on the buttons into the Player's controls, plain on and off: one thumb
  per side (decision 0011), slid between its buttons; the Gear flick; Manual gears (on by default), Brake with
  the steering and Mirror, kept on the phone; Reset and keys (C is the Clutch kick). The car's `sim/driver.ts`
  eases them and works the clutch.
- `thumb.ts`: pure: which button a thumb is on (`pick`, `REACH`), whether its swipe was a Gear
  flick (`flickOf`, `FLICK`), and how far the Throttle opens by the thumb's height on it (`gasAt`,
  `GAS`: full on its top half, feathered down to 10% at its bottom edge, shown as the button's fill);
  `test/thumb.test.ts` holds it.
- `hud.ts` and `hud.css`: the HUD's markup and look. The six controls are areas (`.area`). `mountHud` puts
  it on a page, places its buttons from the Screen layout and hands back its parts and `place`; the game
  (`src/main.ts`) and the HUD page both mount it, so they draw the same. `hud.css` holds only the look.
- `screenLayout.ts`, `screenLayout.json`: the Screen layout (decision 0013): where each button sits and
  how big it is, as shares of the screen inside its safe area; the six areas (`hands` and `feet` are the
  Handbrake's and Brake's places, which Brake with the steering trades) and Reset car, Settings, Record.
  Pure: `parseLayout`, `layoutCss` (its CSS, mirrored too), `shown` (Mirror, its own inverse), `dragged`,
  `stick`, `overlaps`. `hudLayout.ts` beside `vite.config.ts` saves it (PUT `/api/hud/layout`, through
  the shared `savedJson.ts`); the game reloads with it.
- `editor.ts`, `editor.css`: the HUD page's editor, after the Map page's: the HUD on a phone-shaped
  screen (drawn at the phone's px size and scaled), Move and size (1) and Press (2), a frame per button
  with grips at its edges and corners, undo and redo, and a side pane with the buttons, the picked one's
  place as numbers and Try it. Each finished change is saved; a built page can only press.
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
