# Map

The track the car drives on: where it is, what each patch of ground is, and how it looks. Since DSM-43
it is the Stadium (decision 0015, re-laid by 0017, DSM-48): the 8 at the first figure 8's size, flat
where it crosses itself, each loop rising and tilting inward, on a concrete floor inside an oval wall.
Since DSM-49 the 8 is a bridge: 5 m up at each loop's far end, on columns, with open floor beneath.

- `place.ts`: what a place is: roads as centreline paths with widths, patches of grass as closed
  outlines (`grass`), inside an oval tyre wall; `surfaceAt` (tarmac, grass edges, a path's apron if it
  has one, a patch of grass, the place's ground inside the wall, grass beyond), `junctionMarks` (the
  yellow dashes where another road crosses or joins the first road), `onCurb` (a spot on a road's curb and on no road's own surface: a wheel there ends a Drift),
  `bumpers` (the tyre barriers off
  the outside of a road's bends) and `pastBarrier` (how far a point is into the wall or a bumper,
  which the car's sim pushes back from) and `heightAt` (how high the ground is: the lie of the land, a raised
  road's height on it and its bank falling away beside it at `BANK_RUN`, else 0; and, given the height
  a car was at, the ground nearest that height, so where one road passes over another the car stays on
  its own, a road on the ground cuts through a bank, and nothing lifts or drops it more than `MOST_STEP`:
  DSM-39, DSM-40). A road that leans (`tilts`, DSM-48) is higher on one side: every answer here that speaks of a road's height means the height it has at that spot across it (`byStretch`, `byPath`, `leant`), and a bank falls from the edge's own height. A road may pass over itself, as DSM-43's 8 did at its bridge: each pass of a road by a
  point is answered on its own (stretches more than `ONE_PASS` apart along it are another pass, DSM-43).
  A path that says `bridge` (DSM-49, decision 0020) has no bank: where its low edge is `CLEAR` up or more (`isOpen`) it stands on `columns` (one under its middle every `COLUMN_GAP` points, none where a road lies on the floor, each solid to a car beneath in `pastBarrier`) and the floor beneath is the floor, to `heightAt`, `groundFor` and `pastBarrier`; lower, its side is a wall at its edge that holds a floor car out, closed across its end where the open stretches begin (`toOpen`; a floor road runs through it), and its edge holds a car from `BRIDGE_FROM` (0.3 m) up, not `BARRIER_FROM`. `track.ts` draws the deck's sides and underside and the columns (the mesh named `columns`) and the walls; `plan.ts` a dot for each column (`data-column`). In `roads.json` it is `"bridge": true` on the road; the Map page keeps it but cannot set it.
  No road stores a level. `surfaceAt` takes the car's height the same way, counting
  only roads within `SAME_LEVEL` of it; `groundFor` is where a car is put down (the lowest ground, or
  the nearest to a height); `roadBelow` says a road passes under a spot, the road asked about included where it has come round again. `pastBarrier` takes the car's
  height too (DSM-42): a road `BARRIER_FROM` (1 m) up or more holds a car on it at its edges, except
  where another road at that height carries on, and one that came up the bank from outside is pushed back
  out, at most `BARRIER_BACK` short of the edge (told apart by the car's middle, `pastBarrier`'s last
  argument: on no road up there, it came from outside, so a car at a join is never taken for one; never by height, which a climb confuses); a car below it is held out of its bank at the bank's
  foot, and at the edges of its own road where that runs through the bank or under the road (a Tunnel's
  walls). Each is `BARRIER_DEPTH` deep, read off the same grid as the roads, each pass of a road by
  its nearest stretch as `heightAt` has it (a stretch further up a slope is not a bank over the car's
  own road, yet a road passing over itself is another pass, and has one), and by the road's width where it is; the car's own road is the way out of a bank only when it is a level below. Between two roads at one height (a Ramp leaving the
  8) a car is put back on the nearer. `barriers` lists the edge
  ones for drawing, closed round a closed road. No road asks for them: a raised road has them. A path may carry `heights`, one for each of its points,
  and `widths` the same way when its road widens and narrows (DSM-41): read a road's width with `widthAt(path, i)`, never
  `path.width` alone, which is only the width of a road that has one. The surface, the bank's top, the
  edge lines (`edgeLine`), the junction dashes, the barriers and the bumpers' stand-off all go by the width where they are;
  `offsetLine` takes an offset worked out at each point. It also holds `figureEight`, the first track written out in
  code (the flat 8, the old Drift course and two side roads on grass, with its own tyre wall and spawn):
  the game no longer drives it, but the sim's and the view's tests do. Pure data and maths, no three.js.
