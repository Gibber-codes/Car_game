# Gemini's answer

Asked on gemini.google.com in Gabriel's Chrome, 2026-11-30 (the Gemini CLI is no longer supported).
Condensed from the page; its tables are kept as lists.

**In short:** neither draft alone. A has the right integration and drivetrain but too many knobs and
too little lock; B has the right steering, assists and simpler tyre, but its variable step and raycast
suspension add instability and knobs for nothing on a flat pad.

## 1. The model

- **Step and integrator: keep A.** Fixed 120 Hz with an accumulator, dt clamped, semi-implicit Euler.
- **Suspension and weight transfer: keep A.** No springs; longitudinal and lateral transfer from lagged
  acceleration × CG height; pitch and roll only drawn, by a separate stable spring.
- **Tyre: borrow B.** One curve D·sin(C·atan(B·s)), a smooth low-speed slip blend, mild load
  sensitivity. E and separate curves add knobs without improving feel.
- **Combined slip: keep A** (says Gemini), but as an ellipse on the *normalised* slip vector, so
  throttle and handbrake rob rear side grip. (That is the normalised combined slip the others call new.)
- **Wheel spin: keep A.** Implicit, with its brake.
- **Clutch: keep A.** Torque capacity, engaged or slipping; needed for clutch kicks.
- **Gearbox: new.** 4 or 5 gears (or 3 drift gears and reverse); auto-shift that won't upshift while
  the rears spin.
- **Diff: keep A.** Locked.
- **Steering: borrow B.** 55–60° lock, rate-limited, faster when counter-steering.
- **Assists: borrow B.** Scalable auto counter-steer and light yaw damping, off-able.
- **Handbrake grip cut: skip.** The ellipse and the implicit brake do it already.

## 2. The 14 knobs

Mass; front weight bias; CG height; yaw inertia multiplier; front peak μ; rear peak μ; tyre stiffness
(B); tyre drop-off (C); load sensitivity; peak engine torque (scaling a fixed 3-point curve); final
drive; max steering lock; steer speed (×1.5 when counter-steering); drift assist strength (0–1, counter-
steer plus slight yaw damping).

## 3. Glitches and fixes

- Low-speed 0/0 slip: a floor or smooth blend on the denominator, and clamp the lateral impulse to what
  stops the sideways speed in one step.
- Wheel or brake chatter: the implicit wheel solve, or a brake that never reverses ω.
- Stiff suspension at 60–120 Hz: none on a flat pad.
- Knob tangle: CG height plus yaw inertia, one 2-value tyre shape scaled by μ front and rear.
- Binary input: rate-limit steering, faster back towards the slide, assist as a slider.

## 4. Sources it gave

Marco Monster's *Car Physics for Games* (algebraic weight transfer, simple torque curve, no 3D
suspension); Beckman's *Physics of Racing* (weight-transfer equations); Edy's "Facts and myths on the
Pacejka curves" (any peak-and-asymptote shape works; Pacejka is unstable at low speed) and VPP's
features (blocks upshifts while the drive wheels spin); a Steam discussion of CarX's steering assist
(hard to drift on keys without it, "autopilot" if it can't be scaled). Its own judgement: Assetto
Corsa and BeamNG run 300+ Hz or 2000 Hz full models, far too much here; arcade games fake a "drift
state", which kills real clutch kicks and catches.

## 5. Unsure

- The balance of assist, steer rate and yaw damping needs a phone playtest.
- A hard clutch dump with a stiff tyre may spike for a frame at 120 Hz: soften the engagement over
  30–50 ms or run the drivetrain at 240 Hz.
- Lateral transfer may need a hidden roll-distribution constant (about 55% front) to tune the balance.
