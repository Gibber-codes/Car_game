# 2026-12-01 · no-card · DSM-22 sound in Web Audio, then an iPhone fix from review

2026-12-01 09:48–10:27 UTC, 19 active minutes, branch `claude/dsm-22-sound-f1bbb8`, commits 2b5cdf3..HEAD (58a6c81)

The facts file names no card, but the whole session was card DSM-22.
Two of the five commits in the range are DSM-21's (4a5d5bc, 1552a87), brought in by a merge from main (ef7a78e).
They are not this session's work. The diff to `src/place.ts`, `src/view/track.ts`, `src/sim/` and `src/tuning.json` comes from them.

## What changed
- **Sound, made in code** (`src/sound.ts`, cca7d8d): Web Audio only, with no sound files. It has an engine note that follows the revs and gets louder with the throttle,
  a tyre squeal that grows with slip (on tarmac only), a clunk on each gear change, and a wall thump. It uses one AudioContext and goes quiet when the tab is hidden.
- **Sound switch in Settings** (`index.html`, `src/main.ts`): off by default and kept on the phone the way Manual gears is.
  The AudioContext is made only on a tap after Sound is on.
- **iPhone start fix** (58a6c81): the sound is now woken on finger-up, touchend, click and keys as well as finger-down.
  It asks again on every tap until the sound is running. Older iPhones fall back to `webkitAudioContext`.
- **Wall thump wired**: after the merge from main, `main.ts` reads DSM-21's `wall.impact` from the snapshot and thumps at 1 m/s or more, louder for a harder hit.
  `window.driftSim.thump` stays for the console.
- **Tests**: `test/sound.test.ts` (10 tests, written first) and three new phone tests in `e2e/phone.spec.ts`:
  Sound is off on a fresh phone, turning it on is remembered, and a simulated iPhone tap starts it.
  At the end, 120 unit tests and 18 phone tests passed, and typecheck was clean.
- **Docs**: `CLAUDE.md` has a "Going live" section (set `SOUND_DEFAULT` to true and change its phone test).
  It also lists `sound` among the ways in that the tests use.

## Decisions and why
- Sound is off by default until the game goes live. This is Gabriel's rule for every game, given in the job brief.
- Sound is made in code, with no files. The brief asked for it.
- Claude wired the sound in `main.ts`, not `controls.ts`, and called it the smallest choice (09:52).
- Sound wakes on finger-up as well as finger-down. Claude's review found that iPhone Safari won't start audio from a touch-down,
  and `src/landscape.ts` already uses `pointerup` for the same reason (10:23).
  Gabriel was asked at 10:13 whether to fix all five findings or only the iPhone one. His answer isn't in the digest.
  Claude fixed the iPhone problem and the two one-line nits, and left two.
- Claude merged main into the branch (10:12) so that the thump could use DSM-21's wall value instead of a hook nobody called.
- The iPhone phone test was made stricter. Its first version passed on the old wiring, because Chromium counts a touch-down as a gesture (10:25).

## What's left
- Nobody has heard the sound on a real phone, iPhone or Android. Every sound value is a first guess and hasn't been tuned.
- Pressing Reset in a high gear still plays a gear clunk.
- A Line lock burnout at a standstill makes no squeal, because the squeal fades with the car's speed, not with the wheels' spin.
- The card wasn't updated after 58a6c81. Its checks date from cca7d8d, before the iPhone fix.
- `brain/now.md` and `brain/log.md` weren't updated. The session said it stayed out of `brain/`.
- 58a6c81 is already in local main; I checked this after the session. Whether anything was pushed is unknown, and pushing is Gabriel's call.

## Cards touched
- **DSM-22**: read with `get_card` and moved to work with Gabriel as "with".
  The first try failed: a Task card has no branch field (09:48). Claude sent it again without the branch.
  At 09:52 it moved to review with three phone checks. It wasn't changed after the second commit.

## How the session went
- The first part was fast. The brief was clear and test-first, and code, tests, wiring, docs and commit landed in about four minutes (09:48–09:52).
- The first round's phone tests only counted whether an AudioContext was made, not whether it ran. So they passed on code that would stay silent on an iPhone after a reload.
  Gabriel's `/code-review` at 10:12 caught it, not the tests.
- At 10:12 the review found cca7d8d already in main. The fix had to be a new commit on top.
- There was a ten-minute gap from 10:13 to 10:23 between Claude's question and the next work.
  The digest doesn't show what Gabriel answered.
- The second round was careful. Claude checked that the new iPhone test was red on the old wiring, saw that it wasn't, and tightened it (10:24–10:27).
  That cost a re-run but left a test that really tells the fix apart.
- There was one failed tool call: the card's branch field (09:48).

## Try next time
- **Put "how it plays on a phone" in the brief.** Phone autoplay rules were in the brief, but the tests only checked that a context was made.
  Asking for a test that the audio is running, not just made, would have caught the iPhone problem in the first round instead of at review.
- **Run `/code-review` before the commit reaches main.** Here it ran after cca7d8d was already merged, so the fix became a second commit.
  Making it part of the job's "done" would have kept DSM-22 to one change.
- **Update the card when the work changes.** The review moved the work on after the card was set to review.
  A quick `update_card` after 58a6c81 would keep the phone checks right for what Gabriel will actually try.
