// Drivetrain: engine, clutch with slip and capacity, gearbox, simple open diff RWD
import { clamp, clamp01 } from '../math.js';

export class Drivetrain {
  constructor(cfg){
    this.cfg = cfg;
    this.engineRPM = cfg.engine.idleRPM;
    this.engineOmega = this.engineRPM * Math.PI/30;
    this.driveshaftOmega = 0;
    this.clutchEngagement = 1; // 0..1
    this.clutchSlipOmega = 0;
    this.autoClutchTimer = 0;
  // Start in neutral by default; user shifts manually
  this.gearIndex = 0; // 0 neutral; 1..6 forward; -1 reverse
    this.shiftCooldown = 0; // s
  this.wheelOmegaL = 0; this.wheelOmegaR = 0;
  this.engineRunning = true; // engine state (false = stalled/off)
    // Drift-specific state
    this.wasClutchPressed = false;
    this.clutchKickTimer = 0; // s
    this._kickIntensity = 0;
    this.prevClutchEngagement = 1;
    this.shockCooldown = 0; // s between mismatch shocks
    this.engagementShockScale = 1.0; // scales mismatch jerk torque
    this.kickImpulseNm = 450; // base torque impulse from clutch kick (total, pre-diff)
    this._lastTqImpulse = 0; // telemetry: total impulse applied to wheels before diff
  }
  startEngine(){
    this.engineRunning = true;
    const e = this.cfg.engine; this.engineRPM = e.idleRPM; this.engineOmega = this.engineRPM * Math.PI/30;
  }
  setGear(i){ this.gearIndex = i; }
  setEngine(engineCfg){
    // Swap engine parameters at runtime; keep current RPM within new range
    this.cfg.engine = engineCfg;
    this.engineRPM = Math.min(Math.max(this.engineRPM, engineCfg.idleRPM), engineCfg.redlineRPM);
    this.engineOmega = this.engineRPM * Math.PI/30;
  }
  step(dt, inputs, rearWheelOmegaAvg){
    const { engine, gearbox, clutch, efficiency, engineBrakingScale=1.0 } = this.cfg;

    // Gear shifting cooldown and auto-clutch on shift
    if (this.shiftCooldown > 0) this.shiftCooldown -= dt;
  if (inputs.gearUp && this.shiftCooldown<=0){ this.gearIndex = Math.min(this.gearIndex+1, gearbox.ratios.length); this.autoClutchTimer = 0.18; this.shiftCooldown = 0.15; }
  if (inputs.gearDown && this.shiftCooldown<=0){ this.gearIndex = Math.max(this.gearIndex-1, -1); this.autoClutchTimer = 0.18; this.shiftCooldown = 0.15; }

    // Auto-clutch blend during shifts; manual clutch overrides
    const manual = inputs.clutch; // 0..1
    const auto = (this.autoClutchTimer>0) ? 1 : 0;
    if (this.autoClutchTimer>0) this.autoClutchTimer -= dt;
  const targetEng = clamp01(1 - Math.max(manual, auto));
  // Smooth clutch engagement to avoid steps (feels better on mobile)
  const rateUp = 12, rateDown = 20; // engage faster than disengage
  const rate = (targetEng > this.clutchEngagement) ? rateUp : rateDown;
  this.clutchEngagement += (targetEng - this.clutchEngagement) * Math.min(1, rate*dt);

    // Driveline speeds
  let gear = 0;
  if (this.gearIndex>0) gear = gearbox.ratios[this.gearIndex-1];
  else if (this.gearIndex<0) gear = gearbox.reverse;
  const drivelineRatio = gear * gearbox.finalDrive;
      // Driveshaft follows rear wheel avg scaled by ratio; in neutral (ratio=0) it's effectively decoupled
      this.driveshaftOmega = rearWheelOmegaAvg * drivelineRatio;

    // Clutch torque capacity (per-gear scale)
    const perGear = (this.gearIndex>0) ? clutch.perGearScale[this.gearIndex-1] : 0.6;
    const Tmax = clutch.maxTorque * perGear * this.clutchEngagement;

    // Engine torque command
    const torqueCurve = engine.torque; // function(rpm)->Nm
    const friction = engine.friction;  // function(rpm)->Nm
    const tqEngine = this.engineRunning ? Math.max(0, torqueCurve(this.engineRPM) * inputs.throttle - friction(this.engineRPM)) : 0;

    // Engine braking
    const tqEngineBrake = (this.engineRunning && inputs.throttle < 0.05 && this.clutchEngagement>0.5) ? -engineBrakingScale * friction(this.engineRPM) : 0;

  // Clutch slip dynamics
  const targetOmega = this.driveshaftOmega; // desired engine speed if locked
  this.clutchSlipOmega = this.engineOmega - targetOmega;
  let tqClutch = clamp(-this.clutchSlipOmega * clutch.stiffness, -Tmax, Tmax);
  if (!this.engineRunning) { tqClutch = 0; }
  // In neutral, treat clutch as not loading the engine or wheels
  if (this.gearIndex === 0) { tqClutch = 0; this.clutchSlipOmega = 0; }

    // Safety: when nearly stopped and not throttling, don't transmit clutch/engine-braking torque to the wheels
    if (Math.abs(rearWheelOmegaAvg) < 0.5 && inputs.throttle < 0.05) {
      tqClutch = 0;
    }

    // Drift behaviors: clutch kick detection and mismatch jerk impulses
    // Detect manual clutch release event for clutch kick
    const manualPressed = inputs.clutch > 0.8;
    if (this.wasClutchPressed && !manualPressed){
      const kickIntensity = clamp(this.engineRPM / engine.redlineRPM, 0, 1) * clamp(inputs.throttle, 0, 1);
      if (kickIntensity > 0.5){ this.clutchKickTimer = 0.12; this._kickIntensity = kickIntensity; }
    }
    this.wasClutchPressed = manualPressed;
    if (this.shockCooldown>0) this.shockCooldown -= dt;

    // Compute impulse torque contributions
    let impulseTorque = 0;
    if (this.clutchKickTimer > 0){
      impulseTorque += this.kickImpulseNm * this._kickIntensity;
      this.clutchKickTimer -= dt;
    }
    // Mismatch jerk: large RPM mismatch when engagement crosses high threshold
    const rpmMismatch = Math.abs(this.clutchSlipOmega) * 30/Math.PI;
    if (this.prevClutchEngagement < 0.6 && this.clutchEngagement > 0.9 && rpmMismatch > 1200 && this.shockCooldown<=0){
      const jerkScale = Math.min(1, (rpmMismatch-1200)/3000);
      impulseTorque += 300 * jerkScale * this.engagementShockScale;
      this.shockCooldown = 0.25;
    }
    this.prevClutchEngagement = this.clutchEngagement;

    // Engine angular accel
    if (this.engineRunning){
      const netEngineTorque = tqEngine + tqEngineBrake + tqClutch;
      this.engineOmega += (netEngineTorque / engine.inertia) * dt;
      this.engineRPM = clamp(this.engineOmega * 30/Math.PI, engine.idleRPM*0.9, engine.redlineRPM*1.05);
      this.engineOmega = this.engineRPM * Math.PI/30;
    } else {
      this.engineRPM = 0; this.engineOmega = 0;
    }

    // In neutral, guarantee zero torque to wheels regardless of clutch/impulses
    if (this.gearIndex === 0){
      this._lastTqEngine = tqEngine;
      this._lastTqBrake = tqEngineBrake;
      this._lastTqClutch = 0;
      this._lastTqWheelL = 0;
      this._lastTqWheelR = 0;
      this._lastTqImpulse = 0;
      this.clutchSlipOmega = 0;
      return { torqueRearL: 0, torqueRearR: 0, clutchTorque: 0 };
    }

    // Torque to wheels (open diff, equal split)
    const drivelineEff = efficiency;
    // IMPORTANT: torque to wheels is opposite sign of torque on engine side
      // Torque on the wheels is opposite sign of the clutch reaction on engine
    // Torque impulse pushes in driveline direction
    const dir = Math.sign(drivelineRatio||0);
    const wheelTorque = -tqClutch * drivelineRatio * drivelineEff + impulseTorque * dir;
    const perWheel = wheelTorque * 0.5;

    // telemetry
    this._lastTqEngine = tqEngine;
    this._lastTqBrake = tqEngineBrake;
    this._lastTqClutch = tqClutch;
    this._lastTqWheelL = perWheel;
    this._lastTqWheelR = perWheel;
    this._lastTqImpulse = impulseTorque * dir;

  // Not in neutral: leave slip as computed

    return { torqueRearL: perWheel, torqueRearR: perWheel, clutchTorque: tqClutch };
  }
}

