# A locked diff, not a limited-slip one

The plan's first guess was a limited-slip diff. DSM-3 builds a locked (welded) diff instead, with an
open one as the other choice in the Tuning (`car.diff`). A limited-slip diff couples the two rear
wheels through a stiff link; stepped at the simulation's 120 substeps a second it chatters, the way
the wheels did before each wheel's spin was solved with its brake inside (DSM-2). A locked diff turns
both rear wheels as one axle, solved the same way, so it is stable; it is also what many drift cars
run. Decided 2026-11-30; Gabriel said yes when merging DSM-3.

## Considered Options

- **Limited-slip:** the plan's guess and the gentlest on the road, but it needs its own implicit
  solve to stay stable. Worth it only if the locked diff feels wrong on the phone.
- **Open:** kept in the Tuning; it spins the inside rear wheel away in a Drift.
