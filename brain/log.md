# Log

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

The research ran: Claude deep research, Opus on the second account (web only) and Gemini (its CLI is
no longer supported, so gemini.google.com in Chrome) answered brain/research/question.md; LM Arena
gave nothing (its search battle hung, its code mode built a game). They agreed on keeping the skeleton
and fixing the combined slip (a locked rear keeps about 71% of its side grip today); Gabriel settled
the six splits. The aim grew into a template to tune here and carry into Roblox. Plan DSM-P2 with
cards DSM-12 to DSM-18; DSM-7 now waits on DSM-17 and DSM-18.

Designed the screen layout (Gabriel's "HUD", now the glossary's Screen layout): App Store shots of
Hashiriya Drifter, Torque Drift, FR Legends, CarX Drift Racing 2 and Absolute Drift, and two mockups
in [research/layout-design.html](research/layout-design.html). A grill settled layout A, the Steer
buttons for now, a Clutch kick the Player slides (button above Throttle, down onto Throttle), a Gear
flick on the Steer buttons, Mirror, mph by default, Button size and Chase cam views in Settings
([decision 0007](decisions/0007-screen-layout-and-controls.md)). The cards wait: Gabriel wants the
design system hooked up first so he can edit the phone screen himself.
