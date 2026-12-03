# 0014: Corners like a road car: fronts at their peak, the rears held until let loose

_2026-12-03. Gabriel's recording `2026-12-03_08-44-00`: "it feels like my turning isn't sharp enough
I'm not trying to loose traction I'm trying to make it feel like a normal car"._

## What

- **`car.steerGripDeg` is 8, was 13.** The fronts turn to their peak slip (the tyre's `peakSlipDeg`,
  8°) past where the front axle travels, not past it. At 13° they scrubbed at 91% of their grip.
- **Road grip, a new Driver help (`driver.helps.roadRearGrip`, 1.15).** Driving on grip, the rears
  hold 15% better than their own grip, as a road car's stability control keeps its tail in line. Only
  the Player's own moves take it off: a Clutch kick, the Handbrake, a Feint, the Line lock, or Throttle
  lighting up the rears (a donut on Throttle alone). A slide the Player started keeps it off for as long
  as it lasts (`Driven.freed`); a slide on its
  own does not, so a car pushed a little too far is caught rather than snapped into a spin. It comes
  back over `tractionHoldSeconds`, never at a jump, and it is off with the wheelspin limit (`wheelspinLimit`
  1 or more, the helps off). The Driver works it out (`Driven.rearGrip`); `car.ts` applies it.

Held full over on Low at town speeds the car now corners at 0.84 to 0.90 g on tarmac, from 0.73 to
0.80: a normal road car's 0.85 to 0.95. At the same speed the circle is about 13% tighter.

## Why not the simpler ways

- **Fronts at their peak alone** made the car oversteer: nine tests failed, full Throttle in a corner
  spun it to 37°. Only the understeer of the scrubbing fronts had been keeping it straight.
- **More rear grip everywhere** (`tyre.rearGrip` 1.1) kept it straight but took the drifting away: the
  Burnout, the Clutch kick's jolt and the spins failed.
- **Road grip that came off with any slide** (the wheelspin limit's `loose`) snapped the car into a
  spin whenever a corner pushed it past `tractionOffDeg`: the grip went just as it was needed.

## Open

- 8 and 1.15 are first guesses, to be felt on the phone.
- The fronts no longer scrub, so on Low the car keeps or gains its speed through a turn, where it
  used to slow and tighten. If turns still feel wide, ease off; or the next lever is turn-in, which
  takes about 0.4 s to reach the full turn because the lock follows the car round (0012).
- 0012's "about 0.9 g" for 13° was not what the sim did: measured, 0.75 g.
