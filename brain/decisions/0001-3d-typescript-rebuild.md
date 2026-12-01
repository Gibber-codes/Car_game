# A 3D rebuild in TypeScript, not a polish of the 2D game

Car_game was a 2D top-down drift sim in plain JavaScript on a canvas. The remaster rebuilds it as a
3D game (three.js and Vite, phone first) in TypeScript, porting only the physics, which becomes a
module that knows nothing of three.js or the page so it can be built test-first. Decided
2026-11-30: drifting reads far better from a chase cam than from above, and a sim passes many
numbers with units (metres, radians, RPM, newtons) that types keep apart. The 2D game is tag
`v1-2d`; the Godot `drift-game` attempt went to `C:\Dev\archive\drift-game-godot`.

## Considered Options

- **Polish the 2D game:** least work, but the view is the weakest part of it.
- **Carry on the Godot attempt:** a second engine and language beside the family's web games, and
  it had no history worth keeping.
- **3D in plain JavaScript:** quicker to start; rejected for the unit mix-ups above.
