// Vehicle: rigid body integration, wheel/tire, forces
import { vec2, clamp, wrapPI, rotate } from '../math.js';
import { tireForcesMF, defaultTireParams, sportTireParams } from './tireModel_mf.js';
import { computeLoads } from './weightTransfer.js';

export class Car {
  constructor(){
    // Config
    this.g = 9.81;
    this.mass = 1200; // kg
    this.Izz = 2500;  // kg m^2
    this.wheelbase = 2.5; // m
    this.track = 1.5;     // m
    this.cgHeight = 0.5;  // m
    this.frontWeightDist = 0.52; // fraction front static
    this.tireRadius = 0.33; // m
  // Adjustable viscous damping applied to rear wheels when clutch-in coasting
  this.coastViscous = 0.5; // N*m per rad/s
    // Brakes
    this.brakeBias = 0.7; // fraction of service brake torque to front axle
    this.brakeStrength = 9000; // per-wheel service brake torque scale at full pedal (Nm)
    this.handbrakeStrength = 14000; // additional rear-only torque when handbrake = 1
    this.absEnabled = false; // simple ABS helper

    // Tire configuration (Pacejka MF parameters)
    this.tireParams = defaultTireParams();
    this.surface = 'asphalt'; // Current surface type

    // State (world frame)
    this.pos = vec2.fromValues(0,0);
    this.vel = vec2.fromValues(0,0);
    this.yaw = 0; this.yawRate = 0;

    // Controls
    this.steer = 0;      // rad
    this.throttle = 0;   // 0..1
    this.brake = 0;      // 0..1
    this.handbrake = 0;  // 0..1
    this.clutch = 0;     // 0..1 (1 held)

  // Wheels (rear RWD), now tracking front as well for service brakes
  this.omegaFL = 0; this.omegaFR = 0; // rad/s (front free but braked)
  this.omegaRL = 0; this.omegaRR = 0; // rad/s (driven)

  // Telemetry
  this.rearKappa = 0; this.rearUsage = 0; this.frontKappa = 0; this.frontUsage = 0; this.engineRPM = 900; this.gear = 0;
  // Hill-hold status
  this.holdActive = false;
  // Rate-limit for console logging while in neutral
  this._neutralLogCooldown = 0;
  // Force debug (detailed logging when in neutral)
  this.debugForces = {
    driveTorqueRL: 0, driveTorqueRR: 0,    // From drivetrain
    brakeTorqueFL: 0, brakeTorqueFR: 0,     // Service + handbrake
    brakeTorqueRL: 0, brakeTorqueRR: 0,
    tireFxFL: 0, tireFxFR: 0,               // Tire longitudinal
    tireFxRL: 0, tireFxRR: 0,
    tireFyFL: 0, tireFyFR: 0,               // Tire lateral
    tireFyRL: 0, tireFyRR: 0,
    totalLongForce: 0,                       // Sum in chassis frame
    totalLatForce: 0,
    dragForce: 0,                           // Aero/rolling resistance
    coastTorqueRL: 0, coastTorqueRR: 0,     // Viscous damping when clutch-in
  };
  }

  forward(){ return vec2.fromValues(Math.cos(this.yaw), Math.sin(this.yaw)); }
  right(){ return vec2.fromValues(-Math.sin(this.yaw), Math.cos(this.yaw)); }

