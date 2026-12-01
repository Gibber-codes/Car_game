# Now

_Updated 2026-11-30._

The board is **Drift-sim** on SilkBoards (key `DSM`, Silk Web Games); the work's status lives on its
cards and plans, and this page keeps the few lines.

## Where it stands

**DSM-2 built on branch `DSM-2-grip`, 2026-11-30, not merged:** real tyres (v1's Magic Formula,
fixed), weight that moves between the wheels, brakes that can lock and hold a wheel, a Handbrake that
swings the back out, grass that grips less, and a car that rests at a crawl. Each wheel's spin is
solved with its brake inside, so nothing chatters. The throttle still drives the rear wheels with a
stand-in torque until DSM-3's engine. Every number is a guess in `src/tuning.json`.

**DSM-1 and DSM-8 merged into `main`, 2026-11-30, not pushed:** the TypeScript, three.js and Vite
project, the box car on the Drift pad from the Chase cam, and the button controls (Steer buttons,
Pedals eased in by the Driver, Reset, a "turn your phone" notice). On a phone the first touch goes
full screen and locks to landscape; the launcher turns the phone sideways itself (GWS-175).

Next: DSM-3 (engine and gears) and DSM-4 (the Drift meter), which DSM-2 unblocks; DSM-5 (Chase cam
views) and DSM-6 (Recordings) can run beside them.

- Port **5211**, started from This hub (`server/workspaces.json` in gibber-hub) with `--host
  0.0.0.0`, like Medieval Melee, so the phone launcher opens it at the PC's Tailscale address. Tests:
  `npm test`, `npm run e2e` (the built game on 5212).

## Open

- Nothing.
