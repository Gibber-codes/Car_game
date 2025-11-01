// Math/utility helpers and gl-matrix re-export
import * as glm from 'https://unpkg.com/gl-matrix@3.4.3/esm/index.js';
export const { vec2, mat2 } = glm;

export const EPS = 1e-6;
export const EPS_SLIP_VX = 0.5; // m/s for slip stability
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const clamp01 = (x) => clamp(x, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = (x) => (x < 0 ? -1 : x > 0 ? 1 : 0);
export const rad2deg = (r) => r * 180 / Math.PI;
export const deg2rad = (d) => d * Math.PI / 180;
export const wrapPI = (r) => {
  r = (r + Math.PI) % (2 * Math.PI);
  if (r < 0) r += 2 * Math.PI;
  return r - Math.PI;
};
export function rotate(out, v, ang){
  const c = Math.cos(ang), s = Math.sin(ang);
  out[0] = v[0] * c - v[1] * s;
  out[1] = v[0] * s + v[1] * c;
  return out;
}
