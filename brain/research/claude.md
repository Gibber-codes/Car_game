# Claude deep research

The question is in [question.md](question.md). This answer is grounded in the code as it stands
(`src/sim/*.ts`, `src/tuning.json`), which is Draft A, and in the sources listed in part 4.

**How to read the marks.** **[S]** means a claim rests on a source, linked in the text or in part 4.
**[C]** means I worked it out from this repository's code and numbers; the working is shown so it can be
checked. **[J]** means my own judgement. Several sources I wanted could not be read: Edy's
vehiclephysics.com tyre pages (404 or a bad certificate), Beckman's pages on miata.net and gamedev.net
(403), and the gamedev.net LSD threads (403). Where I lean on those, I say so and I only use what search
snippets showed.

## The short version

Keep A's skeleton: fixed 120 Hz, no suspension, lagged weight transfer, the implicit wheel solve, and
the engine, clutch and gearbox. Change three things, and add a fourth:

1. **Combined slip.** Replace A's "two curves, then scale into an ellipse" with **one curve on a
   normalised combined slip, the force pointing against the slip direction** (B's idea, done
   properly). This is the biggest change to feel. A's current mix leaves a locked rear wheel with about
   70% of its cornering grip, so a handbrake hardly kicks the tail out **[C]**. That is why B needed a
   "handbrake cuts rear grip" hack.
2. **Low-speed slip.** Raise the slip denominator floor from 1 m/s to about 4 m/s, as PhysX does by
   default **[S]**. At under about 1.8 m/s the lateral tyre force is too stiff for 120 Hz and flips sign
   every substep **[C]**.
