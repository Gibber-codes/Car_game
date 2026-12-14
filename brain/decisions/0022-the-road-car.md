# 0022: The game's car is a road car; the drift car is kept whole beside it

_2026-12-10. Gabriel, in chat: "save the current car and then make it just drive like a normal car basically. Look
into how the sim is set up, if there's anything that needs to be improved that could make it drive a little more
normally."_

## What

- **`src/tuning.json` is the road car**, the one the game starts in. **`src/cars/drift-car.json` is the drift
  car**, the Tuning as it stood on 2026-12-09, whole. The drift tests (`test/sim.test.ts`, `tyre`, `curb`,
  `effects`, `sound`, `stadium`, `tilt`) read the drift car, so it is held to drive as it did;
  `test/roadCar.test.ts` holds the road car. The cars list (`src/cars.json`) lays its Garage cars over the drift
  car, and its Coupé is the drift car exactly.
- **Five switches in the sim, all off in the drift car** (0 in its file), each because no number could do it:
  - `car.steerGripEase` (1): the slip a Steer button asks for grows as the wheel is wound. All of it at once made
    a tenth-of-a-second tap 0.6 g and half the turn arrive in 0.10 s; slowing the wheel alone changed nothing at
    speed, where the fronts need only 3° to 6° of the lock.
  - `car.absRearSlip` (0.07): Anti-lock on the rears, eased as the fronts' is, never for the Handbrake. Brakes
    strong enough to use the tyres lock the rears without it, and the open diff's inner rear locks in a bend.
  - `driver.helps.stability` (1, from `stabilityDeg` 6): the stability help, a spin guard that goes by the rear
    axle's slip, not body slip (13° to 22° in a slow tight turn by geometry alone), so it can bite at 6°. Only
    while the Player has not let the rears loose (see "It still drifts when asked").
  - `driver.helps.overrideAt` (0.3): the Brake's Light band shuts the Throttle fully, in a slide too. At a share,
    Light Brake with the Throttle thumb down never stopped the car.
  - `driver.burnoutRpm` 0: no Line lock. Both thumbs down at a standstill was a Burnout by accident.
