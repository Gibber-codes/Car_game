# Camera view (branch claude/camera-view-43243a), 2026-12-01

Gabriel asked only for "the camera view"; this is the smallest change that clearly helps a drift game.

## What changed

- The **Chase cam** now settles behind where the car is going, not where its nose points. Before, it
  sat behind the nose, so in a Drift it looked off into the grass on the inside of the turn and the
  road ahead swung out of view. Now it looks down the road with the car sideways in frame, the nose
  angled into the turn (`chaseHeading` in `src/view/scene.ts`).
- It swings at most 45° off the nose (`travelMaxDeg`), and only while the car goes forwards faster than
  2 m/s, fully by 6 m/s (`travelFromSpeed`, `travelFullSpeed`). In reverse, at a crawl, or sliding
  backwards in a spin, it stays behind the nose as before, so reversing never films the car from in front.
- Its numbers moved from a constant in `scene.ts` into `src/tuning.json` under `chase`, unchanged
  (distance 6.5 m, height 2.6 m, looks at 1 m, swings at 4 per second), with the three new ones.
- Two tests in `test/view.test.ts`: a car 35° sideways at 15 m/s is filmed from behind its travel with
  the car centred and its nose drawn to the left (fails on the old cam); and the limits (spin, reverse, crawl).

## Why this and not more

Drift games (and the Drift Lab feel of decision 0005) film the slide from behind the line, so the
angle shows. The camera always looks at the car, so the car never leaves frame; nothing else changed.

## Open

- All three new numbers are guesses: try them on a phone through a long Drift on the figure 8.
- At about 90° sideways the share drops to none as forward speed falls, so the cam drifts back behind
  the nose; fine for a spin, maybe odd in a very deep Drift. Worth a look on the phone.
- The glossary's Chase cam still has views (behind, bumper, high) to come (decision 0007); not built here.
