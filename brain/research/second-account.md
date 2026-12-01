# A drift car model that simulates just enough

**Short answer:** use Draft A's skeleton (fixed 120 Hz substeps, no suspension, lagged weight transfer, implicit wheel spin, clutch with engine inertia, locked diff). Replace both tyre models with **one normalised combined-slip curve**. Move Draft B's assists into **the steering and throttle inputs** rather than adding forces. That gives 15 knobs. The handbrake, clutch kick, lift-off and catching a spin all come out of the physics; no special code handles them.

Each piece below is scored on four things: **S** stable, **K** few knobs, **D** drifts on purpose, **C** cheap.

---

## 1. The recommended model, piece by piece

| Piece | Verdict | Choice | Why (S / K / D / C) |
|---|---|---|---|
| **Step** | **keep A** | Fixed 120 Hz substeps with an accumulator. Interpolate the rendered pose. Clamp the accumulator to about 0.1 s so a phone hitch slows the game down instead of piling up steps. | **S:** B's variable step changes the stiffness of every force at each frame rate, so tuning done on a PC won't carry over to a phone. **C:** 2 substeps at 60 fps. |
| **Integrator** | **new** (A doesn't name one) | Semi-implicit Euler on a 2D rigid body (vx, vy, yaw rate). Update velocity first, then position. | **S** and **C:** a stiff tyre needs a fixed step more than it needs RK4. The stiff parts get the targeted fixes below. |
| **Suspension** | **skip** (B's springs and anti-roll bars) | None. | **S:** springs and dampers are the stiffest thing in B and add 4 more states. **K:** B's "rear bar much stiffer" only cuts rear grip relative to front. The **rear grip** knob does that directly. |
| **Longitudinal weight transfer** | **keep A** | ΔFz = m·aₓ·h/L, passed through a first-order lag (τ ≈ 0.05–0.1 s). Clamp each axle's load ≥ 10 % of static. | **D:** lift-off, brake-to-turn (feint) and clutch-kick entries depend on load moving off the rear. **S:** the lag breaks the loop where acceleration depends on load and load on acceleration. |
| **Lateral transfer and load sensitivity** | **skip** | Neither. | **K:** without load sensitivity, shifting load left/right doesn't change an axle's total grip, so lateral transfer only matters if load sensitivity is on. Dropping both costs little feel. Front/rear transfer still changes the balance on its own. |
| **Tyre curve** | **new** | One shared shape f(ρ) on *normalised* combined slip (see below). Parameters: peak slip angle, peak slip ratio, slide grip, μ per axle. | **K:** 4 values, each with one feel, instead of A's B/C/E per axis where each one moves both the peak and the falloff. **D:** you set "how far past the peak it keeps grip" directly. **C:** no trig. |
| **Combined slip** | **new** (replaces A's ellipse and B's circle on raw slip) | σx = κ/κ_peak, σy = tanα/tanα_peak, ρ = √(σx²+σy²). Force = μ·Fz·f(ρ)·(σx/ρ, σy/ρ). | **S:** no seams where the two separate curves meet the ellipse. **D:** a locked or spinning rear wheel loses side grip on its own, so the handbrake and power-over work without any grip-cut hack (B's handbrake cut becomes **skip**). |
| **Low-speed handling** | **new** | Slip denominators use max(\|vₓ\|, v_floor ≈ 1.5 m/s). Below about 1 m/s, fade into a capped damping force. With brakes on near rest, hold the car still. | **S:** slip is undefined at rest, which is the source of the "fidgeting car". |
| **Lateral clamp** | **borrow B, made principled** | Per substep, limit each wheel's lateral force to the force that would zero that wheel's lateral velocity: m_share·\|v_y\|/dt. | **S:** stops sign-flip overshoot without a magic constant. Fixing B's clamp this way removes a knob. |
| **Wheel spin** | **keep A** (rear) / **skip** (front) | A **single rear-axle ω** (the diff is locked), solved implicitly. Brake and handbrake act as friction torque that can lock the axle exactly (ω = 0, no chatter). Front wheels are free-rolling (κ = 0), and the foot brake adds a capped longitudinal force. | **S:** the implicit solve is A's best idea. **C** and **S:** one spin state instead of four. Front lock-up isn't part of drifting. |
| **Engine** | **keep A, simplified** | Engine ω state with inertia. Torque = peak × a fixed shape (flat, then falling to the rev limit). Fixed engine braking. | **D:** a clutch kick needs stored engine inertia to dump into the axle. **K:** the curve shape is fixed data, not a knob. |
| **Clutch** | **keep A** | Friction clamp: compute the torque needed to lock engine and axle together. If it is under capacity × pedal, they are locked (one inertia, I_axle + I_eng·g²). Otherwise transmit ± capacity. | **S:** a deterministic lock/slip switch doesn't chatter. **D:** clutch kicks and launch revs. |
| **Gearbox** | **keep A, auto by default** | 4–6 fixed ratios as data. Auto-shift with hysteresis by default, manual as an option. One **final drive** knob. | **K:** ratios aren't feel knobs. **D:** on a pad you mostly stay in 2nd/3rd. |
| **Diff** | **keep A** (locked); **skip** B's free wheels and the LSD | Spool / welded diff. | **D:** drift cars run locked or very tight diffs. B's free wheels act like an open diff, where the inside wheel spins and the slide dies. **S:** no LSD chatter. **C:** one state. |
| **Steering mechanics** | **new blend** | About 50° of lock (A's 32° is too little to catch big angles; B's 60° makes the car twitchy). The steering rate is a knob, and it runs 2× when steering toward the slide (B's idea). **No speed narrowing of lock.** | **D:** A's speed narrowing takes away the counter-steer you need to catch a fast slide. Narrow the input rate instead. |
| **Steering assist (counter-steer)** | **borrow B, moved into the input** | δ = s·β_front + input·lock (clamped to lock), where β_front is the slip angle of the front-axle velocity and s is 0–1. At s = 1 and zero input, the front wheels point where the car is going. | **D:** this is the key mobile and keyboard assist. "Neutral" means "follow the slide", and the player steers relative to it. Absolute Drift ships a similar steering assist the player can turn off (the counter-steer part is my reading). **S:** it adds no force. |
| **Spin catch (angle limiter)** | **borrow B, reshaped** | Above a body slip angle β_max, scale throttle down and add a small corrective yaw torque proportional to the overshoot. Off when β_max = 90°+. | **D:** catches a spin for beginners without damping every transition. B's always-on yaw damping makes figure-8 switches feel heavy, so **skip** it. |
| **Wheelspin cap** | **skip** | None. | **D:** throttle is how you steer the rear in a drift, and a cap hides that. Use a throttle ramp for keyboard input instead. |
| **Input shaping** | **new** | Keyboard and touch use ramped axes (fixed rise and fall rates), with a separate handbrake and clutch button. | **D:** an instant full lock from a key press causes most "it just spins" complaints. |

### Core tyre function (TypeScript sketch, about 15 lines)

```ts
// shape: rises to 1 at rho=1 with zero slope, then eases to slideGrip by rho≈3
function f(rho: number, slideGrip: number): number {
  if (rho <= 1) return rho * (2 - rho);
  const t = Math.min((rho - 1) / 2, 1), s = t * t * (3 - 2 * t);   // smoothstep
  return 1 + (slideGrip - 1) * s;
}
function tyreForce(vx: number, vy: number, wheelSurfV: number, Fz: number, mu: number, p: TyreParams) {
  const den = Math.max(Math.abs(vx), p.vFloor);
  const sx = ((wheelSurfV - vx) / den) / p.peakRatio;      // normalised slip ratio
  const sy = (-vy / den) / Math.tan(p.peakAngle);           // normalised slip angle (tan form, no atan)
  const rho = Math.hypot(sx, sy);
  if (rho < 1e-6) return [0, 0];
  const F = mu * Fz * f(rho, p.slideGrip) / rho;
  return [F * sx, F * sy];   // then apply the per-wheel lateral no-overshoot clamp
}
```

### Rear axle solve (implicit, no chatter)

Linearise the tyre force around the current ω, always using the **initial slope** of the curve (K ≥ 0). That way the solve is over-damped past the peak and never goes unstable:

`ω₁ = ω₀ + dt·(T_drive − R·ΣFx₀) / (I_eff + dt·R·ΣK)`

Then apply brake or handbrake as friction: if `T_b·dt/I_eff ≥ |ω₁|` set ω₁ = 0 (locked), otherwise move ω₁ toward zero by that amount.

### Stability rule of thumb (my own arithmetic, not from a source)

The stiffest link is lateral force against lateral velocity: λ ≈ C_α / (v·m_share), where C_α ≈ 2μFz/α_peak. Keep **λ·dt < 1** at v = v_floor.

Example: μFz ≈ 3,500 N, α_peak = 8°, m_share = 300 kg, dt = 1/120 s gives v_floor ≥ ~1.4 m/s. If you lower v_floor or sharpen α_peak, raise the substep rate to 240 Hz.

On cost: each substep is about 4 tyres × ~50 flops. 240 Hz in JavaScript is still trivial, and rendering will cost far more.

---

## 2. The 15 knobs

Mass, wheelbase, CG fore/aft position, wheel radius, gear ratios and the torque-curve shape are **fixed data**, not knobs.

| # | Knob | Typical | What it does to the feel |
|---|---|---|---|
| 1 | **Engine torque** | 300–450 Nm | How easily throttle alone breaks the rear loose, and how well power holds angle. |
| 2 | **Engine inertia** | 0.15–0.3 kg·m² | Clutch-kick punch, and how fast revs rise and fall. |
| 3 | **Final drive** | 3.5–4.5 | Wheel torque against speed in the gears you drift in. |
| 4 | **Grip (front μ)** | 1.0–1.2 | Overall cornering speed, and how hard it is to break loose. |
| 5 | **Rear grip ratio** | 0.85–0.95 | Oversteer balance: lower means looser and easier to start, harder to hold. |
| 6 | **Peak slip angle** | 6–10° | How gradual the break-away is. Small is sharp and twitchy; large is lazy and forgiving. |
| 7 | **Peak slip ratio** | 0.1–0.15 | How much wheelspin before traction drops. Affects launches and power-over. |
| 8 | **Slide grip** | 0.7–0.85 | Grip once sliding. Higher holds angle and catches easily; lower spins. This is the main "holdability" knob. |
| 9 | **Weight transfer (CG height)** | 0.4–0.6 m | How strongly lift-off and braking rotate the car (entry tools). |
| 10 | **Transfer lag** | 0.05–0.12 s | How quickly the car "settles" after a load change. Longer gives lazier, more readable figure-8 switches. |
| 11 | **Yaw inertia scale** | 0.8–1.2 × (m·L²/12-ish) | How fast the car rotates and snaps from side to side. |
| 12 | **Steering lock** | 45–55° | The largest angle you can still catch. |
| 13 | **Steering rate** | 3–6 rad/s | Input speed. Counter-steer runs at 2× this. |
| 14 | **Counter-steer assist** | 0–1 | 0 is raw steering; 1 means neutral input follows the slide. |
| 15 | **Spin-catch angle** | 45–90° (90+ = off) | The slide angle where throttle cut and yaw correction start. |

Possible 16th knob, **handbrake torque**: I'd fix it high (enough to lock the axle at any speed). If playtesters want "handbrake taps" to feel softer, expose it.

---

## 3. What makes drift sims glitch or become hard to tune

| Problem | Cause | Avoid it by |
|---|---|---|
| Car fidgets or creeps at rest | Slip angle and slip ratio divide by speed, so they are undefined at 0 | Floor the denominators, fade to damping below about 1 m/s, hold still when braked |
| Lateral jitter while sliding | Explicit stiff force overshoots, so the sign flips each step | λ·dt < 1 rule, per-wheel no-overshoot clamp, fixed step |
| Wheel-spin or handbrake chatter | Explicit ω integration with a stiff tyre, or a brake that reverses ω | Implicit axle solve, brake as friction that locks to exactly 0 |
| Diff or clutch chatter | Two explicitly coupled stiff joints (A's LSD) | Locked diff; clutch as a lock/slip friction clamp |
| Different feel on PC and phone | Variable step (B) | Fixed step plus accumulator and interpolation |
| "Spiral of death" on a hitch | Accumulator never catches up | Clamp the accumulator, let the game slow down |
| Seams when braking or powering mid-slide | Separate long/lat curves combined by an ellipse | One normalised combined curve |
| Load oscillation | Load ↔ acceleration algebraic loop | Lag filter, clamp loads |
| Can't tune: one knob moves three things | Pacejka B/C/E all shift the peak and falloff; 40–50 knobs that overlap | Direct-parameter curve; one knob per feel; hard-code the rest |
| Assists mask the tuning | Yaw damping and wheelspin caps add forces you then tune against | Tune with assists **off** first; assists change inputs, not forces |
| "It just spins" on keyboard | Digital input gives instant full lock or full throttle | Ramped input axes, counter-steer assist |
| Can't catch at speed | Steering lock narrowed by speed (A) | Narrow the rate, never the lock |
| Weird behaviour at >90° slide or reversing | atan or sign errors when vₓ < 0 | Use \|vₓ\| in the denominator, test spins and reversing explicitly |

---

## 4. What published games and write-ups do

**Based on sources I read:**

- **Marco Monster, *Car Physics for Games*:** uses Euler integration and the axle weight-transfer formula `Wf = (c/L)W − (h/L)Ma`. Approximates lateral force as linear below the peak, `F = Cα·α`, and caps it. Treats low speed as a kinematics problem ("a kinetics problem not a dynamics problem"). Warns that an integrator can "blow up" if the step is too large. Supports: A's weight transfer and the low-speed special case. [mirror](https://asawicki.info/Mirror/Car%20Physics%20for%20Games/Car%20Physics%20for%20Games.html)
- **Brian Beckman, *Physics of Racing*:** calls slip angle "grip angle" (Part 10). Part 7 introduces the traction circle. Parts 24–25 cover combination slip and grip, and Beckman himself calls combined slip "an area of active research" and his treatment speculative. A forum account describes his approach as scaling each slip by its peak and taking the root of the sum of squares, which is the basis of my combined-slip choice. I didn't read Part 25's text myself, so treat that detail as second-hand. [series index](https://miata.net/sport/Physics/index.html), [Part 10](https://miata.net/sport/Physics/10-GripAngle.html), [Part 24](https://miata.net/sport/Physics/Part24.html), [Part 25](https://miata.net/sport/Physics/Part25.html), [forum summary](https://gamedev.net/forums/topic/678360-traction-circle-vs-seperate-forces/?page=2)
- **Edy (Vehicle Physics Pro author):** "the curves themselves are not the most important part of a tire simulation." A simple clamped slope "will do a decent work." The real problem is the inputs: slip is unstable near zero and undefined at rest. Pacejka "doesn't necessarily mean the results will be more realistic." Combining forces "produces artifacts in the outer boundaries of the curve." For games, direct parameters are easier to tune. This supports dropping A's Magic Formula. [Facts and myths](https://www.edy.es/dev/2011/12/facts-and-myths-on-the-pacejka-curves/), [Pacejka '94 guide](https://www.edy.es/dev/docs/pacejka-94-parameters-explained-a-comprehensive-guide/). The VPP API lists Flat, Lineal, Smooth, Parametric and Pacejka friction models, with Smooth as the default: [TireFriction API](https://kspmoddinglibs.github.io/KSPDocsSite/class_vehicle_physics_1_1_tire_friction.html)
- **GDSim devlogs (Godot sim):** a "pointy and peaky" curve feels twitchy, a broad one is forgiving (my peak-angle and slide-grip knobs). Tyres at rest "fidget", and the fix is to "just ignore the tire forces under the right conditions", with a fade near stop and a 144 Hz physics rate. [lateral force](https://lupine-vidya.itch.io/gdsim/devlog/677587/workshop-iii-rays-go-round-lateral-force-mirror), [tires at rest](https://lupine-vidya.itch.io/gdsim/devlog/677607/tires-at-rest-a-deceptive-solution), [brush model](https://lupine-vidya.itch.io/gdsim/devlog/677596/workshop-vi-brushing-up-and-misc-details-mirror)
- **Unity Vehicles docs:** friction that is too stiff for the simulation rate causes loss of control or jitter. Fix it with a higher rate or more substeps. [vehicle configuration](https://docs.unity3d.com/Packages/com.unity.vehicles@0.1/manual/vehicle-configuration.html)
- **Glenn Fiedler, *Fix Your Timestep*:** fixed step, accumulator, interpolation. [gafferongames](https://gafferongames.com/post/fix_your_timestep/)
- **Absolute Drift (arcade drift):** "uses an approximated physics model". It requires counter-steering, and ships a steering assist you can turn off. This supports a mild approximate model with an input-side assist. [PlayStation Blog](https://blog.playstation.com/archive/2016/08/04/absolute-drift-zen-edition-slides-onto-ps4-from-16th-august/)
- **BeamNG:** soft-body tyres built from nodes and beams with air-pressure physics. Friction-circle effects emerge from the simulation instead of a formula. That is a different class of simulation and not a model to copy for a phone. [tyre blog part 2](https://beamng.com/game/news/blog/a-look-at-tire-development-in-beamng-part-2)
- **Low-speed and relaxation length:** relaxation length is about 0.12–0.45 m in reality. A gamedev.net thread shows a near-zero vₓ producing 90° slip and a sideways jerk. [Wikipedia](https://en.wikipedia.org/wiki/Relaxation_length), [gamedev.net](https://gamedev.net/forums/topic/715172-slip-ratio-and-angle-precision-at-low-speeds/)

**No primary source found:**

- **CarX:** only marketing language ("proprietary CarX Physics Engine"). I found no technical write-up. [example](https://playtester.io/carx-drift-racing-online-2)
- **Assetto Corsa:** no Kunos primary source found. Forum posts claim a dynamic tyre model with relaxation length. [overtake.gg thread](https://overtake.gg/threads/details-about-the-engine-of-assetto-corsa.53467/page-2)

**My own judgement (no source):**

- The normalised curve shape and its exact formula.
- The λ·dt stability rule and its numbers.
- The per-wheel no-overshoot clamp, and linearising with the initial slope.
- Skipping lateral transfer and load sensitivity.
- Steering lock around 50°, no lock narrowing, and the knob ranges.
- Putting counter-steer assist on the input side, and the spin-catch design.
- That B's free rear wheels act like an open diff. This is a standard drift-setup fact, but I didn't cite it.

---

## 5. Where I'm unsure

- **Feel of the normalised combined curve during a handbrake entry.** It may grab too hard or too softly when the axle locks at high slip angle. If so, the fix is a separate peak shape per axis, which costs one knob.
- **Skipping lateral load transfer.** It may make transitions feel too "flat". The cheapest fix if testers miss it is mild load sensitivity plus a lagged lateral transfer (2 more knobs).
- **Free-rolling fronts.** If foot-brake entries feel fake, give the fronts their own spin state (cheap, but more code).
- **Counter-steer assist at s = 1.** It may make the game feel like it "drives itself". Many arcade games probably sit around 0.5–0.8, but that is a guess; playtest it.
- **v_floor and the stability margin.** I estimated these from typical numbers, not a run. Verify them by logging the lateral force sign per wheel in a slow, tight donut.
- **Beckman's combined-slip formula.** I only saw it second-hand, and Beckman himself called that area speculative.
- **What CarX and Assetto Corsa actually do.** Not public. Don't read my model as matching them.
- **Phone cost.** I'm confident the physics is negligible, but I haven't profiled it. The real cost is rendering and garbage collection, so avoid allocating arrays per step (the sketch's `return [x, y]` should write into a reused object).

🎓 **Next step:** run `/grill-me` on the knob list. Settling which values are fixed data and which are player-facing (feel knobs, assist sliders) now makes the `/to-spec` → `/to-tickets` step much shorter.
