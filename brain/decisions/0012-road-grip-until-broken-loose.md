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
