# 2026-11-30 · no-card · normal driving grips like a road car

2026-12-01 05:33–05:44 UTC (2026-11-30 evening local), 11 active minutes, branch `claude/normal-driving-cd13eb`, commits cdda7e0..16fa977 (one commit)

## What changed

- The car now grips and turns like a road car at normal speeds, before any drifting.
- Speed-sensitive steering (`src/sim/car.ts`): full lock below 3 m/s; above that the front wheels
  turn no more than about 6° past the way the front of the car is travelling. The limit only takes
  lock away, so counter-steer in a slide still gets full lock.
- Tyres (`src/tuning.json`): grip now peaks at about 10° of slide and about 15% wheel slip, instead
  of rising out to huge angles. Load sensitivity raised to 0.2.
- New setting `rollFront`: the front takes 65% of the sideways weight shift, so the car pushes wide
  at the limit rather than spinning.
- Brakes 2400 → 3400 Nm (about 0.85 g, straight, no lock-up). Steering lock 30° → 32°.
- Engine braking (`src/sim/engine.ts`): a closed throttle adds drag (`pumpingPerKrpm`), about
  1 m/s² when lifting off at 25 m/s.
- Rev-matching (`src/sim/driver.ts`): the Driver blips the throttle on each shift; before, a
  downshift under hard braking dragged the rears to 25–35% slip.
- Seven new grip tests in `test/sim.test.ts` (steady corner holds small slip and never spins,
  fronts never slide past their grip when held full over, wider turn at higher speed, straight
  braking, lift-off slows the car, among others).
- Measured before → after: steady-corner body slip at 15–25 m/s 13–15° → 3–4°; at 35 m/s 23–25° →
  about 6°; braking from 30 m/s 0.59 g → 0.83 g; 0–100 km/h 6.5 s → 6.55 s.
- Brain notes written but **not committed**: `brain/now.md`, `brain/log.md` and the new
  `brain/decisions/0003-speed-sensitive-steering.md`. Why they were left out of the commit is unknown.

## Decisions and why

All Claude's, made without asking: the brief said Gabriel was not watching and to make the smallest
sensible choice.
- Limit steering by what the front tyres can use (decision 0003). The Steer buttons are only on or
  off, so held at speed they put the fronts at 30°, far past the tyre's peak; they ploughed at
  40–55° and the car slid 15–25°. A real driver's hands do this job; with buttons the sim must.
- Front-biased roll (`rollFront` 0.65) so the limit is gentle understeer. Settled at 05:40 after
  probing 5° and 6° slip allowances and a lower full-lock speed.
- Rev-match blip added after a new braking test failed at about 05:41 with the rears slipping.
- Drift-specific tuning left for later, as the brief asked.

## What's left

- Nobody has driven it on a real phone yet.
- The drift tuning (Handbrake, power oversteer) must be rechecked against these grip numbers.
- Commit the three brain files, then merge (the control chat merges the branch); pushing is Gabriel's call.
- Power-on full-lock slaloms still slide 40–60° (05:39–05:40); Claude judged that as "pushing it".

## Cards touched

None. The job ran without a card; no card was read or changed.

## How the session went

- A single autonomous job from a control chat; Gabriel gave the brief and was not in the loop.
- Quick and well measured: Claude read the sim, wrote a probe to measure the car before touching
  anything (05:35), and kept every change tied to numbers.
- About a minute lost at 05:35–05:36 on three failed commands getting the probe's output into a
  file (a scratchpad path that did not exist, then a broken tail edit).
- Tuning ran in short probe loops (05:37–05:40) trying slip allowances, roll share and full-lock speed.
- The new tests did real work: at about 05:41 two failed, and tracing them found the downshift
  dragging the rears, which led to the rev-match fix.
- Finished with unit tests, typecheck and the 15 phone tests all passing (05:44).
- The feel of the car, the whole point of the brief, rests on numbers only; "feels like a real
  car" is untested by a person.

## Try next time

- Give a feel brief a target in numbers up front (for example "steady corner under 5° slide,
  braking near 0.8 g"). Claude had to invent these at 05:35; agreed targets would make the
  result easy to check.
- Keep the probe as a checked-in script (say `tools/probe.ts`). It was rebuilt in the scratchpad
  here, cost three failed runs, and will be needed again for the drift tuning.
- End jobs with a "commit the brain notes too" step, so `now.md`, `log.md` and decisions don't sit
  uncommitted after the code commit, as they do now.