- **The road car's numbers** (the drift car's in brackets): a 2.4 litre four of about 165 hp, `2.4_NA_4cyl`
  (the 226 hp turbo); `clutchNm` 300 (450); `diff` open (locked); `steerLockDeg` 40 (52); `tyre.grip` 1.3
  (1.05); `steerGripDeg` 7 (8, the tyres' peak); `brakeNm` 5700 at `brakeBias` 0.76 (3400 at 0.7);
  `lowThrottle` 0.6 (0.7); `reverseHoldSeconds` 1.5 (0.5); `upshiftRpm` 5200 and `downshiftRpm` 2300 (6300,
  2600: the Driver's gears only); `handbrakeNm` 1000 (1500); helps: `feintSeconds` 0 (0.7), `tractionOffDeg` 90 (10),
  `stability` 1 from `stabilityDeg` 6 (none), the let-loose `spinGuard` 0.3 from `spinGuardDeg` 45 (the same),
  `roadRearGrip` 2 (1.15).
- **Sticky tyres, after Gabriel drove the first cut the same day** ("the turning is really bad i cant even turn
  at higher speeds"). That cut had `grip` 1.05, `steerGripDeg` 4.5 and `steerWindPerSecond` 2.5: calm, but a
  Steer button held one second at 100 km/h turned it 16° where the drift car turned 23° (11° against 22° at 180),
  since the drift car comes round by sliding. With 1.3, 7 and 5 it turns 24° in that second and 49° in two (the
  drift car 41°), at 1.25 g, a 64 m circle at 100 km/h (92 m), and still nothing spins. More than a road tyre
  gives; it is what makes on/off buttons enough.

## Why: what was measured

Each on the same script, drift car then road car, on flat tarmac, with the phone's on/off inputs.

- A quick left, right, left at 100 km/h on Mid, the last button held: the tail out 88° (a spin, the swap counted
  as a Feint and took the helps off) → 4°. Of Gabriel's own Steer-button swaps in two Recordings, 35 of 86 had
  counted as a Feint.
- Held Steer and full Throttle from 130 km/h: 88° → 3°. Full lock and full Throttle from rest: a donut at 15
  km/h → pulls away to 58 km/h. A slow tight turn had counted as a slide and stood the wheelspin limit aside.
- A held Steer button at 100 km/h: 1.00 g with the fronts on their peak → 1.25 g with a little left. A 0.1 s tap
  turned the car 5.1° → 2.5°.
- A weave of the buttons, ten swings of 0.8 s at 100 km/h on full Throttle: the tail out 34° and growing → 2°
  (`roadRearGrip` 2; at 1.25 it still built to 33° at 100 km/h, and at 1.5 to 45° at 170).
- 100 to 0 on the Hard Brake: 47.5 m at 0.90 g (the brakes ran out before the tyres) → 32.5 m at 1.35 g, straight,
  no wheel locked. Light Brake with full Throttle held: never stops → 81 m, as with the Throttle lifted.
- 0 to 100 km/h: 6.3 s with the wheelspin limit holding it back → 8.1 s with nothing held back.
- From 20 km/h with only Steer held: 95° round before it stops (the locked diff) → 177°.
- A Handbrake pull in a turn at 60 km/h: on round to sideways → 26° out and back, driving on. The Clutch kick is a
  jolt it drives through. Both stay the Player's own way to misbehave.

## A review's fixes, the same day

Three reviewers drove both cars. The drift car is unchanged: 51 drives against the sim at `3807abf`, every number
of every frame equal. Three faults in the switches, fixed and tested: rolling backwards in a forward gear (after
a wall) the spin guard held the Throttle shut and the wheel for seconds, so with `stability` it stands aside
there; `overrideAt` died with the wheelspin limit turned off; `feintSeconds` 0 still took a Feint one substep
long.

## It still drifts when asked, the same day

Gabriel drove the second cut and recorded it (`2026-12-10_12-08-46`): "i cant turn when trying to drift, i didnt
want drifting to be completely removed. im holding down left and when i try to slide i go the other way". He held
Steer left and the Throttle at 55 km/h and pulled the Handbrake; at 6° of rear slip the stability help wound the
wheel to full right and shut the Throttle, for 1.4 s of the 22, and the car went right.

So the help is at work only until the Player lets the rears loose. A Clutch kick or the Handbrake asks for a
slide, and from then the road car has the drift car's rules: the spin guard is `spinGuard` 0.3 past
`spinGuardDeg` 45 of body slip (the drift car's own numbers; the help's are now `stability` and
`stabilityDeg`), Throttle keeps the rears lit, and the slide stays the Player's for as long as the rears slide
past `stabilityDeg`. A second after they grip the help and Road grip are back. On his thumbs the wheel is now
never driven against the held button, and the Handbrake pull turns the car 134° to the left (the drift car 115°).
A pull of 0.3 s with Steer held swings the tail about 30° and comes back; 0.6 s and more goes round, as the
drift car's does. What was not asked for is still caught: the same held turn with no Handbrake stays under 3°.

A review drove it again (three agents, 2026-12-10). Fixed, each with a test in `test/roadCar.test.ts`:

- On an open diff the inner rear spins on in any turn on Throttle, and `lit` counted it: after a dab the help
  stayed away for 17 to 34 s, once for good. In the road car the rears count as lit only while they slide past
  `stabilityDeg`, or in a donut too slow to slide.
- Rolling backwards after a spin the rears read as spinning, and the wheelspin limit shut a held Throttle for
  2 to 4 s. Not in a car with the stability help.
- A Tuning from before `stabilityDeg` (the morning's Recording keeps one) crashed the sim: it goes by
  `spinGuardDeg`, as it did then.
- A fast weave (130 to 170 km/h, 0.5 to 0.7 s a side) still built to 20° to 45°: `roadRearGrip` 2.
- A Handbrake pull of half a second spun it: `handbrakeNm` 1000, so it swings about 34° and comes back. A pull
  of 0.9 s or more with Steer held still goes right round, as in the Coupé.

And two the cars session's sweep found, 2026-12-11: `held` asked for forward speed, so a car fully sideways at
50 km/h was not held and the help came back at full strength mid-slide (now speed over the ground); and the
wheelspin limit came back whole the frame `loose` ran out, with the inner rear still spinning, and shut a held
Throttle. The root of both that and the `lit` fault above: on an open diff the inner rear spins up in any turn on
Throttle, and the wheelspin was the two rears' average. Now (2026-12-11, after a /simplify review) an open diff's
wheelspin is the rear spinning least, each against its own road (`see`), and both work-rounds are gone; the
Throttle is dead under 0.03 s after a Handbrake turn in every car. A locked diff is measured as before. (Before
that: the limit eased back in as `loose` ran out, leaving under 0.4 s in the road car, up to 0.6 s in
the Hatchback, while the engine sheds its revs).

The road car keeps a slide on the Throttle in second, not in third at 50 to 70 km/h: 165 hp is too little.

Still not in the road car, on purpose: the Feint (it fired on a third of his ordinary Steer swaps) and the Line
lock. The Coupé has both.

## Left as it was, on purpose

- The tyres' `rearGrip` 1 and `peakSlipDeg` 8, `frontWeight`, `rollFront` 0.65, `yawInertia`: measured,
  none is the lever. Tyre load sensitivity was tried on a copy: `steerGripDeg` 4.5 gives the same calm with no
  code, and the two together only take grip away.
- Decision 0018's rule (all the Brake to the fronts in a slide the Player let loose) stays for the Handbrake and
  the Clutch kick: without it a Handbrake dab then Brake spun to 144°.
- `wheelspinLimit` 0.08, `selfAlign`, `tractionHoldSeconds`, `kickInPerSecond`, the last metre of a stop.

## Open

- Every number is a first guess. If it turns too sharply now, `tyre.grip` is the knob (1.25 measured: 1.17 g).
- With Manual gears off, Low Throttle (0.35) never leaves the Driver's reverse: it needs over 0.5 (old code, both
  cars). And reverse has no wheelspin limit. Not changed: Manual gears is the default.
- In Manual, Low in the wrong gear bogs for seconds, and fourth pulls harder than third from 20 km/h (the
  pull-away rule comes back under idle revs). Old code, both cars.
- The Garage's Hatchback, Muscle car and Pickup are laid over the drift car and still drift (Gabriel: "regular
  cars still drift"): the helps block that stops it was passed to the cars session, whose list it is.
- The phone tests that drift the starting car are the cars session's to move onto the Coupé.
