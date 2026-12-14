# 2026-12-01 · no-card · DSM-25, the design page

2026-12-01 11:01–11:08 UTC, 7 active minutes, branch `claude/dsm-25-design-page-59b47a`, commits 0b681b5..7a59a54 (one commit, working tree clean)

## What changed

- A second page, `/design.html`, in the Vite build. The game screen is unchanged.
- The track from above (`src/design/plan.ts`): SVG drawn from `src/place.ts`'s own data, with
  each path's road, curb, grass edge and centreline, the concrete, the tyre wall and the start.
  Sizes in metres (208 m × 120 m, each road's width, a 20 m scale bar) and each path's length.
- The car to look at (`src/design/carView.ts`): the game's own `makeCar` on a turntable, turned
  by finger or mouse; sliders and buttons steer the fronts up to 52° and roll all four wheels.
- `designSystem.ts`, a Vite plugin that serves `gibber-hub/design-system` at `/design-system/`
  on the dev server and the preview, read in place. Without that folder the page shows plain.
- Tests: `test/design.test.ts` (10 Vitest tests: every path drawn, a changed track draws
  differently, four wheels, only the fronts steer, all roll, the camera turns) and
  `e2e/design.spec.ts` (the page draws every path and the car).
- `vite.config.ts` and `tsconfig.json` take the new page and plugin; a line in `CLAUDE.md`.
- 530 lines added over 10 files. Typecheck clean, 130 tests and 20 e2e passed at the end.

## Decisions and why

All made by Claude without asking, and listed in its 11:08 summary:
- The design system's stylesheets are added by the page's script, not written into the HTML,
  so the build never tries to bundle files from outside the game.
- The browser check ran through Playwright's build and preview on port 5232, because This hub
  refused to start the worktree's page ("Only the hub page can send").
- No `tools/check.py` exists in this repo, so typecheck, tests and e2e stood in for it.
- `brain/` was left alone; only `CLAUDE.md` got a line about the page.

## What's left

- Gabriel to open `/design.html` on the game's server and try the checks on DSM-25.
- Never seen on a real dev server or a phone: only Playwright's preview and one screenshot.
- `brain/now.md` and `brain/log.md` were not updated, though the game's `CLAUDE.md` asks for
  both before finishing. No decision file for the stylesheet choice either.
- Suggested but not run: `/code-review` on the new plugin and page, then `/simplify`.
- Pushing and merging are Gabriel's call.

## Cards touched

- **DSM-25**: read with `get_card`, moved to work with Claude on it, then to review with checks
  and a next step (Gabriel opens `/design.html` and tries them). The wrap-up's card field says
  no-card, but this session's work was DSM-25.

## How the session went

- Fast and clean: a full page with tests in about seven minutes. The job prompt (11:01) was
  detailed, naming the files, the design system's path, the fallback and what the page must
  show, so there were no questions to ask.
- Test-first held: the failing test was written before `plan.ts` and `carView.ts`, and the
  10 tests passed on the first run (11:03).
- Two small failures. A grep over the design system's CSS exited 2 (11:01), harmless. The first
  card update was refused because a Task card has no branch field; the third try put the branch
  in the reason instead.
- The hub's start call was refused (11:04 onwards), so Claude could not use the hub's dev
  server as `CLAUDE.md` asks, and fell back to Playwright's preview and a screenshot sent to
  Gabriel.
- The finish skipped the brain's own "before you finish" steps.

## Try next time

- Ask for `brain/now.md` and `brain/log.md` in the job prompt, or add a Stop hook that checks
  them: this session read `CLAUDE.md` but still left the brain untouched.
- Start the worktree's page from the hub's own page before handing off the job, so the agent
  can check the real dev server instead of falling back to a preview build.
- Run the suggested `/code-review` on the new Vite plugin before merging: it reads files from
  outside the repo, which is the part most worth a second look.
