# Car

The one car: how it drives and how it looks.

- `sim/`: the simulation, one deep module: `createSim`, `stepSim`, `readSim` (`sim/index.ts`).
  Pure: it knows nothing of three.js or the page. Inside: `car.ts` (loads, tyres and the body each
  substep, and `pushOff`, the tyre wall's push), `tyre.ts` (Drift Lab's tyre: one curve on the
  combined slip, decision 0005), `wheel.ts` (each wheel's spin solved with its brake), `engine.ts`
  (torque curves, gear ratios), `meter.ts` (the Drift meter's rules), `driver.ts` (the Driver:
  steering, pedals, clutch, gears, reverse, Line lock, and its helps: self-aligning steer, the spin
  guard, the wheelspin limit). Its numbers are in `src/tuning.json`.
- `model.ts`: the low-poly car, built in code from three.js boxes and cylinders (our own, no
  outside asset or licence). Its fronts show the Player's wheel times full lock, all four spin
  with the sim's wheel spin.
- `carView.ts`: the car on a turntable for the design page, steered and rolled.

## Imports

`sim/` imports only itself and the map's `../../map/place` (surfaces and the wall). `model.ts` and
`carView.ts` import `three` and this folder. Never the HUD or `src/main.ts`.

## Tests

`npm test`: `test/sim.test.ts` and `test/tyre.test.ts` through the sim's own interface,
`test/view.test.ts` and `test/design.test.ts` for the model and turntable.
