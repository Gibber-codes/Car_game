# 0019: Slopes pull on the car

_2026-12-03, no card. Gabriel, after his Recording `2026-12-03_21-21-55` ("not getting much sideways, not
turning enough" in the Stadium's loops): "maybe I should add some physics to the slope." This replaces
0015's "slopes do not pull on it" and 0017's tilt as looks only._

## What

- **The slope's pull (`slopePull` in `car.ts`).** The ground under the four wheels leans the car, nose up
  or down and to one side, and its weight pulls it down that lean: a climb holds it back, a descent
  hurries it, a bank pulls it to the low side. From each wheel's own height, which the sim already kept.
- **`car.slopePull`, 1.** How much of the weight pulls; 0 is none, as it was.
- **Not counted in the load between the wheels.** `ax` and `ay` stay the tyres' doing, as on a real
  banked bend, so the body's lean in the view is what the Player would feel.
- **Left on a slope with no pedals, the car stays put**: the rest at a crawl holds it, as it did.
- No ground counts as steeper than 0.7 (35°), so a wheel on a bank or a step up gives no wild shove.

Measured in the Stadium's right loop, held full over on its 10° lean: 1.10 g at 14 m/s (was 0.94), and
at 18 m/s a 34.5 m circle (was 40.5 m), which is the loop's own size.

## Why not

- **Banking as extra grip only**: it would not slow a climb or pull a car off a bank, and it is no simpler.
- **The road's own slope from the map** rather than the wheels' heights: the wheels' are already there,
  and they are right on a bank, at a join and with two wheels off the road.

## Open

- The ground does not press harder on the tyres in a banked bend (about 13% more grip at 0.75 g and 10°),
  and a crest does not lighten the car. The car never leaves the ground.
- Every Drift in the loops is changed. Felt on the phone by nobody yet.
