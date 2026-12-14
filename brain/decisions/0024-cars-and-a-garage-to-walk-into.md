# 0024: Five cars, and a Garage the Player walks into

_2026-12-09 and 10. Gabriel: "give me like 3 other cars and then a garage on the side of the stadium where
you can like hop out and walk around and hop into a different car... a normal car, a muscle car, and another
one". The same day he asked another chat to make the game's own car a normal one
([decision 0022](0022-the-road-car.md)); asked whether that one should replace the Hatchback, he said "Keep
the Hatchback"._

_2026-12-11: the Muscle car is now the drift car on a shorter wheelbase, and the one the game starts in
([decision 0025](0025-the-muscle-car-is-the-short-drift-car-you-start-in.md)); what follows of the V8 Muscle car is history._

## What was decided

- **Five cars** (`src/cars.json`, `src/parts/car/cars.ts`): the Road car (white; `src/tuning.json`'s car
  exactly, the one the game starts in and the Test drives page tunes), the Coupé (red; the saved drift car,
  `src/cars/drift-car.json`, exactly), the Hatchback (blue; 1.6, five gears, open diff), the Muscle car
  (yellow; 5.0 V8, four tall gears) and the Pickup (green; a 4.0 straight six, long and tall).
- **What lies over what.** The Road car says no numbers in the cars file: they are tuning.json's. Every other
  car says only what makes it itself, laid over the saved drift car, not over tuning.json. So tuning the Road
  car never shifts a knob another car leaves unsaid. A new Tuning key must go into both files.
- **The Garage is a place**, not a screen: a building at the bottom middle of the Stadium, its back to the
  wall, five numbered bays, open at the front. Its walls are solid. (The glossary's old Garage, a tuning
  screen with Engine swaps and Setups, was never built; if it is, it wants another name.)
- **Getting out and in** (the world, `src/world.ts`): one button, or F. In a car going under 2 m/s the Player
  gets out by the driver's door; on foot, beside a car, they get in. On foot it is first person (Gabriel,
  2026-12-11: "make it a first person view and give me like a joystick ... on the right side of the screen
  ... look around instead of the car controls"): the camera is the Player's eyes, 1.65 m up, and their figure
  is not drawn; a thumb on the left half is a joystick that comes to it and walks them forwards, backwards and
  sideways; a finger dragged on the right half turns them and tilts their view; the car's Pads are hidden. The
  keys still walk (W S, A D turn). Why a joystick that comes to the thumb: a phone's edge varies and the thumb
  should not hunt for it. Why the look turns the body too: the joystick's forward is where they look, as in
  any first-person game. A car stays where it is left and is solid, to the car driven and to the Player.
  Reset car puts the car in hand at the spawn and every other back in its bay.
- **Only the Coupé drifts by itself; the others slide when asked.** Gabriel drove them: "regular cars still
  drift", then of the Road car "i didnt want drifting to be completely removed... im holding down left and when
  i try to slide i go the other way". So the Hatchback, the Muscle car and the Pickup, as the Road car (decision
  0022), never slide by themselves and do slide, the way steered, when the Handbrake asks. In `src/cars.json`:
  no Feint, no Line lock, the stability help on grip, no spin guard once let loose (any guard of 0.5 or more
  wound the wheel against the held button), rear tyres that still hold 1.4 to 1.5 times the fronts once let
  loose (lower and they will not come back when let go), road grip making it twice the fronts on grip, and the
  slide held 2 s (`tractionHoldSeconds`). Swept by two sceptics, about 17,000 runs: asked, the wheel is never
  wound against a held button and the held Throttle never shut in the 3 s after.
- **A car can be started in by the address**: `/?car=coupe` (or `hatch`, `muscle`, `pickup`) puts that car
  at the spawn and the Road car in a bay. The phone test of the Burnout and tyre marks uses it, since the
  Road car has no Line lock.

## Why these and not others

- **One sim per car, the sim unchanged.** Each car is a whole Tuning, so the sim's interface (`createSim`,
  `stepSim`, `readSim`) stays as it was and the world is a thin layer over several of them.
- **Cars are solid through the map.** A parked car is a `Solid` on the place the driven car's sim is given
  (`withSolids`), so the sim's wall code stops it. The sim asks only about its four corners, which let a
  wider car pass over a narrower one, so the world also stands a wall for a frame against any corner of
  another car that is inside the driven one, and of a Garage wall (a side wall is 1.2 m thick, narrower
  than a car, so its end went between the corners). A sim that asked about more points would be the proper
  fix. A point in a box goes back out of the face it came in by only when that face is within 0.6 m
  (`IN_BY`); deeper, the nearest face, or a car astride a thin wall was thrown the wall's length.
- **A car left is stepped until all of it rests**: not only stopped, but its engine at idle, its body level
  on its springs and any knock on a wall cleared. Left the moment it stopped, it was heard revving and
  drawn leaning for as long as the Player walked.
- **The Garage's walls are drawn on their inside faces only.** The Chase cam sits 6.5 m behind the car, often
  outside the building; from there the walls are not drawn and it sees in.
- **The Player is held by what holds a car**, a raised road's edge included, so on foot they cannot step off
  the 8 where it stands 0.3 m up or more. The game starts on such a stretch; the way to the Garage is forward
  to the flat crossing and round.

## Left open

- A full Handbrake pull of 1.5 s with no Throttle from 70 km/h up takes each of the three past sideways and
  rolling backwards, as a real Handbrake turn would; the Road car does the same.
- A Clutch kick hardly moves the Hatchback's or the Pickup's tail, and the Muscle car's only at 30 to 50 km/h:
  rears that come back when let go are too grippy for a kick. Gabriel's call which matters more.
- After a long Handbrake turn the Hatchback's held Throttle can go dead for up to about 0.6 s while its open
  diff's inner rear spins down (the physics chat eased the wheelspin limit back in on 2026-12-11; it was up to
  1.3 s). A brake on the spinning wheel would end it; not built.

- The Muscle car does not spin its wheels off the line: rears that hold well enough not to drift will not
  break loose in first, whatever the wheelspin limit. The three's brakes are the drift car's (50 to 59 m
  from 100 km/h; the Road car stops in 32.5 m). Their cornering is close together (0.87 to 0.92 g).
- `carsFrom` checks each number's kind, not its range: a zero mass in `cars.json` would load.

- The whole trip (drive to the Garage, out, walk, in, off) is tested in pieces, never in one phone test.
- A Recording is one car's: getting into another ends and saves it.
- Not felt on a phone: the walk's speed, the hop button's place, the frame rate with five cars drawn.
