# HUD

What is drawn over the game and what the player presses.

- `gauges.ts`: the Gauges (speed and gear under the pause button, placed by `layoutCss`, and the Drift meter in the top left, stacked; the revs as an arc round the screen's bottom corner beside the Throttle (`.rev-arc`),
  the clutch as a bar up the left pad's inner edge, both toward the screen's middle) and the Drift meter on screen, read from the sim's
  snapshot. `show` is told the redline of the car being driven (each car has its own).
- `hop.ts`: the hop button (`data-testid="hop"`, beside the pause button) and its F key: getting out of the
  car and into one. `hopLabel` (pure, `test/hop.test.ts`) is what it says for what the world's `hopOf`
  answers: "Get out"; dimmed "Stop to get out" when the car is going too fast, or "No room to get out";
  on foot "Get in" and the car's name, and hidden when no car is in reach. `createHop` fills it and calls
  back on a press: its own pointerdown, so no thumb on a Pad is needed, and F, once a press, never on a
  held key's repeat. It knows nothing of the world: `main.ts` asks `hopOf`, and does not hop while paused.
  On foot (`mountHud`'s `onFoot`) the Gauges, the pedals' guide, the Drift meter and the Pads are hidden,
  and the joystick and the look pad shown (`foot.ts`, below). The keys still walk: W and S, A and D turn; the Clutch kick, the
  Handbrake and the Gear flick do nothing (the world's rule, `src/world.ts`).
- `device.ts`: `playsOnKeys` (pure, `test/device.test.ts`): a computer (a mouse, no touch screen at all, by the
  media queries) plays on the keys and the mouse (DSM-56, 2026-12-17). `main.ts` gives it to `mountHud`'s `keys`,
  which marks the HUD `.keys`: the Pads, the rulers and the joystick hidden, a guide to the keys in the bottom left
  (in the car and on foot), and a click on foot locks the mouse to look with (`foot.ts`, `mouseLookOf`). A touch
  screen keeps the Pads, a touch laptop too. Only a touch screen is told to turn sideways (`index.html`).
  `e2e/keys.spec.ts` tries it in a desktop browser.
- `stick.ts` and `foot.ts`: on foot, first person (Gabriel, 2026-12-11). `stick.ts` is pure (`test/stick.test.ts`):
  `stickOf` turns a finger's push from where it came down into `walk` (+1 up the screen, forwards) and `side`
  (+1 to the Player's left), nothing in the dead middle (`STICK.dead`), 1 at the rim (`STICK.radius`, 56 px),
  with the knob held on the rim; `lookOf` turns a drag into `turnBy` and `pitchBy` radians (`LOOK.perPx`;
  right turns right, up looks up). `foot.ts`'s `createFoot` puts them on the screen: a thumb down anywhere on
  the left half brings the joystick's ring under it, a finger (or a held mouse) dragged on the right half
  looks; Mirror swaps the halves. Under the pause and hop buttons. `read` gives the push and the drag since
  the last read, which `main.ts` hands the world as its `Foot` each frame.
- `pedals.ts`: the pedals at the bottom middle (Clutch, Brake, Gas) and the Handbrake lever, a guide to
  how far each is down: `pedalsOf` (pure, `test/pedals.test.ts`) reads them from the snapshot's `driven`
  (the clutch pedal is down when the clutch is out); `createPedals` fills them. The HUD page feeds them
  the buttons straight. The buttons themselves are invisible (decision 0011, 2026-12-03): a light under
  each finger shows only on the Section it holds (on the Brake, only its band), and the clutch's bar is gone.
- `controls.ts`: the thumbs on the buttons into the Player's controls, plain on and off but for the Brake's bands: one thumb
  per side (decision 0011), slid between its buttons; the Gear flick; Manual gears (on by default); the right pad is Brake, Clutch kick, Throttle, Handbrake, ◀ and ▶ the whole left pad (decision 0021)
  and Mirror, kept on the phone; keys (W A S D or the arrows, E and Q the gears, Space the Handbrake, Shift or C the Clutch kick, R Reset car; `e2e/keys.spec.ts`). The Throttle is one plain button (Gabriel, 2026-12-09: its three bands are gone): a thumb on it is full Throttle, as W is, lit whole, its fill (`--gas`) full. The Clutch kick sends no Throttle of its own (the Driver revs a kick with none to the limiter, as C does); the Handbrake sends handbrake 1 and the light Throttle `HAND_REVS`, which only keeps the engine revving while the clutch is out (Space on the keys sends none). The car's `sim/driver.ts`
  eases them and works the clutch; its light-Throttle code is now for what the Handbrake sends, and for old Recordings.
- `thumb.ts`: pure: which button a thumb is on (`pick`, `REACH`), whether its swipe was a Gear
  flick (`flickOf`, `FLICK`), the Throttle the right pad sends from which of its buttons are held (`gasOf`:
  1 on the Throttle, `HAND_REVS`, 0.35, on the Handbrake alone, else 0), and how hard the Brake presses by the
  band the thumb is in (`bandAt`, `brakeAt`, `BRAKE`: Light, Firm, Hard, split at the lines placed on the HUD
  page, `Bands`, thirds by default, `THIRDS`; `fillAt` lights it up to the band's line);
  `test/thumb.test.ts` holds it.
- `pause.ts`: the pause menu (DSM-38): the pause button, or Esc, opens it and the game freezes
  (`main.ts` stops stepping, recording, the Voice and sound while `paused()`); Resume, Reset car and Record go back
  to the game, Settings opens the Settings sheet, whose Close goes back to the menu, and How to play opens
  its sheet (the controls, the scoring, and Cars and the Garage: where it is, getting out and in, and a
  line on how each car drives; written in `hud.ts`), whose Back does the same. Reset car puts every car
  back, the Player in the first. The HUD page opens it
  too, without Esc, which is the editor's. Tried by `e2e/phone.spec.ts`.
- `chaseView.ts`: the Chase cam view setting (DSM-5): the views' list and names (`CHASE_VIEWS`, `VIEW_NAMES`), `nextView`
  and `viewOf` (pure, `test/chaseView.test.ts`), and `createChaseView`, its buttons in Settings and the Z key (not on
  foot). What each view looks like is `src/view/scene.ts`'s. `kept.ts` keeps a setting on the phone, for this and `controls.ts`.
- `hud.ts` and `hud.css`: the HUD's markup and look. The six controls are areas (`.area`), marked off
  by dotted lines, the Brake in its three bands; in the game they are invisible, and `controls.ts` lights the Section (on the Brake, the band) under each finger (`.lit`, at `--fx`, `--fy`). `mountHud` puts
  it on a page, places its buttons from the Screen layout and hands back its parts and `place`; the game
  (`src/main.ts`) and the HUD page both mount it, so they draw the same. `hud.css` holds only the look.
- `screenLayout.ts`, `screenLayout.json`: the Screen layout (decision 0013): where each button sits and
  how big it is, as shares of the screen inside its safe area; the six areas, the pause button (`pause`; a
  file saved before it gets it in Reset car's corner, and its Reset car, Settings and Record are dropped)
  and the hop button (`hop`; a file saved before it gets it beside the pause button, on its roomier side
  in the strip between the Pads, clear of them mirrored too: `withHop`).
  Each thumb's sections are one pad (`SIDES`, `padOf`), split by dotted lines where they meet (`dividers`)
  and rounded at the pad's corners (`corners`). A Pad is one object in the editor (glossary: Pad, Section,
  Divider): `padMoved` and `padSized` move it and size it by its rim, each Section keeping its share;
  `padDividers` finds its Dividers (one per line) and `dividerMoved` drags one, stopping at `SMALLEST`;
  `sizedInPad` sizes a Section from the side pane's numbers; `filled` grows Sections to close any gap in their Pad, on every load and every change. `bands` holds the Brake's two lines (`BANDED`, only the
  Brake now), shares of the button's height from its bottom, thirds when the file has
  none; a file saved when the Throttle had bands still loads, its Throttle's lines dropped, and is written
  back without them; `bandMoved` drags one (each band at least a thumb's `SMALLEST.h`), `bandsFitted` keeps
  them a thumb tall when the Brake is made smaller, `bandLines` places their
  handles. `hud.ts` puts them on the Brake as `data-low`
  and `data-mid`, which `controls.ts` reads. The file keeps each Pad's place and its
  Sections as shares of it (`pads`), the other parts flat; the line between ◀ and ▶ is locked in their middle (`steerCentred`, in `filled`; `padDividers` leaves it out); `rulers` gives the marks for the rulers at the screen's edges, which `hud.ts` draws (a bar along the bottom under each Pad and up the side beside it, a mark at each of its lines and up the side at the Brake's band lines, since the buttons are invisible); `parseLayout` reads that and the flat form the
  editor sends. Pure: `parseLayout`, `layoutText`, `layoutCss` (its CSS, pads and lines
  too, mirrored too), `shown` (Mirror, its own inverse), `dragged`, `stick`, `overlaps`. `hudLayout.ts` beside `vite.config.ts` saves it (PUT `/api/hud/layout`, through
  the shared `savedJson.ts`); the game reloads with it.
- `editor.ts`, `editor.css`: the HUD page's editor, after the Map page's: the HUD on a phone-shaped
  screen (drawn at the phone's px size and scaled, with its safe area: the iPhones' notch and home-bar
  strips are shaded and kept clear as the game keeps them; on a phone, "This phone" is measured from the
  screen it is on), Move and size (1) and Press (2), a frame per button,
  a Pad's frame with grips on its rim when one of its Sections is picked, a 24 px handle on every
  Divider and on the Brake's two band lines, grips on a picked button in no Pad, undo and redo, and a side pane with the buttons, the picked one's
  place as numbers and Try it. A press on a Section moves its whole Pad. Each finished change is saved; a built page can only press.
- `page.ts`: `showHud`, the HUD page (`/hud.html`): the editor with the HUD mounted in it, and under
  Try it sliders that fake speed, revs, gear and a Drift, a readout of what each button sends, and "The
  new layout (A)", which opens `showHudLayout` in a sheet.
- `layout.ts`: the new layout (A, decision 0007) as data, the one place a part's position and size
  live: points on an 844 × 390 phone, anchored to an edge, with Button size, Mirror and Manual gears
  (`hudBoxes`). Not yet read by the game; its build cards will. `layoutPage.ts` and `layout.css`:
  `showHudLayout`, its section on the Style guide and the HUD page (every class `la-`, so it never
  meets `hud.css`).

## Imports

Only types from the car's sim (`../car/sim`: `Controls`, `Snapshot`, `Tuning`); `page.ts` also reads
`src/tuning.json` for the redline, and the design pages' `src/design/styles.ts` (the design system and its icons). Never three.js, the map or `src/main.ts`, which wires these up.

## Tests

`npm test`: `test/screenLayout.test.ts` holds the Screen layout (its first places, the file's shape,
Mirror, dragging and sticking, the Brake's bands, a file that still has the Throttle's, and a file saved before the hop button). `test/hop.test.ts` holds what the hop button says. The editor's drags have no test; try them on `/hud.html`. `test/hud.test.ts` keeps every part of the new layout on screen and clear of the others
at every Button size, mirrored or not. `npm run e2e`: the phone test presses the controls on a phone-sized screen, `e2e/garage.spec.ts` gets out, walks and gets in, and `e2e/parts.spec.ts`
works the HUD page. Keep every button big
enough for a thumb.
