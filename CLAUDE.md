# Drift Sim

A 3D drift sim for the phone: one car with real physics (drivetrain, clutch, tyre model, weight
transfer) to be held sideways round a drift pad. Being remastered from Car_game, a 2D top-down
game in plain JavaScript (tag `v1-2d`), into TypeScript, three.js and Vite. The repo is
`Gibber-codes/Car_game`; the folder was `Drift_Game` until 2026-11-30.

## The family

One of the games in `C:\Dev\games`. The main brain in `../../gibber-hub/brain/main` holds how the
apps connect; a fact about the games as a group goes in `../brain/`. The board is **Drift-sim** on
SilkBoards (key `DSM`, Silk Web Games).

## The workflow

Matt Pocock's, as `../../gibber-hub/add-ons/agents/workflow.md` says: grill, `/to-spec` (a plan on
the board), `/to-tickets` (its cards), each card built with `/tdd` on its own branch.

## Before you start

1. Read [`brain/now.md`](brain/now.md), then the card and its plan on the board.
2. Use the words in [`brain/glossary.md`](brain/glossary.md), on screen and in the code.
3. Check [`brain/decisions/`](brain/decisions/) before undoing something that looks odd.

## Rules

- **The physics knows nothing of three.js or the page.** It is tested through its own interface
  with Vitest; the rendering and the controls only read it and feed it.
- Commit only the files your change touched (`git add <paths>`, never `git add -A`). Pushing is
  Gabriel's call.
- A worktree's page is started from This hub once the game is a workspace there, never from Bash.

## Before you finish

- A term settled? `brain/glossary.md`. A choice someone might later question? A new file in
  `brain/decisions/`.
- `brain/now.md` (and its date), and a few lines in `brain/log.md`.