- `track.ts`: its look in three.js (every ribbon laid at its path's heights and as wide as its road is at each point, concrete banks beside a raised road, cut open where a road passes under; a plain concrete barrier `BARRIER_HIGH` tall on each raised edge (the mesh named `barriers`); paint hidden only by a road at its own height; tarmac seen from beneath, rough asphalt and concrete shaders, curbs, paint, yellow junction
  dashes, bumper kerbs, the instanced tyre wall, grass and its patches, sky, sun), drawn from a place.
  The start line (a mesh named "start line") lies across the road the car starts on, 20 m ahead of the
  spawn and as wide as that road.
- `plan.ts`: a place from above as SVG, sizes in metres, from its own data. A road of one width is a
  stroke along its centreline; one that widens is a shape, a piece to each stretch (`across`), labelled
  with how its width runs ("8 to 11 m"); `pathFacts` gives `narrowest` and `widest`, and `highest`, how
  high a road climbs. A raised road is told from the floor's by its bank, shaded beside it and wider the
  higher it stands (`data-bank`), and where it passes over a road, itself included, those stretches are
  drawn again on top with a parapet line each side (`data-bridge`).
- `roads.ts`, `roads.json`: the map: the Stadium's one road, "the 8", laid out by Claude as dots
  (decision 0017 says how and why), and whatever is drawn on the Map
  page after. **Where two roads lie on each other they must be the same height there, and level across**, or the car steps
  as it leaves one for the other: the 8 is on the floor with no tilt for 14 m either side of its crossing. Keep a dot's height
  over half the road's width times its tilt, or the low edge goes under the floor. Every dot of a raised road says its height (one that says none is on the
  ground). Each is a name, a kind and the points it runs smoothly through. A road's
  kind (`ROAD_KINDS`) is asphalt (18 m, tarmac) or concrete (6 m, a path with `surface: "concrete"`,
  painted with yellow dashes along its edges); it may carry its own `width`, `curb` and `bumpers`,
  `lines: "yellow"` (an asphalt road outlined in yellow edge lines, not white), and `closed` when its
  ends join. Kind `grass` is a patch: its points are its outline, always joined. A point is x and y,
  and may carry a curve handle after them (`Dot` in `place.ts`: which way the line leaves the point
  and how strongly; `smooth` lays those stretches as Bézier curves, and `handleAt` gives the handle a
  dot without one would show). Last of all a point may carry an object saying what else it is
  (`More`): `{ "z": 3 }` is its height in metres, 0 to 30, and the road rises and falls smoothly
  between its dots, level through a crest or a dip (`smoothHigh`); `{ "t": 10 }` is its tilt, degrees, -30 to 30, its left edge up, eased the same way; `{ "w": 11 }` is the road's width
  there in metres, 2 to 40, easing between dots the same way, and a dot that says nothing is as wide as
  the road (its own `width`, or its kind's). Make and read dots with `dotOf`,
  `ownHandle`, `moreOf`, `heightOf`, `tiltOf` and `ownWidth`, never by counting their numbers.
  `parseRoads` checks the file's shape. It reads none of `place.ts`'s code, so the dev server's save
  can load it alone.
- `drawn.ts`: `theTrack`, what the game drives: `emptyLot` (the Stadium's oval wall, 216 m by 128 m,
  with concrete inside it, and the spawn on the 8, 30 m back down the straight into the left loop) with everything in
  `roads.json` laid on it (`withRoads`, `pathOf`, `outlineOf`). The spawn is written there, not read
  from the roads: move the 8 and move it too. The first road in the file is the main road: it
  gets the junction dashes.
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
  yellow lines or a red and white curb on asphalt, 1 m; yellow dashes with or without a small curb on
  concrete, 0.5 m), and its ends joined or opened. A picked dot's own width is typed there too (`w`);
  emptied, the dot is as wide as the road again. A new thing is laid point by point and finished with Enter or a second click on its last
  point; a click on a road's first dot joins its ends. A thing is found by where the pointer is on
  the ground (`roadAt`), never by what the SVG put on top. A road is never changed in place: each
  change makes a new one, which Undo's copies and `drawn.ts`'s kept paths rely on. Each finished
  change is PUT to `/api/map/roads` (`mapRoads.ts` beside `vite.config.ts`), which writes
  `roads.json`; the game then reloads with it. Only the computer the game runs on can save (a phone
  on the Wi-Fi is refused), another open editor reloads when the file changes under it, and a built
  page can only look round. The plan is framed on the empty lot, so it holds still, and points stay
  inside it. The tyre wall and the spawn are not editable there yet, nor a dot's height or tilt: the side pane shows
  them, and a dot keeps them when it is moved or its curve changed. A dot added to a road that widens
  is given the width the road has there, so adding it leaves the road as it was; the width typed in the
  side pane is the road's, for the dots that say none.
