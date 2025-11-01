// Rendering: world transform, car, wheels, skid trails, simple smoke
import { vec2, rad2deg } from './math.js';

export class Renderer{
  constructor(canvas){
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(devicePixelRatio||1, 2);
    addEventListener('resize', ()=>this.resize()); this.resize();
    this.trails = []; // simple skid trails: {x1,y1,x2,y2,a}
    this.smoke = [];  // simple smoke particles: {x,y, vx,vy, r, life, a}
    this.track = null; // assigned via setTrack
  }
  resize(){
    const w = Math.floor(innerWidth * this.dpr), h = Math.floor(innerHeight * this.dpr);
    this.canvas.width = w; this.canvas.height = h;
    this.canvas.style.width = innerWidth+'px'; this.canvas.style.height = innerHeight+'px';
  }
  pushTrail(x1,y1,x2,y2,a){
    this.trails.push({x1,y1,x2,y2,a}); if (this.trails.length>2400) this.trails.splice(0, this.trails.length-2400);
  }
  drawWorldBegin(camera){
    const ctx = this.ctx; ctx.save(); ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    ctx.setTransform(1,0,0,-1, this.canvas.width/2, this.canvas.height/2);
    ctx.scale(30,30); // m -> px
    ctx.translate(-camera.x, -camera.y);
  }
  drawWorldEnd(){ this.ctx.restore(); }
  drawGround(){
    const ctx = this.ctx; ctx.save();
    // Grass background (tinted red)
    ctx.fillStyle = '#3a0d0d'; ctx.fillRect(-5000,-5000,10000,10000);
    ctx.restore();
  }
  setTrack(track){ this.track = track; }
  drawTrack(){
    if (!this.track) return;
    const ctx = this.ctx; ctx.save();
    const ribbons = this.track.ribbons || [];
    for (const r of ribbons){
      const pts = r.centerline || []; if (pts.length<2) continue;
      // asphalt stroke
      ctx.lineCap='butt'; ctx.lineJoin='round'; ctx.strokeStyle='#2a2e36'; ctx.lineWidth = (r.width||12);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      // center dashed line
      ctx.setLineDash([2,2]); ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=0.25; ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]); for (let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  drawTrails(){
    const ctx = this.ctx; ctx.save(); ctx.lineWidth = 3/30; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineCap = 'round';
    for (const t of this.trails){ ctx.globalAlpha = t.a; ctx.beginPath(); ctx.moveTo(t.x1,t.y1); ctx.lineTo(t.x2,t.y2); ctx.stroke(); }
    ctx.restore();
  }
  stepSmoke(dt){
    // integrate and cull
    for (let i=this.smoke.length-1; i>=0; --i){
      const p = this.smoke[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 0.2*dt; p.a -= 0.6*dt; p.life -= dt;
      if (p.life<=0 || p.a<=0) this.smoke.splice(i,1);
    }
  }
  spawnSmoke(x,y,intensity){
    const n = Math.min(4, 1 + Math.floor(intensity*3));
    for (let i=0;i<n;i++){
      this.smoke.push({ x, y, vx:(Math.random()-0.5)*0.4, vy:(Math.random())*0.6, r:0.05+Math.random()*0.05, life:0.6+Math.random()*0.4, a:0.35+0.25*Math.random() });
    }
  }
  drawSmoke(){
    const ctx=this.ctx; ctx.save();
    for (const p of this.smoke){ ctx.globalAlpha = Math.max(0, Math.min(1,p.a)); ctx.fillStyle='#b3c0d4'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2); ctx.fill(); }
    ctx.restore();
  }
  drawCar(car, showVectors, showForces){
    const ctx = this.ctx; ctx.save();
    ctx.translate(car.pos[0], car.pos[1]); ctx.rotate(car.yaw);
    // Wheels
    const lf = car.wheelbase*0.5, lr = car.wheelbase - lf, halfTrack=car.track*0.5;
    const wL = 0.8, wW = 0.28; // m
    const drawWheel = (x,y,rot)=>{ ctx.save(); ctx.translate(x,y); ctx.rotate(rot); ctx.fillStyle='#1e1e1e'; ctx.strokeStyle='#0b0b0b'; ctx.lineWidth=2/30; ctx.beginPath(); ctx.rect(-wL*0.5,-wW*0.5,wL,wW); ctx.fill(); ctx.stroke(); ctx.restore(); };
    drawWheel(lf, -halfTrack, car.steer);
    drawWheel(lf,  halfTrack, car.steer);
    drawWheel(-lr, -halfTrack, 0);
    drawWheel(-lr,  halfTrack, 0);
    // Body
    const L=3.6, W=1.6; ctx.fillStyle='#b6c5ff'; ctx.strokeStyle='#2b3250'; ctx.lineWidth=2/30; ctx.beginPath(); ctx.rect(-L*0.5,-W*0.5,L,W); ctx.fill(); ctx.stroke();
    // Heading
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(L*0.55,0); ctx.strokeStyle='#2cf7ff'; ctx.lineWidth=3/30; ctx.stroke();
    ctx.restore();

    if (showVectors){ // velocity vector
      const v = car.vel; const o = car.pos; const s=0.6; this.drawArrow(o, [v[0]*s,v[1]*s], '#00e5ff');
    }
    if (showForces && car.wheelDebug){
      const sF = 1/600; // scale down forces to world meters
      const draw = (p,F,color)=> this.drawArrow(p, [F[0]*sF, F[1]*sF], color);
      draw(car.wheelDebug.FL.pos, car.wheelDebug.FL.F, '#ff7eb3');
      draw(car.wheelDebug.FR.pos, car.wheelDebug.FR.F, '#ff7eb3');
      draw(car.wheelDebug.RL.pos, car.wheelDebug.RL.F, '#ffa94d');
      draw(car.wheelDebug.RR.pos, car.wheelDebug.RR.F, '#ffa94d');
    }
    // Wheel lock indicators (small red dots at wheel positions)
    if (car.wheelDebug){
      const ctx=this.ctx; ctx.save();
      const drawDot=(p,active)=>{ if (!active) return; ctx.beginPath(); ctx.fillStyle='rgba(255,64,64,0.9)'; ctx.arc(p[0], p[1], 0.12, 0, Math.PI*2); ctx.fill(); };
      drawDot(car.wheelDebug.FL.pos, !!car.wheelDebug.FL.lock);
      drawDot(car.wheelDebug.FR.pos, !!car.wheelDebug.FR.lock);
      drawDot(car.wheelDebug.RL.pos, !!car.wheelDebug.RL.lock);
      drawDot(car.wheelDebug.RR.pos, !!car.wheelDebug.RR.lock);
      ctx.restore();
    }
  }
  drawArrow(origin, vec, color){
    const ctx=this.ctx, ox=origin[0], oy=origin[1], vx=vec[0], vy=vec[1];
    const tx=ox+vx, ty=oy+vy; ctx.save(); ctx.beginPath(); ctx.moveTo(ox,oy); ctx.lineTo(tx,ty); ctx.strokeStyle=color; ctx.lineWidth=2/30; ctx.stroke();
    const ang=Math.atan2(vy,vx), sz=0.18; ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(tx - sz*Math.cos(ang-Math.PI/6), ty - sz*Math.sin(ang-Math.PI/6)); ctx.lineTo(tx - sz*Math.cos(ang+Math.PI/6), ty - sz*Math.sin(ang+Math.PI/6)); ctx.closePath(); ctx.fillStyle=color; ctx.fill(); ctx.restore();
  }

  // Force isolation view: draw only forces with labels, best used in Neutral (N)
  drawForceIsolation(car, drivetrain){
    const ctx = this.ctx; ctx.save();
    // Clear and set world transform (assume already in world space)
    // Dim background area around car for focus
    ctx.save();
    ctx.setTransform(1,0,0,1, this.canvas.width/2, this.canvas.height/2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const boxW = Math.min(this.canvas.width-40, 520*this.dpr), boxH = Math.min(this.canvas.height-40, 360*this.dpr);
    ctx.fillRect(-boxW/2, -boxH/2, boxW, boxH);
    ctx.restore();

    // World transform in meters already set by caller
    const sF = 1/600; // N -> meters scale

    // Wheel positions and orientations
    const halfTrack = car.track*0.5; const lf = car.wheelbase*0.5; const lr = car.wheelbase - lf;
    const fwd=[Math.cos(car.yaw), Math.sin(car.yaw)];
    const right=[-Math.sin(car.yaw), Math.cos(car.yaw)];
    const frontAxle=[ car.pos[0]+fwd[0]*lf, car.pos[1]+fwd[1]*lf ];
    const rearAxle =[ car.pos[0]-fwd[0]*lr, car.pos[1]-fwd[1]*lr ];
    const FL=[ frontAxle[0]-right[0]*halfTrack, frontAxle[1]-right[1]*halfTrack ];
    const FR=[ frontAxle[0]+right[0]*halfTrack, frontAxle[1]+right[1]*halfTrack ];
    const RL=[ rearAxle[0]-right[0]*halfTrack, rearAxle[1]-right[1]*halfTrack ];
    const RR=[ rearAxle[0]+right[0]*halfTrack, rearAxle[1]+right[1]*halfTrack ];
    const wheelFwdFL=[ Math.cos(car.yaw+car.steer), Math.sin(car.yaw+car.steer) ];
    const wheelFwdFR=[ Math.cos(car.yaw+car.steer), Math.sin(car.yaw+car.steer) ];
    const wheelFwdRL=[ fwd[0], fwd[1] ];
    const wheelFwdRR=[ fwd[0], fwd[1] ];

    // Legend entries (screen-space text) while arrows are unlabeled in world
    const legend = [];
    const drawArrowLog = (p, vec, color, label)=>{ this.drawArrow(p, [vec[0]*sF, vec[1]*sF], color); legend.push({ color, label }); };

    // Tire longitudinal forces from wheelDebug (project world force on wheel forward dir)
    if (car.wheelDebug){
      const proj = (F,dir)=>{ const s=F[0]*dir[0]+F[1]*dir[1]; return [dir[0]*s, dir[1]*s]; };
      const wd=car.wheelDebug;
  const FL_long = proj(wd.FL.F, wheelFwdFL); drawArrowLog(FL, FL_long, '#ffffff', `Fx_tire FL ${Math.hypot(FL_long[0],FL_long[1]).toFixed(0)}N`);
  const FR_long = proj(wd.FR.F, wheelFwdFR); drawArrowLog(FR, FR_long, '#ffffff', `Fx_tire FR ${Math.hypot(FR_long[0],FR_long[1]).toFixed(0)}N`);
  const RL_long = proj(wd.RL.F, wheelFwdRL); drawArrowLog(RL, RL_long, '#ffffff', `Fx_tire RL ${Math.hypot(RL_long[0],RL_long[1]).toFixed(0)}N`);
  const RR_long = proj(wd.RR.F, wheelFwdRR); drawArrowLog(RR, RR_long, '#ffffff', `Fx_tire RR ${Math.hypot(RR_long[0],RR_long[1]).toFixed(0)}N`);
    }

    // Engine drive forces (rear wheels): torque/R
    const R = car.tireRadius || 0.33;
    if (car.debugForces){
      const d = car.debugForces;
  const F_eng_RL = (d.driveTorqueRL||0) / R; if (Math.abs(F_eng_RL)>1) drawArrowLog(RL, [wheelFwdRL[0]*F_eng_RL, wheelFwdRL[1]*F_eng_RL], '#65f08a', `Drive RL ${Math.round(F_eng_RL)}N`);
  const F_eng_RR = (d.driveTorqueRR||0) / R; if (Math.abs(F_eng_RR)>1) drawArrowLog(RR, [wheelFwdRR[0]*F_eng_RR, wheelFwdRR[1]*F_eng_RR], '#65f08a', `Drive RR ${Math.round(F_eng_RR)}N`);

      // Brake forces at each wheel (torque/R) drawn opposite wheel forward
  const drawBrake = (pos, dir, tq, lbl)=>{ const mag=(Math.abs(tq)/R); if (mag>1) drawArrowLog(pos, [-dir[0]*mag, -dir[1]*mag], '#ff5a5a', `${lbl} ${Math.round(mag)}N`); };
      drawBrake(FL, wheelFwdFL, d.brakeTorqueFL||0, 'Brake FL');
      drawBrake(FR, wheelFwdFR, d.brakeTorqueFR||0, 'Brake FR');
      drawBrake(RL, wheelFwdRL, d.brakeTorqueRL||0, 'Brake RL');
      drawBrake(RR, wheelFwdRR, d.brakeTorqueRR||0, 'Brake RR');

      // Drag vector at CG
  const drag=[d.dragX||0, d.dragY||0]; if (Math.hypot(drag[0],drag[1])>1) drawArrowLog(car.pos, [-drag[0], -drag[1]], '#49e1d8', `Drag ${Math.round(Math.hypot(drag[0],drag[1]))}N`);

      // Residual = total minus tire longitudinal minus drag
      if (car.wheelDebug){
        const proj = (F,dir)=>{ const s=F[0]*dir[0]+F[1]*dir[1]; return [dir[0]*s, dir[1]*s]; };
        const w=car.wheelDebug;
        const sum=(a,b)=>[a[0]+b[0], a[1]+b[1]];
        let sumLong=[0,0];
        sumLong = sum(sumLong, proj(w.FL.F, wheelFwdFL));
        sumLong = sum(sumLong, proj(w.FR.F, wheelFwdFR));
        sumLong = sum(sumLong, proj(w.RL.F, wheelFwdRL));
        sumLong = sum(sumLong, proj(w.RR.F, wheelFwdRR));
        const total=[car.debugForces.totalLongForce||0, car.debugForces.totalLatForce||0];
        const residual=[ total[0] - sumLong[0] + (drag[0]||0), total[1] - sumLong[1] + (drag[1]||0) ];
  if (Math.hypot(residual[0],residual[1])>1) drawArrowLog(car.pos, residual, '#ffd24a', `Residual ${Math.round(Math.hypot(residual[0],residual[1]))}N`);
      }
    }

    // On-screen hint
  // Screen-space legend
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  const gearIdx = drivetrain.gearIndex||0;
  const note = (gearIdx===0) ? 'Isolation: Neutral (N) — Showing forces' : 'Isolation: Switch to Neutral (N) to isolate forces';
  ctx.fillStyle='rgba(255,255,255,0.95)'; ctx.font='12px ui-monospace,Consolas,Menlo,monospace';
  ctx.fillText(note, 14, 20);
  let y=40;
  for (const it of legend){ ctx.fillStyle=it.color; ctx.fillText(it.label, 14, y); y+=16; }
  ctx.restore();
    ctx.restore();
  }
}
