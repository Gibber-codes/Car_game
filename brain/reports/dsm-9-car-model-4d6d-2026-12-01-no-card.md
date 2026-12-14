# 2026-12-01 · no-card · DSM-9, the car only: a low-poly car in place of the box

08:39–08:43 UTC, 5 active minutes, branch `claude/dsm-9-car-model-4d6d57`, commits 346a381..HEAD (one: 5ee8d80)

## What changed

- The box car is gone. `src/view/car.ts` (new) builds a low-poly car from three.js boxes and
  cylinders: 23 meshes, 7 shared materials, sized from the Tuning's wheelbase, track width and
  wheel radius.
- `src/view/scene.ts` uses it: the front wheels turn by the Player's steer times full lock, and all
  four spin with each wheel's spin from the sim. The body sits on the sim's position and yaw as before.
- Three new tests in `test/view.test.ts`: four wheels in the right places; fronts turn left and
  right with the steer, rears never; which way and how far each wheel spins.
- `CLAUDE.md` now says where the car comes from (our own, no outside asset or licence).
- Not committed: `brain/now.md` and `brain/log.md` carry a DSM-9 entry each. The digest shows no
  edit to them in the session, so who wrote them is unknown (likely the wrap-up step).
- Unit tests (72), typecheck and e2e (15) passed before the commit. Nothing pushed.

## Decisions and why

- **Built in code, not Kenney's Car Kit.** The task allowed either; Claude chose code because a
  download needed Gabriel's OK and he was not there (08:39). The task said to ask nothing.
- **Body narrower than the track.** The first screenshots (08:41) showed the wheels buried in the
  body, so the body was narrowed and raised to let the steer and spin show.
- **Drawn steer is input times full lock, not the real wheel angle.** The snapshot does not carry
  the front wheels' angle, and changing `src/sim` was outside this job (other jobs work there).
  So the drawn fronts ignore the sim's speed limit on lock.
- **Screenshots through Playwright's built game on port 5212**, because the hub refused to start
  the worktree's page from outside its own page (08:40).

## What's left

- The rest of DSM-9: tipping cones, tyre marks, smoke, body roll and pitch, a frame-time check on
  a real phone.
- The real front-wheel angle in the snapshot (a small `src/sim` change) so the drawn fronts respect
  the speed limit on lock.
- Gabriel to look at the car himself; only Claude's screenshots have checked it so far.
- The `brain/` edits are uncommitted. Merging and pushing are Gabriel's call.
- `tools/check.py` was asked for but does not exist here, so it was not run.
- Claude suggested `/code-review` on the branch; not done.

## Cards touched

- **DSM-9:** read with `get_card`; a note added saying the car is done and the rest is open. No
  column move recorded in the digest.

## How the session went

- Quick and clean: about five minutes, no failed tool calls. Tests were written first and failed
  for the right reason (08:39), then passed after `car.ts` went in (08:40).
- The screenshot loop paid off: the first shots at 08:41 caught wheels hidden inside the body,
  which no test would have shown. One retake fixed it.
- One dead end: the hub's start API answered "Only the hub page can send" (08:40). The project's
  `CLAUDE.md` says to start pages from the hub and never from Bash, so an unattended job has no way
  to do that. The Playwright workaround worked, but it left a scratch spec (`e2e/zz-shot.spec.ts`);
  it does not show in `git status`, so it seems to have been removed, but the digest does not say.
- Files were edited with inline Python string replacements rather than the Edit tool. It worked,
  but a replacement that misses fails silently.
- The task brief named the Kenney download as the first choice, yet also said to ask nothing; the
  fallback was always going to win. Settling that up front would have cost nothing.

## Try next time

- For unattended jobs, decide asset downloads in the brief ("use Kenney" or "build it in code"), so
  the job does not have to pick between the brief and the permission rule as it did at 08:39.
- Give the hub a way for an agent to start a worktree page, or write a screenshot step into the
  project (a kept Playwright spec), so the visual check at 08:41 is a habit rather than a workaround.
- Run `/code-review` on the branch before merging, as Claude suggested; the steer-angle shortcut is
  the kind of thing a second read should weigh.
