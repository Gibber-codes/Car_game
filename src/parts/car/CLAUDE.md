# Car

The one car: how it drives and how it looks.

- `sim/`: the simulation, one deep module: `createSim`, `stepSim`, `readSim` (`sim/index.ts`).
  Pure: it knows nothing of three.js or the page. Inside: `car.ts` (loads, tyres and the body each
  substep, and `pushOff`, the push of the tyre wall and the bumpers, from the map's `pastBarrier`), `tyre.ts` (Drift Lab's tyre: one curve on the
  combined slip, decision 0005), `wheel.ts` (each wheel's spin solved with its brake), `engine.ts`
  (torque curves, gear ratios), `meter.ts` (the Drift meter's rules), `driver.ts` (the Driver:
  steering, pedals, clutch and the Player's Clutch kick, gears, reverse, Line lock, and its helps: self-aligning steer, the spin
  guard, the wheelspin limit, on until a Clutch kick, the Handbrake or a Feint lets the rears loose, decision 0012). Its numbers are in `src/tuning.json`.
- `model.ts`: the low-poly car, built in code from three.js boxes and cylinders (our own, no
  outside asset or licence). Its fronts show the Player's wheel times full lock, all four spin
  with the sim's wheel spin; `body` (all but the wheels) is what the game leans on its springs.
- `carView.ts`: the car on a turntable, steered and rolled.
- `page.ts`: `showCar`, the car's section: the turntable, its Steer and roll knobs, and its sizes.
  The Car page (`/car.html`) and the Style guide both use it.

## Imports

`sim/` imports only itself and the map's `../../map/place` (surfaces and the wall). `model.ts` and
`carView.ts` import `three` and this folder; `page.ts` also `src/tuning.json` and `src/design/styles.ts`. Never the HUD or `src/main.ts`.

## Tests

`npm test`: `test/sim.test.ts` and `test/tyre.test.ts` through the sim's own interface,
`test/view.test.ts` and `test/design.test.ts` for the model and turntable; `npm run e2e`, the Car
page (`e2e/parts.spec.ts`).
