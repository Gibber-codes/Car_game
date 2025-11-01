// Simple simulation tests to validate core behaviors without rendering
import { Car } from '../vehicle/car.js';
import { Drivetrain, defaultDrivetrainConfig, enginePresets } from '../vehicle/drivetrain.js';

function simulate(seconds, stepFn){
  const dt = 1/120; let t=0; while (t<seconds){ stepFn(dt); t+=dt; }
}

function avg(arr){ return arr.reduce((a,b)=>a+b,0)/Math.max(1,arr.length); }

export async function runAllTests(engineKey='2.0T_4cyl'){
  const presets = enginePresets();
  const eng = presets[engineKey] || presets['2.0T_4cyl'];
  const cfg = defaultDrivetrainConfig(); cfg.engine = eng;

  const results = [];

  // Test 1: Stationary burnout in 1st (throttle 1, a bit of handbrake)
  {
    const car = new Car(); const dtv = new Drivetrain(cfg);
    dtv.setGear(1);
    const rearUsageHist=[];
    simulate(2.0, (dt)=>{
      const input={ steer:0, throttle:1, brake:0, handbrake:0.25, clutch:0, gearUpEvent:false, gearDownEvent:false };
      car.step(dt, dtv, input); rearUsageHist.push(car.rearUsage);
    });
    const pass = avg(rearUsageHist.slice(-60))>0.9; // average over last 0.5s
    results.push({name:'Stationary burnout (1st)', pass, detail:`rearUsageAvg=${avg(rearUsageHist.slice(-60)).toFixed(2)}`});
  }

  // Test 2: Third-gear burnout kick (clutch dump)
  {
    const car = new Car(); const dtv = new Drivetrain(cfg);
    dtv.setGear(3);
    let peak=0; let phase=0;
    simulate(2.5, (dt)=>{
      let input={ steer:0, throttle:1, brake:0, handbrake:0, clutch:phase<0.5?1:0, gearUpEvent:false, gearDownEvent:false };
      car.step(dt, dtv, input); peak=Math.max(peak, car.rearUsage); phase+=dt;
    });
    const pass = peak>0.9; results.push({name:'3rd gear burnout (clutch kick)', pass, detail:`peakRearUsage=${peak.toFixed(2)}`});
  }

  // Test 3: Clutch kick initiates slip spike while moving
  {
    const car = new Car(); const dtv = new Drivetrain(cfg);
    dtv.setGear(2);
    let peak=0; let t=0;
    simulate(3.0, (dt)=>{
      let clutch = (t>1.0 && t<1.2) ? 1 : 0; // kick between 1.0s and 1.2s
      const input={ steer:0.1, throttle:0.9, brake:0, handbrake:0, clutch, gearUpEvent:false, gearDownEvent:false };
      car.step(dt, dtv, input); peak=Math.max(peak, car.rearUsage); t+=dt;
    });
    const pass = peak>0.8; results.push({name:'Clutch kick slip spike', pass, detail:`peakRearUsage=${peak.toFixed(2)}`});
  }

  return results;
}
