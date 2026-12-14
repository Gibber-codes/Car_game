# 2026-12-01 · no-card · DSM-15, the low-speed clamp on tyre side force

2026-12-01 08:49–08:55 UTC, 6 active minutes, branch `claude/dsm-15-low-speed-clamp-9e42de`, commits bbc9973..HEAD

## What changed

- Below 3 m/s, each wheel's side force is now capped at half of what would stop its sideways
  slide in one substep. Fully on below 1.5 m/s, fading out by 3 m/s, so a drift never feels it.
  The code is in `src/sim/car.ts` (commit 44eba15).
- Two new Tuning numbers in `src/tuning.json`: `car.tyre.clampSpeed` (3) and `clampShare` (0.5).
  `clampSpeed` 0 turns the clamp off. Their types are in `src/sim/index.ts`.
- New tests in `test/sim.test.ts`: rolling sideways at 1 m/s with a touch of throttle, no wheel's
  side force flips sign (checked with today's tyre and sharper ones peaking at 4° and 2°); a drift
  at 20 m/s ends exactly the same with the clamp on or off.
- Main merged in (0b08a16). The range bbc9973..HEAD also holds DSM-16's steering commits
  (92253f2, a8384fb) brought in by that merge; they are not this session's work.
- On the merged code: 88 tests, the typecheck and all 15 e2e tests pass. Worktree clean.

## Decisions and why

- **The slip floor stays at 3 m/s.** The card said the clamp replaces a 4 m/s floor, but DSM-14
  had already lowered it to 3. Claude kept it so nothing else moved (the job said make the
  smallest sensible choice and ask nothing).
- **The red test uses sharper tyres too.** With today's tyre the car didn't shiver at 1 m/s even
  before the clamp, because DSM-14's slip floor already softens it. Only the 4° and 2° tyres
  chattered (up to 424 flips a second). So for now the clamp guards later tuning rather than
  fixing something on screen.
- **Merge clash kept both sides.** Main's `turnWheels` (DSM-16) and the new clamp function landed
  in the same spot in `car.ts`; both were new functions, so both stay.

## What's left

- Gabriel to try the card's two checks: creep sideways at a crawl and see it settle with no
  shiver; handbrake drifts at speed feel the same as before.
- `brain/now.md` and `brain/log.md` were left for the control chat; not updated here.
- Nothing pushed (pushing is Gabriel's call).

## Cards touched

- **DSM-15**: read with `get_card`, then moved to review with two checks. The first
  `update_card` failed (a Task card has no branch field); the second, without it, went through.

## How the session went

- Quick and direct: from the card read to a red test in about a minute. At 08:50 Claude probed
  the sim with a throwaway test before writing the real one, and that is what showed today's tyre
  doesn't actually chatter. Worth knowing; it changes how much this card matters right now.
- Most of the time went on waiting. At 08:51 e2e failed because port 5212 was held, likely by a
  sibling job's e2e. Claude polled for the port in the background, then at 08:52–08:53 merged
  main, hit the `car.ts` conflict, and had to run e2e a second time on the merged code.
- Small slips: a strict-index typecheck error in the new test (08:51), a stray formatting edit
  to `onTarmac` that had to be checked (08:52), a Monitor call with a bad schema (08:52) and the
  `update_card` branch error (08:54). None cost more than a few seconds.
- At 08:55 a follow-up described the worktree mid-merge; it was already resolved, so Claude
  only had to confirm. That reply could have been skipped.

## Try next time

- **Give each job its own e2e port**, or set Playwright's `reuseExistingServer`, when several
  worktrees run at once. Port 5212 being shared is what made this session wait twice.
- **Note in the job brief what main already changed.** The card still said 4 m/s after DSM-14
  set 3; a line in the brief ("the slip floor is now 3 m/s") would have saved the guesswork.
- **Ask whether the card still needs doing when a probe shows no visible bug.** Here the clamp
  only matters for a sharper tyre; worth deciding whether DSM-15 waits on that tuning.
