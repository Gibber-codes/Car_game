# Map

The track the car drives on: where it is, what each patch of ground is, and how it looks. Since DSM-43
it is the Stadium (decision 0015, re-laid by 0017, DSM-48): the 8 at the first figure 8's size, flat
where it crosses itself, each loop rising and tilting inward, on a concrete floor inside an oval wall.
Since DSM-49 the 8 is a bridge: 5 m up at each loop's far end, on columns, with open floor beneath.
At the bottom middle, against the wall, stands the Garage, where the cars not being driven are kept: since
DSM-55 the repair shop from the Mobile Mechanic videos (decision 0028).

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
  the nearest to a height); `bridgeOver` says a bridge is over a spot (the high Chase cam comes down for one); `roadBelow` says a road passes under a spot, the road asked about included where it has come round again. `pastBarrier` takes the car's
  height too (DSM-42): a road `BARRIER_FROM` (1 m) up or more holds a car on it at its edges, except
  where another road at that height carries on, and one that came up the bank from outside is pushed back
  out, at most `BARRIER_BACK` short of the edge (told apart by the car's middle, `pastBarrier`'s last
  argument: on no road up there, it came from outside, so a car at a join is never taken for one; never by height, which a climb confuses); a car below it is held out of its bank at the bank's
  foot, and at the edges of its own road where that runs through the bank or under the road (a Tunnel's
  walls). Each is `BARRIER_DEPTH` deep, read off the same grid as the roads, each pass of a road by
  its nearest stretch as `heightAt` has it (a stretch further up a slope is not a bank over the car's
  own road, yet a road passing over itself is another pass, and has one), and by the road's width where it is; the car's own road is the way out of a bank only when it is a level below. Between two roads at one height (a Ramp leaving the
  8) a car is put back on the nearer. The edge ones are drawn from `raised.ts`'s `barriers`. No road asks for them: a raised road has them. A path may carry `heights`, one for each of its points,
  and `widths` the same way when its road widens and narrows (DSM-41): read a road's width with `widthAt(path, i)`, never
  `path.width` alone, which is only the width of a road that has one. The surface, the bank's top, the
  edge lines (`edgeLine`), the junction dashes, the barriers and the bumpers' stand-off all go by the width where they are;
  `offsetLine` takes an offset worked out at each point. It also holds `figureEight`, the first track written out in
  code (the flat 8, the old Drift course and two side roads on grass, with its own tyre wall and spawn):
  the game no longer drives it, but the sim's and the view's tests do. Pure data and maths, no three.js.
  A place may also carry `solids`: whatever else stands on the ground, each a `Solid`, a box `length` along
  its `yaw` and `width` across it about (x, y). The Garage's walls and the cars standing about are solids.
  `pastBarrier` answers for them beside the wall, the bumpers, the columns and the barriers, and the deepest
  still wins: a point in a box is in by its distance to the nearest face, and the way out is square through
  that face, so **a solid must be more than twice as thick as anything sinks into it** (a car's corner, the
  Tuning's `wall.give`, 0.45 m, and a substep's travel), or a hard hit comes out the far side. Asked with
  the asker's own `middle` (the sim gives the car's, the walk the Player's) and that outside the box, the
  face is the one it came in by instead (only if that face is within `IN_BY`, 0.6 m, of the point: deeper, it came in another way and the nearest face it is), the last the line from the middle crosses: a car's corner just
  inside another car's tail, right by its flank, goes back out of the tail, not sideways out of the flank
  (which let it drive on in). `pastSolid(solid, x, y, middle?)` is that answer for one box, and how far off
  a box is, negative, from outside; `src/world.ts` uses it for a car's reach and its corners. A solid
  counts for a caller within its `high` (`SOLID_HIGH`, 2 m, unless it says) of the ground it stands on
  (`z`, 0 unless it says), so a car on the bridge over one is clear, and for every caller that gives no
  height. They are a plain loop, checked on every call: keep them to a handful. `withSolids(place, solids)`
  is the place with these solids in place of its own, for a parked car that has moved: it shares everything
  kept for the place it came from (the roads' grid, the patches, the bumpers and their grid, the columns,
  whether a road is raised: `originOf`), so it may be asked every frame. A place written out afresh
  (`{ ...place, solids }`) works all of that out again, over a tenth of a second on the Stadium: use
  `withSolids`. `Bay` and `Garage` are the Garage's shape, and a place's `garage` is the one it has.
