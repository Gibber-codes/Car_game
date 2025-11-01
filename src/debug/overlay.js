// On-screen debug overlay to quickly diagnose input and torque flow
export class DebugOverlay{
  constructor(canvas){
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(devicePixelRatio||1, 2);
  }
  draw(car, drivetrain, input){
    const ctx = this.ctx; ctx.save();
    // screen-space drawing
    ctx.setTransform(1,0,0,1,0,0);
    ctx.scale(this.dpr, this.dpr);

    // panel background (top-right to avoid debug panel)
    const w=300, h=280; // Increased height for neutral debug info
    const cssW = this.canvas.clientWidth || (this.canvas.width/this.dpr);
    const x = Math.max(8, cssW - w - 8), y=8;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.strokeRect(x+0.5,y+0.5,w-1,h-1);

    ctx.fillStyle = '#e6f0ff';
    ctx.font = '12px ui-monospace,Consolas,Menlo,monospace';
    const gearIdx = drivetrain.gearIndex||0;
    const gearText = (gearIdx===0) ? 'N' : (gearIdx===-1 ? 'R' : String(gearIdx));
    const baseLines = [
      `Gear: ${gearText}`,
      `Engine: ${drivetrain.engineRunning ? 'ON' : 'OFF'}`,
      `Throttle: ${input.throttle.toFixed(2)}  Brake: ${input.brake.toFixed(2)}`,
      `Clutch: ${input.clutch.toFixed(2)}  Handbrake: ${input.handbrake.toFixed(2)}`,
      `RPM: ${Math.round(drivetrain.engineRPM)}  slipΩ: ${(drivetrain.clutchSlipOmega||0).toFixed(1)}`,
      `tqEngine: ${Math.round(drivetrain._lastTqEngine||0)}  tqClutch: ${Math.round(drivetrain._lastTqClutch||0)}  tqImp: ${Math.round(drivetrain._lastTqImpulse||0)}`,
      `wheelTq: L ${Math.round(drivetrain._lastTqWheelL||0)}  R ${Math.round(drivetrain._lastTqWheelR||0)}`,
      `V: ${Number.isFinite(car.vel[0])?car.vel[0].toFixed(2):'NaN'}, ${Number.isFinite(car.vel[1])?car.vel[1].toFixed(2):'NaN'}  |v|=${Number.isFinite(Math.hypot(car.vel[0],car.vel[1]))?Math.hypot(car.vel[0],car.vel[1]).toFixed(2):'NaN'}`,
      `Hold: ${car.holdActive ? 'ON' : 'off'}`,
      `Kick: ${(drivetrain.clutchKickTimer>0)?('ON '+drivetrain.clutchKickTimer.toFixed(2)+'s'):'off'}`
    ];

    // Add detailed force debug when in neutral
    const lines = [...baseLines];
    if (gearIdx === 0) {
      const f = car.debugForces;
      lines.push('',
        '=== Forces (Neutral) ===',
        `Drive: L ${f.driveTorqueRL.toFixed(0)}Nm  R ${f.driveTorqueRR.toFixed(0)}Nm`,
        `Brake: F ${f.brakeTorqueFL.toFixed(0)}/${f.brakeTorqueFR.toFixed(0)}Nm  R ${f.brakeTorqueRL.toFixed(0)}/${f.brakeTorqueRR.toFixed(0)}Nm`,
        `Coast: L ${f.coastTorqueRL.toFixed(1)}Nm  R ${f.coastTorqueRR.toFixed(1)}Nm`,
        `Tire Fx: F ${f.tireFxFL.toFixed(0)}/${f.tireFxFR.toFixed(0)}N  R ${f.tireFxRL.toFixed(0)}/${f.tireFxRR.toFixed(0)}N`,
        `Tire Fy: F ${f.tireFyFL.toFixed(0)}/${f.tireFyFR.toFixed(0)}N  R ${f.tireFyRL.toFixed(0)}/${f.tireFyRR.toFixed(0)}N`,
        `Total: Long ${f.totalLongForce.toFixed(0)}N  Lat ${f.totalLatForce.toFixed(0)}N`,
        `Drag: ${f.dragForce.toFixed(1)}N`);
    }

    for (let i=0;i<lines.length;i++) ctx.fillText(lines[i], x+8, y+20 + i*18);
    ctx.restore();
  }
}
