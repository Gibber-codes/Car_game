# Now

_Updated 2026-12-01._

The board is **Drift-sim** on SilkBoards (key `DSM`, Silk Web Games); the work's status lives on its
cards and plans, and this page keeps the few lines.

## Where it stands

**The drift model template, plan DSM-P2 (decision 0003), 2026-12-01:** three researchers agreed
([consensus](research/consensus.md)): keep this skeleton, one combined slip, a 4 m/s slip floor, 48°
of lock, counter-steer and spin-catch assists on the inputs, about 15 knobs, written so a Roblox sim
can copy it. Cards DSM-12 (Gabriel's feel test first) to DSM-18; DSM-7 waits on them.

**Normal driving tuned on `main` (16fa977):** steering that narrows with speed, tyres with a real peak
(about 10° of slip angle, 0.15 slip ratio), more load sensitivity, 0.65 of the sideways weight on the
front so the car understeers at the limit, brakes at about 0.85 g, engine braking, throttle blips.

**DSM-4 merged into `main`, 2026-11-30, not pushed:** the Drift meter. A Drift starts past
12° and 6 m/s, carries on past 7° and 4 m/s or for a 0.6 s grace (so a swing from left to right is
one Drift), and ends after it, at once on a spin past 120°, or when the car is too slow. A Drift only
starts going forwards, once the car has driven straight since its last spin or reverse. The Drift
score grows with angle times speed, grace included, and goes back to 0 at the end. All guesses, in
the Tuning. It shows below the top row only during a Drift.

**DSM-3 merged into `main`, 2026-11-30, not pushed:** the 2.0 turbo four through a clutch
and six-speed box to a locked diff (decision 0002). The Driver's clutch
bites with the revs (a launch slips, the engine never stalls), dips for shifts and the Handbrake and
comes back in gently; it shifts by the road's speed, never by wheelspin, and holds the gear in a
Burnout, under the Handbrake and for half a second after a shift. Brake and Throttle at a standstill
is a Line lock Burnout (revs to about 4,000, then bites); Brake held at a standstill reverses. Settings
has Manual gears, with ▲ ▼ (or E and Q); there the Player chooses reverse, and a downshift that would
over-rev is refused. The Gauges show speed, revs and gear.

**DSM-2 merged into `main`, 2026-11-30, not pushed:** real tyres (v1's Magic Formula,
fixed), weight that moves between the wheels, brakes that can lock and hold a wheel, a Handbrake that
swings the back out, grass that grips less, and a car that rests at a crawl. Each wheel's spin is
solved with its brake inside, so nothing chatters. Every number is a guess in `src/tuning.json`.

**DSM-1 and DSM-8 merged into `main`, 2026-11-30, not pushed:** the TypeScript, three.js and Vite
project, the box car on the Drift pad from the Chase cam, and the button controls (Steer buttons,
Pedals eased in by the Driver, Reset, a "turn your phone" notice). On a phone the first touch goes
full screen and locks to landscape; the launcher turns the phone sideways itself (GWS-175).

Next: DSM-12, Gabriel's feel test, then plan DSM-P2; DSM-7 after it; DSM-5 (Chase cam views) and
DSM-6 (Recordings) can run beside them.

- Port **5211**, started from This hub (`server/workspaces.json` in gibber-hub) with `--host
  0.0.0.0`, like Medieval Melee, so the phone launcher opens it at the PC's Tailscale address. Tests:
  `npm test`, `npm run e2e` (the built game on 5212).

## Open

- **The screen layout and controls, settled 2026-12-01 ([decision 0007](decisions/0007-screen-layout-and-controls.md)),
  not yet on the board.** Gabriel wants the screen layout hooked up to the design system first, so he
  can see and edit what is on the phone; then these cards, one branch each, under one plan: (1) layout
  A: the Gauges as one cluster bottom middle, the Drift meter top middle, Reset and the cog as icons;
  (2) the Clutch kick slide; (3) the Gear flick in place of ▲ ▼; (4) Mirror; (5) mph or km/h (mph by
  default) and Button size in Settings; (6) the Chase cam views, picked in Settings (DSM-5 may already
  be this card); (7) the Steering choice (slider and tilt), last. The references and both mockups are in
  [research/layout-design.html](research/layout-design.html).
- An idea, no card: a clutch the Player works, for old cars, once cars with Quirks arrive.
