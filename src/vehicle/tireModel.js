// Simple tire model with combined slip, upgrade-ready
import { clamp, EPS_SLIP_VX, sign } from '../math.js';

export function tireForces({muLong, muLat, B_long=8, B_lat=6}, state){
  const { Fz, Vx, Vy, steer=0, Rw=0.33, omega=0 } = state;
  // Rotate chassis-frame velocities into tire frame using steer angle
  const cs = Math.cos(steer), sn = Math.sin(steer);
  const Vx_tire = Vx * cs + Vy * sn;
  const Vy_tire = -Vx * sn + Vy * cs;
  const VxDen = Math.max(Math.abs(Vx_tire), 1.0);
  const kappa = (Rw * omega - Vx_tire) / VxDen;
  const alpha = Math.atan2(Vy_tire, VxDen);

  // Longitudinal/lateral normalized response (1-exp(-B*x))
  const mu_x = muLong * (1 - Math.exp(-Math.abs(kappa) * B_long)) * sign(kappa);
  const mu_y = muLat  * (1 - Math.exp(-Math.abs(alpha) * B_lat )) * sign(-alpha);

  let Fx_raw = mu_x * Fz; // tire frame
  let Fy_raw = mu_y * Fz; // tire frame

  // Friction circle combined
  const muPeak = Math.max(muLong, muLat);
  const t = Math.max(1, Math.hypot(Fx_raw, Fy_raw) / (muPeak * Math.max(1, Fz)));
  const Fx_t = Fx_raw / t; // tire frame
  const Fy_t = Fy_raw / t; // tire frame
  // Rotate forces back to chassis frame
  const Fx = Fx_t * cs - Fy_t * sn;
  const Fy = Fx_t * sn + Fy_t * cs;

  const usage = Math.hypot(Fx_t, Fy_t) / (muPeak * Math.max(1, Fz));
  return { Fx, Fy, kappa, alpha, usage: Math.min(usage, 2) };
}
