# Car

The cars: how a car drives, how each of the five looks, and which they are.

- `sim/`: the simulation, one deep module: `createSim`, `stepSim`, `readSim` (`sim/index.ts`).
  Pure: it knows nothing of three.js or the page. Inside: `car.ts` (loads, tyres and the body each
  substep, and `pushOff`, the push of the tyre wall and the bumpers, from the map's `pastBarrier`, asked at the car's height and with its middle, so a raised road's barriers hold only a car up on it and push away one that came up the bank; `onGround` stands the car and each wheel at the map's `heightAt` for the height it was at, DSM-39 to DSM-42; and `slopePull`, the weight pulling the car down a climb or a bank, from the four wheels' heights, decision 0019), `tyre.ts` (Drift Lab's tyre: one curve on the
  combined slip, decision 0005), `wheel.ts` (each wheel's spin solved with its brake; the fronts' Anti-lock, `car.absSlip`, is in `car.ts`, and `car.absSlideSlip` in a slide the Player let loose, where all the Brake goes to the fronts and they still steer, decision 0026; 0, the Road car's, locks them; and the Driver's Brake override in `driver.ts`, decision 0018), `engine.ts`
  (torque curves, gear ratios), `meter.ts` (the Drift meter's rules; a wheel on a curb, the map's `onCurb`, ends a Drift), `driver.ts` (the Driver:
  steering, pedals, clutch and the Player's Clutch kick, gears, reverse, Line lock, the circle Burnout (`circling`, held at `burnoutCircleSpeed`, decision 0026), the Held turn (`heldTurn`: a Steer button held past a tap at speed, the back thrown out by the fronts and held there by the rears' grip, on in the Muscle car only, decision 0027, and there armed for `heldTurn.armSeconds` by a tap of the Brake, unarmed steering as the Coupé, `heldTurn.unarmed`, DSM-57), the Low band's pull-away (the
  clutch slipped at `launchRpm`, the throttle opened to `lowThrottle`, first held under `lowRevCap` in Manual
  gears, decision 0011's addendum), the free engine revved to a ceiling by the band while the kick or the Handbrake holds the clutch out, and its helps: self-aligning steer, the spin guard, the wheelspin limit, on
  until a Clutch kick, the Handbrake or a Feint lets the rears loose, decision 0012, and road grip, the rears
  held a little better until the Player lets them loose, decision 0014). Its numbers are in `src/tuning.json`,
  the road car's; the drift car's are `src/cars/drift-car.json`, whole, and a new Tuning key goes into both.
  Five switches make the road car, all off (0) in the drift car (decision 0022): `car.steerGripEase` (a Steer
  button's ask grows with the wound wheel, `steerAngle`), `car.absRearSlip` (the rears' Anti-lock, in `advance`'s
  `rears`), `driver.helps.stability` from `stabilityDeg` (the stability help: a spin guard by the rear axle's slip, at work
  only until the Player lets the rears loose, `steady`; then the slide is theirs while the rears slide, `held`),
  and `see` in `sim/index.ts` measures an open diff's wheelspin by the rear spinning least, each against its own road,
  `driver.helps.overrideAt` (the Brake that shuts the Throttle whole) and `driver.burnoutRpm` 0 (no Line lock).
- `carsFile.ts`: how the cars file is read: `CarSpec` (`id`, `name`, `look`, `tuning`), `carsFrom` and `startFrom`. It
  imports no JSON, since Vite's config reads it through the Test drives page's Save, and a file the config imports
  restarts the dev server when it changes (`test/config.test.ts`).
- `cars.ts`: the cars' list, pure data: `theCars`, each a `CarSpec`, read from `src/cars.json` by `carsFrom`. Five, in order: the Road car (`road`, `src/tuning.json`'s car exactly), the Coupé (`coupe`, the saved drift car exactly), the Hatchback, the Muscle car
  (the drift car on a 2.3 m wheelbase, decision 0025, with tap and hold steering, decision 0027, the one the Test drives page tunes) and the Pickup. The game starts in the car the file's
  `"start"` names, the Muscle car (`startCar`, read by `startFrom`). The last four are their own `car` and `driver` numbers laid over
  `src/cars/drift-car.json`, so tuning the Road car never shifts them; a key the Tuning does not have is
  refused, naming the car. The world (`src/world.ts`) makes a sim for each from its `tuning`; a car stands in
  the Garage's bay of its place in the list. The sim's `footprint(car)` is a car's body as a box from its centre
  of mass (`front`, `back`, `half`): what is solid of it to the other cars and to the Player on foot.
