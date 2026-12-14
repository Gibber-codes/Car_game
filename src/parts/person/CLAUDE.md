# Person

The Player on foot: out of the car, walking about the Stadium and its Garage, and into another car. This
folder is how they walk and how they look. The rest is not here: the world (`src/world.ts`) holds the
Player, steps them while they are on foot by the joystick and the look pad (the HUD's `foot.ts`) and the keys
(W and S walk, A and D turn; the Handbrake's light Throttle is no step) with the parked cars solid, and says
when they may get out and into which car (`hop`, `hopOf`); the scene (`src/view/scene.ts`) is first person
on foot (Gabriel, 2026-12-11): the camera is their eyes, `EYE` up, looking along `yaw` and `pitch`, and the
figure is never drawn; the hop button is the HUD's (`src/parts/hud/hop.ts`).

- `walk.ts`: the walking, pure, as the car's sim is: no three.js, no page. A `Person` is where they stand
  (`x`, `y`, the car's frame: +y left, +yaw counter-clockwise), the height of the ground under them (`z`),
  the way they face and look (`yaw`), how far up they look (`pitch`, at most `WALK.lookUp` either way), their
  pace (`speed`, m/s, backwards negative), their pace sideways (`side`, to their left positive) and how far through a stride
  they are (`stride`, radians, 0 to 2π). `standAt` puts them down at rest on the ground nearest a height
  (the lowest if none is said, the map's `groundFor`). `stepPerson` takes them on by `dt` seconds for the
  `Steps` asked (`turn`, `walk` and `side`, each -1 to 1, on a slant never past the jog; `turnBy` and `pitchBy`,
  radians at once, from the look pad): turned, the pace eased, moved, put back out of anything
  solid and stood on the ground nearest the height they were at (the map's `heightAt`), so on a bridge
  they stay on it and under it they stay under. `clearAt` says whether a body would have room at a spot:
  somewhere to get out of a car. `WALK` holds the numbers, each a first guess: the jog (5 m/s), backwards
  (2.5), sideways (4), the turn (2.6 radians a second), the quarter second to speed and to rest, the body's round
  (0.35 m), a stride's ground (1.6 m) and the longest step (0.05 m).

  What is solid is whatever the map's `pastBarrier` says: the tyre wall, a bumper, a column, a raised
  road's barrier, the place's `solids` (a parked car, the Garage's walls). Nothing here knows their shapes.
  The body is asked about at sixteen spots round its edge and its middle, at the Player's height and with
  their middle (as the car asks for its corners); the spot deepest in is moved back out the way the map
  gives, up to four times a step. That push is square to the wall, so a step at a slant slides along it.
  A frame is taken in steps of `WALK.step` at most, so a long one never carries them through a wall: keep
  anything solid thicker than twice that. A raised road's edge holds them as it holds a car (from 1 m up,
  a bridge's from 0.3 m), so off the 8 they walk down to where it is low, as the car drives.

  `speed` is their legs' pace, not how fast they get on: against a wall it stays at the jog and the
  stride goes on, so they jog on the spot. (Taking it from the ground covered made a slanted wall sticky.)
- `model.ts`: `makePerson`, the figure (not drawn in the game since first person, kept for a view from outside): low-poly, from three.js boxes as the car is (our own, no outside
  asset), one shared cube and six shared materials. About 1.75 m tall, facing +x, y up, z to its right,
  its origin on the ground between its feet: boots, legs, a jacket, arms, hands, a head under a crash
  helmet with a visor. `pose(stride, speed)` swings the legs from the hips and each arm against its own
  leg from the shoulder, further the faster they go (its furthest at 5 m/s), leans the body into it, and
  keeps the lower boot on the ground; at rest it stands straight. The pieces `left boot`, `right boot`,
  `left hand`, `right hand`, `helmet` and `visor` are named, for the tests.

## Placing the figure

The sim's frame is not three.js's. As the scene does for the car: the figure's position is
`(p.x, p.z, -p.y)` and its `rotation.y` is `p.yaw`; then `pose(p.stride, p.speed)`.

## Imports

`walk.ts` imports only the map's `../map/place`. `model.ts` imports `three` and nothing else (so it keeps
its own copy of the jog's pace, `FULL_SWING_AT`: change it with `WALK.jog`). Never the car, the HUD or
`src/main.ts`.

## Tests

`npx vitest run test/person.test.ts` (in `npm test`): the walking through `standAt`, `stepPerson` and
`clearAt` on open ground, at `figureEight`'s tyre wall and a bumper, on and under a small bridge built for
it, and on the Stadium's own roads (with no solids, so it holds wherever the Garage goes); the figure
through `makePerson`, measured and by its named pieces. Solids are the map's to test: here they come
with `pastBarrier`. Getting out and in are `test/world.test.ts`'s, the figure in the scene and the camera
on foot `test/view.test.ts`'s, and the whole of it on a phone `e2e/garage.spec.ts`'s.
