# Clutch kick: three review fixes (2026-12-01)

Branch `claude/kick-review-fixes-df6423`. Fixes from the review of `main..dev` before promotion.

## What changed

- **Settling no longer sticks** (`src/parts/car/sim/driver.ts`). After a kick let go without
  Throttle, the clutch waited while the revs stayed above the road's + `blipRpm`. Near a standstill
  the road turns the engine slower than idle, so that never came true: kick, let go, brake to a stop,
  hold Brake, and the Driver went into reverse with the clutch stuck out, revving at redline, the car
  not moving. Now settling also ends once the revs are within `blipRpm` of idle, or when the pedal
  that drives is pressed (Brake, in the Driver's reverse). Test: "let go without Throttle and braked
  to a stop, the clutch stops waiting".
  - The review's own example (4th at 8 m/s) was not actually stuck: idle (900) is already below the
    road's 1091 + 500 there. The real stuck case was the near-standstill one above.
- **The kick does nothing in the Driver's reverse** (chosen over "no snap"): there Throttle is the
  brake, and a kick would hold full throttle and snap redline into reverse. Simplest and safest.
  Manual gears' reverse is unchanged (its pedals aren't swapped). Test: a reverse run with the kick
  then Throttle equals the same run without the kick.
- **Throttle's pressed look from one place** (`src/parts/hud/controls.ts`). `holdable` takes
  `alsoDown` and owns the `down` class; the kick's slide calls its `show`. Before, lifting a second
  finger off Throttle cleared the look while a finger slid from the kick still held it. e2e test in
  `e2e/phone.spec.ts`.

## Left alone

The C key (DSM-34, Gabriel's call).
