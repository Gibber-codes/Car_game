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
