# Map redesign: grass, the Drift course, side roads, junction dashes, solid bumpers (2026-12-01)

Branch `claude/map-drift-course-f1c931`. The layout from above: [claude-map-drift-course-f1c931.png](claude-map-drift-course-f1c931.png).

## What the map is now

- **Grass** fills the tyre wall's inside, right up to the 8's edges: no concrete anywhere
  (`Place.ground: "grass"`; a place that doesn't say keeps concrete, so the physics tests' yard is
  unchanged). `Path.apron` is still supported, unused.
- **The Drift course** (10 m, 1 m curbs, about 380 m), after Gabriel's sketch, one long irregular route
  from the 8 back to the 8: off the top of the left loop, right along the top wall into a hook, down
  through the gap and across the 8 into the right loop, where it **loops over itself** (down, swinging
  out right round the loop's middle, up and back across its own way in), across the 8 and wiggling back
  along the bottom, across the 8 again, three linked **S-bends** through the left loop's middle (8.5 m
  arcs, the heading swinging 60° either way), and onto the 8 at the left loop's far end.
  No bend is tighter than about 7 m on the centreline, so its inside edge never folds.
- **Two side roads** (8 m): from the top of the left loop's far end into the S-bends, and from the
  right loop's far end into the loop's swing out right.
- **Yellow dashes** carry the 8's edge lines across every crossing and join (`junctionMarks`), on the
  plan and in the game.
- **Bumpers**: tyre barriers, 1.6 m deep and three tyres high, standing 5 m off the outside of the 8's
  loops on the grass (`Path.bumpers`), gapped where a road comes near and kept 3.8 m off the wall.
  **Solid**: `pastBarrier` in the map gives how far a point is into the wall or a bumper and the way
  out, and the car's `pushOff` and bump stop use it in place of the wall alone, so a bumper pushes
  with the wall's spring, damper, scrape and give. 1.6 m deep so a corner pushed in (at most the 0.45 m
  give plus a substep) never comes out the far side.
- **Spawn** moved to the other straight (up and left through the crossing), which leads into the left
  loop, which turns left: see the Drift meter fix below.

## Changes outside the map part

- `src/parts/car/sim/car.ts`: the wall push and bump stop ask `pastBarrier(place, …)` (map) instead of
  the ellipse alone; the push runs whenever the Tuning has a wall, with or without a place's wall.
- `e2e/phone.spec.ts`: the two Reset tests checked the car went towards +x; they now check it went
  forward along its starting heading, the same check whichever way the spawn faces.
- `test/sim.test.ts`: a bumper test on its own ring-road yard: straight at bumpers at 15 m/s the car
  stops on the road's side; without them the same run goes well past.

## The Drift meter fix (why the control chat took the first merge out of dev)

The first version made "the Drift meter shows…" fail every time: in the page the car steers late (at
about 23 m/s), ran off the end of the up-and-right straight across grass and into the tyre wall, which
ends the Drift. On the old map the whole space was concrete. The fix kept: the spawn on the mirrored
straight, whose loop turns the way the test slides, so the car stays on the 8. (A concrete run-off on
the outside of the loops helped too, but Gabriel asked for grass to the edge, so it is gone; with the
new spawn and the bumpers the test passed 6 of 6 runs alone and in two full runs.)

## Choices (smallest sensible; Gabriel wasn't asked)

- The course is open, joining the 8 at both ends, so it is one route as in the sketch.
- The sketch's "small loop" in the right lobe and its "swing out right" are one loop: a 10 m road
  needs about 20 m across to loop over itself, which leaves no room in the lobe for a second swing.
  It crosses itself once, square enough to drift through.
- The sketch's S-bends are linked arcs, as tight as a 10 m road can go (8.5 m radius).
- Bumpers only on the outside of the 8's loops (where a car slides out), not along every edge, so the
  course and side roads stay open; the inside of the loops is open grass.
- The course crosses the 8 three times between its ends (the sketch's two, plus the one the loop's
  exit needs).

## Checks

`npm test` 162 passed, `npm run typecheck` clean, `npm run e2e` (port 5291) 29 passed; the Drift meter
test alone 6 of 6. No `tools/check.py` in this project.

## Open

- Gabriel to drive it: the new start (the other straight), whether the S-bends and the loop are too
  tight at 10 m wide, whether the bumpers sit well at 5 m.
- now.md's DSM-21 notes (twisty track's folding edge) are out of date: the twisty track is gone.
