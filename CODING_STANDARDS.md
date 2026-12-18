# Coding standards

For the reviewer. Each rule is one this project already states; its source is in brackets. Tooling enforces the
typecheck, the tests and the encoding of text files (`.githooks/pre-commit`, `test/encoding.test.ts`): leave those to it.

## The simulation

- The physics knows nothing of three.js or the page: `src/parts/car/sim/` imports only itself and the map's
  `place.ts`, and is tested through its own interface with Vitest. [CLAUDE.md, Rules; src/parts/car/CLAUDE.md, Imports]
- A new Tuning key goes into both `src/tuning.json` and `src/cars/drift-car.json`, written as the Tuning writer
  writes them (`src/tuningText.ts`). [src/parts/car/CLAUDE.md]
- A Tuning kept in an old Recording may lack a new key: the code reads it as the behaviour before the key. [decision 0027, `heldTurn`]
- Each part imports only what its own `CLAUDE.md` allows. [src/parts/*/CLAUDE.md, Imports]

## Words

- On screen and in the code, the glossary's words (`brain/glossary.md`): a Steer button, the Brake, a Held turn, the
  Coupé. A term settled or changed in the change updates its glossary entry. [CLAUDE.md, Before you start; Before you finish]
- Plain words, British spelling, short notes that link rather than repeat. [../CLAUDE.md, How things are written here]
- A choice someone might later question has a decision in `brain/decisions/`, or an addendum to the one it changes. [CLAUDE.md, Before you finish]
- A car's behaviour that changes is said in its `note` in `src/cars.json`, and a part's files in that part's `CLAUDE.md`. [CLAUDE.md, Where things are]

## Git

- A commit holds only the files its change touched (`git add <paths>`). [CLAUDE.md, Rules]
- Pushing, merging and deploying are Gabriel's word. [CLAUDE.md, Rules]
