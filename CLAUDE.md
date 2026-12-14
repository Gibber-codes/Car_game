# Drift Sim

A 3D drift sim for the phone: one car with real physics (drivetrain, clutch, tyre model, weight
transfer) to be held sideways round a drift stadium. Being remastered from Car_game, a 2D top-down
game in plain JavaScript (tag `v1-2d`), into TypeScript, three.js and Vite. The repo is
`Gibber-codes/Car_game`; the folder was `Drift_Game` until 2026-11-30.

## The family

One of the games in `C:\Dev\games`. The main brain in `../../gibber-hub/brain/main` holds how the
apps connect; a fact about the games as a group goes in `../brain/`. The board is **Drift-sim** on
SilkBoards (key `DSM`, Silk Web Games).

## The workflow

Matt Pocock's, as `../../gibber-hub/add-ons/agents/workflow.md` says: grill, then `/implement` for
a small job, or `/to-spec` (a plan on the board), `/to-tickets` (its cards) and `/implement-spec` (the
whole plan on one branch, one pull request).

## Before you start

1. Read the card and its plan on the board. `brain/now.md` and `brain/log.md` stopped on 2026-12-14:
   background only, don't add to them.
2. Use the words in [`brain/glossary.md`](brain/glossary.md), on screen and in the code.
3. Check [`brain/decisions/`](brain/decisions/) before undoing something that looks odd.

## Running it

`npm install` once. The page is started from This hub (Drift Sim, port **5211**), never from Bash.
`npm test` runs the simulation and view tests (Vitest); `npm run e2e` runs the phone test
(Playwright, on its own port 5212); `npm run typecheck`. Both can also be run from the **Tests** page on
Drift Sim's rail (`tests.html`, `src/tests/page.ts`), which the dev server runs through `testRunner.ts`
(this computer only, one run at a time, never built).

## Where things are

The game is split into **parts**, each a folder in `src/parts/` with its own `CLAUDE.md` that
says what is in it, how to test it and what it may import. Working on one part, read that folder
and its note; read outside it only what you must. Parts are added as we go (plan GWS-P9).

Each part has a page of its own (`map.html`, `car.html`, `hud.html`, each drawn by its part's
`page.ts`), opened from Drift Sim's rail in This hub (`server/workspaces.json` in gibber-hub), where
it is built and tried alone.

- `src/parts/map/`: the track: its shape and surfaces (`place.ts`), its look (`track.ts`), the
  plan from above for the design page (`plan.ts`), the Map page's full-window editor (`editor.ts`),
  and the map itself, the Stadium's roads (`roads.json`,
  laid inside the Stadium's wall by `drawn.ts`'s `theTrack`, which the game drives). `mapRoads.ts` (beside
  `vite.config.ts`) is the dev server's save for them: PUT `/api/map/roads` writes that one file.
- `src/parts/car/`: the car: the simulation (`sim/`, pure, no three.js), its model (`model.ts`),
  its tyre smoke and tyre marks (`effects.ts`, `effectsView.ts`)
  and the turntable for the design page (`carView.ts`). The sim reads the map only through
  `place.ts`.
- `src/parts/hud/`: what is drawn over the game and pressed: the Gauges and the Drift meter
  (`gauges.ts`), the Steer buttons, Pedals, the Clutch kick button and keys (`controls.ts`), the pause menu with Reset car, Record and
  Settings (`pause.ts`), the
  Screen layout, where each button sits (`screenLayout.json`), placed on the HUD page's editor
  (`editor.ts`) and saved by `hudLayout.ts` beside `vite.config.ts`, and the new layout (A, decision
  0007) as data (`layout.ts`), shown on the Style guide and the HUD page. `savedJson.ts` is the dev
  server's save that `mapRoads.ts` and `hudLayout.ts` share: this computer only, the game's own pages,
  one file each.

Shared by every part, in `src/`:

- `main.ts`: wires the parts into the game screen.
- `view/scene.ts`: the 3D scene and the Chase cam, no renderer; it places the map's track, the
  car's model and its tyre marks and smoke.
