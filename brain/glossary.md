# Drift Sim

A 3D drift sim for the phone: one car, driven by real physics, to be held sideways on purpose.

## Who drives

**Player**:
The person playing, who steers, works the pedals and presses **Clutch kick**.
_Avoid_: driver, user

**Driver**:
The pre-programmed helper that drives alongside the **Player**: it works the clutch, holds a
**Drift** when the **Player** lets go of the steering, smooths the throttle and chooses gears.
Each **Driver** has its own feel and a skill: the **Player** picks one apart from the car, better
ones are unlocked as the **Player** goes, and a more skilled **Driver** lets the **Player** control
a car's **Quirks** well enough to pull off stunts.
_Avoid_: assist, co-driver, AI, bot

**Quirk**:
A way one car handles unlike the others, such as an old car that snaps loose or bogs down; harder
to control, and the stuff stunts are made of.
_Avoid_: bug, flaw

**The Compensator**:
The first and nicest car, so forgiving it makes up for what the **Player** can't do yet. The cars
asking the most skill are old, rough ones with the most **Quirks**.

**Drift hold**:
The **Driver** keeping a little counter-steer when the **Player** lets go of the steering, so the
**Drift** stays in line.
_Avoid_: auto-countersteer, steering assist

**Auto clutch**:
The **Driver** working the clutch, always on: there is no clutch pedal. The one time the
**Player** has the clutch is a **Clutch kick**.
_Avoid_: automatic

**Manual gears**:
A setting, on by default: the **Player** changes gear instead of the **Driver**, with a **Gear flick**.
_Avoid_: stick, paddle mode, auto gears

**Line lock**:
The **Driver** braking only the front wheels when the **Player** holds Brake and Throttle at a
standstill, so the rear tyres spin into a **Burnout**.

**Anti-lock**:
The front brakes letting a wheel slip only a little on the Brake, so it keeps turning and the car still
steers (decision 0018), in a **Drift** too (decision 0026).
_Avoid_: ABS on screen

**Brake override**:
The **Driver** shutting the Throttle while the Brake is held, driving on grip. Off once the rears are
loose, so the **Player** can brake against the Throttle in a **Drift** (decision 0018). That is the **Drift
car**'s; in the **Road car** the Light band shuts the Throttle whole, always (decision 0022).

**Road car**:
`src/tuning.json`'s car, the game's first, and the one the Test drives page tuned, until 2026-12-11: a normal car, calm and hard to upset, with no **Feint** and no
**Line lock**; it still slides when the **Player** asks with the Handbrake or a **Clutch kick**
([decision 0022](decisions/0022-the-road-car.md)).

**Stability help**:
The **Road car**'s catch for a slide the **Player** did not ask for: past a few degrees of rear slip the
**Driver** eases the Throttle and steers toward the slide. It stands aside once the Player lets the rears loose,
until they grip again.
_Avoid_: stability control, ESC
_Avoid_: normal car on screen, default car

**Drift car**:
The car the game had until 2026-12-10, kept whole in `src/cars/drift-car.json`; the Garage's Coupé.

## The controls

**Thumb sides**:
The screen's two halves, one thumb each ([decision 0011](decisions/0011-one-thumb-per-side.md)): the
**left side** (the **Steer buttons**) and the **right side** (Brake, Clutch kick, Throttle and Handbrake,
four columns, [decision 0021](decisions/0021-four-columns-on-the-right-pad.md)). A thumb holds whichever of its side's buttons it is
on, so it slides from one to the next without lifting; it never presses the other side's.
_Avoid_: zone

**Pad**:
Each thumb's one object on screen: an outlined panel holding its side's buttons as **Sections**, with
**Dividers** between them. Moving or sizing a **Pad** carries its **Sections** with it.
_Avoid_: touch pad, panel, group

**Section**:
One button's share of a **Pad**, such as Throttle or ◀; a thumb holds whichever **Section** it is on.
_Avoid_: area, cell

