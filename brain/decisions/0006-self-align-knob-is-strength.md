# 0006: The self-aligning knob sets how fast, not how far

_2026-12-01, DSM-17._

**Decision:** `driver.helps.selfAlign` (0–1) scales the rate at which the front wheels line up with the
front axle's direction of travel when the Player lets go. They always line up all the way.

**Why:** Lining up only 0.6 of the angle left the fronts past their peak slip, sliding and pushing the
nose out, and the Handbrake flick spun. With the knob as strength the flick is caught at 0.3, 0.6 and
1. Decision [0005](0005-drift-like-drift-lab.md) gave the knob but not its meaning.

**How to apply:** DSM-7's Drift hold extends `selfAlign()` in `src/sim/driver.ts`. Its return rate
(`steerReturnPerSecond`, now 10 locks a second) also applies toward a slide, so counter-steer reaches
the wheels' 2× rate.