  step(dt, drivetrain, inputs){
    // Update controls
    this.steer = inputs.steer * (38 * Math.PI/180);
    this.throttle = inputs.throttle; this.brake = inputs.brake; this.handbrake = inputs.handbrake; this.clutch = inputs.clutch;

    // Local velocities at CG
    const fwd = this.forward(); const right = this.right();
    const v_long = this.vel[0]*fwd[0] + this.vel[1]*fwd[1];
    const v_lat  = this.vel[0]*right[0] + this.vel[1]*right[1];

  // Wheel contact velocities at each wheel center (include yaw-rate and steering effects basis)
  const lf = this.wheelbase * 0.5; const lr = this.wheelbase - lf; const halfT = this.track * 0.5;
  // Chassis-frame velocities of wheel centers
  const V_FL = { Vx: v_long - this.yawRate * (-halfT), Vy: v_lat + this.yawRate * (+lf) };
  const V_FR = { Vx: v_long - this.yawRate * (+halfT), Vy: v_lat + this.yawRate * (+lf) };
  const V_RL = { Vx: v_long - this.yawRate * (-halfT), Vy: v_lat + this.yawRate * (-lr) };
  const V_RR = { Vx: v_long - this.yawRate * (+halfT), Vy: v_lat + this.yawRate * (-lr) };
  // Axle-center longitudinal speeds for heuristics (ABS gating, lock indicators)
  const vF_long = v_long; // at axle center y=0
  const vR_long = v_long; // same

  // Per-wheel loads (simple longitudinal + lateral)
    const loads = computeLoads({ mass:this.mass, g:this.g, wheelbase:this.wheelbase, trackWidth:this.track, cgHeight:this.cgHeight, frontWeightDist:this.frontWeightDist }, { ax:0, ay:0 });
    const FzFL = Math.max(0, loads.FzF*0.5 + loads.halfLat);
    const FzFR = Math.max(0, loads.FzF*0.5 - loads.halfLat);
    const FzRL = Math.max(0, loads.FzR*0.5 + loads.halfLat);
    const FzRR = Math.max(0, loads.FzR*0.5 - loads.halfLat);

  // Service brakes distributed by bias, plus handbrake to rear
  const bias = Math.max(0.3, Math.min(0.9, this.brakeBias||0.7));
  const svcPerWheel = (this.brakeStrength||9000) * this.brake; // Nm at full pedal per wheel baseline
  // Per-wheel raw service torques before ABS modulation
  let svcF = bias * svcPerWheel;
  let svcR = (1 - bias) * svcPerWheel;
  const hbPerWheel = (this.handbrakeStrength||14000) * this.handbrake;

  // Tire forces (fronts steered) using actual wheel omegas so service brakes create slip/kappa
  const tfFL = tireForcesMF(this.tireParams, { Fz:FzFL, Vx:V_FL.Vx, Vy:V_FL.Vy, steer:this.steer, Rw:this.tireRadius, omega:this.omegaFL });
  const tfFR = tireForcesMF(this.tireParams, { Fz:FzFR, Vx:V_FR.Vx, Vy:V_FR.Vy, steer:this.steer, Rw:this.tireRadius, omega:this.omegaFR });

    // Drivetrain step (rear average wheel speed as driveshaft input)
    const rearOmegaAvg = (this.omegaRL + this.omegaRR) * 0.5;
    const drive = drivetrain.step(dt, { throttle:this.throttle, clutch:this.clutch, gearUp:inputs.gearUpEvent, gearDown:inputs.gearDownEvent }, rearOmegaAvg);
    this.engineRPM = drivetrain.engineRPM; this.gear = drivetrain.gearIndex || 0;

    // Rear tire forces using wheel omegas
  const tfRL = tireForcesMF(this.tireParams, { Fz:FzRL, Vx:V_RL.Vx, Vy:V_RL.Vy, steer:0, Rw:this.tireRadius, omega:this.omegaRL });
  const tfRR = tireForcesMF(this.tireParams, { Fz:FzRR, Vx:V_RR.Vx, Vy:V_RR.Vy, steer:0, Rw:this.tireRadius, omega:this.omegaRR });

  // Simple ABS modulation based on instantaneous slip ratio (per wheel, service brake only)
  const absOn = !!this.absEnabled;
  const slipTarget = 0.2; // begin reducing above ~20% slip
  const movingF = Math.abs(vF_long) > 2.0; const movingR = Math.abs(vR_long) > 2.0;
  const modF_L = (absOn && movingF && Math.abs(tfFL.kappa)>slipTarget) ? 0.5 : 1.0;
  const modF_R = (absOn && movingF && Math.abs(tfFR.kappa)>slipTarget) ? 0.5 : 1.0;
  // Rear ABS factors need to be available before any use below
  const modR_L = (absOn && movingR && Math.abs(tfRL.kappa)>slipTarget) ? 0.5 : 1.0;
  const modR_R = (absOn && movingR && Math.abs(tfRR.kappa)>slipTarget) ? 0.5 : 1.0;
  // Rear ABS modulates only the service component; handbrake remains full-strength for drifting
  const tfRL_pre = tfRL, tfRR_pre = tfRR; // already computed below but referenced for ABS factors; placeholders for context
  // Wheel angular dynamics: tau = drive - brake(opposes rotation) - Fx*R - coastDamping
    const Iw = 1.2; // wheel inertia (kg m^2), rough
  const signFL = (this.omegaFL!==0) ? Math.sign(this.omegaFL) : Math.sign(vF_long||1);
  const signFR = (this.omegaFR!==0) ? Math.sign(this.omegaFR) : Math.sign(vF_long||1);
  const signRL = (this.omegaRL!==0) ? Math.sign(this.omegaRL) : Math.sign(drive.torqueRearL||1);
  const signRR = (this.omegaRR!==0) ? Math.sign(this.omegaRR) : Math.sign(drive.torqueRearR||1);
    // When clutch is pressed (decoupled) and throttle is low, add a small viscous damping to help rear wheels slow (feel of losing drive)
    const clutchOut = 1 - (drivetrain.clutchEngagement||0);
    const coastFactor = Math.max(0, Math.min(1, clutchOut * (1 - this.throttle)));
    const viscous = this.coastViscous; // 100 rad/s -> 100*coastViscous Nm
    
    // Pre-compute brake torques and coast torques (used in dynamics and telemetry)
    const brakeTorqueFL = signFL * (svcF * modF_L);
    const brakeTorqueFR = signFR * (svcF * modF_R);
    const brakeTorqueRL = signRL * (svcR * modR_L + hbPerWheel);
    const brakeTorqueRR = signRR * (svcR * modR_R + hbPerWheel);
    const coastTorqueRL = viscous * this.omegaRL * coastFactor;
    const coastTorqueRR = viscous * this.omegaRR * coastFactor;

    // Net wheel torques
    const tauFL = 0 - brakeTorqueFL - tfFL.Fx * this.tireRadius;
    const tauFR = 0 - brakeTorqueFR - tfFR.Fx * this.tireRadius;
    // Rear axle service brake with ABS modulation + handbrake (unmodulated)
    const tauRL = drive.torqueRearL - brakeTorqueRL - tfRL.Fx * this.tireRadius - coastTorqueRL;
    const tauRR = drive.torqueRearR - brakeTorqueRR - tfRR.Fx * this.tireRadius - coastTorqueRR;
    this.omegaFL += (tauFL / Iw) * dt;
    this.omegaFR += (tauFR / Iw) * dt;
    this.omegaRL += (tauRL / Iw) * dt;
    this.omegaRR += (tauRR / Iw) * dt;

    // Prevent brakes+numerics from driving the car backwards when nearly stopped in forward/neutral
    if (Math.abs(vR_long) < 0.2 && drivetrain.gearIndex >= 0 && this.throttle < 0.05){
      this.omegaRL = Math.max(0, this.omegaRL);
      this.omegaRR = Math.max(0, this.omegaRR);
    }
    if (Math.abs(vF_long) < 0.2 && drivetrain.gearIndex >= 0){
      this.omegaFL = Math.max(0, this.omegaFL);
      this.omegaFR = Math.max(0, this.omegaFR);
    }

    // Determine if hill-hold should be active this frame (applied after integration)
  const spd = Math.hypot(this.vel[0], this.vel[1]);
  const brakePressed = (inputs.brake > 0.1) || (inputs.handbrake > 0.1);
  // Latch hold when any brake is pressed and speed is very low, regardless of clutch state
  const wantHold = (brakePressed && spd < 0.5 && Math.abs(this.yawRate) < 0.35);

    // Sum forces in chassis frame
    const FyF = tfFL.Fy + tfFR.Fy;
    const FxF = tfFL.Fx + tfFR.Fx;
    const FyR = tfRL.Fy + tfRR.Fy;
    const FxR = tfRL.Fx + tfRR.Fx;

    // Compute drag force
  const dragX = 0.4 * v_long * Math.abs(v_long);
  const dragY = 0.4 * v_lat * Math.abs(v_lat);
    
    const Fx_total = FxF + FxR - dragX;  // drag-ish
    const Fy_total = FyF + FyR - dragY;

    // Store detailed forces and torques for debug/telemetry (after drag is defined)
    Object.assign(this.debugForces, {
      // totals
      totalLongForce: Fx_total,
      totalLatForce: Fy_total,
  dragForce: Math.hypot(dragX, dragY),
  dragX, dragY,
      // drivetrain
      driveTorqueRL: drive.torqueRearL,
      driveTorqueRR: drive.torqueRearR,
      // brakes
      brakeTorqueFL, brakeTorqueFR,
      brakeTorqueRL, brakeTorqueRR,
      // coast damping
      coastTorqueRL, coastTorqueRR,
      // tire forces
      tireFxFL: tfFL.Fx, tireFxFR: tfFR.Fx,
      tireFxRL: tfRL.Fx, tireFxRR: tfRR.Fx,
      tireFyFL: tfFL.Fy, tireFyFR: tfFR.Fy,
      tireFyRL: tfRL.Fy, tireFyRR: tfRR.Fy,
    });

    // Optional console logging when in neutral and throttle ~0 to diagnose residual motion
    // Logs once every ~0.5s to avoid spamming
    this._neutralLogCooldown = Math.max(0, this._neutralLogCooldown - dt);
    if (drivetrain.gearIndex === 0 && this.throttle < 0.05 && this._neutralLogCooldown <= 0){
      const f = this.debugForces;
      const speed = Math.hypot(this.vel[0], this.vel[1]);
      try{
        // Grouped structured log for easier inspection in DevTools
        console.log('[NeutralDebug]', {
          speed: +speed.toFixed(3), yawRate: +this.yawRate.toFixed(3),
          totalLong: Math.round(f.totalLongForce||0), totalLat: Math.round(f.totalLatForce||0), drag: Math.round(f.dragForce||0),
          drive: { RL: Math.round(f.driveTorqueRL||0), RR: Math.round(f.driveTorqueRR||0) },
          brake: { FL: Math.round(f.brakeTorqueFL||0), FR: Math.round(f.brakeTorqueFR||0), RL: Math.round(f.brakeTorqueRL||0), RR: Math.round(f.brakeTorqueRR||0) },
          coast: { RL: +(f.coastTorqueRL||0).toFixed(2), RR: +(f.coastTorqueRR||0).toFixed(2) },
          tireFx: { F: [Math.round(f.tireFxFL||0), Math.round(f.tireFxFR||0)], R: [Math.round(f.tireFxRL||0), Math.round(f.tireFxRR||0)] },
          tireFy: { F: [Math.round(f.tireFyFL||0), Math.round(f.tireFyFR||0)], R: [Math.round(f.tireFyRL||0), Math.round(f.tireFyRR||0)] },
          omegas: { FL:+this.omegaFL.toFixed(2), FR:+this.omegaFR.toFixed(2), RL:+this.omegaRL.toFixed(2), RR:+this.omegaRR.toFixed(2) },
        });
      }catch(_e){}
      this._neutralLogCooldown = 0.5; // seconds
    }

    // World forces
    const Fx_world = Fx_total * fwd[0] + Fy_total * right[0];
    const Fy_world = Fx_total * fwd[1] + Fy_total * right[1];

    // Integrate
    this.vel[0] += (Fx_world / this.mass) * dt;
    this.vel[1] += (Fy_world / this.mass) * dt;
    this.pos[0] += this.vel[0] * dt;
    this.pos[1] += this.vel[1] * dt;

    // Yaw moment (approx: axle forces times lever arms)
    const Mz = lf * FyF - (this.wheelbase - lf) * FyR + (this.track*0.5) * (tfFR.Fx - tfFL.Fx) + (this.track*0.5) * (tfRR.Fx - tfRL.Fx);
    this.yawRate += (Mz / this.Izz) * dt;
    this.yaw = wrapPI(this.yaw + this.yawRate * dt);

    // Apply hill-hold after integration to freeze motion when requested
    if (wantHold){
      this.omegaRL = 0; this.omegaRR = 0;
      this.vel[0] = 0; this.vel[1] = 0; this.yawRate = 0;
      this.holdActive = true;
    } else {
      this.holdActive = false;
    }

    // If stopping in gear with clutch engaged, stall the engine
    if (brakePressed && spd < 0.2 && drivetrain.gearIndex !== 0 && drivetrain.clutchEngagement > 0.7){
      drivetrain.engineRunning = false;
    }

    // Telemetry
  this.rearKappa = 0.5*(tfRL.kappa + tfRR.kappa); this.rearUsage = 0.5*(tfRL.usage + tfRR.usage);
  this.frontKappa = 0.5*(tfFL.kappa + tfFR.kappa); this.frontUsage = 0.5*(tfFL.usage + tfFR.usage);

    // Wheel world-space force vectors and positions for debug rendering
  const halfTrack = this.track*0.5;
  const fwdW = fwd, rightW = right; // reuse local axes computed above
  const frontAxle=[ this.pos[0]+fwdW[0]*(this.wheelbase*0.5), this.pos[1]+fwdW[1]*(this.wheelbase*0.5) ];
  const rearAxle =[ this.pos[0]-fwdW[0]*(this.wheelbase*0.5), this.pos[1]-fwdW[1]*(this.wheelbase*0.5) ];
  const FLp=[ frontAxle[0]-rightW[0]*halfTrack, frontAxle[1]-rightW[1]*halfTrack ];
  const FRp=[ frontAxle[0]+rightW[0]*halfTrack, frontAxle[1]+rightW[1]*halfTrack ];
  const RLp=[ rearAxle[0]-rightW[0]*halfTrack, rearAxle[1]-rightW[1]*halfTrack ];
  const RRp=[ rearAxle[0]+rightW[0]*halfTrack, rearAxle[1]+rightW[1]*halfTrack ];
  const toWorld=(Fx,Fy)=>[ Fx*fwdW[0] + Fy*rightW[0], Fx*fwdW[1] + Fy*rightW[1] ];
    const lockThresh = 0.2;
    this.wheelDebug = {
      FL: { pos:FLp, F: toWorld(tfFL.Fx, tfFL.Fy), usage: tfFL.usage, kappa: tfFL.kappa, alpha: tfFL.alpha, lock: Math.abs(tfFL.kappa)>lockThresh && Math.abs(vF_long)>1.0 },
      FR: { pos:FRp, F: toWorld(tfFR.Fx, tfFR.Fy), usage: tfFR.usage, kappa: tfFR.kappa, alpha: tfFR.alpha, lock: Math.abs(tfFR.kappa)>lockThresh && Math.abs(vF_long)>1.0 },
      RL: { pos:RLp, F: toWorld(tfRL.Fx, tfRL.Fy), usage: tfRL.usage, kappa: tfRL.kappa, alpha: tfRL.alpha, lock: Math.abs(tfRL.kappa)>lockThresh && Math.abs(vR_long)>1.0 },
      RR: { pos:RRp, F: toWorld(tfRR.Fx, tfRR.Fy), usage: tfRR.usage, kappa: tfRR.kappa, alpha: tfRR.alpha, lock: Math.abs(tfRR.kappa)>lockThresh && Math.abs(vR_long)>1.0 },
    };
  }
}
