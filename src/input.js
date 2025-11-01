// Keyboard input mapping and smoothing
export class Input {
  constructor(){
    this.keys = new Map();
    this.throttle = 0; this.brake = 0; this.clutch = 0; this.handbrake = 0;
    this.steer = 0; this._steerTarget = 0;
  this.debugVisible = true; this.showForces = false; this.showVel = false; this.forceIsolation = false;

    this._gearUpLatched = false; this._gearDownLatched = false;
    this.gearUpEvent = false; this.gearDownEvent = false;

    // External (e.g., mobile) analog overrides
    this.extThrottle = 0; this.extBrake = 0; this.extClutch = 0; this.extHandbrake = 0; this.extSteer = 0;
    this._extGearUp = false; this._extGearDown = false;

    addEventListener('keydown', (e)=>{
      const k = e.key.toLowerCase();
      if (["arrowup","arrowdown","arrowleft","arrowright"," ","tab"].includes(k)) e.preventDefault();
      this.keys.set(k, true);
      if (k==='e') this._gearUpLatched = true;
      if (k==='q') this._gearDownLatched = true;
  if (k==='f1') this.debugVisible = !this.debugVisible;
  if (k==='i') this.forceIsolation = !this.forceIsolation; // Isolation overlay toggle
    }, {passive:false});
    addEventListener('keyup', (e)=>{ this.keys.set(e.key.toLowerCase(), false); });
  }
  update(dt){
    const k = (s)=> this.keys.get(s) ? 1 : 0;
    // Keyboard steer target
    const steerKb = (k('d')?-1:0) + (k('a')?1:0);
    // Combine with external steer (add then clamp)
    this._steerTarget = Math.max(-1, Math.min(1, steerKb + this.extSteer));
    const ramp = 10;
    const lerp01 = (cur, tgt) => cur + (tgt - cur) * Math.min(1, ramp*dt);
    this.steer = lerp01(this.steer, this._steerTarget);
    // Combine keyboard and external analogs via max
    this.throttle = lerp01(this.throttle, Math.max(k('w'), this.extThrottle));
    this.brake = lerp01(this.brake, Math.max(k('s'), this.extBrake));
    this.clutch = lerp01(this.clutch, Math.max(k('c'), this.extClutch));
    this.handbrake = lerp01(this.handbrake, Math.max(k(' '), this.extHandbrake));

    this.gearUpEvent = this._gearUpLatched || this._extGearUp; this._gearUpLatched = false; this._extGearUp = false;
    this.gearDownEvent = this._gearDownLatched || this._extGearDown; this._gearDownLatched = false; this._extGearDown = false;
  }
  get commands(){
    return {
      pause: !!this.keys.get('p'),
      step: !!this.keys.get('o'),
      reset: !!this.keys.get('r'),
      toggleVectors: !!this.keys.get('t'),
      isolation: !!this.forceIsolation,
    };
  }

  // External setters for mobile controls
  setAnalog({ throttle, brake, steer, clutch, handbrake }){
    if (typeof throttle === 'number') this.extThrottle = Math.max(0, Math.min(1, throttle));
    if (typeof brake === 'number') this.extBrake = Math.max(0, Math.min(1, brake));
    if (typeof steer === 'number') this.extSteer = Math.max(-1, Math.min(1, steer));
    if (typeof clutch === 'number') this.extClutch = Math.max(0, Math.min(1, clutch));
    if (typeof handbrake === 'number') this.extHandbrake = Math.max(0, Math.min(1, handbrake));
  }
  momentary({ gearUp, gearDown }){
    if (gearUp) this._extGearUp = true;
    if (gearDown) this._extGearDown = true;
  }
}
