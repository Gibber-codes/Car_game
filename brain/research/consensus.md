# The consensus

Three answers to [the question](question.md): [Claude deep research](claude.md) (main account),
[Opus on the second account](second-account.md), and [Gemini](gemini.md). LM Arena gave none: its
search battle never left "Searching", and its code mode built a game instead. Written 2026-12-01.

**In one line:** keep this sim's skeleton, fix how the tyre mixes its two slips, raise the steering
lock, and put the friend's assists on the inputs, not in the forces. That gives about 15 knobs, all
plain maths, so it carries into Roblox as a template.

## All three agree

| Piece | Call | Why |
|---|---|---|
| Fixed 120 Hz step, semi-implicit Euler | **keep A** | The same feel at any frame rate; B's variable step makes a PC tune feel different on a phone. |
| A cap on frame time | **new** | `stepSim` has none: a tab back after 5 s runs 600 substeps at once. Clamp to about 0.1 s. |
| No suspension | **keep A** (skip B's springs and bars) | On a flat pad springs only add stiffness and knobs. Body roll can be drawn from the load. |
| Lagged weight transfer | **keep A** | Lift-off, braking and clutch-kick entries need it; the lag stops load and acceleration ringing. |
| One curve on a normalised combined slip | **new** | Each slip divided by its peak, one curve on their length, the force against the slip. A's mix leaves a locked rear with about 71% of its side grip, so the handbrake barely kicks out (worked in claude.md). |
| B's handbrake grip cut | **skip** | The new combined slip does it for real. |
| Implicit wheel spin | **keep A** | Its best idea: nothing chatters. |
| Clutch with a torque capacity | **keep A** | Clutch kicks need stored revs and a grab with a limit. |
| Locked diff | **keep A** (decision 0002 stands) | What drift cars run; no chatter. B's free wheels act as an open diff. |
| More steering lock, wound at a rate, faster towards the slide | **borrow B** | 32° can't hold or catch big angles; keys and touch need a rate. |
| Counter-steer assist on the steering, as a 0–1 knob | **borrow B**, moved to the input | The key assist for keys and touch, and no hidden force. |
| Rear wheelspin cap | **skip** | Throttle is how you steer the rear. |
| About 15 knobs, the rest fixed presets | **new** | Feel numbers (peak slip, slide grip) in place of Pacejka's B, C, E. "Slide grip" is the main drift knob. |

## Where they split (for Gabriel)

1. **The curve's formula:** a short piecewise curve (second account), the Magic Formula worked out from
   three feel numbers (Claude), or B's two-value sin·atan (Gemini). All three are steered by the same
   feel knobs.
2. **The lowest speed for slip:** 1.5 m/s (second account) or 4 m/s, PhysX's default (Claude). Below
   about 1.8 m/s the side force flips sign each substep today.
3. **How much lock:** 45–50° (Claude, second account) or 55–60° (Gemini); and whether A's narrowing at
   speed stays (Claude: yes, it never takes counter-steer away; second account: no).
4. **Yaw help:** a spin catch only past a big angle, about 50° (Claude, second account), or light yaw
   damping always (Gemini). Damping always makes figure-8 switches heavy.
5. **Load sensitivity and sideways transfer:** drop both (second account), keep both fixed (Claude), or
   a knob (Gemini).
6. **Lateral force clamp:** none (Claude), or one limited to what stops the wheel's sideways speed in a
   substep (second account, Gemini).

## Gabriel's calls on the splits, 2026-12-01

1. The Magic Formula stays, worked out from three feel numbers: peak slip angle, peak slip ratio,
   slide grip.
2. The slip floor goes to 4 m/s; lowered only if standing burnouts feel soft.
3. 48° of lock, keeping the narrowing at speed (it never takes counter-steer away).
4. A spin catch past about 50° only; no yaw damping always on.
5. Load sensitivity stays, fixed, not a knob.
6. No lateral force clamp.

## For the Roblox template

Every piece above is plain maths on a 2D body, with no three.js or TypeScript-only parts, so it ports to
Luau line for line. Roblox's Heartbeat is variable, so the template's own fixed 120 Hz accumulator goes
with it; that is the one piece the friend's sim lacks most.
