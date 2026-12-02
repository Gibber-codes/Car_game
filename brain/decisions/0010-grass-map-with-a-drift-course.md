# 0010: A grass map with a Drift course through it

_2026-12-01. Gabriel's sketch, built by the map-drift-course job (`claude/map-drift-course-f1c931`,
e5e4e10), merged into `dev` by the control chat. Picture:
[research/map-drift-course.png](../research/map-drift-course.png)._

## What

- Grass fills the tyre wall's inside right up to the figure 8's edges, with no concrete
  (`Place.ground: "grass"`). The physics tests' own yard keeps concrete.
- The **Drift course** is one irregular route, 10 m wide and about 380 m long, from the 8 back to
  the 8:
  - a hook along the top wall;
  - a loop over itself in the right lobe;
  - a wiggle along the bottom;
  - three linked S-bends through the left lobe.
  It crosses the 8 three times. No bend is tighter than about 7 m on the centreline.
- Two **side roads** (8 m) lead from the 8 into the course.
- **Yellow dashes** carry the 8's edge lines across every crossing and join.
- **Bumpers** are solid tyre barriers 5 m off the outside of the 8's loops. The car hits them like
  the tyre wall (`pastBarrier`).
- The car starts on the other straight, the one that leads into the left loop.

## Why

Gabriel wanted green everywhere and a squiggly route through it, joined to the 8, to drift through.
Bumpers go only where a car slides out, so the course stays open. The start moved because on grass
the old straight ran the car off the 8 and into the wall before a Drift could hold.

## Open

- Not yet driven on a phone: the new start, whether 10 m is wide enough for the S-bends and the
  loop, and whether the bumpers sit well at 5 m.
