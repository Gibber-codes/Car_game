# 0007: The screen layout and the controls

_2026-12-01. Gabriel, in a grill after the layout page ([research/layout-design.html](../research/layout-design.html))._

## What

- **Layout A, not B.** Keep today's square, see-through buttons and move them where mobile drift games
  put them: the **Gauges** as one cluster at the bottom middle, the **Drift meter** at the top middle,
  Reset and the cog as icons top left, the **Clutch kick button** above Throttle. Not B's round buttons
  in thumb arcs with a rev dial top right.
- **Steering stays the Steer buttons.** A **Steer slider** and tilt come later as a **Steering choice**
  in **Settings**.
- **The Player does the Clutch kick, as a slide.** Touching the **Clutch kick button** dips the clutch
  and holds full throttle; sliding the thumb down onto Throttle snaps it back in. This replaces the
  glossary's earlier "one button; the Driver does the dip and snap".
- **Gear flick, no ▲ ▼.** With **Manual gears**, a flick up or down on the **Steer buttons** shifts.
- **Mirror** for left-handed play, and **Settings** holds Manual gears, Sound, Mirror, the Chase cam
  view (no on-screen camera button), mph or km/h (**mph by default**) and **Button size** (S, M, L).
- **A clutch for old cars** (the Player works it, the engine can stall) is an idea for when cars with
  Quirks arrive, not planned now.

## Why

- A over B: round buttons are smaller targets, a dial in the top right takes the eyes off the car, and
  a slider would mean a new steering model. A is the same controls in better places, so it is small to
  build and keeps the tests' words. Hashiriya Drifter and Torque Drift (the references) put the gear and
  speed between the thumbs, where the eye already is.
- The slide for the Clutch kick: the thumb leaves Throttle to reach the button, so the button has to
  hold the throttle itself, and the slide back down is the snap, as a real foot would do it. It makes
  the kick a skill, not a button press, which is what a drift sim is for. The cost: the Driver no
  longer times it, so a kick can be done badly.
- The Gear flick keeps the left of the screen to two buttons. The cost: a flick that is not clearly
  vertical must never shift, or steering would change gear.

## What it leaves open

- Gabriel wants the screen layout hooked up to the design system first, so he can see and edit what
  is on the phone, before the build cards are planned on the board. The cards are listed in
  [now.md](../now.md).
- How far a flick must travel, and how quickly, to count as a Gear flick: a Tuning number, settled on
  the phone.

## Addendum, 2026-12-21: the Chase cam's views (DSM-5)

- Behind, bumper and high are three buttons in Settings, seen behind the sheet as they are picked, and kept
  on the phone. Z cycles them on a keyboard: C is the Clutch kick
  ([decision 0009](0009-clutch-kick-is-a-fast-clutch.md)) and V is Record.
- Buttons, not a list to open: the game keeps the arrow keys and Space for driving, which a list or radio
  buttons need, and a list on a phone opens the phone's own picker over the game.
- The bumper view points where the nose does, so in a Drift it looks off the road; the other two swing
  towards where the car is going. Its own car is not drawn, since the camera is inside its nose: outside it,
  the camera would be in the tyres whenever the car is pressed on a wall.
- The bumper view leans with the car on a road that tilts, being fixed to it; the other two stay level.
- The high view comes down to the behind view's place while a bridge is over the car or its camera: from 8 m
  up, the 8's deck hid the car for some 50 m of the road beneath it.
- How far back and how high each view sits (the Tuning's `chase`) are guesses until felt on a phone. This ends decision 0015's
  "one Chase cam view".
