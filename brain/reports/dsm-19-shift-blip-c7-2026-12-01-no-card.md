# 2026-12-01 · no-card · The shift blip's 500 rpm into the Tuning (DSM-19)

08:38–08:41 UTC, 2 active minutes, branch `claude/dsm-19-shift-blip-c74a63`, commits 346a381..HEAD (one: `abc5f99`)

## What changed

- The Driver's throttle blip on a downshift no longer uses a hard-coded 500 rpm. It reads
  `driver.blipRpm` from `src/tuning.json`, still set to 500, so the car should feel the same.
- `src/sim/index.ts` gains the key's type and a one-line comment; `src/sim/driver.ts` reads it.
- A new test under "Manual gears" in `test/sim.test.ts`: a tap down from third to second at
  25.5 m/s blips gently (under half throttle) with `blipRpm` at 20000 and fully at 100.
- The test file's `script` helper now takes an optional Tuning, so a test can run with changed numbers.
- 4 files, 22 lines in, 4 out. Nothing left uncommitted.

## Decisions and why

- The other 500 in `driver.ts` (the Burnout clutch's bite width around `burnoutRpm`) was left
  where it is: Claude judged it a different setting, as the job's brief allowed.
- Only one key was added to `tuning.json`, because other jobs were editing its tyre and steering
  sections at the same time (the brief's rule, not Gabriel's answer to a question).
- The test's speed was raised from 20 to 25.5 m/s (08:40) after a debug run showed the first
  set-up never made the blip fire; the comment in the test says why.

## What's left

- Gabriel's check: in Manual gears at speed, tap ▼; `blipRpm` at 5000 should make the revs rise
  slowly to meet the lower gear, and 100 should make them jump. Not tried in the game yet.
- Not pushed and not merged; the control chat merges into main.
- No project check ran: the brief named one (`tools/check.py`) that this repo does not have.
- The brain (`now.md`, `log.md`, glossary) was left to the control chat, as the brief said.

## Cards touched

- **DSM-19** (the card file says "no-card", but the session worked this card): read with
  `get_card`, then moved to review with one check. The first `update_card` failed (08:40)
  because it sent a branch, which a Task card does not have; the second went through, by
  Claude's account.

## How the session went

- Quick and tidy: about two minutes from brief to commit, with a full brief from the control
  chat and no questions needed. Gabriel was not watching, by design.
- The one real snag was the test. The first red (08:39) was the wrong red: the downshift did not
  blip at all at 20 m/s. Claude spent four commands getting a debug trace out: a scratch test in
  the temp folder that Vitest would not find, then a copy in `test/`, then the trace printed
  through a thrown error. It showed the revs never fell short of second gear's, so the speed
  was raised and the test went red for the right reason (08:40).
- Two failed calls in all: one `sed`/`grep` chain exiting with code 2 (08:38, harmless) and the
  `update_card` branch error above.
- The brief pointed at a `tools/check.py` that does not exist here, a small mismatch in the
  shared job template.

## Try next time

- Have the job template say whether a card has a branch field (or check its type with
  `get_card` first): the Task card refused the branch and cost a retry.
- Keep the job template's project check per repo: drift-sim's is `npm test` and
  `npm run typecheck`, not `tools/check.py`, so the brief should say so.
- For a test that needs a scenario to hit a state, print the car's state over the first run
  before asserting; here a trace up front would have shown at once that 20 m/s gave no blip.
