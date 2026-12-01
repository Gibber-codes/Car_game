# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed, rpm, gear) and the Drift meter on screen, read from the sim's
  snapshot.
- `controls.ts`: the Steer buttons, Pedals (throttle, brake, handbrake), Reset and keys into the
  Player's controls, plain on and off; the car's `sim/driver.ts` eases them.

## Imports

Only types from the car's sim (`../car/sim`: `Controls`, `Snapshot`). Never three.js, the map or
`src/main.ts`, which wires these up.

## Tests

`npm run e2e`: the phone test presses the controls on a phone-sized screen. Keep every button big
enough for a thumb.