- `raised.ts`: one reading of a Raised road (DSM-52), for everything that draws one: `raisedRoads(place)`, worked
  out once for a place and kept, gives each road off the floor its two edges at their own heights (`edgeHigh` in
  `place.ts`, a tilt's high side the higher), its Bank in pieces from edge to foot (`BANK_RUN` out for each metre
  the edge stands), or a Bridge's walls where it is low and the walls across its end (`endWalls`), each cut where
  a road passes beneath (a road more than `SAME_LEVEL` below at the piece's top, half way down or its foot: the
  car is let through there too), which stretches are open and which pass over a road, and its Barriers
  (`barriers`, each edge from `holdsFrom` up, cut where a road at its height carries on). `track.ts` and `plan.ts`
  only draw what it gives; never work a bank's height or a cut out again in either. The sim does not read it: its
  grid in `place.ts` answers by the same rules (`edgeHigh`, `isOpen`, `toOpen`, `holdsFrom`), and
  `test/raised.test.ts` holds the two to agree (half way down a Bank, `heightAt` is half its edge's height).
- `shop.ts`: `shopAt(x, y, yaw)`, the repair shop as a Garage, pure, from its Blender file's own measurements
  (its frame: x across, + to the Garage's left; y front to back, the doors at -10): `SHOP_SOLIDS`, a dozen
  boxes, each 1.2 m thick about a wall drawn 0.25 m (the walls, the piers between the doors, the office block,
  the stair, the compressor room, the lifts' columns, the tyre rack behind bay 1; the props are not solid),
  and `SHOP_BAYS`, all five on the apron out front (the shop is scenery). Its `model` is `SHOP_MODEL`, the
  .glb `tools/shop/export_shop.py` makes from the .blend in OneDrive (never edit the .glb by hand).
- `shopView.ts`: its look. `makeShop` loads the .glb into a group named "garage" (empty in the tests, which
  load nothing), the Draco decoder from `public/draco/`, and turns the video's glass into plain glass
  (`seeThrough`: its `transmission` draws the scene twice a frame). `cutAway`, called by the scene each frame,
  draws from over `INSIDE_SEEN` (30 m) only `farView`, its outside merged into a mesh per material, and nearer
  the whole model less what stands between the car and the camera (the building where the line passes through
  it, a prop where it comes within 0.8 m). Decision 0028 says why each.
- `garage.ts`: `garageAt(x, y, yaw, bays = 4)`, the plain box Garage the Stadium had until DSM-55, laid out, pure (the world's tests still use it): (x, y) is the middle of its
  floor and `yaw` the way its open front faces. Each bay is `BAY_WIDTH` (3.6 m) wide, the floor
  `GARAGE_DEPTH` (7.5 m) deep and the roof's underside `GARAGE_HIGH` (4 m) up, over the Chase cam's 2.6 m.
  `width` and `depth` are the floor inside the walls. The bays are side by side, numbered from the left as
  you look in through the front, each the middle of where a car stands, half way back, nose out: a car
  5.2 m long put down by a centre of mass half a metre off its middle still has its tail 0.65 m clear of
  the back wall. `walls` are the back, the left side and the right (as the Garage faces out), each a Solid
  as high as the roof: the sides `SIDE_WALL` (1.2 m) thick, the back `BACK_WALL` (2.5 m), which in the
  Stadium reaches the tyre wall so nothing gets behind it. The side walls run back through the back wall's
  thickness, so the room's corners have no face that pushes a car along into the other wall.
- `garageView.ts`: `makeGarage(garage)`: a Garage with a `model` is `makeShop`'s; otherwise the box's look, a group named "garage" placed and turned as the map
  says: "garage floor" (a painted slab 2 cm over the concrete), "garage paint" (a white line between the
  bays, a yellow one across the threshold and each bay's number, read from the front), "garage inside" and
  "garage front" (a beam across the top with a stripe of colour, on a pier each side). **The walls and the
  roof are drawn on their inside faces only.** The Chase cam sits 6.5 m behind the car and the Player on
  foot is followed from a few metres back, so in the Garage the camera is often outside it, behind the back
  wall or beyond a side: from there the walls are not there and it sees in; from inside and from the front
  they close the room. Do not give them a thickness or a double side. The inside glows a little of its own,
  as under the roof a ceiling is lit only from below. `makeTrack` adds it when the place has a Garage.
- `track.ts`: its look in three.js (every ribbon laid at its path's heights and as wide as its road is at each point, concrete banks beside a raised road and a Bridge's walls, as `raisedRoads` gives them; a plain concrete barrier `BARRIER_HIGH` tall on each raised edge (the mesh named `barriers`); paint hidden only by a road at its own height; tarmac seen from beneath, rough asphalt and concrete shaders, curbs, paint, yellow junction
  dashes, bumper kerbs, the instanced tyre wall, grass and its patches, sky, sun), drawn from a place.
  The start line (a mesh named "start line") lies across the road the car starts on, 20 m ahead of the
  spawn and as wide as that road.
- `plan.ts`: a place from above as SVG, sizes in metres, from its own data. A road of one width is a
  stroke along its centreline; one that widens is a shape, a piece to each stretch (`across`), labelled
  with how its width runs ("8 to 11 m"); `pathFacts` gives `narrowest` and `widest`, and `highest`, how
  high a road climbs. A raised road is told from the floor's by its bank, shaded beside it as `raisedRoads`
  lays it, wider beside the higher edge and open where a road passes beneath (`data-bank`); a Bridge by a line
  along its walls (`data-side-wall`) and a dashed one across where its open stretches begin (`data-end-wall`);
  and where it passes over a road, itself included, those stretches are drawn again on top with a parapet line
  each side (`data-bridge`). The Garage, if the place has one, is
  drawn over the roads: its walls (`data-garage-wall`), its floor (`data-garage`) and a dashed box and a
  number for each bay (`data-bay`), so a road drawn through it on the Map page is seen to be.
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
  with concrete inside it, and the spawn on the 8, 30 m back down the straight into the left loop), the
  Garage built on it (`theLot`), and everything in
  `roads.json` laid on that (`withRoads`, `pathOf`, `outlineOf`). The spawn is written there, not read
  from the roads: move the 8 and move it too. The first road in the file is the main road: it
  gets the junction dashes. `theGarage` is the Stadium's Garage, the repair shop, `shopAt(0, -51.5, π/2)`: its five bays on the
  apron, at the bottom middle, facing up into the Stadium, its floor from x -11 to 11 and y -61.5 to -41.5, its
  back wall's solid reaching the tyre wall (y -64 there). `theLot` and `theTrack` carry it as `garage` and its
  walls as `solids`; `emptyLot` has neither. The 8 is 17 m or more in front of its bays, 12.5 m at its corners.
  **Keep its floor
  and the 8 m in front of it clear of every road and column**: nothing stops a road being drawn there
  but `test/garage.test.ts`, which fails if one is.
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
  page can only look round. The plan is framed on the lot (`theLot`, the empty lot with its Garage, so
  the Garage is on the plan to draw round), which holds still, and points stay
  inside it. The tyre wall and the spawn are not editable there yet, nor a dot's height or tilt: the side pane shows
  them, and a dot keeps them when it is moved or its curve changed. A dot added to a road that widens
  is given the width the road has there, so adding it leaves the road as it was; the width typed in the
  side pane is the road's, for the dots that say none.
- `page.ts`: `showMapEditor`, the Map page (`/map.html`), and `showMap`, the map's section on the
  Style guide: the plan as a picture, with its figures and each path's facts.

## Who reads it

The car's sim reads `place.ts` (`surfaceAt`, `pastBarrier`) for grip and the wall's, the bumpers' and the solids' push
(`pushOff` in `../car/sim/car.ts`, which passes the car's height and its middle, so a raised road's barriers hold only a car up on it), and `heightAt` for the height it and each wheel ride at (`onGround`, by the height the car was
at; `putDown` at the spawn, whose `z` picks the road where two cross;
slopes pull on the car, decision 0019). The scene, the Tyre marks and the Tyre smoke draw at that height from the snapshot. `src/view/scene.ts` places `track.ts`'s meshes. A change to
`place.ts`'s exports changes the car: say so in the commit. So does a change to `roads.json`: it is
the track, and the phone test (`npm run e2e`) drives the car on it from the spawn.

The Player on foot (`../person/walk.ts`) is kept out of whatever `pastBarrier` says is solid, as the car
is. A car that is not being driven stands in one of `theTrack.garage`'s bays, and whoever stands it there
gives the sim and the walk the place with those cars as solids beside the Garage's walls
(`withSolids(theTrack, [...theGarage.walls, ...])`: the walls are not kept unless they are given again).

## Imports

Only `three` and this folder (and `page.ts`, the design pages' `src/design/styles.ts`, which brings
the hub's design system and its icons). Never the car,
the HUD or `src/main.ts`.

## Tests

`npm test`: `test/place.test.ts` (shape and surfaces, on `figureEight`), `test/raised.test.ts` (a Raised road read
once: its edges, Bank, a Bridge's walls, the cuts, its Barriers, the plan drawing them, and the sim agreeing), `test/view.test.ts` (the tyre
stacks), `test/design.test.ts` (the plan), `test/roads.test.ts` (what is drawn: a road's shape,
surface and look, joined ends, patches of grass, the file's shape), `test/stadium.test.ts` (the
Stadium itself: the 8's size, its flat crossing, its loops' heights and tilt, the floor with no grass, the
spawn and the start line, the plan of the 8 alone with a bank and no bridge (other roads may lie beneath it), the barriers (the outside of each loop holds a
car, the road and the inside are clear), a car driven a lap leaning into each loop and touching nothing, one
driven at the outside and stopped, and one rolled off the inside onto the infield), `test/tilt.test.ts` (a
tilt on each dot: the file, the ground, the bank, the barriers, the look and the car's lean), `test/garage.test.ts`
(a solid's faces, its height and the deepest winning; `withSolids` answering as the place it came from, a
thousand times in milliseconds; the Garage's bays, walls and open front; the Stadium's, inside the wall on
flat concrete clear of every road and column; a car driven out of a bay touching nothing, and one driven
at a side wall and the back wall stopped; its look, inside faces only; its plan). The editor's clicks have no test;
try them on `/map.html`. `npm run e2e` checks the Map page and the Style guide draw every road in
`roads.json` (`e2e/parts.spec.ts`, `e2e/roads.ts`).
