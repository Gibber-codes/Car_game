# Log

## 2026-12-12 (no card: the throw at slower speeds, and tighter in a Drift)

- Gabriel: "at slower speeds and have it turning further whale your drifting as well". The Held turn is all there from 47 km/h (was 72),
  grips 1.5 times (was 1.3), takes over a Drift begun with the Handbrake or a Clutch kick while the button is held into it, and no
  longer starves the Throttle, so it holds a steady Drift at about 42 km/h, 7 m round, instead of bogging down.
- Found on the way: at lower speeds a swing from one side to the other overshot to 88°. The rears now grip until the car is through
  straight; nothing passes 40° (decision 0027). 792 unit and 61 phone tests pass.

## 2026-12-12 (no card: a yank throws the back out)

- Gabriel, on tap and hold: yanked over at speed, "the tires would turn more and throw the car out". It had eased out over a second
  and a half. Now a press past 0.2 s turns the fronts well in and throws the back out, 25° in 0.7 s from 90 km/h, then catches it;
  flicked one way and held the other, the same, where a Feint used to spin it (decision 0027, "The throw"; `heldTurn.throwGrip`).
  The other four cars have no Held turn and are untouched. 790 unit and 61 phone tests pass.

## 2026-12-12 (no card: tap to turn, hold to drift)

- Gabriel's recording (13:22): held left at 85 to 90 km/h, the fronts at all their grip in a quarter of a second, about 56 m
  round. He asked how other games steer with on and off buttons, then to build tap and hold.
- `driver.heldTurn` (decision 0027), on in the Muscle car only. From 90 km/h the car goes round 93° in three seconds where
  its tyres alone gave 56°. The other four cars' 44 measured drives are bit-identical. New `test/heldTurn.test.ts`. 788 unit and 61 phone tests pass.

## 2026-12-12 (no card: steering on the Brake, and the circle Burnout)

- Gabriel: "when I hit the brakes, I'm unable to turn", and a circle burnout in first. The fronts locked on purpose in a
  let-loose slide since 2026-12-08; now `car.absSlideSlip` 0.2 lets them steer (0 in the Road car). Brake, Throttle and
  Steer in first is a circle Burnout, held at `driver.burnoutCircleSpeed` (decision 0026). Test-first; the five cars'
  55 measured drives, none of which brakes in a slide, are bit-identical. 778 unit and 61 phone tests pass.

## 2026-12-12 (no card: the Muscle car and Test drives, reviewed)

- `/code-review`, six findings, all fixed. The one that mattered: Save restarted the dev server, as `tuningSave.ts`
  had brought `cars.json` and `tuning.json` into Vite's config. Reading the cars file is now `carsFile.ts`, which
  imports no JSON; `test/config.test.ts` holds that. Tried on a copy: no restart, the event sent; the old import, a restart.
- The tests drive the Muscle car as it was given, with the numbers the Test drives page may save at the drift car's, so a
  Save does not fail them (checked with one saved at 1,400 kg). A number changed mid-Save stays unsaved and says so.
- The Car page opens on the car the game starts in; the muscle body is tested at its real size; old notes corrected.
  773 unit and 60 phone tests pass.

## 2026-12-11 (no card: the road car's review, and the Muscle car you start in)

- `/code-review` of the road car's sim: four fixes, each with a test (rolling backwards let loose, the Test drives
  page's wheelspin knob taking Road grip, `tractionHoldSeconds` 0, two dates). `/simplify`: `driver.ts`'s
  stability rules each written once; all five cars' 55 drives bit-identical before and after.
- An open diff's wheelspin is now the rear spinning least, each against its own road (`see`); the `lights`
  gate and the wheelspin limit's easing went. Throttle dead after a Handbrake turn: 0.02 s in every car.
- Gabriel: the Muscle car to be the car you start in, "a little bit shorter, like a Miata", the first car's
  physics. It is the drift car on a 2.3 m wheelbase, named by `cars.json`'s `"start"` (decision 0025). The
  cars session's tests of the V8 car moved to the Pickup and the Hatchback. 765 unit, 59 phone tests pass.
- Gabriel: the Test drives page to tune the Muscle car. It tunes the start car; Save writes a Garage car's
  numbers among its own in `cars.json` (`src/drives/carSave.ts`, `carsSave` in `tuningSave.ts`, `carsText`),
  a number put back to the drift car's dropped. `test/carSave.test.ts`; 772 unit tests pass.

## 2026-12-09 and 10 (DSM-50: one Throttle button, five cars, the Garage, getting out and in)

