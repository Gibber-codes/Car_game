// Dark-theme dashboard with two gauges (MPH, RPM) and a gear indicator only

export class Dashboard{
  constructor(){ this.canvas = document.getElementById('dash'); this.ctx=this.canvas.getContext('2d'); this.dpr=Math.min(devicePixelRatio||1,2); this.resize(); addEventListener('resize',()=>this.resize()); }
  resize(){ const cssW=this.canvas.clientWidth||380, cssH=this.canvas.clientHeight||200; this.canvas.width=Math.floor(cssW*this.dpr); this.canvas.height=Math.floor(cssH*this.dpr); this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0); }
  render(car){ const ctx=this.ctx; const w=this.canvas.clientWidth||380, h=this.canvas.clientHeight||200; ctx.clearRect(0,0,w,h);

    const mph = Math.max(0, Math.hypot(car.vel[0],car.vel[1]) * 2.23694);
    const rpm = Math.max(0, Number.isFinite(car.engineRPM)?car.engineRPM:0);

    // layout
    const cx1=110, cy=120, r=80;        // MPH gauge (left)
    const cx2=w-110, r2=80;             // RPM gauge (right)

    const drawGauge=(cx,cy,r, value, max, label, color)=>{
      ctx.save();
      // base arc
      ctx.lineCap='round';
      const start = Math.PI*0.75, end = Math.PI*0.25;
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.lineWidth=14; ctx.beginPath(); ctx.arc(cx,cy,r,start,end,true); ctx.stroke();
      // value arc
      const t = Math.max(0, Math.min(1, value/max));
      const ang = start + (end-start)*t;
      ctx.strokeStyle=color; ctx.beginPath(); ctx.arc(cx,cy,r,start,ang,true); ctx.stroke();
      // ticks
      ctx.strokeStyle='rgba(255,255,255,0.18)'; ctx.lineWidth=2;
      const steps=6;
      for (let i=0;i<=steps;i++){ const tt=i/steps; const a=start+(end-start)*tt; const x1=cx+Math.cos(a)*(r-8), y1=cy+Math.sin(a)*(r-8); const x2=cx+Math.cos(a)*(r-18), y2=cy+Math.sin(a)*(r-18); ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); }
      // text
      ctx.fillStyle='#d9e1ff'; ctx.font='bold 16px ui-monospace,Menlo,Consolas';
      ctx.textAlign='center'; ctx.fillText(label, cx, cy-r+32);
      ctx.fillStyle='white'; ctx.font='bold 24px ui-monospace,Menlo,Consolas';
      ctx.fillText(`${Math.round(value)}`, cx, cy+6);
      ctx.restore();
    };

    drawGauge(cx1,cy,r, mph, 120, 'MPH', '#49e1d8');
    drawGauge(cx2,cy,r2, rpm, 7000, 'RPM', '#ffb36e');

    // Gear indicator light (center bottom)
    const gearLabel = (car.gear===-1) ? 'R' : (car.gear||'N');
    const lightW=84, lightH=36, gx=(w-lightW)/2, gy=h-50;
    const lightColor = (gearLabel==='R') ? '#ff6b6b' : (gearLabel==='N' ? '#ffd54a' : '#65f08a');
    ctx.save();
    ctx.fillStyle='rgba(255,255,255,0.06)'; ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.lineWidth=1; ctx.beginPath(); ctx.roundRect(gx,gy,lightW,lightH,8); ctx.fill(); ctx.stroke();
    ctx.fillStyle=lightColor; ctx.font='bold 22px ui-monospace,Menlo,Consolas'; ctx.textAlign='center'; ctx.fillText(String(gearLabel), gx+lightW/2, gy+24);
    ctx.restore();
  }
}
