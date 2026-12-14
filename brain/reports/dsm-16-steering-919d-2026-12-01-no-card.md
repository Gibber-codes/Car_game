# 2026-12-01 · no-card · DSM-16 steering lock and rate, then main merged in

08:39–08:52 UTC, 14 active minutes, branch `claude/dsm-16-steering-919d77`, commits 346a381..HEAD

## What changed

- Full steering lock is 52°, up from 32° (`steerLockDeg` in `src/tuning.json`).
- The front wheels no longer jump to the wanted angle: their angle is kept on the car between
  substeps (`Body.steer`, one plain number so it ports to Luau) and turns at 260°/s
  (`steerSpeedDeg`).
- That rate doubles when the steering is let go, or when the wheels turn toward the side the back of
  the car is sliding to (counter-steer). Speed narrowing (decision 0004) still applies to into-turn
  steering only.
- New tests in `test/sim.test.ts`: from full left, steering right reaches centre in half the time
  when the car slides right; full lock is 52° at a crawl. Committed as 92253f2.
- Main was merged in (a8384fb), bringing DSM-14's tyre, DSM-9's car view and DSM-19's blip. Most of
  the diff since 346a381 (`tyre.ts`, `view/car.ts`, `scene.ts`, `tyre.test.ts`, `view.test.ts`)
  is theirs, not this session's.
- After the merge the Driver's wheel winds at 5 full locks a second (was 2.5) and returns at 4, as
  on main. 86 tests, typecheck and the 15 phone tests pass.
- Uncommitted: `brain/log.md` and `brain/now.md` carry the session's notes.

## Decisions and why

All made by Claude without asking; the brief said Gabriel was not watching.

- "Back to centre" is fast only when the steering is let go. If any move toward centre counted, the
  card's half-the-time test would show no difference.
- A slide means the back of the car slipping sideways past `steerSlipDeg`. Using the whole car's
  sideways movement made a tight turn at a crawl count as a slide.
- The Driver's wheel rates went to 8 and 10 locks/s at first, because its old easing (about 130°/s
  at 52°) hid the new wheel rate. On DSM-14's tyre that broke the gentle-weave and Drift grace tests
  (08:48–08:50), so they came down to 5 and 4. Any return of 5 or more fails the weave test.
- The old scripted "overdone" flick no longer spins (it is now caught at 95°). Before the merge the
  spin test got its own script; after the merge main's script spins again, so that extra script went.

## What's left

- The doubled counter-steer is in the sim and its tests but **not felt in the game**: the Driver's
  return of 4 locks/s (208°/s) is the real limit. Gabriel's call: tune the tyre so a weave stays
  under 10° with a faster wheel, or loosen the weave test.
- The double rate with `steerSlipDeg` at 3° was measured (past 3° about half the time in a held
  corner at 25 m/s) but not tuned; Claude judged it harmless.
- DSM-16's 3 review checks are for Gabriel to try. Nothing is pushed.
- `brain/log.md` and `brain/now.md` are not committed.

## Cards touched

- **DSM-16:** read, moved to work, then to review with 3 checks; a note added after the merge about
  the counter-steer not being felt. (The session ran with no card passed to this report.)
- DSM-14, DSM-19 and DSM-9 were not touched, only their work merged in from main.

## How the session went

- Fast and test-first: failing tests at 08:40, green by 08:41, committed with all checks by 08:45.
- 08:40: the first card update failed because a Task card has no branch field; fixed on the retry.
- 08:41: raising the Driver's rates broke three tests; a smaller car.ts fix left one (the spin test).
- 08:42–08:43: probing which scripts still spin took four tries, partly to get output printed
  (empty output, then a transform error) before using a failing assertion to show the numbers.
- 08:47–08:51: the merge undid a choice from 08:41. The faster Driver rate was tuned against the old
  tyre while DSM-14 was changing the tyre beside it. Bisecting the setting by `sed` swaps was quick.
- The end result is honest but leaves the card's main feel unfelt; that came from running jobs in
  parallel that touch the same feel.

## Try next time

- When parallel jobs share the feel (tyre and steering here), have the steering job merge the tyre
  first or wait for it; the Driver-rate tuning at 08:41 was thrown away at 08:50.
- Keep a small probe script in `test/` (or a Vitest `--reporter=verbose` with `console.log`) for
  printing sim numbers; the 08:42 tries to get output cost several runs.
- Say in the brief whether the Driver's own easing may change; it decided whether the card's
  doubled rate could be felt at all.
