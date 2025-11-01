// Minimal on-screen controls for touch devices
// Provides: steering slider, throttle/brake hold buttons, handbrake/clutch hold, gear up/down buttons

function holdButton(el, onChange){
  let active = false;
  const set = (v)=>{ if (active !== v){ active = v; onChange(active ? 1 : 0); } };
  const down = (e)=>{ e.preventDefault(); el.setPointerCapture?.(e.pointerId); set(true); };
  const up = (e)=>{ e.preventDefault(); set(false); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

export function enableMobileControls(input){
  // Container
  const root = document.createElement('div');
  root.id = 'mobileControls';
  root.innerHTML = `
    <div class="mc-left">
      <input id="mc-steer" type="range" min="-1" max="1" step="0.01" value="0" />
      <div class="mc-gears">
        <button id="mc-gdn" class="mc-btn small">G-</button>
        <button id="mc-gup" class="mc-btn small">G+</button>
        <button id="mc-ign" class="mc-btn small" title="Start engine">IGN</button>
      </div>
    </div>
    <div class="mc-right">
      <div class="mc-col">
        <button id="mc-brk" class="mc-btn brk">BRK</button>
        <button id="mc-hb" class="mc-btn hb">HB</button>
      </div>
      <div class="mc-col">
        <button id="mc-thr" class="mc-btn thr">THR</button>
        <button id="mc-cl" class="mc-btn cl">CL</button>
      </div>
    </div>`;
  document.body.appendChild(root);

  // Steering slider
  const steer = root.querySelector('#mc-steer');
  const applySteer = ()=> input.setAnalog({ steer: parseFloat(steer.value) || 0 });
  steer.addEventListener('input', applySteer);
  steer.addEventListener('change', applySteer);

  // Throttle / Brake / Handbrake / Clutch buttons (hold while pressed)
  holdButton(root.querySelector('#mc-thr'), (v)=> input.setAnalog({ throttle: v }));
  holdButton(root.querySelector('#mc-brk'), (v)=> input.setAnalog({ brake: v }));
  holdButton(root.querySelector('#mc-hb'), (v)=> input.setAnalog({ handbrake: v }));
  holdButton(root.querySelector('#mc-cl'), (v)=> input.setAnalog({ clutch: v }));

  // Gears
  root.querySelector('#mc-gup').addEventListener('click', ()=> input.momentary({ gearUp: true }));
  root.querySelector('#mc-gdn').addEventListener('click', ()=> input.momentary({ gearDown: true }));
  // Engine start (call global hook if present)
  const ign = root.querySelector('#mc-ign');
  if (ign){ ign.addEventListener('click', ()=>{ if (typeof window.startEngine === 'function') window.startEngine(); }); }

  // Start with debug panel hidden on mobile
  const dbgChk = document.getElementById('dbgVisible');
  if (dbgChk && dbgChk.checked){ dbgChk.click(); }
}
