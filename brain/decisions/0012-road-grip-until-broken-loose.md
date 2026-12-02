# 0012: A road car's grip until the Player breaks it loose

_2026-12-02. Gabriel, in chat: "the feel of the car is off it doesn't drive like a normal car id like
the drifting to start after a clutch kick"; asked, he named a burnout whenever it gains speed, front
wheels that don't steer right at lower speeds and a floaty, unweighted car, and wanted a Drift to
start from a Clutch kick, the Handbrake or "whipping your back end", the **Feint**._

## What

- **Throttle never lights up the rears while the car grips.** The Driver's wheelspin limit is on
  (`wheelspinLimit` 0.08), like a road car's traction control: full Throttle from a standstill pulls
  away with the rears a little faster than the road, not a Burnout. It stands aside for
  `tractionHoldSeconds` (1 s) after a **Clutch kick**, the Handbrake or a **Feint**, and while the
  car slides more than `tractionOffDeg` (10°) rolling forward faster than the tyres' `clampSpeed`
  (never reversing or at a crawl), so a **Drift** once started is the Player's to hold.
  The Line lock's Burnout is untouched.
- **A Feint**: the wheel swung across after no more than `feintSeconds` (0.3 s) on the other side,
  faster than `feintSpeed` (8 m/s). Straightening out of a bend held longer is no Feint (a review
  found every swap counted, so any correction lifted the limit).
- **The rears grip as well as the fronts** (`rearGrip` 1, was 0.94), so full Throttle held through
  a corner keeps its line.
- **More steering at town speeds.** The whole lock is there up to `steerFullLockSpeed` (5 m/s, was
  3), and at speed the fronts turn up to `steerGripDeg` (13°, a new knob) past the way the front
  axle travels, a little past the tyres' peak, so held full over the car corners at about 0.9 g with
  a touch of understeer (was 3°: about 0.65 g, a 34 m circle at 50 km/h; now about 24 m).
  `steerSlipDeg` (3°) is now only where the rear counts as sliding. This replaces 0004's "never
  plough on past their grip".
- **The body leans on its springs** in the 3D view (`LEAN` in `src/view/scene.ts`): it rolls away
  from a turn, squats under Throttle and dives under Brake, from the acceleration the sim already
  uses to move the load (`Snapshot.accel`).

## Why

On touch the steering is on or off, so the lock at speed is the car's whole turning. And a car that
breaks loose whenever it gains speed gives no reason to kick the clutch: the kick, the Handbrake and
the Feint now each do something the Throttle alone does not.

## What it leaves open

- Every number is a first guess, to be tried on the phone. The Feint is the Driver's rule, not
  weight transfer: the tyres have no load sensitivity (0005), so moving the load side to side does
  not by itself lose the rears' grip.

## Later the same day: the lock tapers from 2.5 m/s, not 5 (DSM-35)

_Gabriel, with the tyre smoke on: "the tire also are loosing traction to quickly noticeable with the
front tires at lower speeds"; shown the numbers, "Fix the steering"._

With the whole lock there up to 5 m/s, the taper above it (`steerLockDeg` x (`steerFullLockSpeed` /
speed)^2) still gave 36° of lock at 6 m/s against a tyre peak of 8°: held full over between 18 and
36 km/h the fronts ran at 20° to 46° of slip, scrubbing the speed off (from 6 m/s on 30% Throttle the
car fell to 2.9 m/s and came 139° round in 3 s). `steerFullLockSpeed` is now **2.5** (9 km/h): the
lock is down to `steerGripDeg` by 5 m/s, the fronts stay under about 16° from 18 km/h up, and the same
turn keeps 6.1 m/s and comes 165° round. Two tests in `test/sim.test.ts` hold it.

- The same number is where the Driver's self-aligning steer and spin guard begin, so both now act
  from 9 km/h instead of 18 (it was 3 m/s before this decision). Every other test passed unchanged.
- **Still open, not touched:** below about 11 km/h the number makes no difference and a full-lock
  turn nearly stalls the car (from rest on 30% Throttle it reaches 0.1 m/s; on full Throttle 1.7).
  Likely the locked diff (0002) scrubbing in a 2 m circle with the wheelspin limit cutting Throttle.

## And then: no taper at all, and the helps get their own speed (DSM-35)

_A review found the 2.5 had only moved the ploughing down to 11 to 18 km/h; Gabriel: "Yes, drop it"._

- **The lock no longer shrinks with speed.** Above a crawl the fronts turn `steerGripDeg` past the way
  the front axle travels, and that is the whole rule: as the car comes round, the lock follows, all 52°
  of it in a turn tight enough. `steerFullLockSpeed` is now **1** m/s and only a floor, where a tyre
  barely moving has no line of travel to go by. Held full over, the fronts stay under 19° of slip from
  11 km/h up (they ran at 30°).
- **`driver.helps.fromSpeed` (5 m/s)** is where the self-aligning steer and the spin guard begin. They
  had used `steerFullLockSpeed`, so every steering change moved them (3, then 5, then 2.5); 5 is where
  they were before this card.
- **What it did not fix:** a full-lock turn below about 18 km/h still loses its speed (from 14 km/h on
  30% Throttle it ends at 0.9 m/s, 117° round; it was 0.4 and 93°). Measured with the diff open it keeps
  2.1 m/s and comes 150° round, so it is the locked diff (0002) dragging one rear tyre against the other
  in a 2 m circle, not the steering. From a standstill with the wheel full over, full Throttle reaches
  1.7 m/s in 3 s; with the diff open or the wheelspin limit off, about 5. Left as it is: Gabriel's call.
