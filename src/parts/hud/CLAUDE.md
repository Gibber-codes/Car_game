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
- `hud.ts` and `hud.css`: the HUD's markup and look. The six controls are areas (`.area`): each side's
  half of the screen cut into sections in the buttons' old places (decision 0011's addendum). `mountHud` puts it on a page and hands back its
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