- `noZoom.ts`: stops the page zooming on a phone (a pinch from two thumbs on the buttons, a quick
  second tap, a long press's menu), which iOS Safari allows whatever the viewport tag says.
- `install.ts`: the game on the home screen: registers the service worker, the Install row in
  Settings (Chrome's prompt, or the iPhone's Share then Add to Home Screen), the sheet that asks once on a
  phone's first visit (`shouldAsk`), and keeps the screen on.
  `serviceWorker.ts` (beside `vite.config.ts`) writes `sw.js` into the build, keeping every file
  so the installed game plays with no signal; the icons are in `public/`.
- `tuning.json`: every number (the Tuning), first guesses until tuned.
- `sound.ts`: the Sound, made in code with Web Audio (no sound files): the engine note (rpm / 30
  Hz), tyre squeal from the slip on tarmac, a clunk on each gear change, and a thump when the car
  hits the tyre wall (the snapshot's `wall.impact`). `soundMix` is the pure part the tests read.
  Behind the Sound setting, kept on the phone; the AudioContext is made only on a tap once Sound is
  on.
- `landscape.ts`: locks the phone to landscape on the first touch.
- `recording.ts`: a Recording (DSM-6): Record (the HUD's button, or V) keeps every frame's controls,
  dt and snapshot, the Tuning once and where Reset was pressed, for at most 2 minutes; Stop posts it
  to `recordings.ts` (a Vite plugin beside `vite.config.ts`, dev server only), which checks its shape
  and size and writes it as one new file, named for the time, in the git-ignored `recordings/`.
  Taken from the phone over the Wi-Fi too, only from the game's own page. Claude reads them there.
- `voice.ts`: the Voice (DSM-47): on the dev server, Record also listens to the microphone until Stop,
  stopping with the game, and the sound goes to `recordings.ts` after its Recording, which writes it
  beside it under the same name (`.webm`, an iPhone's `.m4a`); the Recording's `voice.fromFrame` is the
  frame it begins on. The live game never asks for the microphone. A phone is given it only over https
  (`tailscale serve 5211`), not at the plain http address; without it the drive is saved with no Voice
  and the Record button says why. Claude reads a Voice with `py tools/hear.py recordings`, which prints
  each remark with its seconds from `voice.fromFrame` (faster-whisper, installed with pip on this computer).
- `drives.html` and `src/drives/`: the Test drives page, on the hub's rail: the car's Launch (`testDrive.ts`)
  played back in 3D in the game's own scene, what it measured beside the saved car, a speed chart, and the
  car's numbers (`knobs.ts`) to change, which runs it again. Save writes them to `src/tuning.json` through
  `tuningSave.ts` (beside `vite.config.ts`, on `savedJson.ts`), only numbers changed (`src/tuningText.ts`,
  written as the file is); the game reloads with them.
- `design.html` and `src/design/main.ts`: the Style guide at `/design.html`, every part's section on
  one page (the HUD's new layout, the map's plan and the car's turntable, from their parts). `src/design/styles.ts`
  and `pages.css` are what the design pages share. Styled
  live from the hub's design system, which `designSystem.ts` (a Vite plugin) serves at
  `/design-system/` from `gibber-hub/design-system` beside a parent folder, read in place, never
  copied; without it the page is plain.
- `test/`: Vitest, through `sim`, `view`, `sound`, `voice`, the map (`stadium.test.ts` drives the Stadium) and the HUD's pure parts (`thumb.ts`, `screenLayout.ts`, `pedals.ts`) only. `e2e/`: Playwright on a phone-sized
  screen.

## Rules

- **The physics knows nothing of three.js or the page.** It is tested through its own interface
  with Vitest; the rendering and the controls only read it and feed it.
- Commit only the files your change touched (`git add <paths>`, never `git add -A`). Pushing is
  Gabriel's call.
- A worktree's page is started from This hub once the game is a workspace there, never from Bash.

## Going live

Sound is off by default until the game is published to a live audience (Gabriel's rule for every
game). Going live, set `SOUND_DEFAULT` in `src/sound.ts` to `true`, and change the phone test "on a
fresh phone Sound is off" to match. A phone that already chose keeps its choice.

## Before you finish

- A term settled? `brain/glossary.md`. A choice someone might later question? A new file in
  `brain/decisions/`.
- Where it stands and the next step, on the card.
