# Now

_Updated 2026-12-12._

The board is **Drift-sim** on SilkBoards (key `DSM`, Silk Web Games); the work's status lives on its
cards and plans, and this page keeps the few lines.

## Where it stands

**Tap to turn, hold to drift, 2026-12-12 (no card, `main`, not committed):** Gabriel: "the turning radius maxes out less
and less the faster i go", and "if you hold it, it like turns more". In the Muscle car a tap is a small turn on grip, and held
longer above about 35 km/h the fronts turn well in, the back is thrown out at once and caught at about 30°
([decision 0027](decisions/0027-tap-to-turn-hold-to-drift.md), `driver.heldTurn`). The throw is from his next words: "yanked the
steering to one side the tires would turn more and throw the car out"; then he asked for it "at slower speeds" and "turning further whale your drifting as well", so it starts
lower, turns tighter, and takes over a Drift begun with the Handbrake or a Clutch kick. 792 unit and 61 phone tests pass.
**Not yet driven like this.** To try: whether it throws hard enough (`throwGrip`), whether 0.2 s is the right wait, 30° the right angle, how much speed it costs, and whether a
long fast bend wants to be a Drift. If he likes it: the Coupé too?

**The Brake no longer takes the steering, and a circle Burnout, 2026-12-12 (no card, `main`, not committed):** Gabriel,
on the car he starts in: "when I hit the brakes, I'm unable to turn", and "one of those circle burnouts" in first. In a
let-loose slide the fronts now keep an Anti-lock (`car.absSlideSlip`), and Brake, Throttle and Steer held in first swing
the car round its nose (`driver.burnoutCircleSpeed`), in the Muscle car and the Coupé
([decision 0026](decisions/0026-the-brake-never-takes-the-steering-and-the-circle-burnout.md)). 778 unit and 61 phone
tests pass. Gabriel: "looks good". Still to try: how quick and how tight the circle is, how much he can steer on the Brake in a
Drift, and whether three fingers reach on the phone.

**The Muscle car is a short drift car, and the game starts in it, 2026-12-11 (no card, `main`, not committed):**
Gabriel: "make the muscle car the car that you start with, but make it a little bit shorter, like a Miata, and give
it a locked rear differential... Give it its physics, and then we'll work from there." It is the Coupé's physics
on a 2.3 m wheelbase (3.9 m long); `src/cars.json`'s `"start"` names it; the Road car is in the Garage
([decision 0025](decisions/0025-the-muscle-car-is-the-short-drift-car-you-start-in.md)). 765 unit and 59 phone
tests pass. Gabriel has driven it (2026-12-12, below). The Test drives page now tunes it too: Save puts a changed number among
its own in `cars.json`. Reviewed 2026-12-12 and all six findings fixed; 773 unit and 60 phone tests pass, and the Save
was tried on a copy of the project (the server stays up, the game is told), not yet from the page itself.

**One Throttle button, five cars and a Garage to walk into, 2026-12-10 (DSM-50, in review, `main`, not committed):**
Gabriel asked for one gas button, more cars "just different", and a garage at the side of the stadium to hop
out, walk around and hop into another. The Throttle has no Bands ([decision 0023](decisions/0023-the-throttle-is-one-button.md)).
Five cars (`src/cars.json`): the Road car, the Coupé (the drift car), the Hatchback, the Muscle car and the
Pickup, each its own body and numbers. The Garage stands at the bottom middle of the Stadium with five bays;
Get out (or F) under 2 m/s, then on foot in first person: the Joystick on the left walks, a drag on the right looks round (2026-12-11), Get in beside a car
([decision 0024](decisions/0024-cars-and-a-garage-to-walk-into.md)). After "regular cars still drift" and then
"i didnt want drifting to be completely removed", the Hatchback and Pickup grip until the Handbrake
asks, then slide the way steered. Since 2026-12-11 the game starts in the Muscle car, the drift car on a shorter
wheelbase ([decision 0025](decisions/0025-the-muscle-car-is-the-short-drift-car-you-start-in.md)), so the Coupé and it drift by themselves and the Road car waits in a bay. `/?car=coupe` starts in a
car. Reviewed and its findings fixed; 765 unit and 59 phone tests pass (2026-12-11). **Not yet driven by Gabriel.** To
try: the walk's speed, the button's place under a thumb, whether the Hatchback and Pickup feel different enough (their
cornering measures close), and the way to the Garage (on foot the 8's raised edge holds the Player, so it is
forward to the flat crossing and round). Open: the two grip cars'
brakes are the drift car's, long beside the Road car's; a Clutch kick hardly moves the Hatchback's or the
Pickup's tail.
**First person's review, not yet fixed (2026-12-12):** a thumb held on a Pad when getting out may stay held, as the
Pads are hidden (walks the Player by itself); the Joystick never lets go on a lost capture or a hidden page; a look
drag during pause is turned by at once on Resume; no phone test of the keys on foot; the root `CLAUDE.md`'s
test list lacks `stick.ts`.

**The game's car is a road car, 2026-12-10 (no card, `main`, not committed):** Gabriel: "save the current car and
then make it just drive like a normal car". The drift car is kept whole as `src/cars/drift-car.json` (the cars
list's Coupé), and `src/tuning.json` is now the road car: about 165 hp, an open diff, sticky tyres (1.25 g),
stronger brakes with Anti-lock on all four, and the drift helps turned into a stability help (no Feint, no Line
lock, a spin guard that bites at 6° of rear slip). Five switches in the sim, all off in the drift car
([decision 0022](decisions/0022-the-road-car.md)). He drove the first cut: "the turning is really bad i cant even
turn at higher speeds", so it got the grip and a quicker wheel, and now turns further than the drift car did at 100
to 180 km/h. He drove that and recorded it: "i didnt want drifting to be completely removed... im holding down
left and when i try to slide i go the other way": the stability help was winding the wheel against a Handbrake
turn. It now stands aside once the Handbrake or a Clutch kick lets the rears loose, and the slide is the Player's
until they grip; this third cut is not yet driven. Since then, from three reviewers and the cars session's sweep: the
help no longer stays away for seconds after a slide on the open diff, nor comes back mid-slide when the car is
fully sideways; a held Throttle is no longer shut for seconds rolling backwards or as the slide ends; a fast
weave stays in line (`roadRearGrip` 2); a half-second Handbrake pull swings and comes back (`handbrakeNm` 1000),
a pull of 0.9 s or more still spins it. "Regular cars still drift": the Garage's Hatchback, Muscle car and
Pickup, laid over the drift car: done by the cars session, above. The drift tests read the drift
car; `test/roadCar.test.ts` holds the road car (36 tests). The phone test that drifted the starting car now starts in the Coupé.

