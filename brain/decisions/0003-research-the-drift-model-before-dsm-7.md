# Research the drift model before the Driver holds the Drift

Before DSM-7, find the best route for the car's model: one that simulates enough to drift like a car,
and no more, so it never glitches and stays easy to tune. Decided 2026-11-30, in a grilling with
Gabriel.

- **Best means four things:** stable (no shaking or glitches at 60 fps on a phone); few knobs (about
  15 or fewer, each changing one thing you feel); drifts on purpose (hold, switch sides, catch); cheap
  on a phone.
- **Two drafts, weighed the same:** this sim and a friend's Roblox drift sim, also in the works. Neither
  is the answer. From his, ideas and numbers only, rewritten here; he is told his scripts were read.
- **Sources, each given the same written question:** Claude deep research (the web), Gemini and LM
  Arena (2 or 3 battles), typed in Gabriel's Chrome with each send approved, and Claude checking the
  answers against both codebases. What goes out is a description in plain words, never code or a name.
- **Consensus:** each answer scored on the four things; agreements and splits listed; each piece of
  the model marked keep (ours), borrow (his), new or skip.
- **Then a feel test:** both sims on PC with a keyboard, through a launch, a Drift entry, a donut and a
  figure-8 switch; what is borrowed is checked again on the phone.
- **The end result is a template:** a small model of plain maths, its knobs in one file, tuned by
  feel in the web game and then carried into Roblox (Luau) line for line. A choice that would not
  port (a TypeScript-only trick, a three.js dependency) loses to one that does.
- **Where it lands:** a note in this brain and a decision, a card for each change with DSM-7 waiting
  on them, and a private page Gabriel can send his friend.

## The two drafts, 2026-11-30

| | Drift Sim | The friend's |
|---|---|---|
| Step | fixed 1/120 s | Roblox Heartbeat, 8 wheel substeps |
| Suspension | none, weight transfer with a 0.05 s lag | a raycast spring per wheel, dampers, anti-roll bars |
| Tyres | Magic Formula, long and lat apart, friction ellipse | one curve on combined slip, rear mu below front |
| Diff | locked (0002) | none, each wheel free |
| Assists | none yet | auto counter-steer, yaw damping, Handbrake cuts rear grip, rear spin cap |
| Steering | 32°, capped at speed | 60°, eased, faster back to centre |

## Considered Options

- **Tune by feel alone:** cheaper, but the knobs already number dozens and some fight each other.
- **Copy the friend's model:** his is unfinished too, and Roblox-only.
