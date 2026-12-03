# 0011: One thumb per side, slid between its buttons

_2026-12-01. Gabriel, in chat: "control everything with your feet with one finger and everything with
your hands with the other"._

## What

- **The left thumb is the hands, the right thumb the feet.** Left: ◀ and ▶, with the Handbrake across
  both just above them. Right: Throttle, Brake beside it, the Clutch kick button above Throttle.
- **A thumb slides between its side's buttons without lifting** and holds whichever it is on, or the
  nearest within 40 px (`REACH` in `src/parts/hud/thumb.ts`); further off, it holds nothing. A thumb
  never presses the other side's buttons. This replaces 0007's rule that a thumb slid onto Throttle
  from the Clutch kick stays Throttle: sliding back up kicks again.
- **Brake with the steering**, a setting kept on the phone, trades the Brake and the Handbrake between
  the sides and places. Off by default; on by default since 2026-12-02 (the last addendum).
- **The Gear flick is a swipe ended by a lift**: at least 40 px up or down in the last 150 ms before the
  thumb lifts, twice as far up or down as across (`FLICK`). Only with Manual gears. The ▲ ▼ buttons are
  gone, as 0007 planned.

## Why

- One thumb per side is how the two hands and the two feet work in a car, and a slide is quicker
  than a lift and a press.
- The flick ends on a lift because the Handbrake sits right above the steering: a quick slide up onto
  it is the same move as a flick until the thumb either stays or lifts. Yanking the Handbrake must
  never shift. The cost: shifting lifts the steering thumb for a moment. A thumb slid up onto the
  button above the steering holds it only once it has stayed there `FLICK.ms` (150 ms), so a flick
  that crosses it never pulls it; a press straight onto it holds at once.
- Each flick is handed to the game as one read with the shift on, so a long frame never drops one.

## What it leaves open

- `REACH` and `FLICK` are first guesses, to be settled on the phone. Mirror, the right thumb steering,
  was built on 2026-12-02, when Manual gears became the default; the HUD's layout data (`layout.ts`, layout A) is not yet read by the game.

## Addendum, 2026-12-02: areas, not buttons

_Gabriel: "change the buttons to areas on the screen", "just sections of the current set up"._ Each side's
half of the screen, below the top row, is cut into sections in the same places: ◀ and ▶ at the bottom
(30vh) with the Handbrake above them to the top row; Throttle at the outer bottom (46vh) with the Clutch
kick above it, and the Brake beside both, top to bottom. Edge to edge with 6 px gaps, see-through, a faint
edge and a small name. A thumb anywhere on its side now holds something. Brake with the steering and
Mirror move the sections as they moved the buttons. Each side takes its outer 36% of the width (`--side` in `hud.css`),
leaving the middle clear so the car is never behind an area (Gabriel, the same day).

## Addendum, 2026-12-02: steering on the Brake

_Gabriel: "the brake above the steering can steer while braking, so you can slide your finger up and
still steer"._ With Brake with the steering on, a thumb on the Brake also steers by where it is across:
over ◀'s side left, over ▶'s right, and straight in a band in the middle (`STRAIGHT`, a fifth of the way
between ◀'s middle and ▶'s, either side of halfway; a first guess), so the Brake can still be pressed
straight. `steerAcross` in `src/parts/hud/thumb.ts`. The Handbrake above the steering does not steer.

_The same day, Gabriel: "the further up your finger the harder the brakes engage"._ The Brake above the
steering presses by the thumb's height, as the Throttle opens: 15% at its bottom edge, where a thumb slid
up from the steering lands, rising to full 85% of the way up (`BRAKE`, `brakeAt`; first guesses), shown
as its fill. On the feet's side the Brake stays plain on and off.

## Addendum, 2026-12-02: dotted sections, a dot per thumb, the Throttle's bands

_Gabriel: the buttons "sectioned off with dotted lines", a dot "which is where your finger is", the
Clutch kick "kind of smaller", and the Throttle in "low, medium and high: high burnouts, medium basic
drifting, low normal driving"._ The areas are drawn as dotted outlines, clear inside; a dot follows each
thumb on them, dim when it is off every section. The Throttle is three bands, a third of its height
each, with dotted lines between: Low 35%, Mid 65%, High 100% (`GAS`, first guesses). This replaces the
feathered Throttle: a press at its middle is now Mid, not full. A thumb slid down from the Clutch kick
lands in High, so the snap is still full. The Clutch kick is 18% of the screen's height, down from 35%,
and the Throttle took the room. Steering stays ◀ and ▶, and Brake with the steering stays off by default.