- `look.ts`: a car's look, pure data: which body (`BODY_STYLES`: coupe, hatch, muscle, pickup, metro), its paint, and
  `lean`, how far it leans on its springs beside the first car (1 if not said; the scene applies it).
- `model.ts`: the low-poly cars, built in code from three.js boxes and cylinders (our own, no
  outside asset or licence): `makeCar(shape, look)` builds the look's body round the sim's measurements, four
  bodies (the coupé, a hatchback, a muscle car with wider rear tyres, a pickup with an open bed), painted the
  look's colour; with no look it is the first car's red coupé. Its fronts are turned by the scene to the sim's own `steerAngle`, all four spin
  with the sim's wheel spin; `body` (all but the wheels) is what the game leans on its springs. Paints are shared by colour: never recolour one.
- `metro.ts`: the `metro` body, the Muscle car's look (2026-12-17): the Geo Metro from the Mobile Mechanic videos
  (`Models/Geo Metro.blend` in that project's OneDrive folder), exported outside only by `tools/metro/export_metro.py`
  into `public/models/geo-metro.glb` (Draco, as the repair shop). `makeCar` builds a `metro` car as the hatchback,
  then on a page swaps in the model once loaded: body and wheels at one size, its axles on the sim's, so it
  keeps its true proportions (stretched to the sim's track it did not look like the Metro, 2026-12-17) and its sides are
  within 2 cm of the sim's box; its wheels are drawn 9 cm nearer the middle than the sim's, the paint the look's own
  (the Metro's red, `#c33030`). The tests, with no page, see the hatchback. Look only: the Muscle car drives as before.
  Re-export after the Metro changes in Blender (the command is at the top of the script).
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
  two draw calls at most, however many cars there are. Each tyre is placed by the sim's `wheelPlaces` for the
  car being driven, which `update` is told: when the Player changes car what is down stays, and no mark joins
  the one car's tyres to the other's. The scene adds them to the world, not to a car.
- `testDrive.ts`: the Test drives (glossary), pure: the drag strip (`dragStrip`, a flat kilometre with no wall)
  and the Launch (`launch`: full Throttle from a standstill with Manual gears, a flick up near the redline, 15 s,
  a frame each 60th of a second), and what it measured (`measureLaunch`: 0–60, 0–100, end speed, distance, the
  launch's wheel spin, each shift). `test/testDrive.test.ts`. The Test drives page is `src/drives/`.
- `carView.ts`: a car on a turntable, steered and rolled; `change` puts another car on it.
- `page.ts`: `showCar`, the cars' section: a row to pick one of `theCars`, the turntable, its Steer and roll
  knobs, and the picked car's sizes. The Car page (`/car.html`) and the Style guide both use it.

## Imports

`sim/` imports only itself and the map's `../../map/place` (surfaces and the wall). `effects.ts` imports only
`sim/`'s types. `model.ts`, `effectsView.ts` and
`carView.ts` import `three` and this folder; `cars.ts` reads `src/cars.json`, `src/cars/drift-car.json` and
`src/tuning.json`; `page.ts` also `src/design/styles.ts`. Never the HUD, the person, `src/world.ts` or `src/main.ts`.

## Tests

`npm test`: `test/sim.test.ts` and `test/tyre.test.ts` through the sim's own interface, on the drift car;
`test/heldTurn.test.ts`, tap and hold steering in the Muscle car; `test/roadCar.test.ts`, the road car driven with the phone's on/off inputs;
`test/cars.test.ts`, the cars' list and how each car drives; `test/carModels.test.ts`, the four bodies;
`test/view.test.ts` and `test/design.test.ts` for the cars in the scene and the turntable, `test/effects.test.ts` for the
smoke and marks (when a tyre slides, each one's cap, and both in the scene); `npm run e2e`, the Car
page (`e2e/parts.spec.ts`) and the effects in the game (`e2e/effects.spec.ts`).
