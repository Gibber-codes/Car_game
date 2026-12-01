# 0004: Steering is limited by what the front tyres can use

_2026-11-30_

**Decision.** Above 3 m/s the front wheels turn no more than about 6° (`steerSlipDeg`) past the
direction the front of the car is travelling; below that the Steer buttons give full lock. The limit
only removes lock, so counter-steering a slide still has full lock. The front takes 65% of the
sideways weight shift (`rollFront`), so the car understeers at the limit.

**Why.** The Steer buttons are on or off, so held full over at speed the old car turned the fronts to
30°, well past the tyre's peak (about 10° slip). They ploughed at 40-55°, scrubbed speed and left the
car sliding 15-25°. A real driver's hands do this job; with buttons the sim has to. Drifting is still
possible: the Handbrake and power break the rear loose, and counter-steer keeps full lock.

**Reversing (2026-12-01, 346a381).** The limit uses `Math.abs(forward)`, so reverse gets the same
lock as going forwards at the same speed. The travel-direction limit stays, measured the other way
round when reversing (a rolling wheel's slip is against its line of travel either way).

**If questioned.** Raising `steerSlipDeg` or lowering `rollFront` makes the car turn in harder and
spin sooner. Check the grip tests in `test/sim.test.ts` before changing them.
