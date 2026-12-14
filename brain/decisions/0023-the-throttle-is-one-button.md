# 0023: The Throttle is one button

_2026-12-09. Gabriel: "get rid of the 3 different throttle controls and just make it the gas button"._

## What was decided

The Throttle has no Bands. A thumb on it is full Throttle, as W is on the keys. This undoes the Throttle's
half of [decision 0011](0011-one-thumb-per-side.md)'s bands (Low 35%, Mid 65%, High) and the addendum that ran
them across the right pad.

- **The Clutch kick** sends no Throttle of its own. The Driver revs a kick with none to the limiter, as C does.
- **The Handbrake** sends a fixed light Throttle with itself (`HAND_REVS`, 0.35, what Low sent). The one thumb
  has left the Throttle to pull it, so something must keep the engine turning while the clutch is out: at a
  standstill the Driver holds the revs at `launchRpm`, so letting go pulls away as from rest; on the move it
  holds about 4,300, so letting go onto the Throttle snaps the clutch in. Space on the keys sends none.
- **The Brake keeps its three Bands** (Light, Firm, Hard). He named only the Throttle.
- A `screenLayout.json` saved with the Throttle's band lines still loads; they are dropped.

## Why

Three heights on one button were three controls to learn, and he wanted one.

## What it costs

- The Player can no longer feather the Throttle on the phone. The Driver's own easing (the wheelspin limit,
  `pedalInPerSecond`) is all that softens it. If a car proves too abrupt, that is where to tune.
- The Driver's light-Throttle code in `sim/driver.ts` (the Low pull-away, `lowThrottle`, `lowRevCap`) now runs
  only for what the Handbrake sends and for old Recordings. It was left in: taking it out is a change to how
  the saved drift car drives, and belongs with the car physics.
