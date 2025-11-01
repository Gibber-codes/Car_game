# Drift Sandbox Development Todo List

## Project Setup
- [x] Create project structure with all required directories
- [x] Set up `index.html` with canvas, dark theme CSS, and module loading
- [x] Configure static server instructions (python -m http.server)

## Core Framework
- [x] Implement `src/main.js` with bootstrap, time accumulator, and main loops
- [x] Create `src/input.js` for keyboard controls (WASD, Space, C, Q/E, R, F1, P, O, T)
- [x] Build `src/math.js` with gl-matrix helpers and math utilities

## Vehicle Physics System
- [x] Implement `src/vehicle/car.js` with vehicle state and update loop
- [x] Create `src/vehicle/drivetrain.js` with engine, clutch, gearbox, and differential
- [x] Build `src/vehicle/tireModel.js` with slip ratio/angle calculations and force generation
- [x] Implement `src/vehicle/weightTransfer.js` for dynamic load distribution

## Track System
- [x] Create `src/track/loader.js` for JSON track loading
- [x] Build default `assets/tracks/figure8_centerline.json` track

## Rendering System
- [x] Create `src/render.js` for drawing car, wheels, trails, and effects
- [ ] Implement subtle camera wobble and follow behavior (follow done; wobble TODO)
- [x] Add tire marks and smoke visualization

## UI Components
- [x] Build `src/ui/dashboard.js` for minimal HUD (now MPH/RPM gauges + gear light)
- [x] Create `src/debug/telemetry.js` for data collection and history
- [x] Implement `src/debug/panel.js` with dark theme and live tunables (pedal bars, graphs, forces)

## Core Features
- [ ] Realistic drift mechanics with proper slip angles (simple combined-slip implemented; upgrade planned)
- [x] Clutch behavior with slip and per-gear capacity
- [ ] Driveline lash and mismatch jerk simulation
- [x] Wheel RPM and traction modeling
- [x] Burnout detection and effects
- [x] Engine braking simulation
- [x] Auto-clutch during shifts

## Configuration & Tuning
- [ ] Set up three engine presets (2.0T_4cyl, 5.0_V8, 1.6_NA_4cyl)
- [x] Configure default handling for drifting and burnouts
- [ ] Implement tire compounds (street/sport/drift)
- [ ] Add camera and wobble parameters

## Debug & Telemetry
- [x] Create Overview tab with wheel forces and traction circles (in panel; not tabbed)
- [x] Build Drivetrain tab with RPM, torque, and clutch data (bars in panel)
- [ ] Implement Handling tab with live tunable sliders
- [ ] Add Engines tab with swap functionality
- [x] Create Graphs tab with spark-line visualizations (history graph added)
- [ ] Implement save/load system with 3 slots

## Validation & Testing
- [ ] Test third-gear burnout behavior
- [ ] Verify stationary burnout in 1st gear
- [ ] Validate clutch kick functionality
- [ ] Test driveline jerk on bad clutch drops
- [ ] Verify steering feel and drift behavior
- [ ] Test engine swap effects on handling
- [x] Validate grass surface grip reduction
- [x] Ensure debug panel updates smoothly

## Performance & Polish
- [x] Optimize for 120Hz physics with fixed timestep
- [ ] Ensure no GC spikes in hot paths
- [x] Add proper error handling and NaN guards
- [x] Implement proper draw ordering
- [ ] Add WebAudio stub for optional sound

## Documentation
- [ ] Add code comments for complex physics
- [ ] Create tuning notes for drift setup
- [ ] Document upgrade paths (Pacejka tire model, etc.)

## Acceptance Criteria
- [ ] Third-gear burnouts work as described
- [ ] Stationary burnouts in 1st gear
- [ ] Clutch kicks initiate drifts
- [ ] Driveline jerk is noticeable on bad shifts
- [ ] Steering tuning immediately affects handling
- [ ] Engine swaps change vehicle behavior
- [x] Grass surfaces reduce grip appropriately
- [x] Debug panel functions at ~30Hz
- [x] Physics remains stable at 120Hz

This todo list breaks down the comprehensive prompt into manageable development tasks while maintaining the project's technical requirements and physics simulation goals.
