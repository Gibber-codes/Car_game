# Clutch kick (branch claude/clutch-kick-f45030, 2026-12-01)

## What changed

- **The Clutch kick works**, as decision 0007 and the glossary say. The Driver (`sim/driver.ts`):
  while `clutchKick` is held the clutch is out and the throttle is full (the button holds it, since
  the thumb has left Throttle). Let go with Throttle held, the clutch **snaps** in at
  `driver.kickInPerSecond` (40, so 25 ms), dumping the flywheel's spin into the rears. Let go
  without Throttle, the clutch stays out until the revs fall to the road's (within `blipRpm`), then
  comes in at the usual `clutchInPerSecond`: no jolt. `Driven` gained `kickHeld`, `snapping`,
  `settling`.
- **The Clutch kick button** in the game's HUD, just above Throttle (`hud.ts`, `.kick` in
  `hud.css`; the old layout, not layout A). A finger down on it kicks; slid down onto Throttle it
  lets the kick go and holds Throttle until it lifts (sliding back up never kicks again).
- **The key is C**: held, it kicks; let go with W held is the snap.
- Tests: six in `test/sim.test.ts` ("the Clutch kick"), three in `e2e/phone.spec.ts` (the button,
  its lift without the slide, the C key). Checked that they fail with the snap at the Driver's rate
  or with the kick ignored.

## Decisions and why

- **The snap is only a faster clutch, no extra force.** The jolt is the engine's flywheel at
  redline meeting the road: honest physics, so it is stronger in low gears and from higher revs, as
  in a real car. At 26 m/s in third, kick then Throttle peaks at 6.5 m/s of rear wheelspin and a
  78° Drift angle with lock, against 1.4 m/s and 27° for the same coast then Throttle.
- **kickInPerSecond 40**: about as fast as a foot comes off a pedal; the Driver's 6 (1/6 s) is far
  gentler, and a test holds the snap to under half that time.
- **The aborted kick waits for the revs to fall.** Letting the clutch in at the Driver's rate from
  redline still spun the rears 4 m/s, a small kick by accident; the glossary says the lift lets it in
  gently. The cost: up to about a second coasting with the clutch out.
- **C for the key**: free, and "clutch". Hold W with it for a keyboard snap, as a real foot does.

## Open

- Not felt on a phone yet: whether 40 is too violent, and whether the abort's wait feels like a
  dead pedal.
- Layout A's build cards (DSM-26 to 31) will move the button; the slide logic in `controls.ts`
  (`kicking`) only needs the Throttle element's box.
- In first or second at low speed a plain full Throttle with lock already breaks the rears loose on
  this locked-diff car, so the kick matters most in third and up.