## Addendum, 2026-12-02: one pad per thumb, Brake levels, Brake with the steering on

_Gabriel: Brake with the steering "on by default"; "add levels to the braking"; "merge all the buttons
into one touch pad thing"._

- **Brake with the steering is on by default**, as Manual gears is: the left thumb steers and brakes,
  the right works the Throttle, the Clutch kick and the Handbrake. Turned off, it is remembered.
- **The Brake has three levels**, as the Throttle: Light 30%, Firm 60%, Hard 100% (`BRAKE`, first
  guesses), a third of its height each, the hardest on top, on either side. This replaces the smooth
  Brake above. Firm and Hard pass the half the Driver needs to reverse at a standstill; Light does not.
- **Each thumb's sections are one pad**: they touch, a solid rounded edge goes round them, and dotted
  lines split them where they meet. The pad is worked out from the Screen layout (`padOf`, `dividers`,
  `corners` in `screenLayout.ts`), so it follows the HUD page's editor and Mirror.

## Addendum, 2026-12-02: steering as a slider, the gauges in the pads, sizing a pad

_Gabriel: "make it so the steering is a slider based off the dot"; the rev gauge "to the throttle
button" and "a clutch gauge" on the left, "I just want to see what's happening"; "fix the editor so I
can change the size of the buttons in the pad"._

- **Steering is a slider.** How far across ◀ and ▶ the thumb is sets how far the wheel turns: straight
  in the middle tenth of each half, full lock 85% of the way out (`STEER`, first guesses), on ◀ and ▶
  or on the Brake above them. A press on ◀'s middle is now about half lock, not full.
- **The revs are a bar up the Throttle's outer edge, the clutch a bar up the left pad's** (moved inward, see the last addendum), full when it
  grips. Speed and gear stay top right.
- **The editor sizes a button in a pad with the pad**: an edge on a dotted line moves the buttons both
  sides of it, one on the rim the whole pad's edge (`sizedInPad`); Alt sizes one alone. Each whole edge
  of the picked button is a grip, as the small handles were too easy to miss and moved it instead.
- **Low pulls away.** On 35% the revs never climbed to the clutch's bite, so it slipped at 6% and the
  car crept (the clutch bar showed it). On a light Throttle the Driver now lets the clutch out as the
  road's speed nears idle, as a driver does once rolling (`driver.ts`).

## Addendum, 2026-12-02: the right pad in three columns, faint buttons, pedals, no gaps

_Gabriel, from a screenshot of the HUD page: "weird gaps in the controls", "move the bars to the
center of the controls", then "the right control pad to be 3 columns clutch throttle and brake"._

- **The right pad is three columns, left to right: Clutch kick, Throttle, Handbrake**, each the pad's
  full height; Mirror flips them. Gabriel first asked for the Brake there, then the same day for the
  Handbrake on the right side, swapped with the Brake: **Brake with the steering stays on by default**,
  the Brake above the steering. (The third column is the `feet` place, which Brake with the steering
  gives the Handbrake; turned off, the Brake takes it.)
- **The buttons are faint**: only the Pads' edges show, faintly; no names, dotted lines, fill or clutch
  bar. The dot under the thumb shows where it presses.
- **Pedals along the bottom middle, and a Handbrake lever**, a visual guide: Clutch, Brake and Gas fill as
  the car's Driver works them (the clutch pedal is down when the clutch is out), the lever as the
  Handbrake is pulled.
- **The revs and clutch bars run up the edge toward the screen's middle**: the revs up the Throttle's
  left edge (beside the Clutch kick), the clutch up the left pad's right edge.
- **Speed and gear sit centred under the pause button, the Drift meter under them.** Beside the button
  there was about 80 px between the Pads on an iPhone 14, too little.
