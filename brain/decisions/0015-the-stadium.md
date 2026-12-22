# 0015: The Stadium: the 8 raised over a Drift course, at real-life scale

_2026-12-03. Gabriel: "a full on drift stadium with the main drifting figure 8 3d terrain with a
smaller drift track under the main track. could you scale the roads to real life compared to the
car?" Settled in a grill, 22 questions. Not built yet: the plan and cards come next._

## What

- **One Track, the Stadium**, replaces the drawn one. No Track picker. Gabriel's last drawing is
  `roads.json` at `37bb549`.
- **Two levels.** The 8 is raised on **Banks** about 6 m high, its crossing a real bridge; it crests
  there and dips to about 3 m at each loop's far end. The **Drift course** is on the floor beneath.
- **Real-life scale.** The 8 is 12 m wide (was 18) and about 250 m end to end (was 160). The car is
  already true (4.1 m by 1.74 m over the tyres, from the Tuning) and stays.
- **The Drift course** is an original layout in the style of other drift games' small tracks, never a
  copy of one: about 450 m round, in three parts. A twisty part (linked S-bends of 10 to 15 m radius
  and a hairpin), an open part (one sweeper of about 40 m radius round the foot of a Bank) and an entry
  straight of about 60 m. It is 8 m wide in the twisty part and 11 m on the sweeper and the straight,
  with curbs. Its **Tunnels** (under each loop and under the bridge) sit on the open part and the
  straight, never mid S-bend.
- **Two Ramps** of 8 m road, about 60 m each at 1 in 10, one off each loop, so it is all one drive.
- **The car rides the road's height and knows its level; slopes do not pull on it.** (They do since decision 0019.) Every raised
  stretch, the bridge and both Ramps have a concrete barrier each side, hit like the tyre wall.
- **No grass anywhere.** Concrete floor, concrete Banks (scenery, never driven).
- **Scenery:** grandstands with empty seats and a roof, four floodlight towers, boards with made-up
  names, a concrete outer wall with a tyre face; all instanced. Daylight.
- **Shade is faked:** dark Tunnel insides, a soft dark patch under the bridge and at each Bank's foot.
- **The start** is a pit apron on the floor, facing a Ramp. Reset car returns there.
- **One Chase cam view**, following the car's height. (Three since DSM-5: decision 0007's addendum.)
- **Made as data:** a dot gains a height and a width, a road a level. Claude draws the first shape;
  the Map page shows it and does not edit heights yet.

## Done when

On Gabriel's phone, from the pit: up a Ramp, round the 8 over the bridge and under it, down the other
Ramp, a lap of the Drift course through its Tunnels, never through a barrier or popping between
levels, as smooth as today.

## Why

- **Banks, not a deck on pillars:** they read as terrain and a bowl, and a car under a deck for long
  stretches is hard to follow.
- **Height without slope forces first:** it is all two levels need; slopes change how every Drift
  feels and want their own tuning from recordings.
- **Barriers on every raised edge:** the sim has no falling or flying.
- **Width that varies:** a 4 m car at 40° on an 8 m sweeper has about 2 m to spare.
- **Data before the editor:** driven sooner, and the editor's work is sized once heights are known.

## Left out, each its own card later

Slopes and banking pulling on the car; falling or flying off an edge; night under the floodlights;
real shadows; editing heights on the Map page; the bumper and high Chase cam views (the glossary names
them, only behind exists); a Track picker; a crowd; an echo in the Tunnels.

## What it touches (found 2026-12-03)

Everything assumes flat ground: the sim's `Body` has no height and asks the map only (x, y)
(`surfaceAt` four times a substep, `pastBarrier` eight); every road is a flat ribbon at a fixed lift in
`track.ts`; tyre marks sit at 0.04; the Chase cam is at a fixed 2.6 m; `parseRoads` refuses a point
that is not 2 or 4 numbers. No shadows; fog from 160 m.
