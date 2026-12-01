# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed, rpm, gear) and the Drift meter on screen, read from the sim's
  snapshot.
- `controls.ts`: the Steer buttons, Pedals (throttle, brake, handbrake), Reset and keys into the
  Player's controls, plain on and off; the car's `sim/driver.ts` eases them.
- `hud.ts` and `hud.css`: the HUD's markup and look. `mountHud` puts it on a page and hands back its
  parts; the game (`src/main.ts`) and the HUD page both mount it, so they draw the same.
- `page.ts`: `showHud`, the HUD page (`/hud.html`): the HUD over a plain screen, sliders that fake
  speed, revs, gear and a Drift, and a readout of what each button sends.

## Imports

Only types from the car's sim (`../car/sim`: `Controls`, `Snapshot`, `Tuning`); `page.ts` also reads
`src/tuning.json` for the redline. Never three.js, the map or `src/main.ts`, which wires these up.

## Tests

`npm run e2e`: the phone test presses the controls on a phone-sized screen, and `e2e/parts.spec.ts`
works the HUD page. Keep every button big
enough for a thumb.
