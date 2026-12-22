# 0009: The Clutch kick is only a faster clutch

_2026-12-01. The clutch-kick job (`claude/clutch-kick-f45030`, f2273fb), merged into `dev` by the
control chat._

## What

- Held, the Clutch kick takes the clutch out and holds full Throttle. Let go with Throttle held, the
  clutch snaps in at `driver.kickInPerSecond` (40, about 25 ms) and the flywheel's spin jolts the
  rears. There's no extra force.
- Let go without Throttle, the clutch waits until the revs fall to the road's, then comes in at the
  Driver's usual rate, so an aborted kick doesn't jolt.
- On a keyboard it's C, held; let go with W held for the snap.

- The aborted kick's wait also ends once the revs are near idle, or when the pedal that drives is
  pressed. In the Driver's reverse (automatic gears), the kick does nothing, because Throttle is the
  brake there (review fix, 3dd5c96).

## Why

The jolt is the engine at redline meeting the road, so it is stronger in low gears and from higher
revs, as in a real car. At 26 m/s in third, a kick peaks at 78° of Drift against 27° without it.
Letting the clutch in at the Driver's rate from redline still spun the rears by accident, so the
abort waits, which costs up to a second coasting.

## Open

- 40 and the abort's wait are guesses until felt on a phone.
- C stays the Clutch kick (Gabriel, 2026-12-01, DSM-34): the Chase cam views (DSM-5) take
  another key (Z).

## Addendum, 2026-12-03: the Driver lets it in on any Throttle

Gabriel's recording: let go onto the Low band, the clutch never came back in, since Low held the revs at
the limiter the abort waited on. Now a let-go onto any Throttle counts: the clutch comes in at once, at
`clutchInPerSecond * (kickInPerSecond / clutchInPerSecond) ^ throttle`, so Low is gentler and High is
the 40 snap as before. Only a let-go with no Throttle at all waits for the revs.
