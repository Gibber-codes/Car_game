# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed, rpm, gear) and the Drift meter on screen, read from the sim's
  snapshot.
- `controls.ts`: the Steer buttons, Pedals (throttle, brake, handbrake), the Clutch kick button (and
  its slide down onto Throttle, the snap), Reset and keys (C is the Clutch kick) into the Player's
  controls, plain on and off; the car's `sim/driver.ts` eases them and works the clutch.
- `hud.ts` and `hud.css`: the HUD's markup and look. `mountHud` puts it on a page and hands back its
  parts; the game (`src/main.ts`) and the HUD page both mount it, so they draw the same.
- `page.ts`: `showHud`, the HUD page (`/hud.html`): the HUD over a plain screen, sliders that fake
  speed, revs, gear and a Drift, and a readout of what each button sends. Its "The new layout (A)"
  button opens `showHudLayout` in a sheet over the bench.
- `layout.ts`: the new layout (A, decision 0007) as data, the one place a part's position and size
  live: points on an 844 × 390 phone, anchored to an edge, with Button size, Mirror and Manual gears
  (`hudBoxes`). Not yet read by the game; its build cards will. `layoutPage.ts` and `layout.css`:
  `showHudLayout`, its section on the Style guide and the HUD page (every class `la-`, so it never
  meets `hud.css`).

## Imports

Only types from the car's sim (`../car/sim`: `Controls`, `Snapshot`, `Tuning`); `page.ts` also reads
`src/tuning.json` for the redline. Never three.js, the map or `src/main.ts`, which wires these up.

## Tests

`npm test`: `test/hud.test.ts` keeps every part of the new layout on screen and clear of the others
at every Button size, mirrored or not. `npm run e2e`: the phone test presses the controls on a phone-sized screen, and `e2e/parts.spec.ts`
works the HUD page. Keep every button big
enough for a thumb.
