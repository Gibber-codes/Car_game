// Minimal bootstrap for phone build: engine fixed to 1.6_NA_4cyl, only forces/velocity debug
import { lerp } from './math.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { loadDefaultTrack } from './track/loader.js';
import { Car } from './vehicle/car.js';
import { Drivetrain, defaultDrivetrainConfig, enginePresets } from './vehicle/drivetrain.js';
import { Dashboard } from './ui/dashboard.js';
import { MinPanel } from './debug/minPanel.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input();
const car = new Car();
const drivetrain = new Drivetrain(defaultDrivetrainConfig());
const dash = new Dashboard();
const panel = new MinPanel();

// Fix engine to 1.6_NA_4cyl
const eng = enginePresets()['1.6_NA_4cyl'];
if (eng) drivetrain.setEngine(eng);
// Start in neutral; manual shifting only (Input handles Q/E)
drivetrain.setGear(0);

// Camera
const camera = { x:0, y:0 };

// Time
const dt = 1/120; let acc = 0; let last = performance.now(); let paused = false; let stepOnce = false; let showVectors=false;

function updateOnce(){
  input.update(dt);
  const cmds = input.commands;
  if (cmds.pause) paused = !paused;
  if (cmds.step) stepOnce = true;
  if (cmds.toggleVectors) showVectors = !showVectors;

  // Apply surface defaults (reuse asphalt)
  car.muLong = 1.1; car.muLat = 1.2;

  if (!paused || stepOnce){
    car.step(dt, drivetrain, input);
    stepOnce = false;
  }

  // Camera follow
  camera.x = lerp(camera.x, car.pos[0], 0.12);
  camera.y = lerp(camera.y, car.pos[1], 0.12);

  // Render
  renderer.stepSmoke(dt);
  renderer.drawWorldBegin(camera);
  renderer.drawGround();
  renderer.drawTrack();
  renderer.drawSmoke();
  renderer.drawTrails();
  const ui = panel.options;
  renderer.drawCar(car, ui.showVel || showVectors, ui.showForces);
  renderer.drawWorldEnd();
  dash.render(car);
}

function frame(){
  const now = performance.now();
  let dtFrame = (now - last)/1000; last = now; dtFrame = Math.min(dtFrame, 0.1);
  acc += dtFrame;
  while (acc>=dt){ updateOnce(); acc -= dt; }
  requestAnimationFrame(frame);
}

// Enable mobile controls
const isTouch = (matchMedia && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window);
if (isTouch){
  import('./ui/mobileControls.js').then(mod=>mod.enableMobileControls(input));
}

loadDefaultTrack().then((track)=>{
  const sp = (track.spawn && track.spawn[0]) ? track.spawn[0] : { pos:[0,0], yaw:0 };
  car.pos[0] = sp.pos[0]; car.pos[1] = sp.pos[1]; car.yaw = sp.yaw||0;
  renderer.setTrack(track);
  requestAnimationFrame(frame);
});