**Divider**:
The dotted line between two **Sections** of a **Pad**. Dragging it on the HUD page grows one side and
shrinks the other.
_Avoid_: barrier (that is the tyre wall and the **Bumpers**), separator, border

**Steer buttons**:
The ◀ and ▶ buttons filling the left pad (decision 0021). On and off,
like A and D on a keyboard: holding one winds the
wheel toward full lock; letting go springs it back to centre, or hands it to **Drift hold** during a
**Drift**. The only way to steer for now; a **Steering choice** comes later.
_Avoid_: steering pad, slider, wheel

**Steering choice**:
A setting, planned for later: the **Steer buttons**, a **Steer slider** (the thumb's place along it
is the wheel's angle) or tilting the phone.
_Avoid_: control scheme, input mode

**Pedals**:
The Brake, **Clutch kick button**, Throttle and Handbrake under the right thumb, left to right.
Throttle and Brake ease in rather than slamming on; held Brake at a standstill drives backwards.
_Avoid_: triggers

In the game the buttons are faint outlines, and the **Pedals** are also drawn at the foot of the
screen (Clutch, Brake, Gas, and a Handbrake lever) as a guide, each filling as the car is driven.

**Band**:
One of the three heights of the Brake (Light, Firm, Hard): the higher the thumb, the harder it presses. The
lines between them are placed on the HUD page. The Throttle had Bands (Low, Mid, High) until 2026-12-09; it is
one plain button now, on or off ([decision 0023](decisions/0023-the-throttle-is-one-button.md)).
_Avoid_: level, zone, step

**Clutch kick button**:
The button just above Throttle where a **Clutch kick** starts.

**Brake with the steering**:
A setting: the Brake and the Handbrake trade **Thumb sides** and places, the Brake going above the
**Steer buttons** and the Handbrake into the right pad. Off by default since 2026-12-03 (the right pad
Brake, Clutch kick, Throttle; the Handbrake above the steering), and kept on the phone.

**Gear flick**:
With **Manual gears** on, a quick swipe up on the hands' side, ended by lifting the thumb, shifts up,
and one down shifts down; rocking sideways still steers, and a quick slide up onto the Handbrake that
stays down never shifts. There are no ▲ ▼ buttons.
_Avoid_: swipe, paddles, shift buttons

**Mirror**:
A setting: the two **Thumb sides** trade halves of the screen, so the right thumb steers and the left
works the **Pedals**; the **Gauges** and the **Drift meter** stay put. Kept on the phone.
_Avoid_: left-handed mode, flip

**Button size**:
A setting: Small, Medium (the default) or Large, every button growing or shrinking from its corner.

**Settings**:
The sheet the **Player** opens from the **Pause menu**: **Manual gears**, Sound, **Mirror**, the **Chase cam**
view, speed in mph (the default) or km/h, and **Button size**. Never the car: that is the **Garage**.
_Avoid_: options, menu, preferences

## Driving

**Drift**:
One stretch of the car travelling at an angle to where it points, held on purpose; it starts and
ends by the **Drift meter**'s rules.
_Avoid_: slide, skid

**Drift angle**:
The angle between where the car points and where it is travelling.
_Avoid_: slip angle (that is one tyre's), yaw

**Clutch kick**:
Dipping and snapping the clutch back at high revs to break the rear tyres loose and start a
**Drift**. The **Player** does it with one thumb: touching the **Clutch kick button** dips the clutch
with full throttle, so the revs climb; sliding the thumb down onto Throttle snaps it back in. Lifting
off without the slide lets the clutch back in gently.
_Avoid_: clutch dump, kick button

**Feint**:
Swinging the steering across after only a moment the other way, at speed with Throttle on, to throw the back out and
start a **Drift**, as a rally driver's Scandinavian flick does. One of the three ways the **Player**
breaks the car loose, with the **Clutch kick** and the Handbrake ([decision 0012](decisions/0012-road-grip-until-broken-loose.md)).
In the Muscle car above 47 km/h, while **Armed**, the swing is a **Held turn** the other way instead, thrown out and caught.
_Avoid_: flick (that is the **Gear flick**), swing, pendulum

**Held turn**:
In the Muscle car while **Armed**, a Steer button held past a tap at speed with the Throttle down: the front wheels turn well in and throw
the back out at once, and the **Driver** catches it at about 30° and holds it there until it is let go, so holding turns the car more than a tap. In a **Drift** begun with the Handbrake or a
**Clutch kick** it takes over too, and the car goes round tighter ([decision 0027](decisions/0027-tap-to-turn-hold-to-drift.md)).
_Avoid_: auto drift, Drift hold (that is the counter-steer once the steering is let go)

**Armed**:
The Muscle car's tap and hold steering switched on by a tap of the Brake, for 2 seconds after it is let go (`heldTurn.armSeconds`):
only then does a held Steer button begin a **Held turn**, and one begun goes on while the button is held. Not armed, the car steers
exactly as the Coupé ([decision 0027](decisions/0027-tap-to-turn-hold-to-drift.md), DSM-57).
_Avoid_: primed, charged

**Road grip**:
One of the **Driver**'s helps: driving on grip, the rear tyres hold a little better than their own, as a road
car's stability control keeps its tail in line. Only the **Player** takes it off, with a **Clutch kick**, the
Handbrake, a **Feint** or the Line lock; a slide on its own leaves it on ([decision 0014](decisions/0014-road-car-cornering.md)).
_Avoid_: stability control, ESC, traction control (that is the wheelspin limit)

**Burnout**:
The rear tyres spinning on the spot, or far faster than the car moves. The **Player** holds Brake
and Throttle together and the **Line lock** does the rest.

**Circle Burnout**:
A **Burnout** with a Steer button held too, in first gear and slowly: the car swings round its nose while the
**Driver** holds it near the spot with the front brakes ([decision 0026](decisions/0026-the-brake-never-takes-the-steering-and-the-circle-burnout.md)).
_Avoid_: donut (that is one on Throttle alone, wider)

## On screen

**Screen layout**:
Everything drawn over the road: the **Gauges**, the **Drift meter**, the buttons and the pause button,
which opens the **Pause menu**. The **Gauges** sit in one cluster at the bottom middle, the **Drift meter**
at the top middle, the pause button top left. Where each button sits is placed on the
HUD page and kept in `src/parts/hud/screenLayout.json` (decision 0013).
_Avoid_: HUD, overlay, UI

**Pause menu**:
What the pause button (or Esc) opens: the game stands still until Resume. It holds Resume, Reset car,
Record and **Settings**; nothing of these is on the screen while driving.
_Avoid_: menu, options

**Drift meter**:
The rules that decide when a **Drift** starts and ends and what it scores, and what the screen
shows of it: the **Drift angle**, the speed and the **Drift score**.

**Drift score**:
The running score of the current **Drift**, gone when it ends.
_Avoid_: points, combo

**Gauges**:
The speed, the revs and the gear, always on screen.
_Avoid_: HUD, dashboard, telemetry

**Tyre marks**:
The black strips a sliding tyre leaves on tarmac or concrete (never grass): in a **Drift**, a
**Burnout**, under the Handbrake or a locked Brake. They stay, Reset included; past about 1.5 km the
oldest are wiped first.
_Avoid_: skid marks, trails

**Tyre smoke**:
The soft white puffs from a sliding tyre, more the harder it slides, gone in about a second.
_Avoid_: particles, dust

**Chase cam**:
The camera that follows the car; the **Player** picks one of its views in **Settings**, or cycles them with Z:
**behind** (the default), **bumper** (fixed to the car's nose, looking the way it points) and **high** (behind
and well above). On foot the camera is the **Player**'s eyes instead.
_Avoid_: follow cam

## Places and parts

**Track**:
The place to drive. Since DSM-43 (2026-12-03) it is the **Stadium**, kept as roads in
`src/parts/map/roads.json`: each a centreline of dots with a width, a dot carrying a **curve handle**,
a height, a width and a **tilt** of its own where it needs them, and edge lines white or yellow or a curb. The game
drives it as `theTrack` (`emptyLot`, the Stadium's wall, floor and spawn, with the file laid on it). A
point is road within half a width of a path, else the ground (concrete inside the wall). Before the
Stadium it was a tyre wall round whatever Gabriel had drawn on the Map page (kept in git at `37bb549`),
which began as a flat figure 8 of 18 m road with a **Drift course** through it (DSM-20, DSM-21).
`figureEight` in `place.ts` is that first one, kept only for the sim's and view's tests. The old
**Drift pad** is gone from the game; the physics tests keep a square pad of their own.
_Avoid_: map, level

**Stadium**:
The **Track** ([decision 0015](decisions/0015-the-stadium.md), re-laid by
[decision 0017](decisions/0017-the-stadium-re-laid.md), DSM-48). Built so far: the 8, 18 m wide and
160 m end to end, flat on the floor where it crosses itself, each loop rising to 2.5 m at its far end
with a 10° **tilt** inward; a concrete floor inside an oval wall 216 m by 128 m. No grass, no bridge. A
plain concrete barrier stands along every edge a metre up or more, which is the outside of each loop;
the inside is open onto the infield. The car starts on the 8. To come: a **Drift course** on the floor
crossing the 8 flat, tyres on the outside of the bends, the **Banks**' look, grandstands and a concrete wall.
_Avoid_: arena, map, level

**Raised road**:
A road off the floor somewhere along it, carried on a **Bank** or as a **Bridge**. Each of its edges
stands at its own height (a road with a **tilt** has a high side), and that height decides how far its
Bank runs out and whether its edge holds a car. The 3D look, the plan from above and the car all read
one Raised road the same way.
_Avoid_: elevated road, overpass, flyover

**Bridge**:
A road that says `"bridge": true`: it has no Bank. Where it is 2.5 m clear of the floor it stands on
**Columns** and the floor beneath is open to drive on; lower, on a wall straight down from each edge. The 8
is one (decision 0020).

**Column**:
A round post holding a Bridge up, under the road's middle. It stops a car on the floor. None stands where a
road lies on the floor.

**Tilt**:
How far a road leans across itself at a dot, degrees, its left edge up (`{ "t": 10 }` in the roads
file; a minus lifts the right). The road's middle keeps the dot's height. Looks only: the car and the
Chase cam lean with the road, grip is unchanged (decision 0017).
_Avoid_: banking (not built: that would hold the car in the bend), camber, **Bank** (the slope beside a road)

**Bank**:
In the **Stadium**, the sloped concrete beside a raised road, from its edge down to the floor.
Scenery: the barrier along a road's edge keeps a car up there off it, and a car on the floor is
held out at its foot (an edge under a metre up has no barrier, and its low bank is driven over).
_Avoid_: hill, embankment, terrain (a road leaning in a bend is its **tilt**)

**Drift course**:
In the **Stadium**, the floor-level track to come (DSM-44): a twisty part, an open sweeper and an entry
straight (decision 0015), crossing the 8 flat where the 8 is low (decision 0017). The old one, a 10 m road with curbs winding from the 8
back to the 8 after Gabriel's sketch, went with the old **Track** (DSM-43); `figureEight` keeps a copy
for the tests.
_Avoid_: twisty track (gone), squiggle

**Side road**:
An 8 m road from the far end of one of the old 8's loops onto the old **Drift course** inside it. Gone
from the game with the old **Track**; in `figureEight` for the tests.
_Avoid_: link, off shoot

**Bumpers**:
Barriers of tyres, 1.6 m deep and three tyres high, standing off the outside of a road's bends, gapped
where a road runs through. Solid: the car hits them as it hits the **tyre wall** (the same spring,
`pastBarrier` in the map). The old 8 had them 5 m off its loops; the **Stadium**'s roads have none
yet (its raised edges have plain concrete barriers; facing the bends' with tyres is still to come).
_Avoid_: kerbs (those are **curbs**)

**Curb**:
The red-and-white edge beyond a road's own: 1 m on asphalt, 0.5 m on concrete, flat; it grips like road.
A wheel on one ends the Drift at once and its score is lost (`onCurb`, 2026-12-04).

**Cone**:
A marker to drift round; one that is hit tips over. None on the figure-8 for now (DSM-20 took them
off), though the game still supports them.

**Garage**:
The building at the bottom middle of the **Stadium**, its back to the wall and its doors open, where the cars
not being driven stand, one in each **Bay**. The **Player** drives or walks in and changes car there
([decision 0024](decisions/0024-cars-and-a-garage-to-walk-into.md)). Since 2026-12-16 it is the repair shop
from the Mobile Mechanic videos ([decision 0028](decisions/0028-the-garage-is-the-repair-shop-from-the-videos.md)). Until 2026-12-09 this word meant a
tuning screen (**Engine swaps**, **Setups**) that was never built; if it is, it wants another name.
_Avoid_: pits, car park, menu

**Bay**:
One car's place in the **Garage**: where it stands at the start and after Reset car. All five are side by side on the
shop's apron, out front; the shop itself is scenery.

**Solid**:
Anything on the ground that stops a car and the **Player**, as a box: each of the **Garage**'s walls, each
car standing about.
_Avoid_: obstacle, collider

**On foot**:
The **Player** out of the car, seen through their own eyes (first person). The **Joystick** on the left half
walks them, the **Look pad** on the right half turns their view; the **Pads**, the **Gauges**, the **Pedals**'
guide and the **Drift meter** are hidden.

**Joystick**:
On foot, the ring that comes to a thumb put down on the left half of the screen (the right with Mirror):
pushed, it walks the Player forwards, backwards or to the side.

**Look pad**:
On foot, the right half of the screen: a finger dragged on it turns the Player and tilts their view.

**Get out, Get in**:
The one button (or F) that takes the **Player** out of a car going slower than a walk, and, **on foot**
beside a car, into it. In the code it is the hop.
_Avoid_: enter, exit, swap car

**The cars**:
The Road car, the Coupé (the **Drift car**), the Hatchback, the Muscle car (the drift car on a shorter
wheelbase, the one the game starts in, [decision 0025](decisions/0025-the-muscle-car-is-the-short-drift-car-you-start-in.md))
and the Pickup; `src/cars.json`.

**Engine swap**:
Fitting one of the engines (2.0 turbo four, 5.0 V8, 1.6 four) into the car. Not built: each of **the cars**
has its own.

**Setup**:
One saved set of the car's tuning and engine, in one of three slots. It holds the car only, never
the **Driver**'s or the **Drift meter**'s numbers.
_Avoid_: preset, profile, save

## Tuning

**Tuning**:
Every number that sets how the car, the **Driver** and the **Drift meter** behave, kept in one
place so Claude changes numbers, not code.
_Avoid_: config, settings, setup

**Recording**:
One drive saved with everything that happened in it (the **Player**'s inputs, what the **Driver**
did, the car's angles and speeds) and the **Tuning** it was driven with.
_Avoid_: log, telemetry, replay

**Voice**:
What the **Player** says while a **Recording** is on, heard by the microphone and kept as a sound file
beside it. Only where Recordings are kept (the dev server); the live game never listens.
_Avoid_: audio, commentary, narration, mic recording

**Rerun**:
Feeding a **Recording**'s inputs through the simulation again, perhaps with changed **Tuning**, to
see what would have happened.
_Avoid_: replay, playback

**Test drive**:
A scripted drive the car does by itself, the same every time, played back in 3D on the Test drives page
beside what it measured, so a change to the **Tuning** can be watched and compared with the saved car.
The first is the **Launch**: full Throttle from a standstill on the drag strip, shifting near the redline.
_Avoid_: test (that is a Vitest or Playwright test), demo
