# 0017: The Stadium re-laid: a flat crossing, loops that rise and tilt

_2026-12-03, DSM-48. Gabriel's call after seeing DSM-43's Stadium on screen. Every number is a first
guess to be felt on the phone._

## What

- **The 8 is back at the first figure 8's size**: 18 m wide, 160 m end to end, loops of 35 m about
  (±45, 0). Decision 0015's 12 m and 250 m read as "too big or skinny".
- **It crosses itself flat on the floor.** No bridge, no strand diving under another, no Ramps and no
  pit apron: the car starts on the 8, 30 m back down the straight into the left loop, as on the first 8.
- **Each loop rises and tilts like a race track.** The road's middle climbs to 2.5 m at the loop's far
  end and the road leans 10° inward, so the outside edge is about 4.1 m up and the inside about 0.9 m.
  It is level and on the floor for 14 m either side of the crossing, where the two strands lie on each
  other.
- **A dot may say its tilt**, `{ "t": 10 }`, degrees, its left edge up (a minus, its right), eased
  between dots as a height is. The map's `heightAt`, `surfaceAt` and `pastBarrier` answer the leaning
  surface, so the wheels ride it and the scene leans the car from them.
- **The tilt is looks only.** Grip, load and the Driver are unchanged; banking that holds the car in the
  bend is its own card if wanted.
- **The outside of each loop has the barrier; the inside is open.** Its edge is kept under a metre up, so
  a car can roll off it down the bank onto the infield.
- **The wall is an oval 216 m by 128 m.**

## Why

- Gabriel pictured the crossing on one level with the loops going up and tilting. A bridge needed 6 m
  under it, which made the 8 long, and 12 m of road looked thin from the Chase cam.
- The inside edge stays near the floor because the middle's height is only a little more than half the
  road's width times the tilt: the road never dips under the ground, and no wall is needed inside.
- Looks-only tilt is the small job, and physics can be added to the same number later.

## What it changes

- Decision 0016's layout is gone (in git at 299550d). Decision 0015's bridge, Ramps, Tunnels under a
  bridge and pit apron no longer hold; its concrete floor, no grass, stands and daylight do.
- **The Drift course (DSM-44) goes on the floor and crosses the 8 flat**, only where the 8 is low, as on
  Gabriel's drawn map. DSM-46's bridge and Tunnels have nothing to draw; its Banks do.
- The map still answers a road passing over itself (DSM-43's passes); nothing uses it now.
