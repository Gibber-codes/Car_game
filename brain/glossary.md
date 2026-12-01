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
The **Driver** working the clutch, always on: there is no clutch pedal.
_Avoid_: automatic

**Manual gears**:
A setting: the **Player** changes gear instead of the **Driver**.
_Avoid_: stick, paddle mode, auto gears

**Line lock**:
The **Driver** braking only the front wheels when the **Player** holds Brake and Throttle at a
standstill, so the rear tyres spin into a **Burnout**.

## The controls

**Steer buttons**:
The ◀ and ▶ buttons under the left thumb. Holding one winds the wheel toward full lock; letting go
springs it back to centre, or hands it to **Drift hold** during a **Drift**.
_Avoid_: steering pad, slider, wheel

**Pedals**:
The Throttle, Brake and Handbrake buttons under the right thumb. Throttle and Brake ease in rather
than slamming on; held Brake at a standstill drives backwards.
_Avoid_: triggers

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
**Drift**. One button; the **Driver** does the dip and snap.

**Burnout**:
The rear tyres spinning on the spot, or far faster than the car moves. The **Player** holds Brake
and Throttle together and the **Line lock** does the rest.

## On screen

**Drift meter**:
The rules that decide when a **Drift** starts and ends and what it scores, and what the screen
shows of it: the **Drift angle**, the speed and the **Drift score**.

**Drift score**:
The running score of the current **Drift**, gone when it ends.
_Avoid_: points, combo

**Gauges**:
The speed, the revs and the gear, always on screen.
_Avoid_: HUD, dashboard, telemetry

**Chase cam**:
The camera that follows the car; the **Player** switches between its views (behind, bumper, high).
_Avoid_: follow cam

## Places and parts

**Track**:
The place to drive since DSM-20 (2026-12-01): a figure 8 of 12 m road, about 300 m end to end,
crossing in the middle, with a smaller twisty inner track (8 m) in each loop, set in grass. It is
centreline paths with widths (`figureEight` in `src/place.ts`); a point is road within half a width
of a path, else grass. The old **Drift pad** (an open rectangle of tarmac) is gone from the game;
the physics tests keep a square pad of their own.
_Avoid_: map, level

**Curb**:
The red-and-white edge of an inner track, 1 m wide and flat; it grips like road.

**Cone**:
A marker to drift round; one that is hit tips over. None on the figure-8 for now (DSM-20 took them
off), though the game still supports them.

**Garage**:
The screen where the **Player** changes the car and picks a **Driver**: tuning, **Engine swaps**,
**Setups**.
_Avoid_: tuning menu, debug panel

**Engine swap**:
Fitting one of the three engines (2.0 turbo four, 5.0 V8, 1.6 four) into the car.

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

**Rerun**:
Feeding a **Recording**'s inputs through the simulation again, perhaps with changed **Tuning**, to
see what would have happened.
_Avoid_: replay, playback
