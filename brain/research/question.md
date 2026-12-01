# The question

The same question went to every researcher (decision 0003).

---

I am building a car drift game: a single rear-wheel-drive car on a flat tarmac pad, driven on a phone
(touch) and on a PC keyboard, written in TypeScript with its own physics (no engine physics). It should
feel like real drifting (clutch kicks, handbrake entries, holding a slide, switching sides in a
figure-8, catching a spin) but stay arcade-friendly to play.

I want the **best car model for this: one that simulates just enough, and no more**. Score every
choice on four things:

1. **Stable:** no shaking, chatter or blow-ups at 60 fps on a phone (fixed substeps allowed).
2. **Few knobs:** about 15 tuning values or fewer, each changing one thing you can feel.
3. **Drifts on purpose:** the player can start, hold, switch and catch a drift, with or without assists.
4. **Cheap:** runs comfortably on a mid-range phone.

Two drafts exist; neither is assumed right.

**Draft A**
- Fixed 120 Hz substeps.
- No suspension: weight transfer from acceleration × CG height, lagged 0.05 s.
- Tyres: Pacejka Magic Formula, longitudinal and lateral curves apart (B 12, C 1.65/1.45, E 0.5/0.3, peak
  about 10° slip angle and 0.15 slip ratio), load sensitivity, combined with a friction ellipse.
- Each wheel's spin is solved implicitly with its brake, so nothing chatters.
- Engine torque curve, a clutch with a torque capacity, a six-speed gearbox, and a locked rear diff (a
  limited-slip diff chattered at 120 Hz).
- Steering: 32° of lock, narrowed at speed.
- No drift assists yet.
- Around 40 tuning values.

**Draft B**
- Variable frame step, with 8 wheel-spin substeps.
- A raycast spring and damper per wheel, and anti-roll bars (the rear much stiffer).
- Tyres: one simplified curve, sin(C·atan(B·s)) on combined slip (B 8, C 1.75), peak at about 0.2 slip,
  falling to about 80% when sliding, inside a friction circle; rear grip 0.95 against 1.1 at the front.
- No diff: each driven wheel spins on its own.
- A handbrake that also cuts rear grip.
- Assists: automatic counter-steer, yaw damping, and a rear wheelspin cap.
- Steering: 60° of lock, eased in, and faster when counter-steering.
- Lateral force clamped to stop jitter.
- Around 50 tuning values.

Answer with:

1. **The recommended model, piece by piece:** step and integrator, suspension or not, tyre model,
   combined slip, wheel spin, drivetrain (clutch, gearbox, diff), steering, and assists. For each piece,
   mark it **keep A**, **borrow B**, **new** or **skip**, with one line on why, scored on the four
   things.
2. **The 10–15 knobs** you would expose, and what each one does to the feel.
3. **What makes drift sims glitch or become hard to tune**, and how to avoid each of those things.
4. **What published games or write-ups do**, with links where you can give them: for example Marco
   Monster's car physics notes, Brian Beckman's *Physics of Racing*, Edy's Vehicle Physics, BeamNG,
   CarX, Assetto Corsa, and arcade drift games. Say which of your claims rest on a source and which are
   your own judgement.
5. **Where you are unsure.**
