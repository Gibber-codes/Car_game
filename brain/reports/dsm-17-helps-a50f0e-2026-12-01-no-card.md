# 2026-12-01 · no-card · DSM-17: the Driver's three helps and full-rate counter-steer

08:56–09:09 UTC, 13 active minutes, branch `claude/dsm-17-helps-a50f0e`, commits 0b08a16..HEAD (one: `793bd38`)

## What changed
- The Driver has three helps. Each one is a 0–1 knob under `driver.helps` in `src/tuning.json`:
  - **Self-aligning steer (0.6):** when the Player lets go in a slide, the front wheels line up
    with the way the front axle is travelling. It acts only once the back slides past 3°
    (`steerSlipDeg`) and above `steerFullLockSpeed`. It is written as `selfAlign()` in
    `src/sim/driver.ts`, so DSM-7's Drift hold can build on it.
  - **Spin guard (0.3):** past 45° of body slip (`spinGuardDeg`, a fourth key), it eases the
    throttle and pulls the steering toward the slide. It works on the Player's inputs only.
  - **Wheelspin limit (1, which is off):** cuts the throttle as the rear wheels spin faster than
    the road. In a probe launch, 0.2 held wheelspin near 0.23 (0.68 with it off) and the car
    pulled harder.
- DSM-16's cap is lifted. The Driver's steering return went from 4 to 10 locks/s, and it now turns
  at that rate toward a slide too. Counter-steer from full lock to 35° takes about 0.17 s, down
  from 0.41 s, so the Player's counter-steer now reaches the full 2× rate.
- `src/sim/index.ts` passes the car state the helps need to the Driver.
- `test/sim.test.ts` has a "Driver's helps" block. One new test shows the weave stays straight
  because of self-align: with the helps off, the back steps out to about 17°.
- The Drift meter's "spin past the limit" test now runs with the helps off, because with them on
  its script no longer spins.
- The `CLAUDE.md` line for `driver.ts` now lists the helps.
- Checks: 96 Vitest tests, the typecheck and 15 Playwright e2e tests all pass. Nothing is pushed.
  The worktree is clean.

## Decisions and why
- **The self-align knob sets strength (how fast the wheels line up), not how far.** Lining the
  wheels up only 0.6 of the way left the fronts sliding and pushing the nose out, and the
  Handbrake flick then spun. With the knob as strength, the flick is caught at 0.3, 0.6 and 1.
  Claude made this choice and flagged it for Gabriel to revisit. It is not in `brain/decisions/`.
- **Self-align's edge is the slide test the wheels already use (`steerSlipDeg`), not peak slip.**
  At 09:03 Claude tried peak slip first, and the weave test failed. The shared edge is what keeps
  the weave steady.
- **The weave test was left unchanged and not weakened,** as the brief asked. Its meaning moved: it
  now proves that self-align keeps the car straight under the faster return.
- The brief set the default values (0.6, 0.3, 1) and "no always-on yaw damping".

## What's left
- Gabriel's three checks on the phone, on the card's review column. Not tried yet.
- The self-align choice above (strength, not how far) is waiting for Gabriel.
- Not in the brain: no line in `brain/log.md` or `now.md`, and no decision file for the self-align
  choice. The session left `brain/` alone on purpose. The project's "Before you finish" asks for
  these.
- The brief named a `tools/check.py`. There isn't one in this repo, so it was not run.
- Claude left notes for other jobs in `dsm-17-helps.md` in a shared notes folder outside the repo.
  What they say is unknown here.
- Pushing and merging are Gabriel's call.

## Cards touched
- **DSM-17**: read with `get_card` at the start, then moved to review with 3 checks. The first
  `update_card` was refused because a Task card has no branch field. The second one went through.
  (The card file for this report says the session passed nothing about a card. The digest shows
  DSM-17.)

## How the session went
- Fast and well briefed. The prompt carried the background, the defaults and the DSM-16 leftover,
  so there were no questions to Gabriel. It took 13 minutes from start to commit.
- Test-first held: the counter-steer test went red for the right reason at 08:59 (0.41 s against
  0.17 s) before any code changed.
- Three failed commands, all from shell editing:
  - 08:59: a big Python heredoc broke on quoting. Nothing was applied.
  - 09:01: a `sed` edit corrupted the probe file.
  - 09:07: `ls tools` failed because the folder doesn't exist.
  Each one cost a minute at most. Claude moved to Edit and Write for later changes.
- Most of the time, from 09:01 to 09:06, went on tuning through throwaway probe tests
  (`test/_probe.test.ts`, deleted at 09:06). These runs found the strength-versus-fraction
  question and why the meter's flick test stopped spinning.
- Two test changes were reasonable but were made without asking: the meter test now runs with the
  helps off, and one self-align assertion moved from the last frame to the first.
- Gabriel took no part during the session. It ran as a side job from another session.

## Try next time
- Name the checks that exist. The brief asked for `tools/check.py`, which this repo doesn't have.
  Write the brief from the repo's own `CLAUDE.md` (`npm test`, `npm run e2e`, `npm run typecheck`).
- Give the agent the card's type, or let it read the board's fields before it writes. The refused
  `update_card` came from setting a branch on a Task card.
- When a side job makes a tuning choice (self-align as strength), have it write the decision file
  in `brain/decisions/` even when `brain/` is otherwise off-limits. Otherwise the reason lives
  only in a chat message.
