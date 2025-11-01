// Pacejka Magic Formula tire model with load sensitivity and combined slip
import { clamp, EPS_SLIP_VX, sign } from '../math.js';

// Magic Formula core equation: y = D * sin(C * arctan(B*x - E*(B*x - arctan(B*x))))
function magicFormula(B, C, D, E, x) {
  const Bx = B * x;
  const arctanBx = Math.atan(Bx);
  return D * Math.sin(C * Math.atan(Bx - E * (Bx - arctanBx)));
}

// Load sensitivity: peak friction coefficient decreases with normal load
function loadDependentFriction(mu0, Fz, Fz0=4000) {
  return mu0 * (0.9 + 0.1 * Math.exp(-Fz/Fz0));
}

export function tireForcesMF(params, state) {
  const { Fz=4000, Vx, Vy, steer=0, Rw=0.33, omega=0 } = state;
  
  // Defaults based on typical passenger car tire
  const {
    // Peak friction coefficients at reference load
    muLong0 = 1.1,  // Pure longitudinal
    muLat0 = 1.2,   // Pure lateral
    
    // Stiffness factors (slope at origin)
    BLong = 10,     // Longitudinal
    BLat = 9,       // Lateral
    
    // Shape factors
    CLong = 1.65,   // Longitudinal curve shape
    CLat = 1.3,     // Lateral curve shape
    
    // Curvature factors (peak position)
    ELong = 0.97,   // Longitudinal peak location
    ELat = 0.97,    // Lateral peak location
    
    // Load reference and sensitivity
    Fz0 = 4000,     // Reference normal load (N)
    
    // Combined slip parameters
    k = 2.0,        // Shape of friction ellipse transition
  } = params;

  // Rotate chassis-frame contact velocity into tire frame (longitudinal along tire heading)
  const cs = Math.cos(steer), sn = Math.sin(steer);
  const Vx_tire = Vx * cs + Vy * sn;
  const Vy_tire = -Vx * sn + Vy * cs;

  // Slip quantities in contact patch frame
  const VxDen = Math.max(Math.abs(Vx_tire), 1.0); // requirement: max(|Vx|, 1.0)
  const kappa = (Rw * omega - Vx_tire) / VxDen;    // Longitudinal slip ratio
  const alpha = Math.atan2(Vy_tire, VxDen);        // Slip angle (rad)
  
  // Load-dependent peak friction
  const muLong = loadDependentFriction(muLong0, Fz, Fz0);
  const muLat = loadDependentFriction(muLat0, Fz, Fz0);
  
  // Pure slip force components via Magic Formula
  const DLong = muLong * Fz;  // Peak longitudinal force
  const DLat = muLat * Fz;    // Peak lateral force
  
  const Fx_pure = magicFormula(BLong, CLong, DLong, ELong, kappa);
  const Fy_pure = magicFormula(BLat, CLat, DLat, ELat, -alpha); // negative for SAE tire coords
  
  // Combined slip scaling via friction ellipse
  const FxN = Math.abs(Fx_pure) / (DLong + Number.EPSILON);
  const FyN = Math.abs(Fy_pure) / (DLat + Number.EPSILON);
  
  // Smoother friction ellipse blending with k parameter
  const ellipse = Math.pow(Math.pow(FxN, k) + Math.pow(FyN, k), 1/k);
  const scale = ellipse > 1 ? 1/ellipse : 1;
  
  // Final forces with combined slip effect
  const Fx_t = Fx_pure * scale; // in tire frame
  const Fy_t = Fy_pure * scale; // in tire frame
  // Rotate forces back to chassis frame for integration
  const Fx = Fx_t * cs - Fy_t * sn;
  const Fy = Fx_t * sn + Fy_t * cs;
  
  // Compute normalized grip usage (0..1 is normal range, >1 means saturated)
  const usage = Math.hypot((Fx_t)/(muLong*Fz), (Fy_t)/(muLat*Fz));
  
  return {
    Fx,
    Fy,
    kappa,
    alpha,
    usage: Math.min(usage, 2),
    // Extra debug data
    pureForces: { Fx: Fx_pure, Fy: Fy_pure },
    peakForces: { Fx: DLong, Fy: DLat },
    combinedScale: scale,
  };
}

// Default passenger car tire parameters
export function defaultTireParams() {
  return {
    muLong0: 1.1,
    muLat0: 1.2,
    BLong: 10,
    BLat: 9,
    CLong: 1.65,
    CLat: 1.3,
    ELong: 0.97,
    ELat: 0.97,
    Fz0: 4000,
    k: 2.0,
  };
}

// Sport/race tire variant with higher peaks and sharper response
export function sportTireParams() {
  return {
    muLong0: 1.3,
    muLat0: 1.4,
    BLong: 12,
    BLat: 11,
    CLong: 1.7,
    CLat: 1.4,
    ELong: 0.98,
    ELat: 0.98,
    Fz0: 4000,
    k: 2.2,
  };
}