- Gabriel: one gas button for the Throttle's three bands; "3 other cars", "just different"; a garage at the
  side of the stadium to hop out, walk around and hop into another. Later "Keep the Hatchback" (five cars
  with the other chat's road car), and through that chat "regular cars still drift".
- Built by agents under a lead, test-first, part by part: the Throttle with no Bands (decision 0023); the
  cars' list and four bodies; the Garage and Solids on the map; the Player on foot (`src/parts/person/`);
  the world (`src/world.ts`); the scene, the hop button and F, How to play, the Car page's picker
  (decision 0024). The build was cut off three times (the app closing twice, a usage limit) and picked up
  from what was on disk each time.
- The Hatchback, Muscle car and Pickup were made to drive on grip in `src/cars.json` (numbers in decision
  0024). The helps passed over by the other chat were out of date by the time they were laid on, as the
  sim changed under them: `stabilityDeg` was new, and the Road car slides on the Handbrake again.
- A review in five areas, each finding tried by a second agent: 13 stood, 4 serious, all four fixed
  test-first: a car left revving was heard at that note for as long as the Player walked (and drawn
  leaning, and its wall thump played every frame); a Garage side wall's end was not solid to a car's body;
  a car astride that wall was thrown its length; How to play could not be scrolled with a finger (older
  than this change). Also: on-foot frames marked in a Recording, the wheels' parts shared, the F key's
  repeat really tested, the Garage's paint not laid on itself, How to play's reverse made true.
- `/?car=coupe` starts in that car; `e2e/effects.spec.ts` uses it, the Road car having no Line lock.
- 2026-12-11: after Gabriel's "i didnt want drifting to be completely removed" (of the Road car), the three
  grip cars were retuned to slide the way steered when the Handbrake asks, and still never by themselves
  (decision 0024). Swept by two sceptics, one fix round; the second round was cut off by a usage limit
  before its unasked sweep ran. 750 unit tests pass, one skipped for a sim fault put to the physics chat.
- 728 unit tests, typecheck clean, 58 phone tests pass. Seen in the browser: the Garage and its cars, out,
  a walk, in, the Muscle car driven. Not driven by Gabriel, not on a phone, not committed.

## 2026-12-11 (DSM-50: on foot in first person)

- Gabriel: on foot, "make it a first person view and give me like a joystick", and the right side of the
  screen to look around, instead of the car's controls.
- Built test-first: the walk steps sideways and looks up and down (`walk.ts`'s `side`, `pitch`, `turnBy`,
  `pitchBy`); the Joystick and Look pad's maths (`src/parts/hud/stick.ts`) and on screen (`foot.ts`); the
  world takes them as its `Foot`; the camera is the Player's eyes (`EYE`), the figure not drawn; the Pads
  hidden on foot. The phone tests now walk with the Joystick and look with a drag.
- 769 unit and 59 phone tests pass, typecheck clean. Seen in the browser: out, the Joystick, a look round.
  Not on a phone, not committed.
- 2026-12-12, `/code-review` of it: five findings, none fixed yet (listed in now.md).

## 2026-12-10 (no card: the road car, and the drift car saved)

- Gabriel: save the current car, then make it drive like a normal car. The Tuning as it stood is
  `src/cars/drift-car.json`; `src/tuning.json` is the road car (decision 0022).
- Measured first, eight families of manoeuvres on a rig outside the repo. What made it un-normal: any left-right
  inside 0.7 s was a Feint and took the helps off (35 of 86 of Gabriel's own swaps in two Recordings); a slow tight
  turn counted as a slide; a held Steer button was the tyres' peak, all at once; the brakes ran out at 0.9 g; Light
  Brake did not stop a car whose Throttle thumb stayed down; both thumbs at a standstill was a Burnout.
- Five switches in the sim, off in the drift car: `car.steerGripEase`, `car.absRearSlip`,
  `driver.helps.stability`, `driver.helps.overrideAt`, and `driver.burnoutRpm` 0 for no Line lock. The road car's
  numbers and what each bought are in the decision.
- A review by three agents: the drift car equal to `3807abf`'s in every frame of 51 drives; three faults fixed (the
  spin guard rolling backwards, `overrideAt` with the wheelspin limit off, a one-substep Feint); `roadRearGrip` 1.5
  for a weave that built into a slide; `reverseHoldSeconds` 1.5 and `upshiftRpm` 5200 for the Driver's gears.
- Gabriel drove it: turning bad at higher speeds, regular cars still drift. The first cut turned 16° in a second at
  100 km/h, the drift car 23°. Now `tyre.grip` 1.3, `steerGripDeg` 7, `steerWindPerSecond` 5, `brakeNm` 5700: 24°,
  1.25 g. The regular cars are the Garage's three, laid over the drift car: passed to the cars session.
- He drove that and recorded it (`2026-12-10_12-08-46`): holding left and pulling the Handbrake, the car went right.
  The stability help had the wheel at full opposite lock and the Throttle shut for 1.4 s. It now stands aside once
  the Player lets the rears loose (`steady` in `driver.ts`, new key `stabilityDeg`), and the slide is theirs until the
  rears grip (`held`). Replayed: the wheel never against the button, the pull turns it 134° left.
- A review of that (three agents): the drift car still equal to `3807abf`'s in every frame; fixed `lit` on the open
  diff (the help away 17 to 34 s), the Throttle shut rolling backwards, an old Tuning without `stabilityDeg`
  crashing; `roadRearGrip` 2 for a fast weave, `handbrakeNm` 1000 so a half-second pull comes back.
- 2026-12-11, `/code-review` and `/simplify`: an open diff's wheelspin is now the rear spinning least, each against its own
  road (`see`); the `lights` gate and the wheelspin limit's easing are gone. The Throttle is never dead after a
  Handbrake turn now (0.02 s); the locked-diff cars drive bit for bit as before.
- 2026-12-11, from the cars session's sweep: `held` now goes by speed over the ground, and the wheelspin limit comes
  back in as `loose` runs out. Both in `driver.ts`, with tests.
- Tests: `sim`, `tyre`, `curb`, `effects`, `sound`, `stadium`, `tilt` read the drift car; new `test/roadCar.test.ts`
  (36); 755 pass, the whole suite. The cars session (Stadium garage) was working in the same tree: its Garage cars are laid over the drift car.

## 2026-12-08 (no card: the front wheels drawn at the sim's angle, and the Clutch kick measured)

- Gabriel: the tyres don't line up with the steering. `view/scene.ts` turned the fronts to `driven.steer` times full
  lock; the sim's `steerAngle` caps them at `steerGripDeg` past the front axle's travel. Now drawn at `steerAngle`
  (`test/view.test.ts`).
- The lean in a slight turn was too much. The roll is now `LEAN.roll` at 1 g times (g)^1.7: 0.8° at 0.3 g (was
  1.9°), 1.9° at 0.5 g (was 3.1°), 6.2° at 1 g as before. Pitch unchanged.
- Asked for more of a Clutch kick by the clutch and rpm. Tried a clutch that grips harder with the revs above the
  road (`kickNm`): no change, the clutch already locks within a few hundredths of a second, so it was taken out.
  The kick is the flywheel's spin over the road's: in a turn at 16 m/s, body slip about 2° on Low, 15° on Mid, 38°
  on High. A flywheel of 0.35 or 0.5 lifts Mid to 19° or 22° but takes 1.0 or 1.3 s to rev to the limiter, not
  0.6. Offered: higher kick revs per band, or the heavier flywheel; waiting on Gabriel.

## 2026-12-08 (no card: the Test drives page side by side)

Gabriel had to scroll down past the drive to change a number. Now, on a screen wider than 900 px, the drive,
its measures and the chart are on the left and the car's numbers on the right, each scrolling on its own, with
Save and Put them back held at the top of the numbers. Stacked as before on a narrow screen. Its phone test
passes; committed by another session in `07dcf3e`.

Then `/code-review` of everything uncommitted found seven faults, all fixed at his word. Each Test drives tab
signs its Saves with its own id, so another tab hears of them (all tabs sent "drives" and ignored each other).
Save waits while a field holds a refused number, and a paired field's refusal is cleared with it. A Save made
after the file changed outside the page reloads, so the saved car is the file's. A slider's range takes a saved
number past its limits at the nearest one. The page stacks on a short screen too (a phone held sideways). On the
Tests page each run keeps its own record, so a child that failed to start can't end the next run. 469 unit tests
and the five parts phone tests pass; the two-tab Save not tried by hand. Committed as `9397de9` (and the
notes' commit references as `4aa77c0`); not pushed, and Netlify not redeployed.

## 2026-12-08 (no card: the Handbrake, the pull-away and the lean, from three recordings)

08:47: Gabriel slalomed at 38 km/h in 1st and wanted a wobble; the rears never passed 2.7° of slip, held by road
grip, and his 0.5 s flicks were too slow for a Feint: `feintSeconds` 0.7. Road grip 1.1 was tried; replaying the
08:55 drive through the sim (its Tuning and controls from the spawn matched the recording to 0.4 m after 40 s)
showed it caused a slide he didn't want, so it is back at 1.15. A drive that starts mid-way, or a long slide,
replays only a few seconds before it drifts apart. 08:58: with the Handbrake held and the wheel let go,
self-aligning steer counter-steered the swing away; now the wheel goes to centre (`driver.ts`). Stood on the
Handbrake on Low, the revs are held at `launchRpm`, so let go it pulls away cleanly. `LEAN` doubled. Two new
tests and one reworked (the Handbrake let go onto Low now starts rolling). The 21 older recordings went to the
Recycle Bin; `tools/hear.py` still fails on an empty `.webm`. Then the Brake in a slide: Anti-lock off on the
fronts made no difference, as the rears locked first and kept the car turning; with all the braking on the fronts
once the rears are let loose, the car straightens (0018's addendum, one new test).

## 2026-12-08 (GWS-198, GWS-195: the Voice from the launcher's Dev build)

Gabriel said Record from the phone launcher's Dev build still saved no Voice ("Saved, no voice: needs https").
The hub over https had already shipped as GWS-196 (the hub at `https://gabesgalleria.tail391988.ts.net:15175`),
so GWS-195's pull request (hub-kit#59) was closed unmerged, its worktree removed and the dead plain-name
`tailscale serve` entry dropped. The launcher itself had never been changed: GWS-198 (android-launcher, merged
to its `main` as `ae06563`) opens a game's Dev build at the PC's https name, its port plus 10000, when that
answers, and gives the page the microphone once Android allows it. Nothing in this folder changed but the
notes. Not yet tried on the phone.

## 2026-12-08 (no card, follows DSM-49: a bridge's low end is walled across)

`/code-review` of DSM-49's bridge found three faults (a floor car driving on inside the walled part, a sheer
step at the low deck edge, the end wall drawn across a floor road) and Gabriel said fix them.
A bridge's walled low part is now closed across its end as well as its sides: a car come in under the open
stretches is turned back (`toOpen`, `ahead` and `behind` in `place.ts`), the wall drawn in metre-wide pieces,
with a gap where a floor road runs through (`track.ts`). A bridge's edge holds a car from 0.3 m up
(`BRIDGE_FROM`; a banked road's stays 1 m). Concrete road 1 is 7 m wide, wider by the 8's crossing.
Three new tests in `test/roads.test.ts`; 464 unit tests pass after a `/simplify` pass (one hold height, `holdsFrom`, for the sim and the drawn barriers); all 48 phone tests passed before it. Committed as `48eb33a` and pushed; Netlify not redeployed. Left from the review: `groundFor`'s stale
passes on a flat place, an open bridge road's first column, Shift as Clutch kick and Sticky Keys.

## 2026-12-07 (no card: How to play, the ask to install, deployed)

Gabriel asked for instructions in the game, then for them to say more of the gears, Handbrake and Clutch
kick, and for the game to ask to be installed. How to play in the pause menu; the install ask sheet once on a
phone's first visit. All tests pass; deployed to Netlify with the folder's uncommitted work. Committed as
`728d7cc` and pushed (2026-12-08), which took every earlier commit on `main` to GitHub with it; the Test drives
review fixes are still uncommitted.

## 2026-12-05 (no card: commits and code review of Test drives)

Gabriel had the work committed in four commits (`b488eb8`, `10efebd`, `399d7f5`, `e5e97d3`; not pushed; the hub's
two rail lines are still uncommitted in gibber-hub). `/code-review` found 7 faults in the Tests page and the Test
drives Save; all fixed in the working tree (`tuningSave.ts`, `src/drives/knobs.ts`, `testRunner.ts`,
`src/tuningText.ts`), not yet committed.

## 2026-12-04 (no card: curbs that end a Drift)

Gabriel asked to set a concrete road's width and each dot's own on the Map page, and for small curbs that end
the scoring when hit. A dot's width input in the side pane, a curb choice for concrete (0.5 m), `onCurb` in
the map and a curb end in `stepMeter` (disarmed, as a spin). `test/curb.test.ts`. Then a curb on concrete
road 1, and the 3 Stadium tests that wanted the 8 alone on the map made to allow roads beneath it.

## 2026-12-04 (no card: Test drives)

Gabriel asked to see the car under an automated test and change it as he watches. He picked Launch and
shifts first, try-then-Save, its own page. `testDrive.ts` in the car part (drag strip, `launch`,
`measureLaunch`), `src/drives/` the page, `tuningSave.ts` and `src/tuningText.ts` the Save (only numbers;
`rearGrip` now written `1`, not `1.0`, so the file round-trips). The Launch on the saved car: 0–100 in 6.3 s,
170 km/h at 15 s, but only 13 km/h after one second (the clutch slips long off the line).

## 2026-12-04 (no card: the Tests page)

Gabriel asked to run the tests himself from the hub's rail. `tests.html` and `src/tests/page.ts`, run by
`testRunner.ts` on the dev server (Vitest's and Playwright's JSON reports, files checked against the test
folders, this computer only); a Tests entry in the hub's `workspaces.json`.

## 2026-12-04 (no card: four columns on the right pad)

Gabriel asked for the Brake moved to the right pad: Brake, Clutch kick, Throttle, Handbrake. The steering
fills the left pad and the "Brake with the steering" setting went (his picks). The Screen layout's `hands`
and `feet` places became `brake` and `handbrake`; `steerAt` and `bandSlot` went. Decision 0021.

## 2026-12-03 (GWS-195, in the hub: the hub at the https address)

Gabriel asked for the Tailscale https address to open the hub on the phone. Built in the hub's kit on branch
`GWS-195-https-tailnet` (`HUB_HTTPS`, not merged). Until it is, `https://<the PC>.ts.net` is the branch's hub
on port 5998, and Drift Sim's own https page, the one that records the Voice outside the hub, is at
`https://<the PC>.ts.net:15211` (`tailscale serve --bg --https=15211 5211`; https on 5211 itself took the plain
http address the phone uses, so a page's https is its port plus 10000).

## 2026-12-03 (DSM-49: the 8 is a bridge)

Gabriel asked for the 8 raised so he can build a smaller track under it, entered at the crossing; then for
a freeway bridge on columns, and for the side slope to go. `bridge` on a road and a path; `isOpen`,
`CLEAR`, `columns` in `place.ts`; the deck, columns and walls in `track.ts`; column dots on the plan.
The 8's loops go to 5 m. Decision 0020.

## 2026-12-03 (no card: Shift is the Clutch kick on the keys)

Gabriel asked for W A S D, Q and E for the gears, Shift for the clutch and Space for the Handbrake. All but
Shift were there already; Shift now kicks as C does. `e2e/keys.spec.ts` is the keys' first test.

## 2026-12-03 (no card: slopes pull on the car)

Gabriel said yes to physics for the slope. Test first (the old "a slope does not pull on the car yet" test
replaced by four: slower over the hump and its speed back after, parked on a slope, rolling up and down,
and on a banked road creeping to the low side and turning tighter into the lean). Then `slopePull` in
`car.ts`, from the four wheels' heights, and `car.slopePull` in the Tuning (decision 0019). The Stadium's
lap and barrier tests passed untouched. In the right loop: 1.10 g at 14 m/s, was 0.94.

## 2026-12-03 (no card: the second Voice Recordings, a smooth pull on Low)

Two more drives from the phone. `2026-12-03_21-20-35` ("This isn't like a smooth power band. I feel like I
should be accelerating quicker. Check in on the clutch. See if it can release slower."): all on Low in first.
The launch pulled at 0.59 g, then 0.14 g within a tenth of a second once the road reached `launchRpm` and
the Driver handed the throttle back; after the Handbrake the clutch was in within 0.09 s. Test first, then:
the Driver hands the throttle back little by little from `launchRpm` to where `lowRevCap` starts easing
(`Driven.pulling`, only after a launch, so a slow turn on Low is as it was: two tight-turn tests caught that);
the snap's rate goes by the Throttle squared and `clutchInPerSecond` is 4, was 6, so Low comes in over about
a fifth of a second, High as before. `2026-12-03_21-21-55` ("Drifting feels too loose... not getting much
sideways, not turning enough. It feels like it slides too perfect."): second gear, full Throttle, on the
limiter throughout, the rears at 50 to 100% wheelspin, 17 to 19 m/s; the whole car at its grip limit (0.75 g),
which at that speed is a 44 m circle in a 35 m loop. Nothing changed for it: Gabriel's own thought was
physics for the slope (the tilt is looks only, decision 0017), which would add about 0.18 g in the loops.
`tools/hear.py` now prints a line for each run of words, so each remark has its own time.

## 2026-12-03 (no card: the first Voice Recordings, brakes that steer)

Gabriel recorded three drives with his Voice, the last two on the phone over `tailscale serve`. Nothing
could read a Voice, so faster-whisper was installed (pip, `base.en`) and `tools/hear.py` written; it
decodes with PyAV itself, since faster-whisper 1.2.1's own decode fails on this PyAV. Two remarks, each
traced in its frames: full Brake in a bend locked both fronts (slip ratio -1, yaw rate to 0, 0.2 g with
the Throttle thumb still down), and full lock on the concrete floor was the grip limit at 0.76 g. Test
first, then Anti-lock per front wheel in `car.ts`, the Driver's Brake override, and `concreteGrip` 1
(decision 0018). The concrete test now says it grips as road does, and less if its Tuning says. Each
Voice was as long as its drive from `voice.fromFrame`, to a tenth of a second.

## 2026-12-03 (DSM-48: the Stadium re-laid, and a tilt on each dot)

Gabriel, on seeing DSM-43: too big or skinny; he imagined the intersection on one level, the loops going
up and tilting like a race track. Four taps settled it: the old 8's size, tilt as looks only, the Drift
course on the floor crossing the 8 flat, about 3 m and no Ramps. Built test first: `test/tilt.test.ts`,
then `tilts` on a path, `t` on a dot, `leant` / `byStretch` / `byPath` in `place.ts` so every height the
map answers is the height across the road; the ribbon, banks and barriers drawn at each edge's height.
One fault found by the plan's test: past a stretch's end the distance along the road was taken for the
distance across (fixed: square to the line). `roads.json` is the one road; `stadium.test.ts` rewritten.
The middle's height is 2.5 m, not 3, so the inside edge stays under a metre and needs no barrier.
Decision 0017; glossary: Tilt. 424 unit, 48 phone tests. Not pushed.

## 2026-12-03 (a review of the DSM-43 merge: the Ramp join, fixed)

`/code-review` on the merge. Confirmed and fixed, test first: where a Ramp joins the 8, a corner off the
Ramp's edge was nearest the 8, the car's middle was not on the 8, so `pastBarrier` took it for a car from
outside and pushed it out. `onRoadAt` now asks whether the middle is on any road at that height. Left, not
confirmed: the passes wrap round an open road's ends (`s.of - |d|`), a road doubling back within
`ONE_PASS` has no bank over its own lower leg, pass grouping can depend on grid order, and the spawn is a
fixed point apart from the pit apron. 421 tests pass. Not pushed.

## 2026-12-03 (DSM-43 merged into `main`)

The cloud branch `ccr-e18ab3ea-u9fwni` (the Stadium's 8, two Ramps, the pit apron) merged into `main`,
which had two later DSM-42 review fixes. `pastBarrier` conflicted: kept the branch's passes (each pass of
a road by its nearest stretch) with `main`'s fixes (outside told by the car's middle, the way out of a bank
only a level below) and `main`'s `barriers` closed round a closed road. Gabriel's uncommitted test hump
edit discarded at his word: the test roads are gone. 420 tests and the typecheck pass; the phone test not
run, nothing driven. Not pushed.

## 2026-12-03 (main pushed)

`main` pushed to GitHub twice, at 9c94815 and then 3d30499; it matches `origin/main`, so the "not pushed"
lines in `now.md` for the recent work are now "pushed". DSM-41, DSM-42 and DSM-47 are in `main`, still in
review on the board. Only Gabriel's `roads.json` hump edit is uncommitted. Card DSM-42 (and 41, 47) notes
added by the wrap-up.

## 2026-12-03 (a second review: the barrier fix itself, fixed)

`/code-review` again, on the fix just pushed. One: it told a car from outside by its height, but on a
climb a corner up the road is higher than the car's middle, and the wall gives 0.45 m, past the 0.3 m
face: a car leaning on a ramp's barrier was pushed out through it (measured on a test ramp). `pastBarrier`
now takes the car's middle as a last argument, from `pushOff` and `advance`: off that road, the car came
from outside. Two: judging a bank by a road's nearest stretch alone lost the bank and the Tunnel's walls
where one road passes over itself; a higher stretch the car is beside (not off the end of) counts too, and
the car's own road is the way out of a bank only when it is a level below. Tests first, three seen
failing; a sim drive up the flyover's climb added as a guard (it passed before). 400 pass, typecheck
clean, the phone test not run, not driven. `heightAt` still knows each road by one stretch, so a car
under a road's own bridge is DSM-43's to solve. Left: the bank's wall appears at full depth where a road
passes 1 m; the two speed points; Gabriel's hump edit (steeper, a tight bend).

## 2026-12-03 (a review of the merge: two faults in DSM-42's barriers, fixed)

`/code-review` on `main` against GitHub's. One: a car on a raised road's bank, or on the ground beside the
part about a metre up, was pulled sideways onto the road (about a metre beside the test hump), because any
stretch within 1 m of the car's height was its own road and the edge barrier pushed inward from either
side. Now a car past the barrier's face and standing below the road came from outside, and is pushed away,
at most `BARRIER_BACK` (1 m) short of the edge, thin where the road is only just a metre up. And a road's
bank is judged by its nearest stretch, as `heightAt` does, so a climbing road's higher part further along
is no bank over a car beside its lower part. Two: `barriers` left a gap at a closed road's first point; its
runs now join there. Three tests first, each seen failing; 397 pass, typecheck clean, the phone test not
run, not driven. Left: the barrier's reach widens every road's grid cells, and `makeTrack` works the
barriers out twice (both small).

## 2026-12-03 (GitHub's `main` merged into the PC's; worktrees removed)

`main` had split: DSM-47 and DSM-41 on GitHub (pull request #1), DSM-42 and a brain note here. Merged as
`bbd47bf`, both sides kept in `place.ts`, `track.ts`, the roads tests, the map's note and this log. One
thing neither side had: DSM-42's `barriers` and `pastBarrier` read the road's one width, so they now read
`widthAt` and the stretch's `grow`, with a test (a raised road opening from 8 m to 11 m). 394 tests pass,
typecheck clean; the phone test not run. The `dsm-40` and `dsm-42` worktrees, their branches and
`dsm-39-hump-in-a-road` are removed, all three already in `main`. Gabriel's drawn edit to the test hump in
`roads.json` is kept beside the new "test widening", still not committed. Not pushed.
## 2026-12-04 (DSM-43, the Stadium's 8, then `pc-main` merged and its barriers; a cloud session's branch)

Test-first on `ccr-e18ab3ea-u9fwni` (a cloud session; Gabriel said to start without DSM-42, which was
still only on his PC): the Stadium replaces the drawn Track. `roads.json` is now "the
8", "ramp up", "ramp down" and "pit apron", laid out as dots with heights (decision 0016); `emptyLot` is
the Stadium's wall (320 m by 200 m), floor and spawn. The 8 is one closed road crossing over itself, so
`heightAt` now answers each pass of a road by a point on its own and `roadBelow` counts the road itself
come round again (the bridge's bank is cut open for the dive). The start line lies across the road the
car starts on. The plan shades each raised road's bank and draws a bridge over the road beneath it;
`pathFacts` gives `highest`. Two things learnt laying it out: roads that lie on each other must be the
same height there (the Ramp is level for its top 22 m, the apron stops short of the Ramp's foot), and
the Ramps had to curl to fit inside the wall. New `test/stadium.test.ts` (17 tests, the drive among
them); the tests of the throwaway hump, flyover and widening went with those roads. 395 tests and
typecheck pass. Committed as d8b15f8.

Later the same day Gabriel pushed the PC's `main` as `pc-main` (762cc29, with DSM-42) and asked for the
merge and the barriers. Merged into this branch: conflicts in `place.ts` (the grid's items), `track.ts`,
`test/roads.test.ts`, the map's note and this log; DSM-42's tests on the "test flyover" went, since that
road is gone, and are said again on the Stadium's bridge. Test-first, 7 more tests in
`test/stadium.test.ts`. One went red on DSM-42's code: on a Ramp, 30 cm past its edge, the push was
outward, because the Ramp's own stretches further up the slope were taken for a bank over the car. So
`pastBarrier` now answers each pass of a road by its nearest stretch, as `heightAt` does, and by the
road's width there, and `barriers` stands off `widthAt`. The drive touches nothing; a car driven at the
edge of the loop's far end, the bridge and a Ramp is stopped up on its road. 413 tests and typecheck
pass. Not done: tyres on the raised bends, the Tunnel's walls drawn (DSM-46).

## 2026-12-03 (DSM-41, a width on each dot; the same cloud session's branch)

Gabriel asked the cloud session to work the map cards and to start DSM-41 at once, though `main` on
GitHub lacks DSM-42. Test-first, 11 tests: a dot's `More` gains `w` (2 to 40 m, refused otherwise, and on
grass); `smoothHigh` eases widths as it does heights (given the road's own width for the dots that say
none) and `pathOf` lays them on the path as `widths`; the roads' grid keeps how much each stretch grows,
so `surfaceAt` and `heightAt` cost one multiply more; `edgeLine`, `junctionMarks`, `bumpers`, `roadBelow`
and the track's ribbons, banks and paint read `widthAt`. On the plan a road that widens is a shape, a
piece to each stretch; one width is still one stroke, so nothing drawn before changes. The Map page finds
such a road by its width where the pointer is, shows a picked dot's width, and gives a dot added to it
the width the road has there. `roads.json` gains "test widening" (changes the car's world: a strip of
tarmac and curb on the concrete, top left; the 8's bumper there is gone, gapped by the road). Seen on
the plan and in 3D on a throwaway page. 381 tests pass, typecheck clean, the phone tests 47 of 47 (one
skips itself). Never driven.

## 2026-12-03 (DSM-47, the Voice; a cloud session's branch `ccr-e18ab3ea-u9fwni`)

Gabriel asked to talk while he records a drive. Test-first: `src/voice.ts` (`createVoice` over a `Mic`, so
the tests use a pretend one; `browserMic` is getUserMedia and MediaRecorder), `voiceBegan` on the
recorder, `saveVoice` and POST `/api/recordings/voice?for=<name>` in `recordings.ts`. The sound goes only
beside a Recording that is there, named by the server's own pattern, one each, checked by its type, first
bytes and size (16 MB). Only on the dev server (`import.meta.env.DEV`), so the live game never asks for the
microphone. `vite.config.ts` lets `.ts.net` names in, for `tailscale serve`, not tried. 14 new tests, 370
pass, typecheck clean, the phone tests 47 of 47 (one skips itself). Checked in Chromium on a development build with a pretend microphone: a drive of
4.1 s with a 3 s pause gave a 2.9 s opus file against 2.95 s of frames from `fromFrame`; a refused
microphone and a plain http address each saved the drive and said why. Not tried on a real phone or an
iPhone (which records mp4 and may quieten the game's Sound while the microphone is open).

## 2026-12-03 (DSM-40 and DSM-42: a road over a road, and barriers at their own height; merged, not pushed)

Each in its own worktree, test-first, fast-forwarded into `main` (`e49ecaf`, `f719ae9`). DSM-40: no road
stores a level; `heightAt` and `surfaceAt` take the height the car was at and answer the ground nearest
it, never more than 1.5 m away, so a car stays on its own road where two cross; the spawn may say its
`z`. DSM-42: `pastBarrier` takes that height too. A road 1 m up or more holds the car at its edges (gapped
where a road at the same height joins), its bank stops a car on the ground at its foot, and a road
running through the bank or under has walls along its own edges; all 3 m deep, off the roads' grid. The
edge barriers are drawn in plain concrete, 0.8 m tall. 368 tests pass, typecheck clean, the phone test 47
of 47 both times. Not seen driven: the hub would not start a worktree's page for me ("Only the hub page
can send"), so the games' `CLAUDE.md` note on that is out of date.

## 2026-12-03 (DSM-39, a hump in a road; merged as `9b07a67`)

Test-first through the four agreed seams. A dot's last item may be an object, `{ "z": 3 }`, so nothing
guesses by how many numbers a point has; `smoothHigh` eases the height between dots without overshoot;
`heightAt` answers the ground (the road, then a bank 1.5 out for each metre down); the sim stands the
car and each wheel on it (`onGround`), with no force from the slope; the view pitches and rolls the car
to its wheels' ground. 13 new tests, 341 pass, typecheck clean, the phone test 47 of 47. Seen in the
browser only as a still: the pane was hidden, so driving over it is Gabriel's to try. Another session
was editing the Driver and the HUD in the same folder, which rode onto this branch uncommitted; this
commit holds only DSM-39's own changes.

## 2026-12-03 (bands across the right pad; the Handbrake revs)

From Gabriel's sketch: the Throttle's three bands now run across the Clutch kick and the Handbrake too.
Held on a band, either revs the free engine to that band's ceiling (Low about 4,300, Mid 5,500, High the
limiter), lit only on that band; let go of the Handbrake onto Throttle and the clutch snaps in like a kick.
Decision 0011's addendum. A review then kept the band from braking in the Driver's reverse, changing gear
or starting a Line lock, and read it on each button's own height. 356 tests pass, the phone tests too
(on port 5232: a DSM-40 worktree held 5212). Not committed.

## 2026-12-03 (HUD, later in the DSM-36 chat: Steer buttons, light, rulers, arc)

Same chat as the 2026-12-02 HUD entry below, carried on from the phone. All on `main`:

- `68d90b1` Gabriel's left pad kept; pushed and deployed to Netlify (the build also took his uncommitted
  `roads.json`).
- `a9a721a` Steer buttons back to plain on/off ◀ ▶ (easy to carry to a computer), their line locked in the
  middle (`steerCentred`; no handle on the HUD page), pads invisible, a soft light under the finger clipped
  to its Section. `3492827` the Drift meter top left, score on top, angle and speed under it. Both pushed.
- Not pushed, not deployed: `ce06af4` rulers at the screen's edges marking the lines between buttons;
  `c5bdd71` right pad Brake | Clutch kick | Throttle; `677370e` faint names at the edges and dotted band
  lines; `30bf32f` the side rulers mark the band lines; `1b9bd5b` the revs as an arc round the bottom
  corner beside the Throttle, the right pad's three columns back (Handbrake | Clutch kick | Throttle), the
  Handbrake on the right by default ("Brake with the steering" on by default), the dotted band lines
  removed again (only the ruler marks show them).
- Seen on the PC only, never on a phone. 47 phone tests pass. A deploy would also carry another session's
  uncommitted car physics. The Pixel 7 cutout margin still needs a real Pixel.

## 2026-12-03 (the Stadium, a grill; nothing built)

Gabriel asked for a drift stadium: the 8 on 3D terrain, a smaller track under it, roads at real-life
scale. 22 questions settled it ([decision 0015](decisions/0015-the-stadium.md)); Stadium, Bank, Tunnel
and Ramp are in the glossary. Found on the way: the car's model is already true to scale, everything
from the sim to the Chase cam assumes flat ground, and only one Chase cam view exists though the
glossary names three. `/to-spec` then wrote it as plan DSM-P3 on the board (a draft, 39 stories, no
cards), with one change from the grill: no road stores a level, the car's height picks the ground under
it. `/to-tickets` then cut it into eight cards, each ending in something to drive or see, which Gabriel
approved: DSM-39 to DSM-46, all planned, placed in the plan's Work. `roads.json` committed alone as
`37bb549` so his drawing is kept, and the brain's notes as `b9f71aa`; neither pushed.

## 2026-12-03 (the clutch after a kick, from Gabriel's recording)

All of it is committed as `05dd392` on `main` (driver, car, tuning, tests, decisions 0009, 0011, 0014, the
car part's CLAUDE.md); not pushed. No card was named for this work.

- `recordings/2026-12-03_08-29-30.json`: four kicks, each let go onto the Low band (0.35). The Driver
  snapped only above 0.5 and otherwise waited for the revs to fall, which Low held at 6,800, so the clutch
  stayed out from 5 s to the end. `driver.ts`: any Throttle ends the wait; the rate runs from
  `clutchInPerSecond` to `kickInPerSecond` on a curve with the Throttle. Two tests in `sim.test.ts`; the
  recording replayed through the sim now drives off after each kick.
- `recordings/2026-12-03_08-34-24.json`: a Low pull-away. The Driver let the clutch right out once the road
  reached idle, so the engine lugged at 900 rpm: 3.3 m/s after 3.5 s, 9 m/s after 10. Gabriel: "low on the gas
  shouldn't be so slow but also shouldn't rev the engine too high". Now on Low the clutch slips to hold
  `launchRpm` (2,600), the throttle opens to `lowThrottle` (0.7) while pulling away from a standstill, and in
  Manual gears it eases shut toward `lowRevCap` (5,000). Replayed: 9 m/s by 3.5 s, first settles at 4,700 rpm.
  A boost whenever the clutch slipped, or a cap in automatic gears too, broke the slow-turn and corner tests,
  so both are narrower.
- `recordings/2026-12-03_08-44-00.json`: "turning isn't sharp enough ... feel like a normal car". Held
  full over, 0.75 g: the fronts were steered to 13° of slip, past their 8° peak. 8 alone made the car
  spin under Throttle; more rear grip everywhere killed the Burnout and the kick; road grip dropped on
  any slide snapped it into spins. Kept: fronts at 8 and road grip only the Player's moves take off
  (decision 0014). 0.84 to 0.90 g on tarmac; one new test; the self-align test runs with road grip off.
- `/code-review` of the day's Driver changes: Low's launch hold was on in every gear (third at 11 m/s
  slipped the clutch at 16% for good), now only pulling away; the boost forwards only; the rev ceiling first
  gear only; lit rears free road grip; three tests for road grip; the car part's CLAUDE.md. A throttle-only
  donut is the same with road grip (389° in 5 s).
- Committed as 05dd392 (the Driver, the car's note, decisions); the brain notes and `roads.json` were left
  for their own sessions' commits.
- A black game screen (only the controls) was not these changes: another session's HUD edit to `gauges.ts`
  briefly had `bar is not defined`, and the dev server missed the fixed save (1b9bd5b). Touching the file
  cleared it; reload once the HUD session is done.
- No card for this work (board DSM): the clutch, Low and cornering changes still want one if they are kept.

## 2026-12-02 (HUD: no gaps, three columns, faint buttons, pedals at the foot; DSM-36, five commits, not pushed)

A chat that began with Gabriel's phone HUD complaint. After 1bae765 and baf18cf (pushed, deployed):
- **5987f05:** a `/code-review` of 1bae765 found "This phone" wrong when opened upright and never
  re-measured; fixed, plus an e2e test that frames sit on their buttons (it fails without the 32 px fix).
  Left alone: the Pixel 7 preset has no cutout margin (needs a real Pixel) and the Style guide's
  `.section + .section` rule still shifts the other design pages.
- **c87ef98:** each Section grows out to the next or the Pad's edge, so no gaps (`filled` in
  `screenLayout.ts`, applied on load and after each edit on the HUD page); the revs and clutch bars sit
  on the pads' inner edges; speed, gear and the Drift meter sit under the pause button.
- **b241b2b:** the two band phone tests read the saved band lines, not thirds.
- **5a07afb, d8693e9:** the right pad is three columns, Clutch kick | Throttle | Handbrake; the Brake is
  back above the steering (Brake with the steering on by default again). Buttons are faint outlines in
  the game (names, dotted lines, press fill and the clutch bar gone; the revs bar stays); the HUD page
  keeps its frames. `pedals.ts` draws Clutch, Brake and Gas pedals and a Handbrake lever bottom middle,
  filled from what the car does (`driven`), so the clutch pedal is down whenever the clutch is out. Decision
  0011 has the section. 312 unit and 47 phone tests pass; seen on the PC only. Notes on DSM-36.
- Gabriel's left-pad move in `screenLayout.json` was left uncommitted, as his.

## 2026-12-02 (the Roblox place gets the new car mechanics)

The Roblox place **Beam Drift Sim Test** (placeId 130348167549995) runs a Luau port of this sim in
`ReplicatedStorage.DriftSim` (and its `Tuning`). That port dated from before 9dddc73. It now has the three sim
changes since then: road grip until a Clutch kick, the Handbrake, a Feint or a slide breaks it loose; full lock
limited to `steerGripDeg` past the front axle's travel; donuts in first; and the Low-throttle bite. It has
the matching Tuning too (`rearGrip` 1.0, `steerFullLockSpeed` 1, `helps.fromSpeed`, `wheelspinLimit` 0.08,
traction and Feint numbers). Six drives (launch, grip corner, kick, Feint, donut, low throttle) were checked
against the TS sim and give the same numbers. The place was saved as version 40, not published. Its touch
controls (`TouchDrive`) are still the old buttons: the one-pad-per-thumb HUD was left out on purpose.

## 2026-12-02 (the HUD page draws the phone's safe area; DSM-36 fix, pushed and deployed)

Gabriel said the HUD editor didn't look like the game on his phone. Two causes, fixed in 1bae765 (`main`,
pushed, live on Netlify):
- The editor drew the full screen; the game keeps buttons out of the iPhone's safe area (47 px each side,
  21 px at the foot on an iPhone 14). The editor now shades those strips and places buttons inside them.
- A Style guide rule (`.section + .section`, `pages.css`) pushed every frame but the first 32 px down, so
  frames sat below their buttons. Fixed in `editor.css`.
- Also: the Gauges stay inside the safe area; iPhone 15/16 and 16 Pro sizes; a "This phone" choice on the
  phone's own `/hud.html`. Checked on the PC only, not a real phone. 304 unit and 40 phone tests pass.
- Deploy: `npx netlify-cli` failed on an npm cache lock (ECOMPROMISED), so netlify-cli was installed in the
  session's scratchpad. The deploy took the uncommitted `screenLayout.json` too. Note added on DSM-36.

## 2026-12-02 (Pads as objects, draggable bands, a pause menu; a chat started from gibber-hub, DSM-37 and DSM-38)

Committed on `main` (fast-forward to 4b68cbb, branches deleted) and **pushed** (5bb020f..4b68cbb, which
also carried the five earlier unpushed commits: the Throttle feather, the areas, donuts, Recordings and the
HUD editor):
- **DSM-37 (4e515c0):** a Pad is one object: dragging a Section moves its Pad, the rim grips size it, and
  each dotted Divider is dragged to size the Sections either side (a grab strip on a phone).
  `screenLayout.json` now keeps each Pad's place and its Sections as shares of the Pad. Throttle and Brake
  band lines drag too and the game presses and fills by them (`bands` in the file, thirds by default; a band
  never gets smaller than a thumb). Glossary: Pad, Section, Divider, Band ("barrier" stays the tyre wall).
  Decision 0013 has an addendum. A `/code-review` found six small issues; all fixed.
- **DSM-38 (4b68cbb):** one pause button holds Reset car, Record and Settings and freezes the game (Esc
  opens it too); the three top buttons became one `pause` part in the layout. The new phone tests caught
  a real bug: `main.ts` still had its own Record listener, so one press started and stopped a recording.
- 304 unit and 44 phone tests pass. Gabriel's layout overlaps (Brake under the top row) were left as saved.

## 2026-12-02 (one pad per thumb: brake levels, throttle bands, steering slider, gauges; a chat started from gibber-hub, no card)

Gabriel's asks, over one chat; all uncommitted in the folder, on `main`:
- **Brake above the steering steers** (and, with a thumb's height, brakes harder): then three levels like the
  Throttle. **Brake with the steering is now on by default.**
- **Dotted sections, a dot under each finger, Throttle in Low / Mid / High** (35%, 65%, full: normal driving,
  drifting, burnouts); the Clutch kick about half its old height. Each side is one pad of touching sections.
- **Steering is a slider:** how far across ◀ ▶ (or the Brake above) the dot is sets the lock; the middle is
  straight, so a press in the middle of ◀ is now about half lock.
- **Gauges:** the revs are a bar up the Throttle's outer edge, a blue clutch bar up the left pad's.
- **Low throttle wouldn't pull away** (the clutch slipped at about 6%): on a light Throttle (under half, no
  brake) the Driver now lets the clutch out fully once rolling. 2.4 m/s after 2 s, was 1.1; new sim test.
- **HUD editor:** a picked button's whole edge is a grip; a line shared by two buttons resizes both, the
  pad's outer edge the whole pad, Alt one alone.
- The Drift meter phone test was flaky (reads the angle after the peak); made it wait for the peak.
279 unit and 43 phone tests pass. Noted in decision 0011, the HUD note and the glossary. His saved layout
has three overlaps (Brake under Reset car and Record; Throttle over the Clutch kick); left as he saved it.
Open: should the Clutch kick move to the left pad, or only its gauge? First guesses: the 35% and 65%, the
15% to 85% brake range, the straight band. `/code-review` first; nothing committed.

## 2026-12-02 (Throttle feather, control areas, donuts in first; a chat started from gibber-hub, no card but DSM-6)

Same chat as the recorder below. Gabriel asked for three things, all committed on `main`, not pushed:
- **Throttle feathers (5d2295b):** the finger's height on the Throttle sets the gas: top half full, down to
  10% at the bottom edge; the button fills green from the bottom. `gasAt` in `thumb.ts`. Floor and
  halfway point are first guesses.
- **Buttons became areas (5d67c38, 5bf4969):** each side's controls fill the outer 36% of the screen's
  width (`--side` in `hud.css`), see-through with a faint edge and a label, nothing over the car. Decision
  0011 notes it. (The HUD editor, DSM-36, later moved the places into `screenLayout.json`.)
- **Donuts in first (2ddefaf):** from his own recording, the Driver's traction help cut the gas once the car
  swung past sideways, and at full lock and a crawl it read the locked diff's inside wheel as wheelspin and
  held the gas at 55%. Now the rears stay lit while Throttle is over half, and the diff correction applies
  at crawling speeds only. Two new donut tests; his drive replayed keeps about 6,800 rpm. 249 unit and 39
  phone tests pass. Noted in decision 0012. Left: the spin guard still trims gas to 70% past 45° at speed.

## 2026-12-02 (the HUD editor, DSM-36)

Gabriel asked to make the HUD page an editor like the Map page, first for placing and sizing the buttons.
He picked, in one round of taps: saved to a file in the game, and every button editable. `/hud.html` is now
a full-window editor (`src/parts/hud/editor.ts`): an 844 × 390 phone scaled to fit, tools Move and size (1)
and Press (2), frames with grips, edges that stick to each other, undo and redo, a side pane with each
button's place as numbers, overlaps named, Mirror and Brake with the steering to preview, and the old bench
under Try it. The places moved out of `hud.css` into `screenLayout.json` (decision 0013), measured from the
36% areas committed earlier the same day by another chat. `mapRoads.ts`'s save became the shared
`savedJson.ts`, which `hudLayout.ts` also uses. 11 new unit tests (`test/screenLayout.test.ts`); 260 unit
and 39 phone tests pass. Dragged, resized, mirrored and undone in the browser; the file was put back.

## 2026-12-02 (Recordings, DSM-6, a chat started from gibber-hub)

Gabriel asked for the recorder so he can press Record, drive the mechanic he wants improved, then tell
Claude what felt wrong. Built on `main` (b189f48, not pushed): `src/recording.ts` (the recorder: each
frame's buttons, speed, angles, slip per tyre, the Driver's output, the Tuning, Reset marks; stops by
itself at 120 s; refuses a file past 64 MB), `recordings.ts` (a Vite plugin, dev server only: `POST
/api/recordings`, same-origin and JSON only, any address so the phone works, writes
`recordings/YYYY-MM-DD_HH-MM-SS.json`), a Record button in the HUD after Settings and V on a keyboard.
About 1.4 KB a frame. 10 new tests (`test/recording.test.ts`); 243 unit and 38 phone tests pass. A 3 s
drive saved from the browser and a bad upload was refused; the test file was deleted. Not tried on a
phone. The upload endpoint is open to the Wi-Fi, so `/code-review` it. No reader yet: Claude reads the
JSON with a one-off script (DSM-10 is the Rerun tool). Card DSM-6 is in review.

## 2026-12-02 (tyre smoke and tyre marks, DSM-35, a chat started from gibber-hub)

Gabriel asked for tyre smoke and tyre marks. He picked, in one round of taps: soft round puffs (not
low-poly balls), set off by any sliding tyre, marks that stay with the oldest wiped at a cap (Reset keeps
them), and nothing on grass for now. Built test-first in the car part: `effects.ts` (the rules: `tyreSlide`
from each wheel's slip, a ring of 4,096 pieces of mark, a ring of 96 puffs) and `effectsView.ts` (one mesh
each, two draw calls), added to the scene by `src/view/scene.ts`. The sim and `tuning.json` are untouched.
The asphalt is nearly black, so the marks are pure black to show on it; they read best on the concrete.
`window.driftSim.effects()` counts both for the phone test. 229 unit and 38 phone tests pass (17 and 1
new). Seen in the browser at phone size: a Burnout, a Handbrake turn and doughnuts. Frame time was the same
with and without smoke there, but that pane is throttled, so it is not measured on a real phone. Every
number is a first guess. Committed on `main`, not pushed.

Later the same day Gabriel saw the front tyres smoke and mark in slow turns. Measured in the sim: with the
wheel held full over between about 18 and 36 km/h the fronts run at 20° to 46° of slip (the steering allows
`steerLockDeg` × (`steerFullLockSpeed` / speed)², 36° at 6 m/s, against a tyre peak of 8°), scrubbing at up to
about 4 m/s; the first rule counted any slip past 0.2 rad, even the 13° full lock asks at speed. `tyreSlide`
now also needs the rubber moving over the ground at 4.5 m/s or more (flat out by 9), and starts at 0.26 rad.
A test drives the real car with the wheel held full from 0 to 22 m/s: the fronts never count. A Handbrake
Drift and a Burnout still smoke flat out. Whether the steering should give that much lock at those speeds
was put to Gabriel, who said "Fix the steering": `steerFullLockSpeed` 5 → 2.5 in `src/tuning.json`, the one
sim change (decision 0012's addendum). The lock is down to `steerGripDeg` by 18 km/h, so the fronts stay
under about 16° of slip from there up, and a tight turn from 22 km/h on 30% Throttle keeps 6.1 m/s and comes
165° round in 3 s (was 2.9 m/s and 139°). The Driver's self-align and spin guard share the number, so they
now begin at 9 km/h. Two new tests in `test/sim.test.ts`; 233 unit and 38 phone tests pass; driven in the
browser. Found and left: below about 11 km/h a full-lock turn nearly stalls the car whatever that number is
(likely the locked diff with the wheelspin limit).

A `/simplify` pass after that (four reviews: reuse, simplification, efficiency, altitude): each wheel in the
Snapshot now carries `rub`, how fast its tread moves over the ground, straight from the sim, so `tyreSlide`
takes the wheel alone and `carSlides`, `tyrePlaces` and `TyreShape` are gone; `wheelPlaces` in `sim/car.ts`
is the one table of where the wheels sit, used by the sim and the effects (`model.ts` still has its own,
turned for three.js). The marks draw in one pass (`forceSinglePass`), and the smoke is neither turned to the
camera nor drawn while no puff is in the air. No change to how the car drives. Left for Gabriel: the review's
probe says the fronts still plough from 11 to 18 km/h (24° to 34° of slip), and that dropping the lock's taper
for a floor of about 1 m/s would end it; and the Driver's helps share `steerFullLockSpeed` and could have a
number of their own. Not taken: sharing the tests' pad and drive helpers, and one slide measure with the sound.

Gabriel said "Yes, drop it": `steerAngle` has no taper now (above `steerFullLockSpeed`, now 1 m/s and only a
crawl's floor, the fronts turn `steerGripDeg` past where the front axle travels, and the lock follows the car
round), and the helps begin at their own `driver.helps.fromSpeed` (5 m/s, where they were before this card).
Held full over, the fronts stay under 19° of slip from 11 km/h up (were 30°). The gain in the turn itself is
small: from 14 km/h on 30% Throttle the car ends at 0.9 m/s, 117° round (was 0.4 and 93°); from 18 km/h, 3.4
m/s and 179° (was 2.9 and 165°). A probe with the diff open kept 2.1 m/s and 150° from 14 km/h, so what still
bogs a slow tight turn is the locked diff (decision 0002), not the steering; left for Gabriel. Three new tests
in `test/sim.test.ts`; 245 unit tests pass. Decision 0012 has a second addendum. All of it committed on `main` (5bb020f), pushed, and deployed to
https://drift-sim.netlify.app from a clean export of that commit (no uncommitted map edits), 62ecdf0 and
b189f48 going up with it; the live files match the build. `npx netlify-cli` hit ECOMPROMISED again, so the
scratch copy of the CLI did it.

## 2026-12-02 (roads drawn on the Map page, gibber-hub chat)

Gabriel wanted to edit the plan on the Map page and build the map from there, drawing two kinds of
road: the thick asphalt one, and a small concrete one with yellow dotted lines. On the dev server the
plan now has Draw asphalt road, Draw concrete road, Finish road and Delete road; a drawn road's dots
drag, and a double-click takes a dot out. Roads are kept in `src/parts/map/roads.json` (saved by
`mapRoads.ts`, a Vite plugin) and laid on `figureEight` as `theTrack`, which the game drives; a save
reloads the game. A path can be `surface: "concrete"` (0.9 grip, yellow dashes along its edges, under
tarmac where they cross). The widths are first picks: asphalt 18 m, concrete 6 m. The 8, the Drift
course and the side roads are not editable yet. Draw, drag, save and delete tried in the browser; not
driven. In `main`, not committed. No card.

A `/code-review` of it found eight things; the five that mattered are fixed: a double-click no longer
makes a road with no length (which blanked the plan), another open editor reloads when `roads.json`
changes under it, only the computer the game runs on can save (the phone can look, not draw), the
plan's view holds still while a dot is dragged, and the editor stops at the save's limits (80 points a
road, 60 roads). Left: a bad `roads.json` stops the game loading, a drag redraws the whole plan each
frame, and the glossary's Track entry still names `figureEight` and lacks the road kinds.

Then he asked for the plan to be the whole window, "like a editor for the map", after GibberForge.
`/map.html` is now that editor (`editor.ts`, `editor.css`), shaped on Forge's Terrain screen
(`brain/references/forge-terrain.jpg`): a header with the save's state and undo and redo, the map to
every edge with Select, Asphalt road and Concrete road floating at its top (keys 1 to 3) and the views
at its foot, and a side pane for the tool, the picked road and what is under the pointer. The wheel
zooms, a drag on the ground slides, a press on a picked road's line adds a dot, Delete takes out the
dot, then the road. It draws with the hub's design system and icons, and plain without them. The
Style guide's plan is a picture again. Tried in the browser, phone width too; `npm test` and
`npm run e2e` pass. Not committed.

Then: "make the map background concrete and make it so i can draw in grass. also make editing the map
like vectors so i can select the figure 8 and change it or delete the old road". The whole map is now
data. `roads.json` holds every road, seeded with the 8, the Drift course and the two side roads as
points (within a metre of the old lines), and patches of grass (kind `grass`, a closed outline). The
game drives `theTrack` = `emptyLot` (the tyre wall, concrete inside it, the spawn) with the file laid
on it; `figureEight` in `place.ts` stays only for the sim's and view's tests. In the editor a thing is
picked on the map or in the side pane's list and shows its dots; dots drag, a press on the line adds
one, Delete removes the dot or the thing; a road's width is typed, and its ends join (a click on the
first dot while laying) or open. Grass is tool 4. Tried in the browser: the 8's dot dragged, a patch
laid and reshaped, the Drift course deleted, the 8 set to 12 m, a joined concrete road, all undone.
Things to know: off the road inside the wall is now concrete (0.9 grip), not grass (0.55), so running
wide costs less; the bumpers stand on concrete; the spawn and the wall are fixed, so deleting the 8
leaves the car starting on bare concrete; outside the wall is still grass. Not driven. Not committed.

Then two more. "a handle to change and strengthen the curve like a vector editor": a point in
`roads.json` may carry a curve handle after its x and y (`Dot`); a picked dot shows it as a blue knob
each side, mirrored, and dragging one turns the curve through the dot and, longer, holds it there for
longer (those stretches are Bézier curves; a dot without a handle is still the line's own spline). A
handle is as long as it is drawn, so at the whole map's zoom the knobs sit close to the dot: zoom in.
And "make the small windy road out lined in yellow line paint instead of bumpers": he meant the Drift
course's red and white curbs. A road can now be `lines: "yellow"` (its two edge lines yellow, in the
plan and the game), chosen with a curb or white lines under Edges in the side pane; the Drift course
has it and no curb, so its tarmac is 10 m wide, not 12 m with the curbs. Gabriel has started drawing:
the Drift course is joined into a loop and the right side road is gone. Committed as 0701cdc (unit and
phone tests passed first) and pushed 2026-12-02. The glossary's Track entry is updated; the other two
small review findings (a bad `roads.json` stops the game loading; a drag redraws the whole plan each
frame) are still open. No card.

## 2026-12-02 (phone, controls and car feel, gibber-hub chat; earlier part on 2026-12-01 UTC)

Gabriel's phone build let you zoom on iPhone. Fixed and deployed to https://drift-sim.netlify.app and
pushed (9299d88): `src/noZoom.ts` blocks pinch, double-tap and long-press; the game installs to the
home screen and plays offline (`serviceWorker.ts`, manifest, icons, an install row in Settings); the
screen stays awake. The worker ignores `Vary` on lookup, or module requests missed the cache offline.

Controls (09d445f, [decision 0011](decisions/0011-one-thumb-per-side.md)): one thumb per side, a thumb
slides between its side's buttons, and a Gear flick (swipe, then lift) replaces ▲ ▼. Then 0c8eda4:
Manual gears on by default, and **Mirror** puts the steering under the right thumb (it was first called
the Brake/Handbrake trade; the glossary already had Mirror). The flick counts only on lift, so a quick
slide up onto the Handbrake never shifts.

Car feel (9dddc73, [decision 0012](decisions/0012-road-grip-until-broken-loose.md)): a road car's
grip until a Clutch kick, the Handbrake or a **Feint** (steering swung side to side at speed on
Throttle) breaks it loose. A traction help stops Throttle spinning the rears (up to 83% over the road
before, under 20% now); full lock lasts to 18 km/h; the body rolls, squats and dives. Four older sim
tests assumed the looser car and were updated. 198 unit and 36 phone tests pass. Every number is a
first guess, none felt on a real phone. 0c8eda4 and 9dddc73 are on `main`, not pushed. Gabriel then
said deploy now, so they went up to https://drift-sim.netlify.app (live files checked for `mirror` and
`tractionHoldSeconds`), **with the other chat's uncommitted map-editor changes included**, as he chose.
An installed home-screen copy needs closing fully and opening again. No card.

Pushed 09d445f..9dddc73. A `/code-review` of the three commits found six things, all fixed (9e25bd6):
any steering swap had counted as a Feint (now only after at most `feintSeconds` the other way); body slip
lifted the traction help reversing or at a crawl (now only forward above `clampSpeed`); a Gear flick could
be lost on a long frame (now handed to the game once per read; the test hook `peek`s); a flick up crossed
the Handbrake (a thumb slid onto the button above the steering now holds it only after 150 ms there); a
stale `steerSlipDeg` comment; the `test/` rule now allows `thumb.ts`. That commit swept in the effects
chat's `effects:` hook in `main.ts`; f13b1ba took it back out, their copy untouched. 212 unit and 37
phone tests pass. Deployed from a clean export of `f13b1ba` (no uncommitted effects work) and pushed.

## 2026-12-01 (port to a friend's Roblox game, gibber-hub chat)

Gabriel asked for the sim's physics and feel in his friend's Roblox place, and the place made good on
phones. Nothing in this repository changed; the work is in the open place in Roblox Studio, not saved
or published. A Luau port of the sim (`ReplicatedStorage.DriftSim`, with `Tuning` from `tuning.json`,
`studsPerMetre` the scale knob) drives a red copy of the friend's Classic car ("DRIFT SIM"), with
`StarterPlayerScripts.SimCarController` and `TouchDrive` (this game's button layout, for the Sim car
and the friend's cars). `DriftController` has 9 small edits marked `[phone]`. The port matched the
TypeScript sim digit for digit over a scripted 16 s drive; touch checked in Studio's iPhone emulation
(one pointer only), not on a real phone. Open: the Sim car is far gentler than the friend's cars (18 mph
against 61); the game is set "PC Only" until the friend turns on Phone and Tablet and publishes; the
player once ended up back in the Sim car's seat after Exit, cause not found. The port is the sim as it
was on 2026-12-01: decision 0012's road grip, traction help and Feint (9dddc73, 2026-12-02) are not in
it (checked in Studio: `rearGrip` 0.94, `wheelspinLimit` 1, no `feintSeconds`). Noted on DSM-18, the
template card; the Studio place is the friend's to save.

## 2026-12-01 (one thumb per side, gibber-hub chat)

Gabriel wanted feet on one thumb and hands on the other. Chosen by tap questions: left is hands
(steer, Handbrake), right is feet (Throttle, Brake, Clutch kick); a Settings switch swaps the two
brakes; the Gear flick works on the hands side, Manual gears only. New `src/parts/hud/thumb.ts` picks
the button under a thumb and spots a flick; `controls.ts`, `hud.ts`, `hud.css` rewired; ▲ ▼ removed.
A flick counts only on lift, so a quick slide up onto the Handbrake never shifts (cost: steering lets go
for a moment when shifting). Tests first (`test/thumb.test.ts`, the phone e2e); 179 unit and 34 phone
tests pass, checked with a simulated swipe, not a real phone. Commit 09d445f on `main`, not pushed or
deployed. Decision 0011 and the glossary written. No card.

## 2026-12-01 (phone: no zoom, installable, offline; gibber-hub chat)

Gabriel said the Netlify build zoomed on his iPhone. iOS Safari ignores `maximum-scale`, so
`src/noZoom.ts` blocks pinch, double-tap zoom and the long-press menu itself (tested against a plain
`EventTarget` in `test/noZoom.test.ts`); the viewport meta is tightened and the HUD has
`touch-action: none`. The game is also an installable app: manifest, PNG icons, `serviceWorker.ts`
(a Vite plugin that must run last, as Vite adds the HTML pages to its list; lookups ignore `Vary`, or
the module requests miss the cache), an install row in Settings (iPhone shows "Share, then Add to
Home Screen"), a screen wake lock. Offline reload checked in a real browser; 170 unit and 29 phone
e2e tests pass. Commit 9299d88 on `main`, deployed to https://drift-sim.netlify.app and pushed to
`Gibber-codes/Car_game`. Not tried on a real iPhone yet. No card; the board may want one (DSM).

## 2026-12-01 (on Netlify, control chat)

Gabriel asked to share the game. `netlify.toml` (build `npm run build`, publish `dist/`) and
`.netlify/` in `.gitignore` landed on `main` (0b093f7); the site `drift-sim` was made on
gabinatorislucky's team with the Netlify CLI and `main` deployed live: https://drift-sim.netlify.app.
The game and its four pages answer 200, and the game draws with no console errors. Deploys go up by
hand (`npx netlify-cli deploy --prod`); `npx` hit npm's ECOMPROMISED lock once, so a scratch copy of
the CLI was used. `main` is pushed.

## 2026-12-01 (dev folded into main, gibber-hub control chat)

The `dev` branch (7 commits: the map redesign and decision 0010) merged into `main` in the base
folder; 162 tests and the typecheck pass. The `dev` and `design` worktrees were stopped through the
hub and removed with their branches. The base folder is `main` from now on (gibber-hub decision
0039). Left: `.claude/worktrees/dsm-17-…`, `dsm-21-…` and `map-drift-course-…` stay because a stray
Vite (port 5322) holds them. `main` is 7 ahead of `origin`, not pushed.

## 2026-12-01 (map redesign, control chat)

The map-drift-course job (`claude/map-drift-course-f1c931`, 9495212, d23c617, e5e4e10) merged into
`dev`; decision 0010. Grass to the 8's edges, a Drift course after Gabriel's sketch, two side roads,
yellow junction dashes, solid bumpers (`pastBarrier`, used by `pushOff` in `car.ts`), and a spawn on
the other straight. The first merge was taken back out of dev (7eefca4) because it made the Drift
meter e2e fail every time; the car ran off the 8 onto grass and into the wall. The new spawn fixed
it. The Reset e2e tests now check the car went forward along its heading. On `dev`: 162 tests,
typecheck and 29 e2e pass.

## 2026-12-01 (Clutch kick review fixes, control chat)

`/code-review` of `main..dev` before promotion found three faults in the Clutch kick; the
kick-review-fixes job (`claude/kick-review-fixes-df6423`, 3dd5c96) fixed them, each with a test:
an aborted kick's wait ends at idle or when the driving pedal is pressed (it could stick near a
standstill and go into reverse revving at redline); the kick does nothing in the Driver's reverse;
Throttle's pressed look is set in one place. On `dev`: 152 tests, typecheck and 29 e2e pass.

## 2026-12-01 (clutch kick, control chat)

The clutch-kick job (`claude/clutch-kick-f45030`, f2273fb) merged into `dev`: the Clutch kick in
`sim/driver.ts` (`kickInPerSecond` 40 in the Tuning), its button above Throttle in `hud.ts` and
`controls.ts`, and the C key; decision 0009. Six tests in `test/sim.test.ts`, three in
`e2e/phone.spec.ts`. On `dev`: 150 tests, typecheck and 28 e2e pass.

## 2026-12-01 (camera view, control chat)

The camera-view job (`claude/camera-view-43243a`, 444e84b) merged into `dev`: the Chase cam looks
down the car's travel, up to 45° off the nose (`chaseHeading` in `src/view/scene.ts`; `chase` in the
Tuning, three new knobs, all guesses). Two tests in `test/view.test.ts`; 144 tests and typecheck pass
on `dev`. Dev's game runs from This hub as Drift Sim's `dev` worktree (port 5321).

## 2026-12-01 (parts)

DSM-32 (merged, decision 0008): the code is split into `src/parts/map`, `car` and `hud`, each with a short
`CLAUDE.md` (what it holds, its tests, what it may import); `landscape.ts`, `main.ts`, `view/scene.ts` and
`sound.ts` stay shared. DSM-33 (merged): each part has its own page (`/map.html`, `/car.html`, `/hud.html`),
and the HUD's markup and styles moved into `src/parts/hud/` so the game and its page share them. 134 unit
tests and 23 phone tests pass. Old job worktrees were removed after checking each branch was in `main`;
their uncommitted notes were saved to `brain/reports/` and `brain/inbox/dsm-16-steering.md`, not committed,
for the next wrap-up to fold in. Step 4 (a job per part through `/proj-control`) is open.

## 2026-12-01 (control chat, late)

DSM-25's HUD layout merged into `main` (71d6599, 142 tests). `main` and the brain notes pushed to
Gibber-codes/Car_game (6265168) at Gabriel's word. In his hub, drift-sim's rail gained Style guide, Map,
Car and HUD (`server/workspaces.json`, uncommitted there); DSM-33 has a note. A new control chat took over
with DSM-27 and DSM-5 ready. Open: DSM-7 still has the Driver doing the Clutch kick that DSM-27 gives to
the player; Gabriel hasn't said whether to drop it.

## 2026-12-01 (DSM-25)

DSM-25, on `claude/dsm-25-design-page-59b47a` (7a59a54, merged into `main` as 612a628, not pushed): a
design page at `/design.html`, a second page in the Vite build; the game screen doesn't change.
`src/design/plan.ts` draws the track from above as SVG from `src/place.ts`'s own data (paths, curbs,
grass edges, concrete, tyre wall, start; sizes in metres, 208 × 120 m, a scale bar); `carView.ts` is the
game's own car on a turntable (finger or mouse; fronts steer to 52°, all four wheels roll).
`designSystem.ts`, a Vite plugin, serves `gibber-hub/design-system` at `/design-system/` in dev and
preview, read in place (found by walking up parent folders) and never copied; without it the page is
plain. The stylesheets are linked from `main.ts`, so the build doesn't try to bundle files from outside
the game. Tests in `test/design.test.ts` and `e2e/design.spec.ts`; typecheck, 130 tests and 20 e2e pass.
The hub refused a worktree start from outside its page, so the look was checked on a Playwright build
and preview (port 5232). Left: `/code-review` of the plugin and page; Gabriel's two checks on the card.

## 2026-12-01 (DSM-21)

DSM-21, test-first, on `claude/dsm-21-track-v2-c78e9d` (4a5d5bc, 1552a87, review fixes 3614b6b): the
8 is 160 m end to end with an 18 m road, inside an oval tyre wall (104 × 60 m). The wall is a soft
spring (`pushOff` in `src/sim/car.ts`, Tuning `wall`): 15 m/s stops about 0.1 m in and rebounds at
about 1.5 m/s. `readSim().wall = { touching, impact }` feeds DSM-22's thump. Ground that isn't road
is concrete at 0.9 grip (`car.tyre.concreteGrip`); past the wall it counts as grass. The left loop
holds the twisty track with curbs and grass edges, the right is plain concrete; `eightTurns` names
the 8's two arcs for DSM-23. The road shader adds grain, speckle and patches. First version dropped
headless fps from 18.7 (main) to 7, and the e2e Drift-meter test then couldn't reach 18 m/s in its
10 s; one instance per tyre stack, six-sided drums, grass with a hole under the concrete and a leaner
shader brought it to 14. The test still fails with four copies at once (serial and the suite pass).
Review found fast hits sank past the drawn tyres and that a second corner's strike made no second
thump: a bump stop (`wall.give` 0.45 m) and per-corner contact (clear at 5 cm) fixed both, each with
a test that failed first. 123 tests, typecheck and 18 e2e pass. Left: the twisty track's inner grass
edge folds at its three tight lobes; two tyre stacks overlap where the ring closes. The hub refused a
worktree start from outside its page, so the look was checked on a build preview on 5242 (a leftover
`vite preview`, PID 17124, may still run). Phone checks left for Gabriel.

## 2026-12-01 (DSM-22)

DSM-22, test-first: the Sound, made in code with Web Audio (`src/sound.ts`, no files): an engine note
(rpm / 30 Hz, louder with throttle), tyre squeal from slip on tarmac, a clunk per gear change, and a
wall thump from `wall.impact` (1 m/s or more, louder the harder). Behind a Sound switch in Settings,
off by default (`SOUND_DEFAULT`) and kept on the phone like Manual gears; the AudioContext is made
only on a tap once Sound is on. Going live means setting `SOUND_DEFAULT` to true and changing the
phone test "on a fresh phone Sound is off" (in CLAUDE.md). Review found iPhone Safari never starts
audio from a touch-down alone: taps now unlock on `pointerup`, click and key, and keep asking until
the sound runs. The phone test copies iOS (a touch-down alone doesn't count): it fails on the old
wiring. Older iPhones fall back to `webkitAudioContext`. Commits cca7d8d and 58a6c81 (after merging
DSM-21's wall). 120 tests, typecheck and 18 e2e pass. Left: Reset in a high gear plays a gear clunk;
a Line lock burnout at a standstill makes no squeal (it fades with car speed, not wheel spin). Never
heard on a real phone; every sound number is a first guess.

## 2026-12-01 (DSM-20)

DSM-20, test-first: the figure-8 track replaces the Drift pad. `src/place.ts` is now centreline paths
with widths and `onRoad` (within half a width, or on a curb; else grass at 0.55); `src/view/track.ts`
draws road with a sun sheen, red-and-white curbs, edge lines, a dashed centre line, a chequered start
line before the crossing, grass bright near and dark far, sky gradient and a sun disc (two small
shaders, no images). `car.ts` changed in the road check only. The car spawns 50 m back on a straight.
Found by looking: the road ribbon and one curb were wound facing down and culled; flipped. Physics
tests moved to their own open pad (first rounded, then 1 m strips so its ends are square like the old
one). `E2E_PORT` sets the e2e port (default 5212). The hub refused a start from outside its page, so
the look was checked on a build preview on 5233, stopped after. Main had reverted the merge (dd8733f);
merged main back and reapplied it (b8af235), and moved DSM-17's two helps tests onto the tests' pad
(2b5cdf3). Finding: DSM-17's weave test with self-align off only passes because the car runs onto grass
at x = 60 on the square pad; on a longer pad it peaks at 6°, so it measures the grass too. 102 tests,
typecheck and 15 e2e pass. Phone checks left for Gabriel.

## 2026-12-01 (DSM-17)

DSM-17, test-first: Drift Lab's three helps in the Driver (`src/sim/driver.ts`), knobs under
`driver.helps` in `src/tuning.json`. Self-aligning steer (`selfAlign()`, 0.6): when the Player lets go
in a slide the fronts line up with the front axle's line of travel, faded in over `steerSlipDeg` to
twice that of rear slip, above `steerFullLockSpeed`; named so DSM-7's Drift hold can extend it. Spin
guard (0.3, `spinGuardDeg` 45): past 45° of body slip, eased over 10°, it cuts the Player's throttle
and pulls the steer toward the slide; forward gears only. Wheelspin limit (1 = off): caps the throttle
as the rears pass the road's speed (a launch at 0.2 held wheelspin near 0.23 against 0.68 off); not
in a Line lock. Also fixed DSM-16's leftover: `steerReturnPerSecond` 4 → 10, and the Driver turns at
that rate toward a slide too, so counter-steer from full lock to 35° takes about 0.17 s, not 0.41 s.
The weave test passes unchanged; a new test shows self-align is what keeps it straight (helps off, the
back steps out to about 17°). The meter's "spin past the limit" test now runs with helps off, as the
helps catch that script. Choice in [decision 0006](decisions/0006-self-align-knob-is-strength.md).
Commit 793bd38 on `claude/dsm-17-helps-a50f0e`, card in review; 96 tests, typecheck and 15 e2e pass.

## 2026-12-01 (DSM-15)

DSM-15, test-first: the low-speed clamp in `src/sim/car.ts`. Below `car.tyre.clampSpeed` (3 m/s) each
wheel's side force is capped at `clampShare` (0.5) of what would stop its sideways slide in one
substep (the wheel's share of mass, coupled with yaw); full below half the clamp speed, fading out by
3 m/s, so a drift is untouched. `clampSpeed` 0 turns it off. Tests: rolling sideways at 1 m/s with a
touch of throttle, no wheel's side force changes sign, for the current tyre and for sharper ones
(peaks at 4° and 2°); a 20 m/s drift ends the same with the clamp on or off. Finding: with the current
tyre (8° peak) the car did not shiver at 1 m/s even before, as DSM-14's 3 m/s slip floor already
softens it; with a 2–4° peak the side force flipped up to 424 times a second. So for now the clamp
guards later tuning (DSM-16, DSM-17) rather than fixing something visible. The card said the clamp
replaces a 4 m/s slip floor; DSM-14 had already made it 3, kept. Merge of main clashed with DSM-16's
`turnWheels` in `car.ts`; both kept. Commits 44eba15 and merge 0b08a16 on
`claude/dsm-15-low-speed-clamp-9e42de`, card in review; 88 tests, typecheck and e2e pass.

## 2026-12-01 (DSM-14)

DSM-14, test-first: `src/sim/tyre.ts` is now Drift Lab's tyre (decision 0005), replacing the Magic
Formula. Slip is (vx − ωR, vy) over max(|v|, |ωR|, 3 m/s); one curve on |slip| / peak rises
1 − (1 − s)³ to the peak, then eases down to a flat plateau at `slideGrip` (0.86), reached at twice
the peak slip (the card gave no width for the fall, so that was chosen). `tyreForce` takes a new last
argument, `rear`. Tuning: `grip` 1.05, `rearGrip` 0.94, `peakSlipDeg` 8, `slideGrip` 0.86;
`loadSensitivity` and the old Magic Formula numbers are gone. New `test/tyre.test.ts`: the force holds
at 0.86 of peak however far it slides; a locked rear at 3° gives about 5% of peak side force; force
never falls with wheel spin before the peak (the wheel solve needs it).
Knock-on changes: `steerSlipDeg` 6 → 3 (the rear, at 0.94 of the front's grip and no load
sensitivity, lets go first, so 3.5 and up spun in the held-corner tests; costs about 0.8 g in a held
corner, DSM-16's setting, DSM-16 told, DSM-17's spin guard may let it rise). The Drift meter's flick
script is now a 0.4 s handbrake at 0.3 throttle with counter-steer (the old 0.8 s flick at full
throttle always spins now). The handbrake test measures "drags the car back" against each rear
wheel's own travel, since the car now swings past 90°. Commit 206a8df on
`claude/dsm-14-drift-lab-tyre-7a3f18`, card in review. The phone test (`npm run e2e`) was not run.

## 2026-12-01 (DSM-19)

DSM-19, test-first: the Driver's downshift blip divided by a hard-coded 500 rpm; it is now
`driver.blipRpm` in `src/tuning.json` (500, so the feel is the same), typed in `src/sim/index.ts`. The
test taps down from third to second at 25.5 m/s and checks a small `blipRpm` gives full throttle and a
large one a gentle blip (the `script` helper takes an optional Tuning). The Burnout dump's 500 is the
bite's spread round `burnoutRpm`, a different knob, left alone. Commit abc5f99 on
`claude/dsm-19-shift-blip-c74a63`, card in review.

## 2026-11-30

Grilled the remaster of Car_game (the 2D drift sim) into Drift Sim: 3D, TypeScript, three.js and
Vite, phone first, a sim for drifting. Tagged the 2D game `v1-2d`, renamed the folder
`Drift_Game` → `drift-sim`, moved the Godot `drift-game` to `C:\Dev\archive\drift-game-godot`.
Started this brain: [glossary](glossary.md), [decision 0001](decisions/0001-3d-typescript-rebuild.md).

Wrote the first playable's spec (a Driver, Recordings, Tuning in one file; garage left for plan 2)
after three agents read the old physics and two checked the spec: 3 wrong citations and 15 glossary
clashes fixed. The board's first key, `DS`, clashed with the Spider Design System's; Gabriel remade
it as `DSM`, and the spec went on as plan DSM-P1, then was cut into 11 cards (DSM-1 to DSM-11):
a tracer bullet, the physics (grip, engine, Drift meter, Driver), the camera, phone controls and
looks beside it, Recordings and the Rerun tool, and Gabriel's playtest last. Found v1's `src/debug/tests.js` is never run; its
first test fails.

DSM-1, test-first: v1's files went (the tag keeps them); Vite 8, TypeScript 7, three 0.187, Vitest 4,
Playwright 1.65. The simulation's seam (`createSim`, `stepSim`, `readSim`) with a fixed 1/120 s
substep that carries leftover frame time, so frames of 1/30, 1/60 and 1/240 s end in exactly the same
place (the test fails if partial substeps come back). The car is drawn between substeps. The view
maps the ISO frame as (x, 0, -y); its tests check a Cone on the car's left is drawn on the screen's
left and the Chase cam turns the short way past ±180°. The phone test (Pixel 7 landscape) checks
that dragging the steering area left steers left (v1's slider was reversed). Port 5211, on This hub.

A review (three lenses, each finding checked by another agent) confirmed three of six: a second
finger on the steering area stole the steering and left the thumb dead (now the first thumb keeps
it, with a phone test that fails on the old code); `drivingPad` renamed `driftPad` for the
glossary; the view tests now require the point to be in front of the camera and on screen (a
Chase cam flipped in front of the car fails them). The phone tests build the game and use
`vite preview` on 5212, since Vite 8 refuses a second dev server for the folder while the hub's runs.

DSM-8, test-first: Gabriel chose buttons over drag steering. The Steer buttons and Pedals send plain
on and off; the Driver (`src/sim/driver.ts`) winds the wheel toward full lock (2.5 locks a second),
springs it back (4), and eases Throttle and Brake in (4 a second in, 8 out), all guesses in Tuning,
so the keys feel the same and Recordings rerun exactly. A button counts every finger on it, so a
second finger never cancels it. Reset (button or R) puts the car back on its spawn. Upright, a
notice asks to turn the phone. The Line lock Burnout (Brake + Throttle), Brake-to-reverse and
Manual gears' settings went to DSM-3.
The review confirmed three of nine: Reset was a click, which a phone never sends while another
finger is down (now it fires on the touch); a thumb rocked from ◀ to ▶ kept steering left (the two
Steer buttons now act as one, steering toward whichever side of their gap the finger is on, latest
finger winning); and letting go of a pedal had no test. Chrome's test touches: a touchEnd lifts
exactly the fingers it lists, and a finger left out of a touchMove stays down.

DSM-2, test-first: v1's Magic Formula tyre and weight transfer, ported and fixed (brakes that can
hold a wheel, the right yaw-moment sign, loads that follow the acceleration, wheels named for where
they are, no NaN at zero load). Grass grips 0.55 of tarmac; at a crawl with no throttle the car
rests. A stand-in rear-wheel torque until DSM-3's engine. Each wheel's spin is solved at the end of
the substep (`src/sim/wheel.ts`): a brake strong enough holds it still, otherwise a bisection finds
the spin where drive, brake and the tyre balance, and the tyre's force is taken at that spin. Two
simpler tries chattered: stepping the spin (12 rad/s jumps on a launch), then a linearised solve
with the brake after it (still chattered on every braked stop below about 5 m/s and at full lock
with throttle, and the car felt forces from a spin the wheel never ended at). The review found the
second; its tests now fail on both. Each test was checked against the bug it names.

DSM-3, test-first: the engine (all three curves in the Tuning, the 2.0 turbo four fitted), six
gears, and a locked diff solved as one axle (decision 0002). The clutch grips fully only when it can
bring the engine to the gearbox's speed this substep, else it slips at its capacity: an earlier try
snapped the engine to speed on each catch, which made energy, and a coasting car never slowed below
5.3 m/s at the bite point. The Driver's clutch bites by revs, dips for shifts and the Handbrake, and
lets out fully for a Line lock Burnout (a gentle bite never broke the rears loose). Brake held at a
standstill reverses after 0.5 s, so tests that hold Brake past a stop now measure the stop itself.
A locked diff in a braked turn has the inside rear pull forward while the outside one drags harder,
so the braking test checks the tyres together. Settings has Manual gears, remembered on the phone.
The review confirmed 21 of 28 findings; all fixed, each with a test that failed first. The clutch is
now decided from both sides: it tries gripping (engine and flywheel turning with the wheels) and
keeps that only if it can pass the torque without stalling or over-revving the engine; otherwise it
slips at capacity the way the engine pushes, and a slip that would carry the wheels past the engine
grips after all. Held at idle, the engine passes no more than full throttle and its flywheel give (the
old idle clamp paid for torque the engine never made, which is also why the first Burnout worked).
So a Burnout now revs to about 4,000 before the clutch bites, as a real one does. The Driver shifts
by road speed (wheelspin had it upshifting mid-Burnout and braking had it cascading to first),
holds the gear in a Line lock, under the Handbrake and for 0.5 s after a shift, and eases the clutch
back in. "Stopped" uses the whole speed, not just forward. In Manual gears the Player chooses
reverse and Throttle drives in R. Blocked phone storage no longer stops the game; an unknown diff is
refused.

DSM-4, test-first: the Drift meter (`src/sim/meter.ts`), stepped each substep after the car, and its
display. A spawn can now start a car already sliding (`travel`), which the meter's tests use. A test
run hung once: with the meter's settings not yet written a spawn got NaN, and the wheel solve's
search doubled forever; now a spawn that isn't a number is refused and the search has a limit. The
first flick script held full counter-steer too long and spun past 120°, so its Drift ended on the
spin rule, not the grace: it became the spin test, and a recovering flick the grace test. Each meter
rule's test fails when the rule is broken (the score test needed tightening to catch a score that
ignored speed).
The review confirmed all 9 of its findings, each fixed with a test that fails first: backing up and
swinging round scored (a Drift now starts only going forwards, from driving straight since the last
spin or reverse; travelling backwards only blocks a start, so the 120° spin limit still ends a
Drift); the score froze in the grace (it grows through it now, as the card says); the meter covered
the speed on most landscape phones and part of Settings on a small one (now below the top row, taps
pass through, and a phone test checks it on this phone and at 667 px); and several tests were too
weak or had no control run. The real-Drift phone test is reliable one at a time (10 of 10); five
copies at once on this computer starve each other's frames.

Grilled what to do next with the driving. A friend's Roblox drift sim (also in the works) was read in
Studio: one client script, all its own forces, raycast suspension, a combined-slip tyre, no diff, and
drift assists (auto counter-steer, yaw damping). Decided to research the best drift model first
(decision 0003): one question to Claude deep research, Gemini and LM Arena, scored on stable, few
knobs, drifts on purpose and cheap; then a feel test of both. Recorded 16fa977's tuning in now.md.

## 2026-12-01

Reverse steering fix, test-first (commit 346a381 on `claude/reverse-steer-lock-27a592`, not merged or
pushed; no card): `steerAngle` compared the signed `forward` with `steerFullLockSpeed`, so reversing
(negative) always gave full lock and a held Steer button whipped the car round at reverse's top speed.
It now uses `Math.abs(forward)`, and the travel-direction limit measures the front's line of travel
the other way round in reverse (`atan2(-left, |forward|)`), so reversing gets the same lock as going
forwards at the same speed. One test under "steering" in `test/sim.test.ts` (12 m/s, full steer both
ways, sideways 0 and ±1 mirrored) failed first. 69 tests and typecheck pass. The control chat merges it.

DSM-13, test-first (commit f2efda7 on `claude/dsm-13-frame-cap-fda883`, not merged or pushed): `stepSim`
now caps a frame at `MAX_FRAME` (0.1 s), so a tab back after 5 s slows the game instead of running 600
substeps. One test under "a long frame" in `test/sim.test.ts`: a 5 s frame leaves the car where a 0.1 s
one does, with `carry` under a substep; it failed first (x ≈ 118.8 m). 68 tests and typecheck pass.
The card still needs the control chat: move it on and note the commit.

The research ran: Claude deep research, Opus on the second account (web only) and Gemini (its CLI is
no longer supported, so gemini.google.com in Chrome) answered brain/research/question.md; LM Arena
gave nothing (its search battle hung, its code mode built a game). They agreed on keeping the skeleton
and fixing the combined slip (a locked rear keeps about 71% of its side grip today); Gabriel settled
the six splits. The aim grew into a template to tune here and carry into Roblox. Plan DSM-P2 with
cards DSM-12 to DSM-18; DSM-7 now waits on DSM-17 and DSM-18.

Grilled how drifting goes next, comparing three sims: this one, LMA's Drift Lab (its 14-row design
table and Balanced preset read from its page) and the friend's Roblox `DriftController` (964 lines,
read in Studio). Gabriel asked for the car to drift like Drift Lab: decision 0005 takes its tyre,
steering and help calls on this car's four wheels, replacing the morning's consensus where they
differ. DSM-14 to DSM-18 rewritten to match; a new card moves the shift blip's 500 rpm to the Tuning.
Designed the screen layout (Gabriel's "HUD", now the glossary's Screen layout): App Store shots of
Hashiriya Drifter, Torque Drift, FR Legends, CarX Drift Racing 2 and Absolute Drift, and two mockups
in [research/layout-design.html](research/layout-design.html). A grill settled layout A, the Steer
buttons for now, a Clutch kick the Player slides (button above Throttle, down onto Throttle), a Gear
flick on the Steer buttons, Mirror, mph by default, Button size and Chase cam views in Settings
([decision 0007](decisions/0007-screen-layout-and-controls.md)). The cards wait: Gabriel wants the
design system hooked up first so he can edit the phone screen himself. Later the same session's
control session made the cards: DSM-26 to DSM-31, with DSM-5 changed to Settings-only camera views;
the design is merged into `main`, not pushed. DSM-7's Clutch kick button clashes with DSM-27 and is
still to settle.
