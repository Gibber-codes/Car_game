# Car

The one car: how it drives and how it looks.

- `sim/`: the simulation, one deep module: `createSim`, `stepSim`, `readSim` (`sim/index.ts`).
  Pure: it knows nothing of three.js or the page. Inside: `car.ts` (loads, tyres and the body each
  substep, and `pushOff`, the push of the tyre wall and the bumpers, from the map's `pastBarrier`, asked at the car's height and with its middle, so a raised road's barriers hold only a car up on it and push away one that came up the bank; `onGround` stands the car and each wheel at the map's `heightAt` for the height it was at, DSM-39 to DSM-42; and `slopePull`, the weight pulling the car down a climb or a bank, from the four wheels' heights, decision 0019), `tyre.ts` (Drift Lab's tyre: one curve on the
  combined slip, decision 0005), `wheel.ts` (each wheel's spin solved with its brake; the fronts' Anti-lock, `car.absSlip`, is in `car.ts`, off in a slide the Player let loose, where all the Brake goes to the fronts so they lock and the car straightens; and the Driver's Brake override in `driver.ts`, decision 0018), `engine.ts`
  (torque curves, gear ratios), `meter.ts` (the Drift meter's rules; a wheel on a curb, the map's `onCurb`, ends a Drift), `driver.ts` (the Driver:
  steering, pedals, clutch and the Player's Clutch kick, gears, reverse, Line lock, the Low band's pull-away (the
  clutch slipped at `launchRpm`, the throttle opened to `lowThrottle`, first held under `lowRevCap` in Manual
  gears, decision 0011's addendum), the free engine revved to a ceiling by the band while the kick or the Handbrake holds the clutch out, and its helps: self-aligning steer, the spin guard, the wheelspin limit, on
  until a Clutch kick, the Handbrake or a Feint lets the rears loose, decision 0012, and road grip, the rears
  held a little better until the Player lets them loose, decision 0014). Its numbers are in `src/tuning.json`.
- `model.ts`: the low-poly car, built in code from three.js boxes and cylinders (our own, no
  outside asset or licence). Its fronts show the Player's wheel times full lock, all four spin
  with the sim's wheel spin; `body` (all but the wheels) is what the game leans on its springs.
- `effects.ts`: the tyre smoke and tyre marks as rules and numbers, no three.js (DSM-35). `tyreSlide` says how
  hard one tyre slides, 0 to 1: it must be past its grip (`SLIDE_START`, above the 13° the steering asks of the
  fronts) and its rubber moving fast over the ground (`RUB_START`, 4.5 m/s), sideways, spinning or locked; never
  on grass. So a slow tight turn, where the fronts scrub at up to 40° of slip but only about 4 m/s, leaves
  nothing. The rubber's speed is the sim's own, each wheel's `rub`. `createMarks` keeps the marks, a ring of at
  most `MARK_CAP` pieces (4,096, about 1.5 km, the oldest
  wiped first, kept through Reset); `createSmoke` keeps the puffs, a ring of at most `SMOKE_CAP` (96), each gone
  in `SMOKE_LIFE` seconds. They read the sim and change nothing of how the car drives. Every number is a first
  guess, at the top of the file.
- `effectsView.ts`: `makeEffects`, both drawn for the game: one mesh for the marks (flat strips just over the
  paint) and one for the smoke (soft round puffs turned to the camera, not drawn while none is in the air), so
  two draw calls at most. Each tyre is placed by the sim's `wheelPlaces`. The scene adds them
  to the world, not to the car.
- `testDrive.ts`: the Test drives (glossary), pure: the drag strip (`dragStrip`, a flat kilometre with no wall)
  and the Launch (`launch`: full Throttle from a standstill with Manual gears, a flick up near the redline, 15 s,
  a frame each 60th of a second), and what it measured (`measureLaunch`: 0–60, 0–100, end speed, distance, the
  launch's wheel spin, each shift). `test/testDrive.test.ts`. The Test drives page is `src/drives/`.
- `carView.ts`: the car on a turntable, steered and rolled.
- `page.ts`: `showCar`, the car's section: the turntable, its Steer and roll knobs, and its sizes.
  The Car page (`/car.html`) and the Style guide both use it.

## Imports

`sim/` imports only itself and the map's `../../map/place` (surfaces and the wall). `effects.ts` imports only
`sim/`'s types. `model.ts`, `effectsView.ts` and
`carView.ts` import `three` and this folder; `page.ts` also `src/tuning.json` and `src/design/styles.ts`. Never the HUD or `src/main.ts`.

## Tests

`npm test`: `test/sim.test.ts` and `test/tyre.test.ts` through the sim's own interface,
`test/view.test.ts` and `test/design.test.ts` for the model and turntable, `test/effects.test.ts` for the
smoke and marks (when a tyre slides, each one's cap, and both in the scene); `npm run e2e`, the Car
page (`e2e/parts.spec.ts`) and the effects in the game (`e2e/effects.spec.ts`).
