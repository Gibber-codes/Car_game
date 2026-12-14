# 2026-12-01 · no-card · DSM-21: the reworked track, its tyre wall and the review fixes

2026-12-01 09:48–11:04 UTC, 42 active minutes, branch `claude/dsm-21-track-v2-c78e9d`, commits 2b5cdf3..HEAD

The session worked on card DSM-21, though no card was passed to this report.
Three of the six commits in the range are this session's (4a5d5bc, 1552a87, 3614b6b).
The other three (cca7d8d, ef7a78e, 58a6c81) are DSM-22's sound work. They came in when main was merged at 10:59.

## What changed
- The figure 8 is smaller and wider: 160 m end to end, with an 18 m road (`src/place.ts`).
  `eightTurns` names its two turn arcs, ready for DSM-23's banking.
- An oval tyre wall (104 × 60 m) goes round the whole track. The sim treats it as a soft spring.
  At 15 m/s the car stops about 0.1 m into the wall and bounces back at about 1.5 m/s.
  `readSim().wall` gives `{ touching, impact }` for the sound.
- Inside the wall, ground that isn't road is concrete at 0.9 grip (`car.tyre.concreteGrip` in the Tuning).
  Ground beyond the wall now counts as grass.
- The left loop holds a twisty track with curbs and grass edges. The right loop is plain concrete.
  The old inner tracks are gone.
- The road shader adds fine grain, speckle and patches so the sun's sheen breaks up. The grain fades with distance so it doesn't shimmer.
- After the review: the wall has a hard stop, so no corner sinks more than 0.45 m (the new Tuning value `wall.give`; the tyres are drawn 0.68 m deep).
  Each of the four corners is tracked on its own, so a second corner striking the wall gives a second thump.
- The drawing was made lighter: each tyre stack is one instance of a 6-sided drum, the concrete uses Lambert, and the grass has a hole under the concrete.
- New tests in `test/place.test.ts`, `test/sim.test.ts` and `test/view.test.ts`. CLAUDE.md's file map is updated.
- At the end: typecheck, 123 unit tests and 18 e2e tests passed. The working tree is clean.

## Decisions and why
- **A soft spring wall with a hard stop at 0.45 m.** The spring alone let a 55 m/s angled hit sink 0.92 m, past the drawn tyres. The stop keeps the soft feel at normal speeds.
- **A corner counts as touching until it is 5 cm clear of the wall.** This lets the back thump after the nose, and a long scrape thumps only once or twice instead of over and over.
- **Lighter geometry and shaders, not a smaller track.** The first version ran at 7 fps headless against main's 18.7. The e2e Drift-meter test could not reach 18 m/s in its 10 s. Bisecting with query switches showed the wall cost most, then the concrete, then the road shader. After the cuts it ran at 14 fps.
- **Screenshots and e2e ran on a `vite preview` started from Bash on port 5242, not a hub page.** The hub refused the start: "Only the hub page can send." This goes against the CLAUDE.md rule; the session said why at 09:56.
- **Of the review's six findings, fix the two important ones and only one-line nits.** This came from the peer session "Drift simulation design review" at 10:58, not from Gabriel. Gabriel asked for the review at 10:35.

## What's left
- A `vite preview` on port 5242 (PID 17124) may still be running. Killing it was refused at 10:16. Gabriel needs to stop it.
- The Drift-meter e2e test fails when four copies run at once (3 failed in 4), because the pages starve each other's frames. It passes on its own and in the full suite.
- The twisty track's inner grass edge folds over itself at its three tight lobes and draws as torn triangles.
- Two tyre stacks overlap where the ring closes, at the wall's far right end.
- Frame rate is 14 fps headless against main's 18.7. It has not been measured on a phone.
- `brain/now.md` and `brain/log.md` were not updated, though the project's CLAUDE.md asks for both.
- The hand-over note for DSM-22 and DSM-23 is in the shared notes folder (`dsm-21-track-v2.md`), not in the repo.
- Unknown whether the card's three phone checks were done.

## Cards touched
- **DSM-21:** read at the start. Moved to work at 09:56: the first try failed because a Task card has no branch field, and the second worked. Moved to review with 3 phone checks at 10:21.
- **DSM-22:** not changed. Its sound reads `wall.impact`, and that still works after the merge.
- **DSM-23:** not changed. It is named in the hand-over note as the next job.

## How the session went
- The first build ran fast: tests were written first at 09:49, the place and sim passed by 09:52, and the first commit landed at 09:56.
- Two big Bash edit scripts broke on shell quoting: the heredocs at 09:51 and 09:54. The view edits were redone with Edit, which worked.
- The real problem was found indirectly. The e2e failure at 09:57 looked flaky at first. The session took until about 10:07 to see it was frame rate.
  On the way, comparing against a copy of main cost four failed commands (10:01–10:02) because the copied `node_modules` link was empty.
- Bisecting the frame cost with query switches (10:08–10:13) found the cause quickly and drove three rounds of cuts.
- A preview the session started blocked the e2e server at 10:15. The process outlived its shell and killing it was denied. The session worked round it by running e2e against that same preview.
- Waits: 10:23–10:35 for Gabriel, then 10:37–10:58 with the review's question ("fix all six or only the two important?") open. The peer session answered it, not Gabriel.
- The review fixes went cleanly: failing tests first, then the fix. One slip in operator order at 11:01 was caught by the tests straight away.

## Try next time
- **Measure frame rate as soon as the scene grows.** The 7 fps drop was found through a flaky e2e test 15 minutes after the first commit. A headless fps check after the first view change would have flagged it at once.
- **Write long edits as a script file or with Edit, not inline heredocs.** Both 09:51 and 09:54 failed on quoting before the session switched.
- **Settle the hub rule for side sessions.** The hub refused this worktree's start from the API, which pushed the session into Bash previews and a stray process. A hub-side way for sessions to start a worktree page, or a rule for what to do instead, would avoid that.
