# 0005: The car drifts like Drift Lab, on four wheels

_2026-12-01_

**Decision.** Gabriel likes how LMA's "Drift Lab" (an LM Arena build, a browser RWD drift sandbox)
drifts, so this car takes its tyre, steering and assist calls, and keeps its own chassis. Where
these differ from the calls under [research/consensus.md](../research/consensus.md) made the same
morning, this decision wins.

- **Four wheels stay.** Drift Lab merges each axle into one wheel (a bicycle model); its feel comes
  from the tyre, steering and assists, not from that. The locked diff (0002), clutch, engine,
  lagged weight transfer and the Drift meter stay as they are.
- **Tyre curve:** one curve on the combined slip vector, the force pointing against the slide. It
  rises to its peak (a brush-model rise, 1 − (1 − s)³) and then levels off at a **slide grip**
  plateau, rather than falling away as the Magic Formula does. Slip is (vₓ − ωR, v_y) over
  max(|v|, |ωR|, 3 m/s). Knobs: peak slip angle 8°, slide grip 0.86 of the peak, grip 1.05, rear
  grip 0.94 of the front (the rear lets go first). Replaces the Magic Formula worked out from three
  feel numbers.
- **Load sensitivity goes** (Drift Lab folds it into grip and rear grip). Replaces "fixed, not a knob".
- **Steering:** 52° of lock (was 48°), turning at 260°/s; counter-steering and re-centring run twice
  as fast. Narrowing at speed stays but never takes counter-steer away (0004 stands).
- **Helps, each a knob, acting only at the edge:** self-aligning steer (0.6) makes the front wheels
  line up with the direction of travel when the Player lets go, like caster (this is the start of
  the Driver's **Drift hold**, so DSM-7 builds on it); spin guard (0.3) acts
  only past **45°** (was 50°); a wheelspin limit that cuts the throttle when the rears spin faster
  than the road (1 = off, the default; the consensus skipped it). No always-on yaw damping, no
  Handbrake grip cut.
- **Low speed:** the sideways force is capped at half of what stops that wheel's sideways slide in
  one substep, and only below about 3 m/s. Replaces "no lateral clamp" and the 4 m/s slip floor.
- **Starting numbers:** Drift Lab's "Balanced" preset. Its Beginner and Pro presets are worth
  copying as presets with DSM-18.

## Why

Gabriel drove Drift Lab and liked how it holds and catches a slide. The flat slide-grip plateau is
what makes a slide holdable; the 2× counter-steer rate and the caster-like return are what make
it catchable on keys and touch.

## Considered options

- **A bicycle chassis, as Drift Lab has:** half the tyre work, but `car.ts`, the locked diff and its
  tests would be rewritten, and the friend's Roblox car has four wheels, so the template would fit
  it less well.
- **The consensus as decided that morning:** Gabriel prefers Drift Lab's feel to a model he hasn't
  driven.

## If questioned

Drift Lab's table and knob defaults were read from its page on 2026-12-01; only ideas and numbers
are taken, rewritten here. The friend's `DriftController` (Roblox, read in Studio the same day) does
the same combined slip with sin·atan, an always-on auto counter-steer, yaw damping, a 0.35 spin cap
and a lateral clamp at every speed.
