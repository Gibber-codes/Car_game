# 2026-12-01 · no-card · DSM-20, the figure-8 track replaces the Drift pad

09:08–09:26 UTC, 18 active minutes, `claude/dsm-20-figure-8-track-108775`, commits 793bd38..HEAD (2b5cdf3)

## What changed

- The Drift pad is gone. `src/place.ts` now holds a place as centreline paths with widths: a figure 8
  (12 m road, about 300 m end to end, crossing in the middle) and an 8 m twisty inner track in each
  loop (about 200 m round), joined to the 8 by a short link. The car spawns 50 m back on a straight,
  pointing at the crossing. `driftPad` is renamed `figureEight`.
- Grip: `onRoad` counts a point as road within half a width of a path or on a curb; anything else is
  grass at 0.55 as before. Curbs are 1 m, flat, grip like road. New test file `test/place.test.ts`.
- `src/sim/car.ts`: two lines, the old rectangle check swapped for `onRoad`.
- New `src/view/track.ts` (247 lines): black road with a sun sheen, red-and-white curbs, white edge
  lines, dashed centre line, chequered start line 10 m before the crossing, grass bright near the
  road and darker away, sky from bright horizon to deep blue with a sun disc. Two small shaders, no
  images. `src/view/scene.ts` and `src/main.ts` use it.
- Physics tests in `test/sim.test.ts` now run on a pad of their own: the old pad's exact rectangle
  (|x| ≤ 60, |y| ≤ 40), laid as 1 m strips so its ends are square.
- `playwright.config.ts`: the e2e port can be set with `E2E_PORT` (default 5212).
- `CLAUDE.md`'s line on `src/place.ts` updated for the track.
- History: 29bde17 (the track), then the control session merged it into main (c7b3891), found the
  typecheck broken and reverted it (dd8733f). This session merged main back in, reapplied the merge
  (b8af235) and fixed DSM-17's two new tests (2b5cdf3).
- Checks at the end: typecheck, 102 Vitest tests and 15 e2e tests pass. Nothing pushed; working tree clean.

## Decisions and why

- Cones taken off the track; the game still supports them, so they can go back. Claude's call.
- Physics tests got their own open pad so they do not depend on the track's layout. Claude's call.
- The first version of that pad had rounded ends that stayed road past x = 60; it was made square
  (09:25) so DSM-17's weave test behaves as it did on the old pad.
- The page was checked on a build preview on port 5233, not from This hub: the hub's start API
  answered "Only the hub page can send" (09:14). The preview was stopped after the screenshots.
- e2e ran on port 5234 via the new `E2E_PORT`.

## What's left

- DSM-20 sits in review with 3 checks for Gabriel to try on his phone (per the 09:21 summary;
  the checks' wording is not in the digest).
- Not yet merged into main again after the revert; that is for the control session or Gabriel.
- "Drift pad" in `brain/glossary.md` is out of date; `brain/now.md` and `brain/log.md` not updated
  by this session (left to the control chat). A hand-over note went to `side-session-notes/…/dsm-20-track.md`.
- DSM-17's "self-aligning steer catches the back on a weave" test only passes because the car runs
  onto grass at x = 60; on a longer pad, with self-align off, the slip peaks at 6°, under the 12° it
  needs. Part of what it measures is the grass. Worth a look on DSM-17.
- 60 fps on a real phone not measured.
- Suggested next: `/code-review`, then `/simplify` on `src/view/track.ts`.

## Cards touched

- DSM-20: read with `get_card`, then updated three times (moved to work with its notes, then to
  review with checks). One update failed at 09:09: a Task card has no branch field.
- DSM-17: not touched on the board, but its two new tests were changed to use the tests' pad.

## How the session went

- Gabriel typed nothing here: the session was started and later redirected by a control session
  ("Drift simulation design review"). The brief was detailed, and the first job ran 09:08–09:21.
- Test-first on the road check went well, though three runs (09:11–09:12) went on picking a probe
  point: point 0 is the crossing, and a quarter of the way round lands on the inner track's link.
- The screenshots paid off: they caught the road ribbon facing down and culled (09:16) and the
  right-hand curb wound backwards (09:18). Neither would have shown in the tests.
- Trying the hub's start API cost a minute before falling back to a preview.
- A line-ending rewrite of `scene.ts` (09:20) left a stray change that blocked the merge at 09:21.
- The main wrong turn was outside this session: DSM-17 landed on main with tests using `driftPad`
  while this branch removed it. The brief had warned DSM-17 ran beside it, but only about `car.ts`.
  The merge into main, the revert and the reapply cost a round trip (09:21–09:26).

## Try next time

- Merge main into the branch and run the typecheck just before the JOB line, when a parallel card
  is known to touch the same files. Here it would have caught `driftPad` before main broke.
- When renaming a shared name (`driftPad`), grep the other open worktrees or tell the control
  session, so the side card can adjust before either merges.
- Leave line endings alone in a commit-ready tree; the CRLF fix at 09:20 only added a stray diff.
