# Log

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
