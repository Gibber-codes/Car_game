# Map

The track the car drives on: where it is, what each patch of ground is, and how it looks.

- `place.ts`: what a place is: roads as centreline paths with widths, patches of grass as closed
  outlines (`grass`), inside an oval tyre wall; `surfaceAt` (tarmac, grass edges, a path's apron if it
  has one, a patch of grass, the place's ground inside the wall, grass beyond), `junctionMarks` (the
  yellow dashes where another road crosses or joins the first road), `bumpers` (the tyre barriers off
  the outside of a road's bends) and `pastBarrier` (how far a point is into the wall or a bumper,
  which the car's sim pushes back from) and `heightAt` (how high the ground is: the lie of the land, a raised
  road's height on it and its bank falling away beside it at `BANK_RUN`, else 0; and, given the height
  a car was at, the ground nearest that height, so where one road passes over another the car stays on
  its own, a road on the ground cuts through a bank, and nothing lifts or drops it more than `MOST_STEP`:
  DSM-39, DSM-40). No road stores a level. `surfaceAt` takes the car's height the same way, counting
  only roads within `SAME_LEVEL` of it; `groundFor` is where a car is put down (the lowest ground, or
  the nearest to a height); `roadBelow` says a road passes under a spot. `pastBarrier` takes the car's
  height too (DSM-42): a road `BARRIER_FROM` (1 m) up or more holds a car on it at its edges, except
  where another road at that height carries on, and one that came up the bank from outside is pushed back
  out, at most `BARRIER_BACK` short of the edge (told apart by the car's middle, `pastBarrier`'s last
  argument: off that road, it came from outside; never by height, which a climb confuses); a car below it is held out of its bank at the bank's
  foot, and at the edges of its own road where that runs through the bank or under the road (a Tunnel's
  walls). Each is `BARRIER_DEPTH` deep, read off the same grid as the roads. A road's bank is judged by
  its nearest stretch, as `heightAt` has it, and by any higher stretch the car is beside (so a road
  passing over itself has one); the car's own road is the way out of a bank only when it is a level below. `barriers` lists the edge
  ones for drawing, closed round a closed road. No road asks for them: a raised road has them. A path may carry `heights`, one for each of its points,
  and `widths` the same way when its road widens and narrows (DSM-41): read a road's width with `widthAt(path, i)`, never
  `path.width` alone, which is only the width of a road that has one. The surface, the bank's top, the
  edge lines (`edgeLine`), the junction dashes and the bumpers' stand-off all go by the width where they are;
  `offsetLine` takes an offset worked out at each point. It also holds `figureEight`, the first track written out in
  code (the 8, the Drift course and two side roads on grass): the game no longer drives it, but the
  sim's and the view's tests do, and its wall and spawn are the game's. Pure data and maths, no three.js.
- `track.ts`: its look in three.js (every ribbon laid at its path's heights and as wide as its road is at each point, concrete banks beside a raised road, cut open where a road passes under; a plain concrete barrier `BARRIER_HIGH` tall on each raised edge (the mesh named `barriers`); paint hidden only by a road at its own height; tarmac seen from beneath, rough asphalt and concrete shaders, curbs, paint, yellow junction
  dashes, bumper kerbs, the instanced tyre wall, grass and its patches, sky, sun), drawn from a place.
- `plan.ts`: a place from above as SVG, sizes in metres, from its own data. A road of one width is a
  stroke along its centreline; one that widens is a shape, a piece to each stretch (`across`), labelled
  with how its width runs ("8 to 11 m"); `pathFacts` gives `narrowest` and `widest`.