export function defaultDrivetrainConfig(){
  // Simple torque curves
  const torqueCurve = (rpm)=>{
    // Broad plateau with taper
    const n = rpm;
    if (n < 1200) return 80;
    if (n < 2000) return 180;
    if (n < 4500) return 360;
    if (n < 6000) return 320;
    return 260;
  };
  const friction = (rpm)=> 15 + (rpm/8000)*25;
  return {
    engine: { idleRPM:900, redlineRPM:6800, inertia:0.22, torque:torqueCurve, friction },
    gearbox: { ratios:[3.50,2.19,1.53,1.15,0.92,0.74], reverse:-3.42, finalDrive:4.10 },
    clutch: { maxTorque: 380, stiffness: 2.0, perGearScale:[1,1,0.95,0.9,0.85,0.8] },
    efficiency: 0.90,
    engineBrakingScale: 1.0,
  };
}

// Common engine presets
const friction = (base)=> (rpm)=> base + (rpm/8000)*25;

// Engine presets configuration
const ENGINE_PRESET_CONFIG = {
  '2.0T_4cyl': {
    idleRPM:900, redlineRPM:6800, inertia:0.20,
    torque:(rpm)=>{
      if (rpm<1200) return 120; if (rpm<1800) return 180; if (rpm<3000) return 300; if (rpm<4500) return 360; if (rpm<6000) return 340; return 280;
    },
    friction: friction(15),
  },
  '5.0_V8': {
    idleRPM:800, redlineRPM:6500, inertia:0.30,
    torque:(rpm)=>{
      if (rpm<1000) return 220; if (rpm<2500) return 420; if (rpm<4500) return 520; if (rpm<5500) return 500; return 440;
    },
    friction: friction(20),
  },
  '1.6_NA_4cyl': {
    idleRPM:950, redlineRPM:7800, inertia:0.16,
    torque:(rpm)=>{
      if (rpm<2000) return 90; if (rpm<4500) return 120; if (rpm<6500) return 140; if (rpm<7400) return 135; return 120;
    },
    friction: friction(12),
  },
};

// Export both the presets and a function to get them
export const ENGINE_PRESETS = ENGINE_PRESET_CONFIG;
export function enginePresets() { return ENGINE_PRESET_CONFIG; }