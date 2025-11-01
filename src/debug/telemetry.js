// Lightweight per-frame telemetry collection
export class Telemetry{
  constructor(){ this.enabled = true; this.last = null; this.hist = new Array(300); this.i=0; }
  snapshot(car){
    if (!this.enabled) return;
    const s={
      t:performance.now()*0.001,
      rpm:car.engineRPM,
      speed: Math.hypot(car.vel[0], car.vel[1]),
      rearUsage: car.rearUsage,
      frontUsage: car.frontUsage,
      kappaR: car.rearKappa,
      kappaF: car.frontKappa,
      throttle: car.throttle,
      brake: car.brake,
      clutch: car.clutch,
      handbrake: car.handbrake,
    };
    this.last=s; this.hist[this.i++%this.hist.length]=s;
  }
}
