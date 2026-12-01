# 0008: The game is split into parts

_2026-12-01. Gabriel, sketching how a control chat should run several jobs (plan GWS-P9 on the
Gibber Workspace board; card DSM-32)._

## What

- The code is split into **parts**, each a folder in `src/parts/` with a short `CLAUDE.md`: what is
  in it, how it is tested, and what it may import. The first three are **map** (`place.ts`,
  `track.ts`, `plan.ts`), **car** (`sim/`, `model.ts`, `carView.ts`) and **HUD** (`gauges.ts`,
  `controls.ts`). More are added as we go.
- What every part uses stays in `src/`: `main.ts`, `view/scene.ts`, `sound.ts`, `landscape.ts`,
  `tuning.json` and the design page's `design/main.ts`.
- The car's sim reads the map only through `place.ts`. The HUD imports only the sim's types.
- Next, each part gets its own page on the game's rail, under Game and Style guide, where it is
  built and tried alone.

## Why

One job per part: a job reads its own folder and note, not the whole game, so its context stays
small and jobs working side by side rarely touch the same files.

## Not chosen

A sparse checkout per job: files on disk cost no context, only what is read, and a partial
checkout can break the build and the tests.