3. **Steering.** Raise the lock to about 45 to 50°, with a faster wind when counter-steering (B's idea).
   32° caps the drift angle you can hold at about 40° **[J]**.
4. **Assists.** Add two opt-in assists, each a single 0 to 1 knob: counter-steer and spin catch (both
   from B). Skip the wheelspin cap and the lateral force clamp.

That brings the tuning surface down to 15 knobs. Everything else becomes a fixed constant in code or in
an engine or car preset.

---

## 1. The recommended model, piece by piece

The scores are Stable / Few knobs / Drifts on purpose / Cheap, each rated **+** (helps), **0** (neutral)
or **−** (hurts).

| Piece | Call | Why | S | K | D | C |
|---|---|---|---|---|---|---|
| **Step and integrator** | **keep A**, plus a dt clamp | Fixed 1/120 s substeps with an accumulator and drawing between substeps make the result the same at any frame rate **[J]**. The integrator is already semi-implicit Euler: velocity first, then position from the new velocity **[C]**. Variable dt (B) makes a tune feel different at 30 and 60 fps **[J]**. One fix: `stepSim` has no cap on frame time, so a tab that comes back after 5 s runs 600 substeps in one frame. Clamp `dt` to about 0.1 s **[C]**. | + | + | 0 | + |
| **Suspension** | **keep A** (none) | On a flat pad, springs only add a 10 to 20 Hz mode that 120 Hz must resolve. The PhysX vehicle guide asks for at least 5 updates per spring cycle **[S]**. Springs also bring about 6 more knobs. Roll and pitch can be drawn from the load transfer as a visual effect. | + | + | 0 | + |
| **Weight transfer** | **keep A** | `m·a·h/L` and `m·a·h/track`, as in Monster's notes and Beckman part 1 **[S]**. It is lagged by 0.05 s. The lag also breaks a loop: load depends on acceleration, which depends on tyre force, which depends on load. Without it that loop can ring **[J]**. Keep `rollFront` (the front's share of the sideways transfer) as the balance knob in place of B's anti-roll bars **[J]**. | + | + | + | + |
| **Tyre curve** | **keep A's Magic Formula, re-parameterised** | Keep `D·sin(C·atan(Bx − E(Bx − atan Bx)))`, which is cheap and has a real peak. Do not expose B, C and E: they interact, and both the Godot sim author and the NWH docs say so **[S]**. Derive them from three feel numbers instead: peak slip angle, peak slip ratio and **slide grip**, the share of peak left when fully sliding. Fix C from slide grip, with E fixed at about 0.3 **[J]**. B's one curve is the same formula with E = 0 **[C]**. | 0 | + | + | + |
| **Load sensitivity** | **keep A, fixed** | Grip per newton falls as load rises. That is what lets weight transfer move grip around, and BeamNG's tyre blog leans on it for under- and oversteer **[S]**. Leave the exponent at 0.2 as a constant, not a knob **[J]**. | 0 | + | + | + |
| **Combined slip** | **new** (B's idea, done properly) | Normalise each slip by its peak: `sx = σ/σpk` and `sy = tanα/tanαpk`. Then `s = hypot(sx, sy)`, the force size is `F = μ·Fz·curve(s)`, and the force points along `−(sx, sy)/s`, with μ blended between μlong and μlat by that direction. A sliding tyre then pushes against its slip, as Beckman's circle of traction describes **[S]**. The working below shows A's present mix keeps 71% of the lateral force on a locked wheel at 3° **[C]**. With this change, the handbrake, clutch kick and power-over all break the rear loose with no hack **[J]**. | + | + | ++ | + |
| **Low-speed slip** | **new** | Raise `SLOW` from 1 to about 4 m/s for both slips. PhysX's `setMinLongSlipDenominator` defaults to 4 m/s, and PhysX also suggests more substeps near zero speed **[S]**. Keep the rest snap, but give it hysteresis (see part 3). A relaxation length (of the order of the wheel radius, about 0.3 m **[S]**) is the more physical fix, but it adds a state per tyre. Leave it for later **[J]**. | ++ | + | 0 | + |
| **Wheel spin** | **keep A** | The bisection solve of each wheel's spin at the end of the step is unconditionally stable, which a plain step of a 1.2 kg·m² wheel is not **[C]**. B's 8 spin substeps are a costlier way to the same end **[J]**. For cost, replace the 40 bisections with a 4 to 6 step safeguarded Newton or secant solve (see "Cheap", part 3) **[J]**. | + | 0 | + | + |
| **Clutch** | **keep A** | Kicking the clutch needs a flywheel that stores revs and a clutch that grabs with a torque limit. A has both, solved as "try locked, else slip". That is the right structure for stick-slip without chatter **[J]**. Expose only the clutch's capacity; the rest stays fixed **[J]**. | + | 0 | ++ | + |
| **Gearbox** | **keep A**, ratios fixed | Six speeds with the Driver's automatic by default and manual on request. Drifting is mostly held in 2nd and 3rd **[J]**. The ratios belong in the car preset, not in the knobs. | 0 | + | + | + |
| **Differential** | **keep A** (locked); **skip** the LSD | Grassroots drift cars commonly run a welded or locked diff **[J]**, so locked is true to the subject and needs no knob. A clutch or viscous LSD solved explicitly overshoots: one gamedev.net modeller reports a viscous coupling that "overshoots and the whole simulation becomes unstable/exploding" **[S]**. Keep "open" only as a test option. | + | + | + | + |
| **Steering lock** | **borrow B** in part: about 45 to 50° | Holding a drift angle θ needs the fronts turned about θ minus their slip angle against the car. With 32°, holds past about 40° are out of reach **[J]**. Competition drift cars use extended-lock kits **[J]**. B's 60° is more than a keyboard can steer in small steps; 45 to 50° with A's speed narrowing is the middle **[J]**. | 0 | 0 | + | + |
| **Steering at speed** | **keep A** | A's `steerAngle` limits lock to the peak slip angle past the front axle's direction of travel, but never takes lock away from counter-steer. That is a quiet, honest grip assist **[C]**. Keep it. | + | 0 | + | + |
| **Steering rate** | **borrow B** | On touch and keys the wheel is digital, so wind it at a rate, and wind it faster (about ×2) when the input steers towards the slide. Catching a spin is a race against yaw, and a slow wheel loses it **[J]**. Inertial Drift's developers treat "how you exit" and "how you transition" as separate tuning targets **[S]**. | + | 0 | ++ | + |
| **Handbrake** | **keep A**; **skip** B's grip cut | With the new combined slip, a locked rear loses its lateral grip by itself. B's grip cut was papering over A's mixing **[C]**. | + | + | + | + |
| **Counter-steer assist** | **borrow B**, as one knob | Blend the front wheels towards "pointing where the front axle travels" (zero front slip) by `assistSteer` × (1 − the player's steer against the slide). At 0 it is off, at 1 it is close to auto-catch **[J]**. It acts through the steering only, never as a force, so the physics stays honest **[J]**. | + | + | + | + |
| **Yaw damping / spin catch** | **borrow B**, as one knob, gated | Apply a yaw torque against the yaw rate **only** past a drift angle of about 50°, or when the yaw rate is more than the speed can explain. Damping at every angle kills switching sides **[J]**. A Unity forum reply suggests scaling the assist by yaw rate **[S, weak]**. | + | + | + | + |
| **Rear wheelspin cap** | **skip** | Throttle-steer is the drift; capping wheelspin removes the main control **[J]**. If needed for touch, use a throttle-ramp assist instead. | 0 | + | − if kept | + |
| **Lateral force clamp** (B) | **skip** | It hides the low-speed stiffness problem rather than removing it, and adds a kink in the force **[J]**. Fix the cause (the low-speed row above). | + | + | 0 | + |
| **Engine** | **keep A** as presets | Torque curve, friction and pumping per engine, as presets. Expose one knob, **power** (a torque scale) **[J]**. | 0 | + | + | + |

### Working for the combined-slip claim [C]

The settings are A's tyre at present: `bLong 12, cLong 1.65, eLong 0.5; bLat 12, cLat 1.45, eLat 0.3`. Take a
locked rear wheel (σ = −1) at a slip angle α of 3° (0.052 rad):

- Longitudinal: Bx = −12, so the term is −12 − 0.5(−12 − atan(−12)) = −6.74. That gives
  sin(1.65·atan(−6.74)) = −0.71, so fx = 0.71·D.
- Lateral: Bx = 0.63, so the term is 0.61. That gives sin(1.45·atan 0.61) = 0.71, so fy = 0.71·D.
- `used = hypot(0.71, 0.71) = 1.004`, so the ellipse scales the forces by almost nothing.

The locked wheel keeps about 71% of its peak cornering force. A real sliding tyre's force opposes the
contact patch's sliding velocity. At 3°, the lateral share of that is sin 3°, about 5%, of μFz. The
handbrake under-delivers by more than ten times, and clutch-kick wheelspin keeps too much side grip for
the same reason.

### Working for the low-speed claim [C]

A front tyre carries about 1200·9.81·0.52/2 ≈ 3,060 N. Its cornering stiffness is B·C·D ≈ 12 · 1.45 ·
1.2 · 3,060 · 1.055 ≈ 67,000 N/rad. Below `SLOW` = 1 m/s, α ≈ (sideways speed)/1, so the four tyres act
as a sideways damper of about 2.7×10⁵ N·s/m on 1,200 kg: λ ≈ 220 /s. At h = 1/120, λh ≈ 1.8. Explicit
Euler then multiplies the sideways speed by (1 − 1.8) = −0.8 each substep. It stays stable, but the
force flips sign every 8 ms, and that is felt as chatter or a shiver while crawling and parking. The
same estimate for yaw gives λh ≈ 1.4. Overshoot stops once λh/v < 1, about 1.8 m/s. With the floor at
4 m/s, λh ≈ 0.45 at a crawl, which does not overshoot.

---

## 2. The knobs (15)

Everything not listed here becomes a constant in code or a preset: wheel radius and inertia, ratios,
drag, rolling resistance, the B/C/E internals, load sensitivity, the load lag and the Driver's shift
timings.

| # | Knob | Suggested start | What you feel |
|---|---|---|---|
| 1 | `grip` (μ peak, both axes) | 1.1 | How hard the car corners and brakes; how much speed it can carry into a drift. |
| 2 | `slideGrip` (share of the peak left when fully sliding) | 0.75 | Low: snappy, easy to break loose, hard to hold. High: forgiving and floaty. **This is the main drift knob.** |
| 3 | `peakSlipAngleDeg` | 8 | Low: sharp, twitchy turn-in and an early break. High: lazy, progressive, more warning. |
| 4 | `peakSlipRatio` | 0.12 | How little wheelspin it takes for power to start stealing side grip, that is how easily throttle breaks the rear. |
| 5 | `rearGrip` (rear μ ÷ front μ) | 0.95 | Below 1, the tail steps out sooner (B's idea, as one number). Above 1, it pushes on. |
| 6 | `frontWeight` | 0.52 | Where the CG sits: more on the front gives more turn-in bite and a lighter rear. |
| 7 | `cgHeight` | 0.5 | How much load moves with throttle and steering: lift-off and feint entries get stronger. |
| 8 | `rollFront` | 0.6 | The share of sideways transfer the front takes. Higher understeers at the limit; lower is looser. |
| 9 | `yawInertia` (as a × on m·a·b) | 1.0 | How lazily the car rotates: low flicks and switches fast, high is calm and hard to catch. |
| 10 | `power` (× on the engine preset) | 1.0 | How easily throttle alone holds or adds angle. |
| 11 | `clutchNm` | 450 | Clutch-kick punch: how hard the stored revs hit the rear when the clutch grabs. |
| 12 | `handbrakeNm` | 1500 | How fast the handbrake locks the rears, and so how abrupt a handbrake entry is. |
| 13 | `steerLockDeg` | 48 | The most counter-steer, so the deepest drift angle you can hold and catch. |
| 14 | `steerRate` (locks/s, with counter-steer ×2 built in) | 2.5 | How fast the digital wheel winds: a slow wheel is smooth but misses catches. |
| 15 | `assist` (0 to 1: counter-steer, with spin catch at half strength) | 0.5 on touch, 0 on keys | One slider from "sim" to "arcade". It can be split into `assistSteer` and `assistSpin` if playtests ask for that. |

All the starting values are judgement, to be tuned on a phone **[J]**.

---

## 3. What makes drift sims glitch or hard to tune, and how to avoid each

1. **The low-speed slip singularity.** Slip angle and slip ratio divide by forward speed, so near rest
   they blow up or flip sign every step, and the car shivers or creeps. Sources: the SAE 950311 abstract
   ("numerically unstable near zero speed"), PhysX ("longitudinal slip values oscillating between positive
   and negative") **[S]**. *Avoid:* a denominator floor of about 4 m/s (the PhysX default) **[S]**; or
   relaxation-length slip (a first-order lag, length about the wheel radius **[S]**); and a rest state
   with hysteresis: in below 0.3 m/s with no throttle, out only on throttle or above 0.5 m/s **[J]**.
2. **Stiff forces on an explicit step.** Any force that rises steeply with a velocity (tyre slip, a
   diff, a spring) oversteps if stiffness × h ÷ mass > 1. *Avoid:* check λh < 1 for each stiff term, as
   in the working in part 1 **[C]**; solve the stiffest one implicitly (A does this for wheel spin); and
   never clamp the output, which hides the problem **[J]**.
3. **Stick-slip in clutches and diffs.** A torque proportional to a speed difference overshoots when the
   gap is small, and so it chatters. *Avoid:* treat "locked" as one rigid body (A's clutch and locked
   diff do), with a torque capacity, and switch states only when the needed torque passes the
   capacity **[J]**. An explicit viscous LSD exploded for a gamedev.net modeller **[S]**. A's own note
   that its LSD chattered at 120 Hz is the same effect **[C]**.
4. **Combined slip that mixes curves rather than slips.** Forces then point the wrong way when sliding,
   so handbrake and wheelspin fail to break the rear loose, and people add grip-cut hacks (B). *Avoid:*
   one curve on a normalised slip vector, as in part 1 **[C]**.
5. **Frame-rate-dependent physics.** A variable dt (B) means a tune made at 120 fps on a PC feels
   different at a 45 fps dip on a phone. *Avoid:* fixed substeps, drawing between them, and a dt clamp
   **[J]**.
6. **Knobs that interact.** Pacejka's B, C, E and D all move the peak and its width together. The Godot
   sim author calls the formula "unwieldy … with little guidance on good parameters" **[S]**. *Avoid:*
   expose physical feel numbers (peak slip, slide grip) and derive the coefficients from them **[J]**.
7. **Assists hidden inside the physics.** A clamp here, a grip cut there, and soon no one knows why the
   car does what it does. *Avoid:* keep the assists in one layer that acts on the inputs (steering) or as
   one visible yaw torque, each with a strength knob and a debug readout **[J]**.
8. **Algebraic loops.** Load depends on acceleration, which depends on load. Without a lag, this rings
   from step to step. *Avoid:* A's lag of 0.05 s **[C]**.
9. **Digital input on a continuous car.** Keys and touch give full lock in one frame, which flicks the
   car into a spin. *Avoid:* wind at a rate, faster towards counter-steer, and let go faster than you
   wind on **[J]**. A's Driver already does part of this.
10. **Cheap, but not free.** A's `settleSpin` runs bisection with 40 iterations, about 3 to 4 wheel or
    axle solves per substep with the clutch's try-twice, at 120 Hz. That is about 50k to 60k
    `tyreForce` calls a second, each with `pow`, `atan`, `sin` and `hypot` **[C]**. It is likely still a
    few ms per second on a mid-range phone, but it is the hot spot **[J]**. *Avoid:* a safeguarded
    Newton solve (the tyre's slope is known analytically), 4 to 6 iterations, falling back to bisection
    only if it leaves the bracket; and compute `pow(load/ref, −k)` once per wheel per substep **[J]**.

---

## 4. What published games and write-ups do

- **Marco Monster, *Car Physics for Games*** ([mirror](https://asawicki.info/Mirror/Car%20Physics%20for%20Games/Car%20Physics%20for%20Games.html)) **[S]**:
  linear lateral force `F = Cα·α` up to a cap, load-proportional grip, and weight transfer `h/L·M·a`. At
  low speed he switches to pure kinematics (`R = L/sin δ`, "you don't really need to consider forces"),
  a low-speed blend in its plainest form. He warns that explicit integration can "blow up" with too
  large a step. There is no handbrake model.
- **Brian Beckman, *The Physics of Racing*** ([series index](https://miata.net/sport/Physics/index.html); the pages returned 403, so this comes from search snippets) **[S, partial]**:
  weight transfer scales with CG height over wheelbase (part 1). The circle of traction (part 7) caps the
  combined force and stays about the same whatever the load. Part 10's "grip angle" peaks where the tyre
  is "just about to give way to total slipping". Part 24 says the tyre cannot give full longitudinal and
  full lateral grip at once. These underlie the combined-slip call.
- **Edy, Vehicle Physics Pro** **[S, indirect]**: I could not load vehiclephysics.com; its tyre pages
  returned 404 or a certificate error. Second-hand: Edy's docs explain the 1994 Pacejka parameters
  ([gdsim devlog](https://lupine-vidya.itch.io/gdsim/devlog/677587/workshop-iii-rays-go-round-lateral-force-mirror)),
  and the VPP "misc topics" page (as fetched) says 2 to 8 solver substeps are usually stable, more than
  20 is not recommended, and a too-large tyre impulse "overshoots and causes shaking". I have not
  verified Edy's tyre curve's adherent/peak/limit points; treat that idea as mine.
- **BeamNG** ([tyre development, part 2](https://beamng.com/game/news/blog/a-look-at-tire-development-in-beamng-part-2)) **[S]**:
  a soft-body tyre whose friction circle comes out of the simulation rather than a mixing formula.
  Cornering stiffness falls with load. A model without a clear peak gave "vague handling and excessive
  yaw", and giving it a peak improved stability. That supports keeping a curve with a real peak and a
  falloff. It is far too costly for a phone.
- **NVIDIA PhysX vehicles (3.3)** ([guide](https://archive.docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/3.3.4/Manual/Vehicles.html)) **[S]**:
  the slip denominator has a floor (`setMinLongSlipDenominator`, default 4 m/s). There are more substeps
  below a threshold speed (default 5 m/s). The spring needs at least 5 updates per cycle. Its LSD is not
  available on the N-wheel drive. This is where the 4 m/s floor comes from.
- **Assetto Corsa Competizione** **[S, snippet]**: a 400 Hz physics rate since v1.8 (per
  [OverTake](https://overtake.gg/news/assetto-corsa-competizione-v1-8-update.308/page/assetto-corsa-competizione-v1-8-update-%E2%80%93-physics.46),
  which returned 403; this comes from the search summary). A full sim needs a fast step for stiff tyres.
  This model gets away with 120 Hz by having no suspension and an implicit wheel solve **[J]**.
- **Godot sim "gdsim" workshop** ([lateral force](https://lupine-vidya.itch.io/gdsim/devlog/677587/workshop-iii-rays-go-round-lateral-force-mirror), [brush model](https://lupine-vidya.itch.io/gdsim/devlog/677596/workshop-vi-brushing-up-and-misc-details-mirror)) **[S]**:
  a raycast vehicle that started on a simplified Pacejka with slider knobs, then moved to a one-bristle
  brush model because it has "fewer parameters" (μ, patch length, stiffness). A brush model is a fair
  alternative for the curve; it is not taken here to keep A's working code **[J]**.
- **Inertial Drift** ([GamingBolt interview](https://gamingbolt.com/inertial-drift-interview-twin-stick-drifts)) **[S]**:
  an arcade drift game that shipped. It splits handling into initiation, exit, side-to-side transition
  and gaining angle, tuned per car. It avoids assists and "railroading", and gives a second stick direct
  control of the angle. That supports making drifts on purpose a set of separate, testable moves.
- **Need for Speed Heat** (EA's "Under the hood: the handling model" post; the page now returns 404,
  per the search summary) **[S, snippet]**: drift is started by stabbing the throttle while steering
  hard. In an arcade game, power-over should be enough to start a slide.
- **Low-speed tyre research** ([SAE 950311](https://saemobilus.sae.org/papers/tire-modeling-low-speed-high-speed-calculations-950311), [SAE 980243](https://www.sae.org/publications/technical-papers/content/980243/), [relaxation length](https://en.wikipedia.org/wiki/Relaxation_length)) **[S]**:
  slip formulas are "numerically unstable near zero speed". The fixes are slip damping or a lumped
  friction model that "needs no reference speed". The relaxation length is about the wheel radius
  (0.12 to 0.45 m measured).
- **LSD in games** ([gamedev.net thread](https://gamedev.net/forums/topic/695333-limited-slip-differential-and-friends), 403, from search snippets) **[S, snippet]**:
  an explicit viscous coupling with a large coefficient "overshoots and the whole simulation becomes
  unstable/exploding". Capping the locking torque at the clutch's maximum is the usual guard.
- **CarX** **[no source]**: its store pages claim weight transfer, tyre-pressure effects and real
  telemetry. I found no published description of its tyre model, so nothing here rests on CarX.
- **Toyful Games, *Very Very Valet*** (the Unity talk on custom raycast car physics; I read only
  summaries) **[S, indirect]**: a party game with spring raycasts and hand-made grip curves. It shows
  that a raycast suspension is a choice made for bumpy, physical scenes, not needed on a flat pad
  **[J]**.

Of the shipping drift games (CarX, Absolute Drift, Forza), I found no first-hand technical write-up of
the drift model. Most of this answer's drift-specific calls are therefore my own judgement, tested
against the code's own numbers.

---

## 5. Where I am unsure

- **The 4 m/s slip floor and burnouts.** It may soften standing burnouts and donuts: below 4 m/s, a
  spinning rear reads less slip than it is, so throttle breaks traction a little later. If it does, use
  the floor only for the lateral slip and keep the longitudinal one at about 1 to 2 m/s with the
  implicit wheel solve, or move to relaxation length. This needs a playtest.
- **The combined slip's peak and slide shape.** Whether one shape for both directions (normalised slip)
  feels right, or whether longitudinal wants a sharper peak than lateral (A's two C values), is not
  settled. Start with one; split it only if clutch kicks feel too soft or too sharp.
- **Steering lock.** 45 to 50° is reasoned, not measured. It may need to be lower on keys and higher on
  touch with the counter-steer assist.
- **The locked diff at low speed.** It scrubs and hops in tight turns. On an empty pad that probably
  does not matter, but it might feel odd at walking pace.
- **Phone cost.** I have not profiled. The estimate of 50k to 60k tyre calls a second is from reading the
  code, and the "few ms" is a guess. Measure before swapping bisection for Newton.
- **Edy and CarX.** I could not read their own pages, so I could not check my re-parameterisation
  against Edy's adherent/peak/limit curve, or say what CarX does.
- **Assists.** Whether one combined `assist` knob is enough, or players want counter-steer without spin
  catch, is a playtest question.
