# Now

_Updated 2026-11-30._

The board is **Drift-sim** on SilkBoards (key `DSM`, Silk Web Games); the work's status lives on its
cards and plans, and this page keeps the few lines.

## Where it stands

**DSM-8 built on branch `DSM-8-buttons`, 2026-11-30:** buttons instead of the drag area. Steer
buttons ◀ ▶ (the Driver winds the wheel in and springs it back), Throttle, Brake and Handbrake
(eased in by the Driver), Reset, and a "turn your phone" notice when upright. The Handbrake does
nothing to the car until DSM-2.

**DSM-1 merged into `main`, 2026-11-30, not pushed:** the TypeScript, three.js and Vite project; a
box car you drive round the Drift pad from the Chase cam. On a phone the
first touch goes full screen and locks to landscape; the launcher turns the phone sideways itself
(GWS-175). The simulation is a simple kinematic car for now (it turns far too sharply at speed);
DSM-2 brings real tyres. Next: DSM-2 (grip and brakes); DSM-5 (Chase cam views) and DSM-6
(Recordings) can run beside it.

- Port **5211**, started from This hub (`server/workspaces.json` in gibber-hub) with `--host
  0.0.0.0`, like Medieval Melee, so the phone launcher opens it at the PC's Tailscale address. Tests:
  `npm test`, `npm run e2e` (the built game on 5212).

## Open

- Nothing.
