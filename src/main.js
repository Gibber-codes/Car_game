// Bootstrap: fixed timestep loop, scene setup, camera, wiring
import { vec2, clamp, lerp } from './math.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { loadDefaultTrack } from './track/loader.js';
import { Car } from './vehicle/car.js';
import { Drivetrain, defaultDrivetrainConfig, ENGINE_PRESETS } from './vehicle/drivetrain.js';
import { Dashboard } from './ui/dashboard.js';
import { Telemetry } from './debug/telemetry.js';
import { DebugOverlay } from './debug/overlay.js';
import { DebugPanel } from './debug/panel.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input();
const car = new Car();
const drivetrain = new Drivetrain(defaultDrivetrainConfig());
const dash = new Dashboard();
const telem = new Telemetry();
const panel = new DebugPanel();
let currentEngineKey = '2.0T_4cyl';
const overlay = new DebugOverlay(canvas);
// Camera
const camera = { x:0, y:0 };

// Time
const dt = 1/120; let acc = 0; let last = performance.now(); let paused = false; let stepOnce = false; let showVectors=false; let isolationMode=false;
// Smoothed visual skid intensities to avoid flicker
let skidRear = 0, skidFront = 0;

function updateOnce(){
  input.update(dt);
  const cmds = input.commands;
  if (cmds.pause) paused = !paused;
  if (cmds.step) stepOnce = true;
  if (cmds.toggleVectors) showVectors = !showVectors;
  isolationMode = !!cmds.isolation;

  // Reset
  if (cmds.reset){ car.pos.fill(0); car.vel.fill(0); car.yaw=0; car.yawRate=0; drivetrain.setGear(0); }

  // Copy input to car
  const ui = panel.options;
  car.muLong = (ui.surface==='grass') ? 0.6 : 1.1;
  car.muLat  = (ui.surface==='grass') ? 0.7 : 1.2;
  if (typeof ui.coastViscous === 'number') car.coastViscous = ui.coastViscous;
  if (typeof ui.brakeBias === 'number') car.brakeBias = ui.brakeBias;
  car.absEnabled = !!ui.absEnabled;

  // Engine preset swap
  if (ui.engineKey && ui.engineKey !== currentEngineKey){
    const eng = ENGINE_PRESETS[ui.engineKey]; 
    if (eng) { 
      drivetrain.setEngine(eng); 
      currentEngineKey = ui.engineKey; 
    }
  }

  if (!paused || stepOnce){
    // Manual shifting only; no auto-gear selection
    car.step(dt, drivetrain, input);
    stepOnce = false;
  }

  // Camera follow
  camera.x = lerp(camera.x, car.pos[0], 0.12);
  camera.y = lerp(camera.y, car.pos[1], 0.12);

  // Skid trails (rear and front) — trigger only when tires are saturating (usage > ~1)
  const halfTrack = car.track*0.5; const fwd=[Math.cos(car.yaw),Math.sin(car.yaw)], right=[-Math.sin(car.yaw),Math.cos(car.yaw)];
  const rearAxle=[ car.pos[0]-fwd[0]*(car.wheelbase*0.5), car.pos[1]-fwd[1]*(car.wheelbase*0.5) ];
  const frontAxle=[ car.pos[0]+fwd[0]*(car.wheelbase*0.5), car.pos[1]+fwd[1]*(car.wheelbase*0.5) ];
  const RL=[ rearAxle[0]-right[0]*halfTrack, rearAxle[1]-right[1]*halfTrack ];
  const RR=[ rearAxle[0]+right[0]*halfTrack, rearAxle[1]+right[1]*halfTrack ];
  const FL=[ frontAxle[0]-right[0]*halfTrack, frontAxle[1]-right[1]*halfTrack ];
  const FR=[ frontAxle[0]+right[0]*halfTrack, frontAxle[1]+right[1]*halfTrack ];

  const clamp01 = (x)=> Math.max(0, Math.min(1, x));
  const wd = car.wheelDebug;
  if (wd){
    // Thresholds for visuals
    const KAPPA_ON = 0.18, KAPPA_FULL = 0.5;
    const ALPHA_ON = 10,  ALPHA_FULL = 25; // degrees
    const scaleK = (k)=> clamp01((Math.abs(k) - KAPPA_ON) / (KAPPA_FULL - KAPPA_ON));
    const scaleA = (aDeg)=> clamp01((Math.abs(aDeg) - ALPHA_ON) / (ALPHA_FULL - ALPHA_ON));

    const kRL = wd.RL?.kappa||0, kRR = wd.RR?.kappa||0, kFL = wd.FL?.kappa||0, kFR = wd.FR?.kappa||0;
    const aRL = (Math.abs(wd.RL?.alpha||0) * 180/Math.PI), aRR = (Math.abs(wd.RR?.alpha||0) * 180/Math.PI);
    const aFL = (Math.abs(wd.FL?.alpha||0) * 180/Math.PI), aFR = (Math.abs(wd.FR?.alpha||0) * 180/Math.PI);

    // Rear: allow both burnouts (kappa) and drift skids (alpha). Weight alpha slightly lower.
    const rearK   = 0.5*(scaleK(kRL) + scaleK(kRR));
    const rearA   = 0.5*(scaleA(aRL) + scaleA(aRR));
    const rearSat = 0.5*(clamp01((wd.RL.usage||0)-1) + clamp01((wd.RR.usage||0)-1));
    let rearTarget = Math.max(rearK, 0.8*rearA, 0.6*rearSat);

    // Front: primarily lateral skid; de-emphasize kappa to avoid false marks from slight ABS events
    const frontA   = 0.5*(scaleA(aFL) + scaleA(aFR));
    const frontSat = 0.5*(clamp01((wd.FL.usage||0)-1) + clamp01((wd.FR.usage||0)-1));
    let frontTarget = Math.max(1.0*frontA, 0.5*frontSat);

    // Smooth to avoid flicker
    skidRear = lerp(skidRear, rearTarget, 0.3);
    skidFront = lerp(skidFront, frontTarget, 0.3);
  } else {
    // Fallback to axle usage if per-wheel debug missing
    const rearSat = clamp01((car.rearUsage||0)-1);
    const frontSat = clamp01((car.frontUsage||0)-1);
    skidRear = lerp(skidRear, rearSat, 0.3);
    skidFront = lerp(skidFront, frontSat, 0.3);
  }

  // Suppress false skids when coasting slowly in Neutral with no torque/brakes
  const spdNow = Math.hypot(car.vel[0], car.vel[1]);
  const df = car.debugForces||{};
  const driveTq = Math.abs(df.driveTorqueRL||0) + Math.abs(df.driveTorqueRR||0);
  const brakeTq = Math.abs(df.brakeTorqueFL||0)+Math.abs(df.brakeTorqueFR||0)+Math.abs(df.brakeTorqueRL||0)+Math.abs(df.brakeTorqueRR||0);
  const neutralCoast = (drivetrain.gearIndex===0 && spdNow < 2.0 && driveTq < 80 && brakeTq < 80 && car.handbrake < 0.05);

  if (!neutralCoast && skidRear > 0.02){
    const a = Math.min(1, skidRear);
    renderer.pushTrail(RL[0],RL[1], RL[0]+0.02*fwd[0], RL[1]+0.02*fwd[1], a);
    renderer.pushTrail(RR[0],RR[1], RR[0]+0.02*fwd[0], RR[1]+0.02*fwd[1], a);
    const smokeAmt = Math.min(1, 0.7*skidRear + 0.3*Math.max(0, (car.rearUsage||0)-1));
    renderer.spawnSmoke(RL[0], RL[1], smokeAmt);
    renderer.spawnSmoke(RR[0], RR[1], smokeAmt);
  }
  if (!neutralCoast && skidFront > 0.02){
    const aF = 0.6 * Math.min(1, skidFront);
    renderer.pushTrail(FL[0],FL[1], FL[0]+0.02*fwd[0], FL[1]+0.02*fwd[1], aF);
    renderer.pushTrail(FR[0],FR[1], FR[0]+0.02*fwd[0], FR[1]+0.02*fwd[1], aF);
    const smokeAmtF = 0.35 * Math.min(1, skidFront);
    renderer.spawnSmoke(FL[0], FL[1], smokeAmtF);
    renderer.spawnSmoke(FR[0], FR[1], smokeAmtF);
  }

  panel.update(car, telem, drivetrain);
  telem.snapshot(car);

  // Render
  renderer.stepSmoke(dt);
  renderer.drawWorldBegin(camera);
  if (isolationMode){
    // Force isolation view: do not draw normal scene, only force arrows
    renderer.drawForceIsolation(car, drivetrain);
  } else {
    renderer.drawGround();
    renderer.drawTrack();
    renderer.drawSmoke();
    renderer.drawTrails();
    renderer.drawCar(car, ui.showVel || showVectors, ui.showForces);
  }
  renderer.drawWorldEnd();
  // On-screen debug overlay (helps diagnose inputs/torque quickly)
  overlay.draw(car, drivetrain, input);
  dash.render(car);
}

function frame(){
  const now = performance.now();
  let dtFrame = (now - last)/1000; last = now; dtFrame = Math.min(dtFrame, 0.1);
  acc += dtFrame;
  while (acc>=dt){ updateOnce(); acc -= dt; }
  requestAnimationFrame(frame);
}

// Start
// Enable mobile controls on touch devices
const isTouch = (matchMedia && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window);
if (isTouch){
  import('./ui/mobileControls.js').then(mod=>mod.enableMobileControls(input));
}

// Wire start button and keyboard shortcut (K)
panel.onStart = ()=> drivetrain.startEngine();
addEventListener('keydown', (e)=>{ if (e.key.toLowerCase()==='k'){ drivetrain.startEngine(); }});
// Expose ignition for mobile controls
window.startEngine = ()=> drivetrain.startEngine();

loadDefaultTrack().then((track)=>{
  // place car at spawn if present
  const sp = (track.spawn && track.spawn[0]) ? track.spawn[0] : { pos:[0,0], yaw:0 };
  car.pos[0] = sp.pos[0]; car.pos[1] = sp.pos[1]; car.yaw = sp.yaw||0;
  renderer.setTrack(track);
  requestAnimationFrame(frame);
});
