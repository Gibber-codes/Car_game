// Minimal dark debug panel wiring with a couple sliders
import { enginePresets } from '../vehicle/drivetrain.js';

export class DebugPanel{
  constructor(){
    this.root = document.getElementById('debug');
    this.chkVisible = document.getElementById('dbgVisible');
    this.btnStart = document.getElementById('btnStart');
    this.selSurface = document.getElementById('surface');
    this.selEngine = document.getElementById('engine');
    this.chkForces = document.getElementById('showForces');
    this.chkVel = document.getElementById('showVel');
  this.slCoast = document.getElementById('coast');
  this.lblCoast = document.getElementById('coastVal');
    this.slBias = document.getElementById('bias');
    this.lblBias = document.getElementById('biasVal');
    this.chkABS = document.getElementById('abs');

    this.el = {
      spd: document.getElementById('spd'),
      rpm: document.getElementById('rpm'),
      gear: document.getElementById('gear'),
      slipR: document.getElementById('slipR'),
      kapR: document.getElementById('kapR'),
      barThr: document.querySelector('#barThr .fill'),
      barBrk: document.querySelector('#barBrk .fill'),
      barCl: document.querySelector('#barCl .fill'),
      barHb: document.querySelector('#barHb .fill'),
      barSteer: document.querySelector('#barSteer .fill'),
      steerDeg: document.getElementById('steerDeg'),
      barTqEng: document.querySelector('#barTqEng .fill'),
      barTqCl: document.querySelector('#barTqCl .fill'),
      barTqWL: document.querySelector('#barTqWL .fill'),
      barTqWR: document.querySelector('#barTqWR .fill'),
    };

  this.chkVisible?.addEventListener('change', ()=>{ this.root.hidden = !this.chkVisible.checked; });
  this.btnStart?.addEventListener('click', ()=>{ this.onStart && this.onStart(); });
    addEventListener('keydown', (e)=>{ if (e.key.toLowerCase()==='f1'){ this.chkVisible.checked = !this.chkVisible.checked; this.root.hidden = !this.chkVisible.checked; }});
    // live update labels for sliders
    if (this.slCoast && this.lblCoast){
      const upd=()=>{ const v=parseFloat(this.slCoast.value)||0; this.lblCoast.textContent=v.toFixed(2); };
      this.slCoast.addEventListener('input', upd); this.slCoast.addEventListener('change', upd); upd();
    }
    if (this.slBias && this.lblBias){
      const updB=()=>{ let v=parseFloat(this.slBias.value)||0.7; v=Math.max(0.3,Math.min(0.9,v)); this.lblBias.textContent=v.toFixed(2); };
      this.slBias.addEventListener('input', updB); this.slBias.addEventListener('change', updB); updB();
    }

    // populate engine presets
    const presets = enginePresets();
    if (this.selEngine && this.selEngine.options.length===0){
      for (const k of Object.keys(presets)){
        const opt=document.createElement('option'); opt.value=k; opt.textContent=k; this.selEngine.appendChild(opt);
      }
      this.selEngine.value = '2.0T_4cyl';
    }
  }
  get options(){
    return {
      showForces: this.chkForces?.checked,
      showVel: this.chkVel?.checked,
      surface: this.selSurface?.value||'asphalt',
      engineKey: this.selEngine?.value||'2.0T_4cyl',
      coastViscous: parseFloat(this.slCoast?.value)||0.5,
      brakeBias: Math.max(0.3, Math.min(0.9, parseFloat(this.slBias?.value)||0.7)),
      absEnabled: !!this.chkABS?.checked,
    };
  }
  update(car, telem, drivetrain){
    if (!this.el.spd) return;
    const spd = Math.hypot(car.vel[0], car.vel[1]);
    this.el.spd.textContent = spd.toFixed(1);
    this.el.rpm.textContent = Math.round(car.engineRPM).toString();
    this.el.gear.textContent = car.gear? String(car.gear) : 'N';
    this.el.slipR.textContent = car.rearUsage.toFixed(2);
    this.el.kapR.textContent = car.rearKappa.toFixed(2);

    // pedal bars
    const pct = (x)=> `${Math.round(Math.max(0,Math.min(1,x))*100)}%`;
    if (this.el.barThr) this.el.barThr.style.width = pct(car.throttle);
    if (this.el.barBrk) this.el.barBrk.style.width = pct(car.brake);
    if (this.el.barCl) this.el.barCl.style.width = pct(car.clutch);
    if (this.el.barHb) this.el.barHb.style.width = pct(car.handbrake);

    // steering bar (-1..1 mapped to 0..100% width centered)
    if (this.el.barSteer){ const w = Math.round((car.steer/(38*Math.PI/180)) * 50) + 50; this.el.barSteer.style.width = `${Math.max(0,Math.min(100,w))}%`; }
    if (this.el.steerDeg){ const deg = (car.steer*180/Math.PI).toFixed(0); this.el.steerDeg.textContent = `${deg}°`; }

    // driveline bars (scale to reasonable ranges)
    const clamp01 = (x)=> Math.max(0, Math.min(1, x));
    if (drivetrain){
      const tEng = Math.abs(drivetrain._lastTqEngine||0)/400; // ~0..1
      const tCl  = Math.abs(drivetrain._lastTqClutch||0)/400;
      const tWL  = Math.abs(drivetrain._lastTqWheelL||0)/1200;
      const tWR  = Math.abs(drivetrain._lastTqWheelR||0)/1200;
      if (this.el.barTqEng) this.el.barTqEng.style.width = `${Math.round(clamp01(tEng)*100)}%`;
      if (this.el.barTqCl)  this.el.barTqCl.style.width  = `${Math.round(clamp01(tCl)*100)}%`;
      if (this.el.barTqWL)  this.el.barTqWL.style.width  = `${Math.round(clamp01(tWL)*100)}%`;
      if (this.el.barTqWR)  this.el.barTqWR.style.width  = `${Math.round(clamp01(tWR)*100)}%`;
    }

    // graph
    const g = document.getElementById('dbgGraph');
    if (g && telem?.hist){
      const ctx = g.getContext('2d'); const W=g.width, H=g.height;
      ctx.clearRect(0,0,W,H);
      // axes
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(0.5,H-0.5); ctx.lineTo(W-0.5,H-0.5); ctx.stroke();
      // helper
      const plot = (arr, accessor, color, scale)=>{
        ctx.strokeStyle=color; ctx.lineWidth=1.5; ctx.beginPath();
        for (let i=0;i<arr.length;i++){
          const idx=(telem.i+i)%arr.length; const s=arr[idx]; if (!s) continue;
          const x = i/(arr.length-1) * (W-6) + 3;
          const y = H-4 - Math.max(0, Math.min(1, accessor(s)*scale)) * (H-8);
          if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        ctx.stroke();
      };
      plot(telem.hist, s=>s.speed/40, '#49e1d8', 1);   // speed 0..~40 m/s (~90 mph)
      plot(telem.hist, s=>s.rpm/7000, '#ffb36e', 1);   // rpm 0..7000
      plot(telem.hist, s=>s.rearUsage, '#ffffff', 0.6); // rear usage 0..~1
      plot(telem.hist, s=>s.frontUsage, '#ff7eb3', 0.6);// front usage 0..~1

      // wheel grip mini (traction circles)
      const wcv = document.getElementById('dbgWheels');
      if (wcv && car.wheelDebug){
        const c=wcv.getContext('2d'); const W=wcv.width, H=wcv.height; c.clearRect(0,0,W,H);
        const drawCircle=(x,y,r,usage,color,overLimit)=>{
          c.save();
          // base circle
          c.strokeStyle='rgba(255,255,255,0.15)'; c.lineWidth=2; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.stroke();
          // usage arc
          c.strokeStyle=color; c.lineWidth=6; c.beginPath(); c.arc(x,y,r-4,-Math.PI*0.75,-Math.PI*0.75 + Math.max(0,Math.min(1,usage))*Math.PI*1.5); c.stroke();
          // highlight ring when exceeding thresholds
          if (overLimit){ c.strokeStyle='rgba(255,90,90,0.9)'; c.lineWidth=2; c.beginPath(); c.arc(x,y,r+3,0,Math.PI*2); c.stroke(); }
          c.restore();
        };
        const grid=[['FL',0.25,0.3,car.wheelDebug.FL],['FR',0.75,0.3,car.wheelDebug.FR],['RL',0.25,0.75,car.wheelDebug.RL],['RR',0.75,0.75,car.wheelDebug.RR]];
        c.font='11px ui-monospace,Consolas,Menlo,monospace'; c.textAlign='center'; c.textBaseline='top';
        for (const [label,gx,gy,wd] of grid){
          if (!wd) continue;
          const x=gx*W, y=gy*H, r=28;
          const u = (wd.usage!=null?wd.usage:0);
          const col = (gy>0.5)?'#ffa94d':'#ff7eb3';
          const kappa = wd.kappa||0;
          const alpha = wd.alpha||0;
          const alphaDeg = Math.abs(alpha) * 180/Math.PI;
          const overK = Math.abs(kappa) > 0.3;
          const overA = alphaDeg > 12;
          const overAny = overK || overA;
          drawCircle(x,y,r,u,col,overAny);

          // text box
          const boxY = y + r + 6;
          const txtK = `κ ${(Math.abs(kappa)).toFixed(2)}`;
          const txtA = `α ${alphaDeg.toFixed(0)}°`;
          // label
          c.fillStyle='rgba(230,234,242,0.85)'; c.fillText(label, x, y - r - 14);
          // kappa row
          c.fillStyle = overK ? '#ff5a5a' : '#d8e1ff'; c.fillText(txtK, x, boxY);
          // alpha row
          c.fillStyle = overA ? '#ff5a5a' : '#d8e1ff'; c.fillText(txtA, x, boxY + 14);
        }
      }
    }
  }
}
