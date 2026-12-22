# 0020: The 8 is a bridge on columns

_2026-12-03, DSM-49._

Gabriel wants to build a smaller track under the 8 himself, with the 8's crossing as the way between
the two. He asked for the 8 raised "a little", turned into "a freeway bridge with columns holding it
up", and then for the side slope (the bank) to go.

So a road may say `"bridge": true`, and the 8 does:

- A bridge has **no bank**. Where its low edge is 2.5 m up or more (`CLEAR`) it is **open**: it stands
  on columns, and the floor beneath is plain floor a car drives on. Lower than that it stands on a wall
  straight down from each edge, which holds a car on the floor out.
- Columns stand under the road's middle about every 14 m, and stop a car on the floor. None is put
  where a road lies on the floor, so a road drawn beneath clears its own way.
- The 8's loops now rise to 5 m at their far ends (was 2.5 m), still leaning 10 degrees, so the inside
  edge is about 3.4 m up and the outer half of each loop is open. Both edges are a metre up or more
  there, so both have the barrier: a car no longer rolls off the inside onto the infield.
- The crossing stays flat on the floor: it is where a road on the floor meets the 8.

Why 5 m and not higher: he asked for a little, and the climb from the flat crossing is already about
1 in 10 at its steepest. Higher needs a longer 8.

**Addendum, 2026-12-08 (no card; fixes Gabriel asked for after `/code-review` of the bridge):**

- The walled low part is closed **across its end** too, where the open stretches begin: before, a car on
  the floor could drive in under the columns and on inside the walls. A road on the floor still runs
  through it, in the sim and in what is drawn.
- A bridge's edge holds a car from **0.3 m** up (`BRIDGE_FROM`), not the metre a banked road needs: it
  has no bank to climb, so anything higher than a kerb's step is a drop. Lower than that the deck is
  stepped onto.

Not done: the Chase cam does not know of the deck over a car beneath it (since DSM-5 its high view comes down for one), and the Map page cannot turn
a road into a bridge (it keeps the setting of one that is).