- **A Pad has no gaps**: each Section grows to the next Section or the Pad's rim, on load and on every
  change on the HUD page (`filled`), so a thumb anywhere on a Pad presses something.

## Addendum, 2026-12-03: Steer buttons again, invisible pads, a light under the finger

_Gabriel, from a screenshot of the HUD page: steering "back to buttons... it's easy to transfer over to
computer", "the line for the steering locked into the middle", "the pads completely invisible", and a
light on "only a part where your finger is. It kind of just shows the dividing line."_

- **The Steer buttons are on and off again**, not a slider: anywhere on ◀ is full left, on ▶ full right,
  as A and D are on a keyboard; the Driver still eases the wheel. On the Brake (Brake with the steering)
  the thumb's side of the middle line steers the same way, a strip 10% of each half on the line straight,
  so the Brake can stop the car straight.
- **The line between ◀ and ▶ is locked in their middle**: on every load and change (`steerCentred`), and
  the HUD page gives it no handle.
- **The Pads are invisible**: no edge at all now. **A light shows under each finger**, only on the Section
  it holds (on the Throttle and the Brake, only on its band), so its cut edge shows the line beside it. It
  takes the dot's place.

## Addendum, 2026-12-03: the Driver drives Low as part throttle

From Gabriel's recording, Low (35%) crawled away: the clutch out at idle left the engine lugging. Now on Low
the Driver slips the clutch to hold `launchRpm` until the road catches up; pulling away from a standstill it
opens the throttle to `lowThrottle`; and in first in Manual gears it eases off toward `lowRevCap`, so held there
the car settles at a steady speed. The boost is only pulling away forwards, the hold only until the road turns
the engine at `launchRpm` (after that the clutch is right out in any gear), and the cap only in first in Manual
gears, because anywhere wider they changed how Low takes slow turns and corners, slipped the clutch for good in
third, or capped Low's speed in every gear (the review of 2026-12-03). All three numbers are first guesses.
- **The right pad is Brake, Clutch kick, Throttle, left to right**, the Throttle at the far right
  (Gabriel, the same day: "throttle far right clutch middle and brake left"). So **Brake with the
  steering is off by default** again and the Handbrake is back above the steering; turned on, the Brake
  and the Handbrake trade places as before. A phone that already chose keeps its choice.
- **Rulers at the screen's edges** show where the invisible buttons are: a faint bar along the bottom
  under each Pad and up the side beside it, with a mark at each of its lines (`rulers`).
- **Each button's name shows again, faintly, down by the screen's edge** (the foot of each button, the
  top for the one above the steering), and **dotted lines between the Throttle's and the Brake's bands**,
  each band's name at its foot (Gabriel, the same day: "label the buttons and add dividers where the
  different throttle positions are", "put them down next to the edges").
- Later the same day, from a screenshot: **no dotted lines across the bands** (the side rulers mark
  them), and **the Handbrake on the right by default**: Brake with the steering on by default again, so
  the right pad is Handbrake, Clutch kick, Throttle and the Brake is above the steering.
- Then: **the right pad's three full-height columns back** (Handbrake, Clutch kick, Throttle; Gabriel had
  tried the Clutch kick above the Throttle on the HUD page), and **the revs as an arc round the screen's
  bottom corner** beside the Throttle, filled from the bottom toward the edge, red near redline, in
  place of the bar up the Throttle.
- Then, from a sketch (Gabriel: "the throttle gets revved a little less with each level and id like the
  hand brake to rev the engine like the clutch"): **the Throttle's bands run across the whole right pad.**
  On the Clutch kick, and the Handbrake beside it, the band the thumb is in sends that band's Throttle, and
  the light shows only on that band (`controls.ts`, `lit-band`). With the clutch held out by the kick or the
  Handbrake, the Driver revs the free engine to a ceiling by the band: Low about 4,300 rpm, Mid about
  5,500, High the limiter (`driver.ts`, idle plus the range times the square root of the Throttle). Let go
  of the Handbrake onto Throttle and the clutch snaps in as after a kick. C or Space alone on the keys has
  no band: the kick is full, the Handbrake revs nothing.
  That band only revs the engine: it never brakes in the Driver's reverse, changes gear or starts a Line
  lock (the review of the same day). Each button reads it against its own height.