- `page.ts`: `showMapEditor`, the Map page (`/map.html`), and `showMap`, the map's section on the
  Style guide: the plan as a picture, with its figures and each path's facts.

## Who reads it

The car's sim reads `place.ts` (`surfaceAt`, `pastBarrier`) for grip and the wall's and bumpers' push
(`pushOff` in `../car/sim/car.ts`, which passes the car's height and its middle, so a raised road's barriers hold only a car up on it), and `heightAt` for the height it and each wheel ride at (`onGround`, by the height the car was
at; `putDown` at the spawn, whose `z` picks the road where two cross;
slopes pull on the car, decision 0019). The scene, the Tyre marks and the Tyre smoke draw at that height from the snapshot. `src/view/scene.ts` places `track.ts`'s meshes. A change to
`place.ts`'s exports changes the car: say so in the commit. So does a change to `roads.json`: it is
the track, and the phone test (`npm run e2e`) drives the car on it from the spawn.

## Imports

Only `three` and this folder (and `page.ts`, the design pages' `src/design/styles.ts`, which brings
the hub's design system and its icons). Never the car,
the HUD or `src/main.ts`.

## Tests

`npm test`: `test/place.test.ts` (shape and surfaces, on `figureEight`), `test/view.test.ts` (the tyre
stacks), `test/design.test.ts` (the plan), `test/roads.test.ts` (what is drawn: a road's shape,
surface and look, joined ends, patches of grass, the file's shape), `test/stadium.test.ts` (the
Stadium itself: the 8's size, its flat crossing, its loops' heights and tilt, the floor with no grass, the
spawn and the start line, the plan of the 8 alone with a bank and no bridge (other roads may lie beneath it), the barriers (the outside of each loop holds a
car, the road and the inside are clear), a car driven a lap leaning into each loop and touching nothing, one
driven at the outside and stopped, and one rolled off the inside onto the infield), `test/tilt.test.ts` (a
tilt on each dot: the file, the ground, the bank, the barriers, the look and the car's lean). The editor's clicks have no test;
try them on `/map.html`. `npm run e2e` checks the Map page and the Style guide draw every road in
`roads.json` (`e2e/parts.spec.ts`, `e2e/roads.ts`).
