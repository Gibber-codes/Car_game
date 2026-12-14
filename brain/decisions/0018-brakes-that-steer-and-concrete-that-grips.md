# 0018: Brakes that still steer, and concrete that grips as road does

_2026-12-03, no card. From Gabriel's first Recordings with a Voice, on the phone: `2026-12-03_20-39-53`
("it feels like my turning isn't sharp enough. The wheels aren't catching.") and `2026-12-03_20-42-26`
("when I hit the brakes, I just lose all turning."). Every number is a first guess to be felt on the phone._

## What

- **Anti-lock on the front brakes (`car.absSlip`, 0.1; 0 is off).** On the Brake a front wheel is let
  slip no more than a tenth slower than its road, so it still steers. The brake is eased, never the wheel
  pushed. Not under `clampSpeed` (a wheel must be held to stop the car), nor in the Line lock. In the
  recording both fronts locked (slip ratio -1) in a bend and the car went straight on into the wall.
- **Brake override, a Driver help.** Driving on grip, the Brake shuts the Throttle. On the phone the
  Throttle thumb stays down while the other thumb brakes, and the engine pushed against the brakes: the
  car slowed at 0.2 g. Once the rears are loose (`Driven.loose`), with a Clutch kick, the Handbrake or the
  Line lock, the Throttle is the Player's again, so braking against it in a Drift still works. Off with
  the helps (`wheelspinLimit` 1 or more).
- **`tyre.concreteGrip` is 1, was 0.9.** The Stadium's floor is concrete and most of a drive is on it.
  Held full over on Low at 10.5 m/s the car circled at 0.76 g, 14.5 m, on concrete; now 0.85 g, 12.8 m,
  the same as on the road (decision 0014's number). The knob stays, and its test.

Measured after: Brake stamped on in a bend at 18 m/s with Throttle held slows at 0.6 g and the car keeps
coming round (yaw rate 0.44 rad/s, was 0).

## Why not

- **Less brake torque or more rear bias**: the fronts would still lock on a light inside wheel in a bend,
  and straight-line braking would get worse.
- **Anti-lock in the Driver, easing the one pedal**: the pedal's own easing lags, and the inside front
  locks long before the outside one. Per wheel, in `car.ts`, it is exact and never chatters.
- **More tyre grip everywhere** (`tyre.grip` 1.15: 0.93 g, 11.4 m): tighter still, but it changes how
  hard the rears are to break loose, so the drifting. Left for Gabriel to ask for.
- **An open diff** (0.94 g, 12.2 m on concrete): the locked diff (0002) costs about a tenth of the
  cornering on grip, but it is what holds a Drift.

## Addendum, 2026-12-08: in a slide the Player let loose, the fronts lock

_Since 2026-12-12 only in the Road car: in the others the fronts keep steering there ([decision 0026](0026-the-brake-never-takes-the-steering-and-the-circle-burnout.md))._

Gabriel's recording `2026-12-08_08-58-18`: "when the front tires lock up, they lose all their grip and then the
front would kind of slide back to the up straight", and he said he meant the Brake. Once the Player has let the
rears loose (`Driven.freed`, the same signal that takes road grip off), the Brake works on the fronts only, as in
the Line lock, and without Anti-lock: the fronts lock, stop steering, and the still-rolling rears pull the car
straight. In a held slide with the wheel over, braking stops it rotating at about 24°, where lifting spins it
past 50°. Braking on grip, the case above, is unchanged.

Why the rears too: with the old bias the rears locked first in a slide (they are already past their grip), and
locked rears keep a car rotating however the fronts are, so Anti-lock off on the fronts alone made no difference.

## Open

- Does braking against the Throttle on grip (before the rears are loose) matter to anyone? It is gone.
- The rears have no anti-lock; they did not lock in the recordings.
- If turns still feel wide: `tyre.grip`, as above.
