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

## Running it

`npm install` once. The page is started from This hub (Drift Sim, port **5211**), never from Bash.
`npm test` runs the simulation and view tests (Vitest); `npm run e2e` runs the phone test
(Playwright, on its own port 5212); `npm run typecheck`.

## Where things are

- `src/sim/`: the simulation, one deep module: `createSim`, `stepSim`, `readSim`. Pure. Inside: `car.ts` (loads, tyres and the body each substep), `tyre.ts` (Drift Lab's tyre: one curve on the combined slip, decision 0005), `wheel.ts` (each wheel's spin solved with its brake), `engine.ts` (torque curves, gear ratios), `meter.ts` (the Drift meter's rules), `driver.ts` (the Driver: steering, pedals, clutch, gears, reverse, Line lock, and its helps: self-aligning steer, the spin guard, the wheelspin limit).
- `src/tuning.json`: every number (the Tuning), first guesses until tuned.
- `src/place.ts`: the figure-8 track as centreline paths with widths, curbs and grass edges, inside an oval tyre wall; `surfaceAt` (tarmac, concrete inside the wall, grass edges, grass beyond) and `eightTurns`, the 8's two turn arcs. The wall's push is `pushOff` in `src/sim/car.ts`; `readSim(...).wall` tells the sound a hit's speed. `src/view/track.ts`: its look (rough asphalt and concrete shaders, curbs, paint, the instanced tyre wall, grass, sky, sun). `src/view/scene.ts`: the 3D scene and the Chase cam, no renderer.
- `src/view/car.ts`: the low-poly car, built in code from three.js boxes and cylinders (our own, no outside asset or licence; Kenney's CC0 Car Kit was the other choice). Its fronts show the Player's wheel times full lock, all four spin with the simulation's wheel spin.
- `src/gauges.ts`: the Gauges and the Drift meter on screen.
- `src/sound.ts`: the Sound, made in code with Web Audio (no sound files): the engine note (rpm / 30 Hz), tyre squeal from the slip on tarmac, a clunk on each gear change, and a thump when the car hits the tyre wall (the snapshot's `wall.impact`). `soundMix` is the pure part the tests read. Behind the Sound setting, kept on the phone; the AudioContext is made only on a tap once Sound is on.
- `src/controls.ts`: the Steer buttons, Pedals, Reset and keys into the Player's controls, plain on and off (`src/sim/driver.ts` eases them). `src/main.ts`: wires them up.
- `design.html` and `src/design/`: the design page at `/design.html`, a second page in the build (the game screen doesn't change). `plan.ts` draws the track from above as SVG from `src/place.ts`'s own data, sizes in metres; `carView.ts` is the game's car on a turntable, steered and rolled. Its first section is the new HUD (layout A, decision 0007) over the game's own view, drawn from `src/hud/layout.ts`: the one place a HUD part's position and size live (points on an 844 × 390 phone, anchored to an edge; Button size, Mirror, Manual gears), for the game to read when the layout's cards are built. Styled live from the hub's design system, which `designSystem.ts` (a Vite plugin) serves at `/design-system/` from `gibber-hub/design-system` beside a parent folder, read in place, never copied; without it the page is plain.
- `test/`: Vitest, through `sim`, `view` and `sound` only. `e2e/`: Playwright on a phone-sized screen.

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
- `brain/now.md` (and its date), and a few lines in `brain/log.md`.
