# 0028: The Garage is the repair shop from the Mobile Mechanic videos

_2026-12-16, DSM-55. Gabriel: "add the new shop environment from my mobile mechanic video in to drift track as
the garage". Asked three things at once, he chose: the shop inside the Stadium (even if the 8 had to move),
the fifth car parked on the apron since the shop has four bays, and a copy light enough for a phone._

## What was decided

- **The look is the video's shop**, `Car Repair Shop.blend` in `OneDrive\Gabes Mobile Mechanic\Models`
  (mobile-mechanic's ADR 0002), made into `public/models/repair-shop.glb` by `tools/shop/export_shop.py`
  in Blender. Run it again when the shop changes; never edit the .glb by hand. It opens the .blend and
  never saves it.
- **Phone-light** (5.2 MB from 112): pictures at most 512 px (WebP), the props of more than 1500 faces kept
  at 30% of them, meshes packed with Draco (its decoder is served from `public/draco/`). The ground round the
  shop, the cameras and the lights are left out; doors 1 and 4 are opened as door 2 is; the 4-post and
  scissor lifts' platforms are lowered to the floor, so a car stands on them; the whole shop is 2 cm up, over
  the Stadium's concrete.
- **Where it stands**: at the bottom middle, its back against the tyre wall, its floor from y -61.5 to -41.5
  and x -11 to 11 (`shopAt(0, -51.5, π/2)` in `drawn.ts`). The 8 did not have to move: it is 17 m or more in
  front of the bays and 12.5 m in front of the shop's corners. `test/garage.test.ts` keeps the floor and 8 m
  of apron clear of every road by 3 m.
- **All five cars parked on the apron out front** (`SHOP_BAYS` in `shop.ts`), one in front of each door and the
  fifth in front of the reception, their tails over 2 m from the wall. The shop is scenery to drive past and walk
  into; at first four stood on its lifts, but Gabriel wanted them all out front (2026-12-16).
- **What is solid** is a dozen boxes from the Blender file's measurements (`SHOP_SOLIDS`): the walls, each
  1.2 m thick about the drawn 0.25 m (place.ts's rule), the back running on to the tyre wall; the piers
  between the doors; the office and parts store as one block; the stair; the compressor room; the 2-post
  lifts' columns; the tyre rack behind bay 1. The props (tool chests, carts, tyres) are not solid.
- **The camera sees in** by `cutAway` (`shopView.ts`), which hides each frame what stands between the car and
  the Chase cam: the building where the line passes through it, a prop where the line comes within 0.8 m of
  it (a rack is full of gaps). The old Garage's walls had inside faces only; a model's are solid from both
  sides.
- **From across the Stadium** (the camera over 30 m from the shop's middle) only its outside, signs and lift
  columns are drawn, merged into a mesh for each material. Near, the whole model.
- **The glass is plain see-through glass.** The video's bends the light (`transmission`), for which three.js
  draws the whole scene twice a frame.

## Why

- The phone tests' circle burnout and tyre marks are timed, and in the test browser (drawn in software) the
  whole model made them fail. The glass was most of it; the hundreds of meshes the rest. Both phone tests
  pass doubled up with the far view and plain glass.
- The world's own tests (getting out, walking, cars meeting) are tried in the Stadium with the old box Garage
  (`test/world.test.ts`), so each can say in a line where a wall or a bay is; the shop is tried in
  `test/garage.test.ts` and at the end of the world tests.

## Left for later

- The props are not solid: a car or the Player passes through a tool chest or a cart.
- The Muscle car is the one the game starts in, so the first bay stands empty; with `?car=` another is.
