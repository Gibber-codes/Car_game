// Minimal figure-8 track loader and surface lookup
import { vec2 } from '../math.js';

const INLINE_TRACK = {
  version: 1,
  name: 'figure8',
  ribbons: [
    { name:'asphalt', type:'asphalt', width:14, smoothing:true, centerline:[[0,0],[40,25],[80,0],[40,-25],[0,0],[-40,25],[-80,0],[-40,-25],[0,0]] }
  ],
  polygons: [ { name:'grass', type:'grass', polygon:[[-200,-200],[200,-200],[200,200],[-200,200]] } ],
  spawn: [ { pos:[0,0], yaw:0 } ]
};

export async function loadDefaultTrack(){
  // Fallback to inline data when fetch fails (file:// or offline)
  try {
    const res = await fetch('./assets/tracks/figure8_centerline.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('Track load failed, using inline default:', err);
    return INLINE_TRACK;
  }
}

export function surfaceAt(p){
  // Very simple: asphalt everywhere for now; grass outside (stub)
  return { muLong: 1.0, muLat: 1.05, type:'asphalt' };
}
