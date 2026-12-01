# Map redesign: grass, the Drift course, side roads, junction dashes, bumpers (2026-12-01)

Branch `claude/map-drift-course-f1c931`. The layout from above: [claude-map-drift-course-f1c931.png](claude-map-drift-course-f1c931.png).

## What changed

- Inside the tyre wall is grass now (`Place.ground: "grass"`); the 8 keeps a 3 m concrete **apron**
  each side (`Path.apron`). A place that doesn't say keeps concrete inside its wall, so the physics
  tests' yard is unchanged.
- The **Drift course** (10 m, 1 m curbs, about 320 m round) replaces the twisty track and its link.
  One closed route: a sweeper under the top wall, square across the 8 into the left loop, a carousel
  (13 m radius) round its middle, out across the 8, a sweeper along the bottom, across into the right
  loop, its carousel, and back across to the top. Each loop is entered and left with a flick the other
  way, so the carousels are linked S-bends. It never bends tighter than 7 m on the centreline.
- Two **side roads** (8 m): from the far end of each loop onto the course's carousel, leaning in off
  the 8 the way it's driven.
- **Yellow dashes** carry the 8's edge lines across every crossing and join (10 of them), in the plan
  and the game (`junctionMarks`).
- **Bumpers**: low black-and-white kerbs on the apron's outer edge, gapped where roads run through
  (`bumpers`), drawn on the plan and in the game.
- `surfaceAt` changed (aprons, the place's ground), so the car feels it: off the 8 it's 3 m of
  concrete, then grass at 0.55.
- Tests in `test/place.test.ts` hold the shape: the course is one closed route with no gaps, never
  folds or runs into itself, crosses the 8 four times (once per quarter), reaches both loops, the top
  and the bottom; each side road leaves the 8's centreline and ends on the course's; everything with
  its apron and a metre more is inside the wall; the dashes and bumpers are where they should be.

## Choices (smallest sensible, Gabriel wasn't asked)

- The course replaces the twisty track: both would need the left loop's middle.
- The course is closed, so it can be driven round and round; the side roads are the "off shoots".
- The squiggle wiggle along the bottom became a smooth sweeper: the space between the loops is only
  about 40 m across, and a wiggle there bent tighter than a 10 m road can take without its inside
  edge folding.
- The bumpers are look only: the car drives through them. Making them push (like the tyre wall's
  `wallReach`) is car work, outside the map part.
- The spawn didn't move; the car now starts right where the course crosses the 8's lower-left arm.

## Checks

`npm test` 160 passed, `npm run typecheck` clean. `npm run e2e` (port 5291): 28 passed, 1 failed: the
Drift-meter test, which fails the same way (2 of 3 runs) on the untouched base commit, so it's the
known flake from now.md, not the map. No `tools/check.py` in this project.

## Open

- Bumpers that push the car (sim, car part).
- Gabriel to drive it: are the carousels too tight at 13 m, is 10 m wide enough to slide?
- now.md's DSM-21 notes (twisty track's folding edge) are out of date: the twisty track is gone.
