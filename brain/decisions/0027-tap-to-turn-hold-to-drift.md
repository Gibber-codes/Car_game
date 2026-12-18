# 0027: Tap to turn, hold to drift

2026-12-12, no card. Gabriel, with a recording: "when im going faster my turning dosent work quit right im pushing left
and the turning radius maxes out less and less the faster i go... you kind of like you have to flicker it to do the
normal turning, but then if you hold it, it like turns more." He asked for other games first, then said to build it.

## What was wrong

A Steer button is on or off, and the car gave all its grip to it within a quarter of a second: a tap and a hold did
nearly the same, and holding on gave nothing more. At 90 km/h that is about a 56 m radius, and it widens with the speed
squared. Turning the fronts further makes it wider still (they scrub), so more lock was never the answer.

Other games: BeamNG winds a key's steering on more slowly as the cornering force builds, and faster to catch a slide;
GDSim limits steering at speed and lets go of the limit as the car slides; Trackmania players tap. None found makes a
hold turn more than grip allows. The nearest is CarX as a BeamNG player describes it: it counter-steers for you and the
keys move the drift angle.

## What it is

In the Muscle car only, until he has driven it:

- **Tap**, under 0.2 s: the wheel winds on gradually (`driver.steerWindPerSecond` 2.5, `car.steerGripEase` 1), so it is a small turn.
- **Hold**, with the Throttle down: a **Held turn** (`driver.heldTurn`). The back is thrown out (below) to about 30°, 37° at its furthest,
  and the Driver holds it there with the rears' grip, the fronts at their best slip (counter-steer, past a few degrees).
  All four tyres hold 1.5 times their own while it lasts. None below 29 km/h, all of it from 47.
- **Let go**: the fronts keep a little of their pull, so the car goes on to where its nose points and is straight in about a second.
  The other button swings it out the other way. The Throttle lifted or the Brake brings it in line, still turning.

A Clutch kick or the Handbrake still lets the rears loose. With the button held the way the car turns, it takes over as they are let go
(below); steered out of it, or not at all, the slide is the Player's.

## The throw (the same day)

The first version waited 0.4 s and eased the back out over half a second: at 90 km/h the fronts never turned past 7.5° and the
back was only 10° out after a whole second. Gabriel: "my thoughts were if i was going that fast and i appositely yanked the
steering to one side the tires would turn more and throw the car out." So:

- It begins at 0.2 s and asks for the whole angle in 0.1 s.
- Until the back is out the fronts turn in up to twice as far past the way they travel (about 13° at 90 km/h) and bite `throwGrip` (2)
  times as hard, and the rears keep as little as 0.4 of their grip. All of it fades as the back reaches the angle, so it is caught.
- The back is 25° out 0.7 s after the press, where it took 1.5 s.
- Flicked one way and held the other above 47 km/h it is thrown out that way and caught too. That was a Feint, and with the button
  kept held it went right round; in this car there is no Feint above that speed with the Throttle down. How far it goes is below.

## At slower speeds, and tighter in a Drift (the same day)

Gabriel: "no im thinking at slower speeds and have it turning further whale your drifting as well". At 50 km/h a held button went round
28 m, and in a Drift begun with a Clutch kick at 80 km/h the nose swung round while the car ploughed on, about 56 m round, into a spin.

- The whole of it from 47 km/h instead of 72, and the grip in it 1.5 instead of 1.3.
- It takes over a slide the Player started while the button is held into it.
- The wheelspin limit is off in it. It starved the Throttle, and the car bogged from 90 km/h to a crawl; now, held on and on, it settles
  in a steady Drift at about 42 km/h, 27° out and 7 m round.
- Swung across, the rears grip until the car has come through straight and only then let go, and the throw eases off by where the back
  will be in 0.2 s. Without that a half-second flick at 50 km/h put it 77° out; now no flick, swap or weave from 40 to 130 km/h passes 40°.

## Why the extra grip

With the back out but no more grip, the nose turned and the car did not: let go after 1.2 s from 90 km/h it had gone round
20° where it used to go 31°. It is the same kind of help as Road grip (decision 0014). `heldTurn.grip` 1 takes it off.

## What it costs

- A long fast bend on one held button is a Drift now; on grip it is tapped.
- It slows the car, from 90 km/h to about 60 in three seconds and 42 in six.
- A tap must be short: a press of 0.3 s is already a small step out, and half a second a Drift.

## Armed by a tap of the Brake (DSM-57, 2026-12-17)

Gabriel: “if you tap the brakes, then it activates the quicker turning. Otherwise, it drifts like the other car.” So in the
Muscle car tap and hold is armed for 2 s after the Brake is let go (`heldTurn.armSeconds`). Unarmed it steers exactly as the Coupé:
the wheel wound as the drift car's (`heldTurn.unarmed`, 5 a second and no grip ease), no Held turn, and its Feint back. A Held turn
begun while armed goes on while the button is held, past the 2 s: dropping it mid-slide would spin the car.
He chose a few seconds over “until the turn ends”. `armSeconds` 0 is always armed, as before (every other car, and old Recordings).
