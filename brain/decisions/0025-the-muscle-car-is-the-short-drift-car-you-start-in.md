# 0025: The Muscle car is a short drift car, and the one the game starts in

_2026-12-11. Gabriel: "make the muscle car the car that you start with, but make it a little bit shorter,
like a Miata, and give it a locked rear differential. Make it like the first car. Give it its physics, and
then we'll work from there." Asked, he chose the Coupé's drift physics (the first car's), a shorter
wheelbase and not only a shorter body, and the Road car kept in the Garage._

## What was decided

- **The Muscle car is the drift car on a Miata's wheelbase.** Its entry in `src/cars.json` says only
  `wheelbase` 2.3 (the Coupé's is 2.5) and `yawInertia` 2120 (2500 scaled by the length squared); every other
  number is `src/cars/drift-car.json`'s: the 2.0 turbo four, six gears, the locked diff, the Feint, the Line
  lock, the drift helps. The body is built round the wheelbase, so it is 3.9 m long, a Miata's length. It
  keeps the muscle body and its yellow; its `lean` of 1.3 is gone with its weight.
- **The game starts in it.** `src/cars.json` says `"start": "muscle"`; `cars.ts`'s `startFrom` reads it
  (refusing an id that is no car) and `main.ts` puts that car first with `startingIn`, then any car the
  address names (`/?car=road`). The cars' order in the file is unchanged, because `carsFrom` needs the Road car
  first: it is `tuning.json`'s car.
  The Muscle car's own bay stands empty at the start; the Road car is in the next.
- The V8 Muscle car of [decision 0024](0024-cars-and-a-garage-to-walk-into.md) is gone; its grip-car tests
  became the Hatchback's and the Pickup's, and the world's tests of "a car with its own engine and gearbox"
  and "a wider car" now use the Pickup.

- **The Test drives page tunes the car the game starts in** (Gabriel, asked, "Yes, the Muscle car"). Its Save
  puts a changed number among that car's own in `src/cars.json` (`src/drives/carSave.ts`'s `carsWith`, PUT
  `/api/cars` in `tuningSave.ts`), and drops one put back to the drift car's, so the car still says only what
  makes it itself; a gear's ratio is said as the whole list. The Road car is still saved to `tuning.json`. The
  cars file is written as it was (`carsText`: a group of plain numbers on one line while it fits in 120).
- **The tests do not hold the numbers the page saves** (2026-12-12). `test/cars.test.ts` drives the Muscle car with
  those at the drift car's, so it holds what the shorter wheelbase does, and tuning the car does not fail it.

## Why

Gabriel wants to work from the first car's feel in a smaller car. Laid over the drift car, the Muscle car
changes only where it says, so the two drift cars differ by length alone and anything he tunes next shows
against the Coupé.

## Measured

On the Handbrake at 72 km/h the Muscle car is 45° out 0.68 s into the pull, the Coupé 0.72 s. Turn-in at 60
km/h is the same (0.60 rad/s half a second in). 0 to 100 km/h within half a second of the Coupé.

## Open

- The muscle body drawn on a 3.9 m car keeps its long bonnet; it may want a body of its own.

## Since 2026-12-17: the Geo Metro

It wears the Geo Metro from the Mobile Mechanic videos, in the Metro's own red (`#c33030`), not the muscle body in
yellow. It was first stretched to the sim's track: 10% wider and taller, 3% shorter, its sides 12 cm past what hits a
wall, and Gabriel said it did not look like the right car. Now it is in its true proportions, sized by the wheelbase,
which also brings its sides within 2 cm of what hits. Its wheels are drawn 9 cm nearer the middle than the sim has
them, so a tyre mark runs that much outside its tyre. How it drives is as it was.
