# Map

The track the car drives on: where it is, what each patch of ground is, and how it looks.

- `place.ts`: the figure-8 track as centreline paths with widths, curbs and grass edges, inside an
  oval tyre wall; `surfaceAt` (tarmac, concrete inside the wall, grass edges, grass beyond) and
  `eightTurns`, the 8's two turn arcs. Pure data and maths, no three.js.
- `track.ts`: its look in three.js (rough asphalt and concrete shaders, curbs, paint, the
  instanced tyre wall, grass, sky, sun), drawn from `place.ts`.
- `plan.ts`: the track from above as SVG, sizes in metres, from `place.ts`'s own data.
- `page.ts`: `showMap`, the map's section: the plan with its figures and each path's facts. The Map
  page (`/map.html`) and the Style guide both use it.

## Who reads it

The car's sim reads `place.ts` (`surfaceAt`, `wallReach`) for grip and the wall's push
(`pushOff` in `../car/sim/car.ts`). `src/view/scene.ts` places `track.ts`'s meshes. A change to
`place.ts`'s exports changes the car: say so in the commit.

## Imports

Only `three` and this folder (and `page.ts`, the design pages' `src/design/styles.ts`). Never the car,
the HUD or `src/main.ts`.

## Tests

`npm test`: `test/place.test.ts` (shape and surfaces), `test/view.test.ts` (the tyre stacks),
`test/design.test.ts` (the plan). `npm run e2e` checks the Map page and the Style guide draw it (`e2e/parts.spec.ts`).