- `roads.ts`, `roads.json`: the map, as drawn on the Map page: every road, the figure 8 among them,
  and the patches of grass. Each is a name, a kind and the points it runs smoothly through. A road's
  kind (`ROAD_KINDS`) is asphalt (18 m, tarmac) or concrete (6 m, a path with `surface: "concrete"`,
  painted with yellow dashes along its edges); it may carry its own `width`, `curb` and `bumpers`,
  `lines: "yellow"` (an asphalt road outlined in yellow edge lines, not white), and `closed` when its
  ends join. Kind `grass` is a patch: its points are its outline, always joined. A point is x and y,
  and may carry a curve handle after them (`Dot` in `place.ts`: which way the line leaves the point
  and how strongly; `smooth` lays those stretches as Bézier curves, and `handleAt` gives the handle a
  dot without one would show). Last of all a point may carry an object saying what else it is
  (`More`): `{ "z": 3 }` is its height in metres, 0 to 30, and the road rises and falls smoothly
  between its dots, level through a crest or a dip (`smoothHigh`); `{ "w": 11 }` is the road's width
  there in metres, 2 to 40, easing between dots the same way, and a dot that says nothing is as wide as
  the road (its own `width`, or its kind's). Make and read dots with `dotOf`,
  `ownHandle`, `moreOf`, `heightOf` and `ownWidth`, never by counting their numbers.
  `parseRoads` checks the file's shape. It reads none of `place.ts`'s code, so the dev server's save
  can load it alone.
- `drawn.ts`: `theTrack`, what the game drives: `emptyLot` (the tyre wall with concrete inside it and
  the spawn) with everything in `roads.json` laid on it (`withRoads`, `pathOf`, `outlineOf`). The
  first road in the file is the main road: it gets the junction dashes and the start line's width.
- `editor.ts`, `editor.css`: the Map page's editor, filling the window after GibberForge's Terrain
  screen (`brain/references/`): a header (what the map holds, the save's state, undo and redo), the
  plan to every edge with the tools floating at its top (Select, Asphalt road, Concrete road, Grass;
  keys 1 to 4) and the views at its foot, and a side pane with the list of what is on the map, what
  is picked and what is under the pointer. The wheel zooms and a drag on the ground slides. It edits
  the way a vector drawing is edited: a thing is picked on the map or in the list and shows its dots;
  a dot drags, a press on the line adds one, Delete takes out the picked dot, or the whole thing when
  no dot is picked. A picked dot shows its blue curve handle, a knob each side: turning it changes the
  curve through the dot and pulling it longer strengthens it; Reset the dot's curve gives the dot back
  to the line. A picked road's width is typed in the side pane, its edges chosen there (white lines,
  yellow lines or a red and white curb), and its ends joined or opened. A new thing is laid point by point and finished with Enter or a second click on its last
  point; a click on a road's first dot joins its ends. A thing is found by where the pointer is on
  the ground (`roadAt`), never by what the SVG put on top. A road is never changed in place: each
  change makes a new one, which Undo's copies and `drawn.ts`'s kept paths rely on. Each finished
  change is PUT to `/api/map/roads` (`mapRoads.ts` beside `vite.config.ts`), which writes
  `roads.json`; the game then reloads with it. Only the computer the game runs on can save (a phone
  on the Wi-Fi is refused), another open editor reloads when the file changes under it, and a built
  page can only look round. The plan is framed on the empty lot, so it holds still, and points stay
  inside it. The tyre wall and the spawn are not editable there yet, nor a dot's height or its own width: the side pane shows
  them, and a dot keeps them when it is moved or its curve changed. A dot added to a road that widens
  is given the width the road has there, so adding it leaves the road as it was; the width typed in the
  side pane is the road's, for the dots that say none.
- `page.ts`: `showMapEditor`, the Map page (`/map.html`), and `showMap`, the map's section on the
  Style guide: the plan as a picture, with its figures and each path's facts.

## Who reads it

The car's sim reads `place.ts` (`surfaceAt`, `pastBarrier`) for grip and the wall's and bumpers' push
(`pushOff` in `../car/sim/car.ts`, which passes the car's height and its middle, so a raised road's barriers hold only a car up on it), and `heightAt` for the height it and each wheel ride at (`onGround`, by the height the car was
at; `putDown` at the spawn, whose `z` picks the road where two cross;
slopes do not pull on the car). The scene, the Tyre marks and the Tyre smoke draw at that height from the snapshot. `src/view/scene.ts` places `track.ts`'s meshes. A change to
`place.ts`'s exports changes the car: say so in the commit. So does a change to `roads.json`: it is
the track, and the phone test (`npm run e2e`) drives the car on it from the spawn.

## Imports

Only `three` and this folder (and `page.ts`, the design pages' `src/design/styles.ts`, which brings
the hub's design system and its icons). Never the car,
the HUD or `src/main.ts`.

## Tests

`npm test`: `test/place.test.ts` (shape and surfaces, on `figureEight`), `test/view.test.ts` (the tyre
stacks), `test/design.test.ts` (the plan), `test/roads.test.ts` (what is drawn: a road's shape,
surface and look, joined ends, patches of grass, the file's shape). The editor's clicks have no test;
try them on `/map.html`. `npm run e2e` checks the Map page and the Style guide draw every road in
`roads.json` (`e2e/parts.spec.ts`, `e2e/roads.ts`).
