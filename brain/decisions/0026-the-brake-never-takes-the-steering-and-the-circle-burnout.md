# 0026: The Brake never takes the steering, and the circle Burnout

_2026-12-12, no card. Gabriel: "when I hit the gas and the brakes, or when I hit the brakes, I'm unable to turn.
It's like it locks up the tires completely... in first gear, I want to be able to hit the gas and the brakes and do a
burnout. Like one of those circle burnouts." Measured in the sim; every number is a first guess to be felt._

## What was decided

- **In a slide the Player let loose, the fronts keep an Anti-lock: `car.absSlideSlip`, 0.2.** They slip at most a fifth
  slower than their road, so Steer still turns the car. They used to lock there on purpose (decision 0018's addendum,
  2026-12-08). All the Brake is still on the fronts, so the rolling rears still straighten the car with the wheel let go.
  Muscle car, kicked at 45 km/h, Brake held a second: steered left or right it turned 15° or 3°; now 39° or -12°; let
  go, 14° (was 12°). It slows about as hard as before.
- **A circle Burnout: `driver.burnoutCircleSpeed`, 2.3 m/s.** Brake (Firm or Hard) and Throttle in first, with Steer held,
  under twice that speed: the rears spin and the Driver works the front brakes, off at that speed and full at twice it.
  The car comes round once in about 5 s and then turns steadily at 106° a second, the nose on a circle of 0.9 m and the
  tail 2.3 m (Coupé: 98°, 1.0 m and 2.5 m). With no Steer it is the Line lock's Burnout on the spot, as before.
- **The Road car keeps both at 0.** Its slide on the Brake straightens by itself; with the fronts steering (tried at 0.1),
  hands off from 80 km/h, it spun past 150° where it had stopped at 72°. The Hatchback and the Pickup take 0.2 from the drift car, and
  have no Burnout (`burnoutRpm` 0).

## Why not

- **`absSlideSlip` 0.1, as on grip**: more steering (48° and -25°), but Brake with the wheel held into the slide swings
  well past where it did (worst 66° out of a Feint at 70 km/h, against 44° at 0.2).
- **The Line lock with the wheel turned**: it holds the fronts whole, the car stands still and turns 2° a second.
- **A fixed share of front brake while circling**: 0.15 circles, 0.2 wavers, 0.3 stops the car, and where that falls
  depends on the grip. Aimed at a speed, it settles at every setting tried.

## Open

- Under 3 m/s on the Brake alone the fronts still lock, as a wheel must be held to stop the car.
- A hard slide (80 km/h on the Handbrake) goes right round on the Brake, as it did before: the angle is past saving.
- On the phone it is three fingers: the Brake is at the pads' far side from the Throttle, with the Clutch kick between.