**The front wheels drawn as the sim turns them, 2026-12-08 (no card, `main`, not committed):** Gabriel: "the tires
don't line up correctly with how the steering direction is". The scene drew the fronts at the Player's wheel times
full lock, but at speed the sim lets them point only `steerGripDeg` past the front axle's travel, so in a Drift they
were drawn at full opposite lock while the sim's were near straight. They now show the snapshot's `steerAngle`. The lean in a slight turn was "way too exaggerated": the roll now
grows to the power 1.7 of the turn (`LEAN.rollCurve`), so a 0.3 g bend leans it under a degree (2° before)
and a 1 g Drift still about 6°; the pitch is as it was.
The Clutch kick question (higher revs on each band, or a heavier flywheel) waits on his answer; nothing changed
for it. 471 tests pass; not driven.

**Test drives side by side, 2026-12-08 (no card, `main`, committed as `07dcf3e` with the 5 December review fixes, and the seven fixes below as `9397de9`; not pushed):** the car's numbers sit to the right of
the drive, each side scrolling on its own, so a change is made with the drive in view (stacked under 900 px wide
or 600 px tall). The `/code-review` of all the uncommitted work found seven faults, all fixed (see the log).

**The Handbrake swings the back out, 2026-12-08 (no card, `main`, committed as `2c3c2b2` and pushed):** from three of Gabriel's
recordings. Let go of the wheel while the Handbrake is held, the wheel goes to centre instead of self-aligning
(it counter-steered 30° against the swing: "it should be spinning out my back end"). Standing on the Handbrake on
Low, the revs are held at `launchRpm`, not 4,300, so let go it pulls away as from rest ("it's hard to start
sometimes"). The body leans twice as far (`LEAN` in `view/scene.ts`, "more weight transfer, at least visually").
`feintSeconds` 0.3 → 0.7, so flicks of about half a second a side let the rears loose. Road grip was tried at 1.1
and put back to 1.15: a replay of his drive showed it caused an unwanted slide on Low in a tight turn. `steerGripDeg`
12 was tried and stays 8 (the 3 December "turning isn't sharp enough"). In a slide the Player let loose the Brake
now locks the fronts, all of it on them, so the car straightens ([decision 0018](decisions/0018-brakes-that-steer-and-concrete-that-grips.md)'s
addendum; undone 2026-12-12 in all but the Road car, decision 0026); on grip it keeps its Anti-lock. 468 tests pass; not driven.
All recordings before 08:55 were moved to the Recycle Bin at his word.

**A bridge's low end is walled across, 2026-12-08 (no card, follows DSM-49; `main`, committed as `48eb33a` and pushed):** `/code-review`
of the bridge found three faults and Gabriel said fix them. The low, walled
part of a bridge is now closed across its end too: a car on the floor that drives in under the open stretches
is pushed back out, where before only the sides held it. The wall is drawn in pieces about a metre wide, and a
piece over a road on the floor is left out, as the sim lets a car on that road through. A bridge's edge holds
a car, and has its barrier, from 0.3 m up (`BRIDGE_FROM`; a banked road's stays 1 m), so the 8's low climbs
are no longer stepped off ([decision 0020](decisions/0020-the-8-is-a-bridge.md)'s addendum). Concrete road 1
is 7 m wide and widens to 9.5 m by the 8's crossing; the right pad's columns were also re-sized in
`screenLayout.json` (Brake narrower, Handbrake wider). 464 unit tests pass after a `/simplify` pass; all 48 phone tests passed before it (2026-12-08); none of it driven. Next: Gabriel drives under the 8; the live game on Netlify needs a fresh deploy to carry it. Left from the review: `groundFor` reading stale passes on a flat place, an open bridge road's first column, and Shift as Clutch kick tripping Sticky Keys. His `roads.json` and `screenLayout.json` edits were committed in `07dcf3e`.

**How to play, the ask to install, and live on Netlify, 2026-12-07 (no card, `main`, committed as `728d7cc` and
pushed 2026-12-08; `main` now matches GitHub, so every "not pushed" below is pushed):** Gabriel asked for instructions and to put the game on Netlify. The pause menu has How to play
(the thumbs, gears, Handbrake, Clutch kick, scoring with the curb, the keys). On a phone's first visit where
the game can be installed, a sheet asks once (Chrome's Install, or the iPhone's Share steps; `shouldAsk` in
`install.ts`, remembered in `drift-sim.installAsked`). 461 unit and 48 phone tests pass. Deployed to
https://drift-sim.netlify.app from this folder as it was, so it carries the curbs, the four columns on the right
pad and the Test drives page, and the Test drives review fixes, still uncommitted below. `npx netlify-cli` failed to install
through npx here; the CLI was run from an npm install in a scratch folder.

**Curbs and dot widths on the Map page, 2026-12-04 (no card, `main`, committed 2026-12-05 as `b488eb8`):** Gabriel asked for a
concrete road's width overall and each dot's own, and small curbs on its edges that end the scoring. The
side pane's Width was already the road's; a picked dot's width is now typed there too (emptied, it follows
the road). A concrete road's Edges can be "yellow dashes and a curb" (0.5 m). Any wheel on a curb ends the
Drift and loses its score (`onCurb` in `place.ts`, `stepMeter`'s `kerbed`). Concrete road 1 has the curb.
The Stadium tests now take the 8 as the first road, not the only one, and check its bridge and columns on
the 8 alone (a road beneath it is drawn under a bridge and takes away the columns over it). All 454 unit
tests and all 46 phone tests pass (2026-12-07); not tried on the Map page, not driven.

**Test drives, 2026-12-04 (no card, `main`, committed 2026-12-05 as `e5e97d3`, not pushed; the hub's `server/workspaces.json` rail lines for Test drives and Tests are still uncommitted in gibber-hub):** Gabriel wants to watch the car drive itself
while he changes it. A **Test drives** page on the rail: the Launch (full Throttle, shifts near the redline,
15 s on a flat strip) played in 3D, chase or side camera, ¼ to real speed, scrubbed; what it measured against
the saved car and a speed chart; sliders for the car's weight, tyres, clutch, gearing and the Driver's shifts.
Save writes `src/tuning.json` and the game reloads. Tried in the browser pane, Save not pressed. Next drives he
might want: donut and handbrake turn, drifting the 8, replaying his Recordings.

**Code review fixes to Test drives, 2026-12-05 (no card, `main`, committed 2026-12-08 as `07dcf3e`, not pushed):** `/code-review` found 7 faults and
Gabriel said fix all. Save now refuses numbers that break the car (zero weight, negative ratios), takes only the
Tuning's own keys, and no longer undoes a `tuning.json` changed since the page opened. Also fixed: the quick-Save
figures, a failed test-run start stopping the dev server, the Wheelspin limit hint and the gear sliders' fixed six
gears. 459 unit tests and the Test drives phone test pass; the full phone suite was not rerun.

**The Voice over https, 2026-12-03 (the hub's side shipped as GWS-196):** the Voice works on the phone
and the computer at the game's own https page, `https://gabesgalleria.tail391988.ts.net:15211`
(`tailscale serve --bg --https=15211 5211`; a game's https is its port plus 10000, since https on 5211
itself broke the plain http address). The hub is at the same name on `:15175` and frames the game there with
the microphone allowed. GWS-195 ([hub-kit#59](https://github.com/Gibber-codes/hub-kit/pull/59)) did the same
and was closed unmerged on 2026-12-08; the plain name with no port opens nothing. The phone launcher's Dev build
opens that https page from GWS-198 on (android-launcher `ae06563`, 2026-12-08), with the microphone; not yet
tried on the phone, which needs Tailscale's MagicDNS on to find the name.

**The Tests page, 2026-12-04 (no card, `main`, committed 2026-12-05 as `399d7f5`):** Tests is on Drift Sim's rail in the hub
(`gibber-hub/server/workspaces.json`): Gabriel runs the unit tests or the phone tests, all or one file, and
reads each one, failures in full, to tell Claude what to change. Tried in the browser pane: the unit tests
ran (3 failures, the Map's new road in `roads.json`). The phone tests have not been run from it yet.

**Four columns on the right pad, 2026-12-04 (no card, `main`, committed 2026-12-05 as `10efebd`):** Gabriel asked for the Brake
in the right column: the right pad is now Brake, Clutch kick, Throttle, Handbrake, and ◀ and ▶ fill the
left pad ([decision 0021](decisions/0021-four-columns-on-the-right-pad.md)). The "Brake with the steering"
setting and the Brake that steered are gone. Unit tests for the HUD and all 45 phone tests pass; not tried on
the phone. The column widths are first guesses (Throttle a little wider), to be set on the HUD page.

**The 8 is a bridge, 2026-12-03 (DSM-49, `main`, not pushed; card in review):** Gabriel wants to build a
smaller track under the 8 himself, entered at the crossing. The 8 now says `"bridge": true`
([decision 0020](decisions/0020-the-8-is-a-bridge.md)): no bank anywhere, its loops up to 5 m (was 2.5 m),
the outer half of each on columns with open floor beneath, the low climb on a straight wall, the crossing
still flat on the floor. Columns stop a car on the floor and none stands where a floor road is drawn. Both
edges of each loop have the barrier now. 438 unit tests pass; the phone test passed before the bank was
taken off and was not run again; seen on the plan, not driven. A dot of the 8 near the left of the crossing
was moved on the Map page before this (to -30.5, 12) and is kept as it was found. Next: Gabriel draws the
smaller track on the Map page and drives both.

**Brakes that steer, 2026-12-03 (no card, `main`, committed, not pushed):** from Gabriel's first Voice Recordings
on the phone ([decision 0018](decisions/0018-brakes-that-steer-and-concrete-that-grips.md)). The front
brakes have Anti-lock (`car.absSlip`), the Brake shuts the Throttle while driving on grip (Brake override),
and concrete grips as road does (`concreteGrip` 1, was 0.9). 425 tests pass; the phone test not run, none
of it driven. The Voice works on the phone at `https://<the PC>.ts.net` (`tailscale serve --bg 5211` is
on), and `tools/hear.py` turns the Voice files into words with times (faster-whisper, installed with pip).
Committed as 636e793.
Then, from the second Recordings (committed as 299a1c3 with the slopes): on Low in first the Driver hands the throttle back little by
little after the launch (it fell from 0.59 g to 0.14 g at once), and the clutch comes back in slower on Low
and Mid (`clutchInPerSecond` 4, the snap by the Throttle squared). 427 tests pass. Open: "drifting feels too
loose, not turning enough" in second on the limiter is the grip limit at 65 km/h; Gabriel is thinking of
physics for the slope, which decision 0017 left as looks only. Then **slopes pull on the car**
([decision 0019](decisions/0019-slopes-pull-on-the-car.md), `car.slopePull`, 299a1c3): a climb slows it, a
descent hurries it, and the loops' 10° lean adds about 0.17 g of cornering. 431 tests pass; not driven.
Shift is now the Clutch kick on the keys (2d2b864; `e2e/keys.spec.ts` tests the keys). Still to do: more tyre
grip everywhere if turns feel wide (it also makes the rears harder to break loose), banking pressing the
tyres harder (about 13% more grip in the loops), and `/code-review` of the three physics changes.
Next: Gabriel drives it.

**The Stadium re-laid, 2026-12-03 (DSM-48, `main`, not pushed; card in review):** Gabriel saw DSM-43's
Stadium and found it too big and skinny; he pictured a flat crossing with loops that go up and tilt. So the
8 is back at 18 m wide and 160 m end to end, flat on the floor where it crosses itself, each loop rising to
2.5 m at its far end and tilted 10° inward (outside edge about 4.1 m up, inside about 0.9 m). No bridge,
Ramps or pit apron: the car starts on the 8 ([decision 0017](decisions/0017-the-stadium-re-laid.md)). A dot
may say its **tilt**, `{ "t": 10 }`; the map answers the leaning surface, the car and the Chase cam lean
with it, grip is unchanged. The outside of each loop has the barrier, the inside is open onto the infield.
The wall is 216 m by 128 m. 424 unit and 48 phone tests pass; seen in stills on the PC, not driven by a
person. **This changes DSM-44 and DSM-46:** the Drift course goes on the floor crossing the 8 flat, and
there is no bridge or Tunnel to draw. The paragraph below is DSM-43's layout, now replaced. Next: Gabriel
drives it; then DSM-44 re-cut.

**The Stadium's 8, 2026-12-03 (DSM-43, from a cloud session; merged into `main` 2026-12-03, not pushed; card in review):**
the game now drives the Stadium. The 8 is one road, 12 m wide and 250 m end to end, crossing itself on
a bridge 6 m up; the strand beneath dives to the floor; each loop's far end is 3 m. Two Ramps of 8 m
road curl between the 8 and the floor, the car starts on a concrete pit apron facing the Ramp up, and
the floor is concrete inside an oval wall 320 m by 200 m, no grass
([decision 0016](decisions/0016-the-stadiums-first-layout.md) has the layout and why). The map answers
for a road that passes over itself, the plan from above shades each bank and draws the bridge on top,
and the test hump, flyover and widening are gone. A test drives a car from the pit up the Ramp, round
the 8 over and under the bridge and down the other Ramp, always on road, its height never jumping.
**Barriers are in** (DSM-42's, fitted to the Stadium): plain concrete along every edge a metre up or
more, both edges of the 8 and of each Ramp, carried over the bridge, open where a Ramp shares its road
with the 8; the road that dives under the bridge is walled through the bridge's bank (held, not drawn
until DSM-46). The drive test now touches nothing, and a car driven at a raised edge is stopped up on
its road. `pastBarrier` answers each pass of a road by its nearest stretch and by the road's width
there: before, a Ramp's own higher stretches further up pushed a car the wrong way at its edge. Not
done: tyres on the outside of the raised bends (the 8 has no bumpers), and about the last 19 m of the dive each
side of the crossing, under a metre up, have no barrier outside the bridge's bank. Seen in stills only,
never driven by a person. **In the merge** `pastBarrier` keeps both: the branch's passes, and the two reviews' fixes from `main` (a
car from outside pushed away, told by its middle; the way out of a bank only a level below; the drawn
barrier closed round a closed road). A review of the merge then found a car on a Ramp at
its join with the 8 taken for one from outside, its corner pushed out: now outside means the middle is on
no road up there. 421 tests pass; the phone test not run. Open from that review, not confirmed: an open
road's ends count as neighbours in the passes, and a road doubling back within 40 m has no bank over its
lower leg (matters for DSM-44). Next: Gabriel drives it on :5211; then DSM-44.

**A width on each dot, 2026-12-03 (DSM-41, from a cloud session, after the Voice; merged into `main` as bbd47bf, pushed 2026-12-03; card in review):**
a dot may say `{ "w": 11 }`, the road's width there, and the road widens and narrows smoothly between
its dots, a dot that says nothing being as wide as the road. The surface, banks, edge lines, Curbs,
junction dashes, bumpers, the game's look and the plan from above all go by the width where they are
(`widthAt`). A throwaway "test widening" (4 m to 9 m and back, with a curb) lies on the concrete by the
wall, top left, until DSM-43; it took the place of the 8's bumper there. **Joined with DSM-42 in the merge
(bbd47bf):** the roads' grid keeps both, and DSM-42's barriers stand off `widthAt`, so a raised road that
widens is held and drawn at its true edge. A review then found two faults in DSM-42, both fixed: a car on
a raised road's bank was pulled onto the road (now pushed away, from outside), and the drawn barrier had a
gap at a closed road's first point. A second review found that fix could push a car off a climbing road
through its barrier (now told by the car's middle, not its height) and lost the bank where a road passes
over itself (kept). 400 tests pass; the phone test not run, none of it driven. The test
roads went with DSM-43.

**Voice, 2026-12-03 (DSM-47, from a cloud session; in `main` with bbd47bf, pushed; card in review):**
on the dev server Record also listens to the microphone until Stop, and the sound lands in `recordings/`
beside its Recording under the same name (`.webm`, an iPhone's `.m4a`). It stops with the pause menu, so
it keeps time with the frames from the Recording's `voice.fromFrame`. The Record button says "mic on" or
"no mic", and after Stop "Saved with voice" or why not. Tried in Chromium with a pretend microphone only.
A phone is given the microphone only over https: `tailscale serve 5211` and the PC's `.ts.net` address
(Vite now answers at it), not the launcher's plain http one, which says "needs https". Claude reads a
Voice with `py tools/hear.py recordings` (since 2026-12-03). Then: Gabriel merges the branch and
records a drive with his voice on the PC, then on the phone over https.

**Bands across the right pad, 2026-12-03 (`main`, c1dab8b, pushed, no card):** from Gabriel's sketch, the
Clutch kick and the Handbrake take the Throttle's bands: each revs the free engine to its band's ceiling
(Low about 4,300, Mid 5,500, High the limiter), and the Handbrake let go onto Throttle snaps the clutch in
like a kick (decision 0011's addendum). Next: Gabriel tries kicks and Handbrake turns on each band on his phone.

**HUD, later 2026-12-03 (DSM-36, `main`, to `1b9bd5b`; pushed with `main` to 3d30499, not deployed):**
Steer buttons are plain on/off again with their line locked in the middle; pads invisible with a light under
the finger; Drift meter top left; rulers at the screen's edges mark every line between buttons, band lines
included; faint names at the edges; the revs are an arc round the bottom corner by the Throttle; the right
pad is Handbrake | Clutch kick | Throttle with the Brake above the steering (decision 0011). Seen on the PC
only. Next: Gabriel tries it on his phone; push, and deploy once the car physics session has committed.

**The Stadium, 2026-12-03 (plan DSM-P3, a draft; eight cards planned, DSM-39 to DSM-46; not built):** a grill settled a new Track: the
8 raised on Banks with a bridge, a Drift course beneath through Tunnels, two Ramps, real-life road widths,
no grass ([decision 0015](decisions/0015-the-stadium.md)). Gabriel's drawn map is kept at `37bb549`.
No road stores a level: the car's height picks the ground under it. Gabriel approved eight cards, each
ending in something to drive or see: DSM-39 a hump in a road, DSM-40 a road over a road, DSM-42 barriers at
their own height, DSM-41 a width on each dot, DSM-43 the Stadium's 8 (the old Track goes here), DSM-44 the
Drift course beneath, DSM-46 Banks, bridge and Tunnels to look at, DSM-45 the stands. The first three use
throwaway test roads on today's Track. **DSM-39, DSM-40 and DSM-42 are built, merged into `main` (9b07a67, e49ecaf, f719ae9, pushed) and in
review on the board; none has been driven on screen yet.** DSM-39: a dot may carry `{ "z": metres }`, the map answers `heightAt`, the sim's snapshot carries
`height`, `drawn.z` and each wheel's `z`, and the road, its banks, the car, the Chase cam, Tyre marks and
Tyre smoke are drawn there. DSM-40: given the height a car was at, the ground is whatever is nearest it and
within 1.5 m, so a car stays on its own road where one passes over another. A 1.5 m "test hump" lies ahead
of the spawn and a 4.5 m "test flyover" crosses over the 8's crossing, both until DSM-43. DSM-42: `pastBarrier` takes the car's
height; a road 1 m up or more holds a car on it at its edges (drawn as a plain concrete barrier), and a car
below is held out of its bank and by walls along its own road where that passes through or under. No road
asks for barriers: a raised road has them. Left for later: tyres on the outside of raised bends, and the
Tunnel's walls drawn (DSM-46). Next: Gabriel drives the hump, the flyover and its barrier; then DSM-41 (a
width on each dot), then DSM-43. The `dsm-40` and `dsm-42` worktrees and the three merged branches are removed.

**Corners like a road car, 2026-12-03 (`main`, 05dd392, not pushed, no card):** from Gabriel's third recording,
the fronts now turn to their 8° peak (`steerGripDeg`, was 13, past it) and a new help, road grip
(`roadRearGrip` 1.15), holds the rears until a Clutch kick, the Handbrake, a Feint or the Line lock lets
them loose (decision 0014). Held full over on Low: 0.84 to 0.90 g, was 0.73 to 0.80. Next: Gabriel tries
turning and a kick or Handbrake drift on his phone.

**The clutch after a kick, and Low's pull-away, 2026-12-03 (`main`, 05dd392, not pushed, no card):**
Gabriel's recording showed kicks let go onto the Low band leaving the clutch out for good, the revs held
at the limiter by the Throttle the Driver was waiting on to fall. Now any Throttle ends the wait and the
clutch comes in at a rate set by the band: Low about 12 a second, Mid 21, High the 40 snap (decision 0009's
addendum). Then, from his second recording, Low pulls away briskly instead of crawling: from a standstill
the Driver opens the throttle to 70% and slips the clutch to hold about 2,600 rpm until the road catches up,
and in first in Manual gears it eases off toward 5,000 rpm so it never screams (`launchRpm`, `lowThrottle`,
`lowRevCap` in the Tuning; decision 0011's addendum). Next: Gabriel tries kicks onto Low and Mid, and a
Low pull-away, on his phone.

**HUD: faint buttons and pedals, 2026-12-02 (DSM-36, `main`, 5987f05 to d8693e9, five commits not pushed or deployed):**
the right pad is Clutch kick | Throttle | Handbrake and the Brake is above the steering; no gaps in a Pad;
the bars sit on the inner edges; speed, gear and the Drift meter are under the pause button; the game
shows only faint pad outlines, with Clutch, Brake and Gas pedals and a Handbrake lever at the foot
(decision 0011). Seen on the PC only. Next: commit or discard Gabriel's left-pad move in `screenLayout.json`,
push and deploy, Gabriel tries it on his phone; the Pixel 7 cutout margin needs a real Pixel.

**The HUD page draws the phone as the game has it, 2026-12-02 (DSM-36 fix, `main`, 1bae765, pushed and live on Netlify with the uncommitted `screenLayout.json`):** the
editor left out the iPhone's safe area (47 px each side and 21 px at the foot on an iPhone 14), so the
game squeezed the layout where the editor didn't; and a Style guide rule pushed every frame but the first
32 px below its button. Both fixed; the Gauges keep inside the safe area too; "This phone" appears when
`/hud.html` is opened on a phone. Next: Gabriel re-places the buttons on `/hud.html` and tries the game.

**Pause menu, 2026-12-02 (DSM-38, `main`, 4b68cbb, pushed, card in review):** one pause
button (or Esc) freezes the game and opens Resume, Reset car, Record and Settings; the top row's three
buttons are one `pause` part in the layout. Next: Gabriel tries it on his phone.

**Pads as objects, 2026-12-02 (DSM-37, `main`, 4e515c0, committed with the one-pad-per-thumb work, pushed, card in review):** on `/hud.html` a press on
any Section moves its whole Pad, the Pad's rim sizes it, and each dotted Divider is dragged to size the
Sections either side, and the Throttle's and the Brake's band lines drag too, the game pressing by them (decision 0013's addendum). `screenLayout.json` now keeps each Pad's place and its
Sections as shares of it; Gabriel's places are unchanged. Next: Gabriel tries it on `/hud.html`.

**One pad per thumb, 2026-12-02 (`main`, committed with DSM-37 and pushed, no card):** each side is one pad of dotted sections
with a dot under the finger; steering is a slider by the dot's place across; the Brake above the steering
brakes in three levels and steers (Brake with the steering on by default); the Throttle has Low 35%, Mid 65%
and High full; the Clutch kick is smaller; revs run up the Throttle, the clutch up the left pad; Low pulls
away now (decision 0011). Reviewed and fixed with DSM-37. Next: Gabriel fixes his layout's overlaps (the
Brake runs under the pause button) and answers whether the Clutch kick moves left.

**The HUD editor, 2026-12-02 (DSM-36, `main`, card in review):** on the dev server `/hud.html` places and
sizes every button (the six areas, Reset car, Settings, Record) on a phone-shaped screen, saved to
`src/parts/hud/screenLayout.json`, which the game reads (decision 0013). Next: Gabriel places them by eye
and tries the game on his phone; then Button size, the Gauges and the Drift meter.

**Throttle feather, areas and donuts, 2026-12-02 (`main`, 5d2295b, 5d67c38, 5bf4969, 2ddefaf, pushed):**
the Throttle's gas follows the thumb's height (10% to full), the controls are see-through areas on the
outer 36% of each side, and donuts in first no longer bog (decisions 0011 and 0012). Next: Gabriel records
a donut on his phone; the 10% floor and the 36% width are first guesses; the spin guard's 70% trim past 45°
is untouched.

**Recordings, 2026-12-02 (DSM-6, `main`, b189f48, pushed, card in review):** Record (in the pause
menu since DSM-38; V on a keyboard) saves a drive to `recordings/` on the computer, only on the dev
server (:5211, from the PC or the phone); Netlify says "Not saved". Next: Gabriel records a drive on the
computer and on the phone, and tells Claude what felt wrong; `/code-review` the upload endpoint
(`recordings.ts`); a reader or Rerun tool is DSM-10.

**Tyre smoke and tyre marks, 2026-12-02 (DSM-35, `main`, 62ecdf0 and 5bb020f, pushed and live on Netlify):** any tyre that slides on
tarmac or concrete (a Drift, a Burnout, the Handbrake, a locked Brake) puffs soft white smoke and lays a
black mark; nothing on grass yet. Marks stay through Reset, the oldest wiped past 4,096 pieces (about
1.5 km); at most 96 puffs. Drawn only (`src/parts/car/effects.ts`, `effectsView.ts`): the sim is untouched.
Not seen on a real phone, so the frame rate there is unmeasured; the numbers are first guesses. Slow tight
turns no longer smoke the fronts (the rule now needs rubber sliding at 4.5 m/s or more), and the steering
no longer ploughs them: the lock does not shrink with speed any more, the fronts just turn `steerGripDeg`
past where they travel (`steerFullLockSpeed` is 1 m/s, a crawl's floor), and the Driver's helps begin at their
own `helps.fromSpeed` (decision 0012's addenda). Open: a full-lock turn below about
18 km/h still lost its speed when this was measured, which a probe pinned on the locked diff (see the log);
2ddefaf, from another chat, has since eased the wheelspin limit at a crawl, and it is not re-measured.
Next: Gabriel drives it on his phone.

**How work lands now (2026-12-01):** the base folder stays on `main`, where the game runs on
:5211. `/proj-control drift-sim` starts a chat per job in a short-lived worktree and merges each into
`main`; "promote" tags `v1`, `v2`… and moves a `public` branch (none yet). The `dev` branch and the
`design` worktree are gone (gibber-hub decision 0039). The hub's Workflow item on the rail shows it.

**The map is drawn on the Map page, 2026-12-02 (`main`, committed 0701cdc and pushed, no card):** on the dev server
`/map.html` is a full-window map editor after GibberForge's Terrain screen (tools floating over the
map, a side pane, undo and redo, zoom and slide). The whole map is data in
`src/parts/map/roads.json`, which the game drives as `theTrack`: every road (the 8, the Drift course
and the side roads included, each picked, reshaped by its dots and their curve handles, widened,
given white or yellow edge lines or a curb, or deleted) and patches of grass, on concrete inside the
tyre wall. The Drift course is outlined in yellow, with no curb. New roads are asphalt (18 m) or concrete (6 m, yellow dashes
along its edges); widths are first picks. Not driven yet; the wall and the spawn are fixed. Gabriel has drawn a map he
likes: the 8 and a joined, yellow-lined Drift course through it.

**Roblox port, 2026-12-02 (outside this repo; place Beam Drift Sim Test, saved as version 40, not published):** the sim is ported to Luau in a
friend's Roblox place as a "DRIFT SIM" car. It now has decision 0012's car feel (road grip until broken
loose, steering limited to grip, donuts in first, Low-throttle bite) and its Tuning, checked against the TS
sim on six drives. Its touch controls (`TouchDrive`) are still the old buttons, not the one-pad-per-thumb HUD
or the pause menu. Not driven by hand or tried on a real phone. See the log; noted on DSM-18.

**Shared on Netlify, 2026-12-01:** https://drift-sim.netlify.app, the site `drift-sim` on
gabinatorislucky's team. Not automatic: `npx netlify-cli deploy --prod` from this folder on `main`
puts it up (`netlify.toml` builds `dist/`); the folder's link is `.netlify/state.json`, ignored by git.

**Deployed 2026-12-02:** 0c8eda4 and 9dddc73 are live on Netlify (pushed to GitHub the same day), and the
deploy carried the map-editor changes then uncommitted in the folder.

**Car feel, 2026-12-02 (9dddc73, review fixes 9e25bd6 and f13b1ba; pushed and live on Netlify;
[decision 0012](decisions/0012-road-grip-until-broken-loose.md)):** a road car's grip until a Clutch
kick, the Handbrake or a Feint (steering swung across at speed on Throttle) breaks it loose; a traction
help ends the burnout on every pull-away; the lock follows the car round (no more taper, see above); the body rolls, squats and dives. All
numbers are first guesses (decision 0012 lists them). A Feint needs only a moment the other way; a
slide counts only rolling forward. 212 unit and 37 phone tests pass. Next: feel it on the phone and tune.

**One thumb per side, 2026-12-01 (09d445f, then 0c8eda4 2026-12-02; pushed and live on Netlify;
[decision 0011](decisions/0011-one-thumb-per-side.md)):** left thumb steers (◀ ▶, Handbrake across them),
right thumb works the pedals (Throttle, Brake, Clutch kick above); a thumb slides between its own side's
buttons; with Manual gears (now on by default), flick up or down on the steering side and lift to shift
(▲ ▼ gone). A Settings switch, **Mirror**, puts the steering under the right thumb. 198 unit and 36
phone tests pass. Not felt on a real iPhone: the flick distance, speed and button forgiveness are first
guesses; a thumb slid up onto the Handbrake holds it after 150 ms, so a flick never pulls it. Next:
try it on the phone and tune.

**Phone fixes live, 2026-12-01 (9299d88, `main`, pushed, deployed):** no pinch, double-tap or
long-press zoom on iPhone (`src/noZoom.ts`), and the game installs to the home screen and plays offline
(`serviceWorker.ts`, manifest, icons, an install row in Settings). Next: Gabriel tries it on his iPhone;
after a deploy Safari may need the tab closed and reopened. No card.

**The map after Gabriel's sketch, 2026-12-01, in `main`, pushed
([decision 0010](decisions/0010-grass-map-with-a-drift-course.md)):** grass to the 8's edges, a
squiggly Drift course through the whole space with two side roads from the 8, yellow junction
dashes, and solid bumpers outside the 8's loops. The car starts on the other straight. Not driven on
a phone yet. This replaces DSM-21's concrete, twisty loop and plain loop below.

**The Clutch kick works, 2026-12-01, in `dev` (clutch-kick job, f2273fb), promoted to `main`, pushed
([decision 0009](decisions/0009-clutch-kick-is-a-fast-clutch.md)):** a button just above Throttle
(the old layout; DSM-26's layout A will move it) and the C key. Hold it, then slide onto Throttle (or
hold W) and let go: the clutch snaps in and the rears break loose. It matters most in third and up.
Not felt on a phone. C stays the Clutch kick (Gabriel, 2026-12-01, DSM-34); the Chase cam views
(DSM-5) need another key.
This is much of DSM-27, so DSM-7's Clutch kick is now surely the Player's.

**Chase cam films the Drift, 2026-12-01, in `dev` (camera-view job, 444e84b), promoted to `main`, pushed:** the
cam settles behind where the car is going, up to 45° off the nose, once the car goes forwards past
2 m/s (fully by 6 m/s), so a Drift is filmed down the road with the car sideways. Its numbers are in
`src/tuning.json` under `chase`. Not yet tried on a phone; at about 90° sideways it swings back behind
the nose. DSM-5's views (behind, bumper, high) are still to come.

**Parts, 2026-12-01 (DSM-32, DSM-33, in `main`, in review):** map, car and HUD are folders under
`src/parts/`, each with its own `CLAUDE.md` and page; more parts are added as needed. Next: run
`/proj-control drift-sim` with a job per part; fold `brain/inbox/` and `brain/reports/` into the notes; add
"part" to the glossary.

**DSM-25 the design page done, 2026-12-01 (7a59a54, merged into `main` as 612a628, not pushed), card
in review:** `/design.html` shows the track from above (drawn from `src/place.ts`, sizes in metres)
and the game's car to spin, styled live from the hub's design system through the `designSystem.ts`
Vite plugin. Left: `/code-review` of the plugin and page; Gabriel's two checks on the card. The
layout editing Gabriel wants (decision 0007) can build on it.

**In `main`, not pushed (2026-12-01):** DSM-9, 14, 15, 16, 17, 19, 21, 22 and 25, merged by the control
chat after a dry run. Open: DSM-23 banked turns (ready), DSM-18 presets, DSM-24 cars and Quirks (idea),
DSM-26 to 31 controls (decision 0007), DSM-7 still lists the Driver's Clutch kick that DSM-27 hands to
the Player (to drop). The hub's rail has a Style guide button for `/design.html` (in the owner's
`server/workspaces.json`, uncommitted).

**DSM-22 Sound, 2026-12-01, merged (58a6c81), in review:** engine, squeal,
gear clunk and wall thump in code, behind a Sound setting that is off until the game goes live (then
set `SOUND_DEFAULT`; see CLAUDE.md). Not yet heard on a real phone (iPhone especially); the numbers
are guesses. Two small faults left: a gear clunk on Reset, and no squeal in a standstill burnout.

**DSM-21 Track v2 done, 2026-12-01 (3614b6b, merged), card in review:** a 160 m figure 8 with an 18 m road in an oval tyre wall (soft spring with a bump stop,
`wall.give`), concrete at 0.9 grip off the road, a twisty loop and a plain loop, rougher asphalt.
`readSim().wall` for the Sound; `eightTurns` for DSM-23. Left: the twisty track's inner grass edge folds
at its tight lobes; two tyre stacks overlap where the ring closes; the Drift-meter e2e fails with four
copies at once. Gabriel's three phone checks are on the card.

**The drift model template, plan DSM-P2, 2026-12-01: drift like Drift Lab (decision 0005).** Gabriel
likes how LMA's Drift Lab drifts, so the car takes its calls on four wheels: one combined slip on a
curve that levels off at a slide-grip plateau, 52° of lock with counter-steer twice as fast,
self-aligning steer, a spin guard past 45°, a wheelspin limit, a clamp below 3 m/s, no load
sensitivity; numbers from its Balanced preset. This replaces the consensus's calls where they differ
([consensus](research/consensus.md), decision 0003). Cards DSM-14 to DSM-18; DSM-7 waits on them.

**Normal driving tuned on `main` (16fa977):** steering that narrows with speed, tyres with a real peak
(about 10° of slip angle, 0.15 slip ratio), more load sensitivity, 0.65 of the sideways weight on the
front so the car understeers at the limit, brakes at about 0.85 g, engine braking, throttle blips.

**DSM-4 merged into `main`, 2026-11-30, not pushed:** the Drift meter. A Drift starts past
12° and 6 m/s, carries on past 7° and 4 m/s or for a 0.6 s grace (so a swing from left to right is
one Drift), and ends after it, at once on a spin past 120°, or when the car is too slow. A Drift only
starts going forwards, once the car has driven straight since its last spin or reverse. The Drift
score grows with angle times speed, grace included, and goes back to 0 at the end. All guesses, in
the Tuning. It shows below the top row only during a Drift.

**DSM-3 merged into `main`, 2026-11-30, not pushed:** the 2.0 turbo four through a clutch
and six-speed box to a locked diff (decision 0002). The Driver's clutch
bites with the revs (a launch slips, the engine never stalls), dips for shifts and the Handbrake and
comes back in gently; it shifts by the road's speed, never by wheelspin, and holds the gear in a
Burnout, under the Handbrake and for half a second after a shift. Brake and Throttle at a standstill
is a Line lock Burnout (revs to about 4,000, then bites); Brake held at a standstill reverses. Settings
has Manual gears, with ▲ ▼ (or E and Q); there the Player chooses reverse, and a downshift that would
over-rev is refused. The Gauges show speed, revs and gear.

**DSM-2 merged into `main`, 2026-11-30, not pushed:** real tyres (v1's Magic Formula,
fixed), weight that moves between the wheels, brakes that can lock and hold a wheel, a Handbrake that
swings the back out, grass that grips less, and a car that rests at a crawl. Each wheel's spin is
solved with its brake inside, so nothing chatters. Every number is a guess in `src/tuning.json`.

**DSM-1 and DSM-8 merged into `main`, 2026-11-30, not pushed:** the TypeScript, three.js and Vite
project, the box car on the Drift pad from the Chase cam, and the button controls (Steer buttons,
Pedals eased in by the Driver, Reset, a "turn your phone" notice). On a phone the first touch goes
full screen and locks to landscape; the launcher turns the phone sideways itself (GWS-175).

**DSM-13 done on its branch, 2026-12-01 (f2efda7), awaiting merge:** `stepSim` caps a frame at 0.1 s
(`MAX_FRAME`), so a long pause slows the game rather than running hundreds of substeps.

**DSM-20 done, 2026-12-01 (29bde17, merged into `main` with b8af235 and 2b5cdf3), card in review,
not pushed:** the figure-8 track replaces the Drift pad: centreline paths with widths, inner tracks,
curbs, painted lines, shaded grass, sky and sun, all in code. `car.ts` changed only in the road check
(`onRoad`). The physics tests run on their own square 120 × 80 m pad. Gabriel's three phone checks
are on the card. Cones are off the track. The glossary's Drift pad is now Track.

**Reverse steering fixed on its branch, 2026-12-01 (346a381), awaiting merge:** the speed limit on
steering now holds in reverse (decision 0004's addendum). No card.

**DSM-19 done on its branch, 2026-12-01 (abc5f99), in review, awaiting merge:** the downshift
throttle blip's 500 rpm is now `driver.blipRpm` in the Tuning (still 500; smaller blips harder). The
Burnout dump's 500 is a different knob and stays in code.

**DSM-14 done on its branch, 2026-12-01 (206a8df), in review, awaiting merge:** Drift Lab's tyre
(one curve on the combined slip, plateau at 0.86 of peak, rear at 0.94 of the front, no load
sensitivity). `steerSlipDeg` dropped from 6 to 3 to keep normal driving from spinning; DSM-16 and
DSM-17 may raise it. The window to catch a slide is narrow until they land. Phone test not run.

**DSM-17 done on its branch, 2026-12-01 (793bd38), in review:** the Driver's helps, each a 0–1 knob in
`driver.helps`: self-aligning steer 0.6 (`selfAlign()`, for DSM-7 to extend), spin guard 0.3 past 45°,
wheelspin limit 1 (off). The Driver's return is now 10 locks a second, so counter-steer reaches the
2× rate (DSM-16's leftover). Gabriel's three phone checks are on the card
([decision 0006](decisions/0006-self-align-knob-is-strength.md)).

**DSM-15 done on its branch, 2026-12-01 (44eba15, merge 0b08a16), in review, awaiting merge:** the
low-speed clamp (`car.tyre.clampSpeed` 3, `clampShare` 0.5) stops a tyre's side force flipping sign
every substep below 3 m/s; fades out by 3 m/s, so drifts are unchanged. A guard for sharper tyres
more than a fix today.

Next: DSM-12, Gabriel's feel test, then plan DSM-P2; DSM-7 after it; DSM-5 (Chase cam views) and
DSM-6 (Recordings) can run beside them.

- Port **5211**, started from This hub (`server/workspaces.json` in gibber-hub) with `--host
  0.0.0.0`, like Medieval Melee, so the phone launcher opens it at the PC's Tailscale address. Tests:
  `npm test`, `npm run e2e` (the built game on 5212).

## Open

- **The screen layout and controls, settled 2026-12-01 ([decision 0007](decisions/0007-screen-layout-and-controls.md)),
  on the board in Planned, no plan grouping them.** DSM-26 layout A (the Gauges as one cluster bottom
  middle, the Drift meter top middle, Reset and the cog as icons; goes first); DSM-27 the Clutch kick
  slide, DSM-28 the Gear flick in place of ▲ ▼, DSM-29 Mirror, DSM-30 mph or km/h (mph by default)
  and Button size (all four wait on DSM-26); DSM-31 the Steering choice (slider and tilt, waits on
  DSM-28). The Chase cam views, picked in Settings with a key to cycle (not C, the Clutch kick's), are DSM-5 (changed). Gabriel also
  wants the layout hooked up to the design system so he can edit it (DSM-25 is the design page). The
  references and both mockups are in [research/layout-design.html](research/layout-design.html).
  **Clash left:** DSM-7 still lists the Clutch kick button, which decision 0007 makes the Player's and
  DSM-27 builds; Gabriel hadn't said whether to take it out of DSM-7.
- An idea, no card: a clutch the Player works, for old cars, once cars with Quirks arrive.
