import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls, type Snapshot, type Tuning } from "../src/parts/car/sim";
import type { Place } from "../src/parts/map/place";
import driftJson from "../src/cars/drift-car.json";
import roadJson from "../src/tuning.json";

/**
 * The road car: `src/tuning.json`'s car, the one the game started in until 2026-12-11 (decision 0022). A normal car, driven as
 * the phone drives it: a Steer button is on or off, the Throttle 0.35, 0.65 or 1, the Brake 0.3, 0.6 or 1.
 * Each test says what a normal car does there; the drift car beside it (`src/cars/drift-car.json`, held by
 * `test/sim.test.ts`) is what it is not.
 */
const road = roadJson as Tuning;
const drift = driftJson as Tuning;

/** Open tarmac, far wider than any drive here, flat, no wall. */
const SIZE = 4000;
const lot: Place = {
  paths: [{ name: "lot", points: [[-SIZE / 2, 0], [SIZE / 2, 0]], closed: false, width: SIZE, curb: 0, grass: 0 }],
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};

const KMH = 3.6, DEG = Math.PI / 180, G = 9.81, DT = 1 / 60;
const NONE: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: true, shiftUp: false, shiftDown: false };

interface Row { t: number; c: Controls; s: Snapshot }

/** Drives `t` from `kmh` for `seconds`, the script pressing what it likes each frame from the time and the car then. */
const run = (t: Tuning, kmh: number, seconds: number, script: (time: number, s: Snapshot) => Partial<Controls>): Row[] => {
  let sim = createSim(t, lot, { ...lot.spawn, speed: kmh / KMH });
  const rows: Row[] = [];
  for (let i = 1; i <= Math.round(seconds / DT); i++) {
    const c = { ...NONE, ...script(i * DT, readSim(sim)) };
    sim = stepSim(sim, c, DT);
    rows.push({ t: i * DT, c, s: readSim(sim) });
  }
  return rows;
};

/** How far the rear axle slides across itself, degrees: a few on grip, tens in a slide. */
const rearSlip = (t: Tuning, s: Snapshot) => Math.abs(Math.atan2(s.velocity.left - s.yawRate * t.car.wheelbase * t.car.frontWeight, Math.max(1, Math.abs(s.velocity.forward)))) / DEG;
const most = (rows: Row[], of: (s: Snapshot) => number) => rows.reduce((m, r) => Math.max(m, of(r.s)), 0);
const worstSlip = (t: Tuning, rows: Row[]) => most(rows, (s) => rearSlip(t, s));
const when = (rows: Row[], kmh: number) => rows.find((r) => r.s.speed * KMH >= kmh)?.t ?? Number.POSITIVE_INFINITY;
/** How far it went before it stood still, metres; never, if it did not stop. */
const stopped = (rows: Row[]) => {
  const at = rows.find((r) => r.s.speed < 0.05);
  return at ? Math.hypot(at.s.position.x, at.s.position.y) : Number.POSITIVE_INFINITY;
};
/** A Player changing up near the redline, with a flick. */
const flicks = (t: Tuning) => {
  let last = -9;
  return (time: number, s: Snapshot) => {
    const up = s.engine.gear >= 1 && s.engine.gear < t.car.gearbox.ratios.length && s.engine.rpm > t.engines[t.car.engine]!.redlineRpm - 400 && time - last > 0.5;
    if (up) last = time;
    return up;
  };
};
/** Mid Throttle below a speed, none above it: a Player holding that speed. */
const holding = (kmh: number, s: Snapshot) => (s.speed * KMH < kmh ? 0.65 : 0);

describe("the road car pulls away and stops like a normal car", () => {
  it("reaches 100 km/h on full Throttle in 7 to 10 s, the rears never spinning up", () => {
    const up = flicks(road);
    const rows = run(road, 0, 15, (time, s) => ({ throttle: 1, shiftUp: up(time, s) }));
    expect(when(rows, 100)).toBeGreaterThan(7);
    expect(when(rows, 100)).toBeLessThan(10);
    expect(most(rows, (s) => s.wheels.rearLeft.slipRatio)).toBeLessThan(0.25);
  });

  it("pulls away no harder on Low than on Mid, and gently: under 0.4 g", () => {
    const peak = (throttle: number) => most(run(road, 0, 4, () => ({ throttle })), (s) => s.accel.forward / G);
    expect(peak(0.35)).toBeLessThan(0.4);
    expect(peak(0.35)).toBeLessThan(peak(0.65) + 0.08);
    expect(peak(1)).toBeGreaterThan(peak(0.65));
  });

  it("stops from 100 km/h on the Hard Brake within 43 m, dead straight, no wheel locked", () => {
    const rows = run(road, 100, 8, () => ({ brake: 1 }));
    expect(stopped(rows)).toBeLessThan(43);
    expect(most(rows, (s) => Math.abs(s.yaw) / DEG)).toBeLessThan(0.5);
    const rolling = rows.filter((r) => r.s.speed > 4);
    for (const wheel of ["frontLeft", "rearLeft"] as const) expect(Math.min(...rolling.map((r) => r.s.wheels[wheel].slipRatio)), wheel).toBeGreaterThan(-0.2);
  });

  it("stops better than the drift car did on every Brake band", () => {
    for (const brake of [0.3, 0.6, 1]) expect(stopped(run(road, 100, 14, () => ({ brake }))), `Brake ${brake}`).toBeLessThan(stopped(run(drift, 100, 14, () => ({ brake }))) - 5);
  });

  it("stops on the Light Brake though the Throttle thumb is still hard down, as far as with it lifted", () => {
    const lifted = stopped(run(road, 100, 30, () => ({ brake: 0.3 })));
    const held = stopped(run(road, 100, 30, () => ({ brake: 0.3, throttle: 1 })));
    expect(held).toBeLessThan(lifted + 2);
    // The drift car's override shut only a share of the Throttle: it never stopped.
    expect(stopped(run(drift, 100, 30, () => ({ brake: 0.3, throttle: 1 })))).toBe(Number.POSITIVE_INFINITY);
  });

  it("has no Line lock: Brake and Throttle both held at a standstill, it stands still at idle and no Burnout starts", () => {
    const rows = run(road, 0, 3, (time) => ({ brake: 0.6, throttle: time > 1 ? 1 : 0 }));
    expect(rows.some((r) => r.s.engine.lineLock)).toBe(false);
    expect(most(rows, (s) => s.speed)).toBeLessThan(0.05);
    expect(most(rows, (s) => s.wheels.rearLeft.spin)).toBeLessThan(0.5);
    expect(most(rows, (s) => s.engine.rpm)).toBeLessThan(1500);
    // The drift car keeps its Burnout.
    expect(run(drift, 0, 3, (time) => ({ brake: 0.6, throttle: time > 1 ? 1 : 0 })).some((r) => r.s.engine.lineLock)).toBe(true);
  });
});

describe("the road car corners like a normal car", () => {
  it("held full over it corners at 1.1 to 1.35 g on its sticky tyres, a little short of their peak, the tail in line", () => {
    for (const kmh of [60, 100, 130]) {
      const rows = run(road, kmh, 8, (_, s) => ({ steer: 1, throttle: holding(kmh, s) }));
      const late = rows.filter((r) => r.t > 4);
      const g = late.reduce((sum, r) => sum + (r.s.yawRate * r.s.velocity.forward) / G, 0) / late.length;
      expect(g, `at ${kmh} km/h`).toBeGreaterThan(1.1);
      expect(g, `at ${kmh} km/h`).toBeLessThan(1.35);
      expect(worstSlip(road, rows), `at ${kmh} km/h`).toBeLessThan(6);
    }
  });

  it("turns at speed at least as far as the drift car did: a Steer button held two seconds at 100, 140 and 180 km/h (Gabriel, 2026-12-10: \"I can't even turn at higher speeds\")", () => {
    const turned = (t: Tuning, kmh: number, seconds: number) => Math.abs(run(t, kmh, seconds, () => ({ steer: 1, throttle: 0.65 })).at(-1)!.s.yaw) / DEG;
    for (const kmh of [100, 140]) expect(turned(road, kmh, 2), `${kmh} km/h`).toBeGreaterThan(turned(drift, kmh, 2) * 1.1);
    expect(turned(road, 180, 2)).toBeGreaterThan(30);
    // And as soon: within a degree and a half of it after half a second.
    expect(turned(road, 100, 0.5)).toBeGreaterThan(turned(drift, 100, 0.5) - 1.5);
  });

  it("a tap of a Steer button is a nudge: a tenth of a second at 100 km/h turns it under 3°, where the drift car turned over 4°", () => {
    const turned = (t: Tuning) => Math.abs(run(t, 100, 3, (time, s) => ({ steer: time <= 0.1 ? 1 : 0, throttle: holding(100, s) })).at(-1)!.s.yaw) / DEG;
    expect(turned(road)).toBeLessThan(3);
    expect(turned(road)).toBeGreaterThan(0.3);
    expect(turned(drift)).toBeGreaterThan(4);
  });

  it("let go after a tap it runs straight again within two seconds", () => {
    const rows = run(road, 100, 3, (time, s) => ({ steer: time <= 0.4 ? 1 : 0, throttle: holding(100, s) }));
    expect(Math.abs(rows.at(-1)!.s.yawRate) / DEG).toBeLessThan(0.05);
  });

  it("a quick left, right, left at 100 km/h is no Feint: the helps stay on and the tail stays in, the last button held or not", () => {
    for (const last of [0, 1]) {
      const rows = run(road, 100, 5, (time) => ({ steer: time <= 0.4 ? 1 : time <= 0.8 ? -1 : time <= 1.2 ? 1 : last, throttle: 0.65 }));
      expect(most(rows, (s) => s.driven.freed), `last ${last}`).toBe(0);
      expect(most(rows, (s) => s.driven.loose), `last ${last}`).toBe(0);
      expect(worstSlip(road, rows), `last ${last}`).toBeLessThan(7);
    }
    // The same thumbs spin the drift car round.
    expect(worstSlip(drift, run(drift, 100, 5, (time) => ({ steer: time <= 0.4 ? 1 : time <= 0.8 ? -1 : 1, throttle: 0.65 })))).toBeGreaterThan(45);
  });

  it("never spins on full Throttle in a fast bend, on lifting off in it, or on the Brake in it", () => {
    for (const kmh of [100, 130, 160]) {
      const up = flicks(road);
      const pressed: Record<string, (time: number, s: Snapshot) => Partial<Controls>> = {
        "full Throttle": (time, s) => ({ throttle: 1, shiftUp: up(time, s) }),
        "lifting off": (time) => ({ throttle: time < 2 ? 1 : 0 }),
        "Hard Brake": (time) => ({ throttle: time < 2 ? 0.65 : 0, brake: time < 2 ? 0 : 1 }),
        "Light Brake": (time) => ({ throttle: time < 2 ? 0.65 : 0, brake: time < 2 ? 0 : 0.3 }),
      };
      for (const [what, script] of Object.entries(pressed)) expect(worstSlip(road, run(road, kmh, 9, (time, s) => ({ steer: 1, ...script(time, s) }))), `${what} from ${kmh} km/h`).toBeLessThan(8);
    }
    // The drift car spun on full Throttle from 130.
    expect(worstSlip(drift, run(drift, 130, 8, () => ({ steer: 1, throttle: 1 })))).toBeGreaterThan(45);
  });

  it("full lock and full Throttle from a standstill pulls round and away, never into a donut", () => {
    for (const throttle of [0.35, 0.65, 1]) {
      const rows = run(road, 0, 6, () => ({ steer: 1, throttle }));
      expect(worstSlip(road, rows), `Throttle ${throttle}`).toBeLessThan(8);
      expect(rows.at(-1)!.s.speed * KMH, `Throttle ${throttle}`).toBeGreaterThan(25);
      expect(most(rows, (s) => Math.max(s.wheels.rearLeft.slipRatio, s.wheels.rearRight.slipRatio)), `Throttle ${throttle}`).toBeLessThan(0.5);
    }
  });

  it("rolls round a slow turn with nothing pressed but Steer, its open diff not dragging it to a stop: twice as far round as the drift car", () => {
    const round = (t: Tuning) => Math.abs(run(t, 20, 8, () => ({ steer: 1 })).at(-1)!.s.yaw) / DEG;
    expect(round(road)).toBeGreaterThan(160);
    expect(round(road)).toBeGreaterThan(round(drift) * 1.6);
  });

  it("still steers on the Hard Brake from 100 km/h, and stops within 55 m", () => {
    const rows = run(road, 100, 8, () => ({ steer: 1, brake: 1 }));
    expect(stopped(rows)).toBeLessThan(55);
    expect(Math.abs(rows.at(-1)!.s.yaw) / DEG).toBeGreaterThan(20);
    expect(worstSlip(road, rows)).toBeLessThan(8);
  });
});

describe("the road car is hard to upset", () => {
  it("a weave of the Steer buttons, eight swings at the car's own rhythm, never builds into a slide at 100 or 120 km/h", () => {
    for (const [kmh, side] of [[100, 0.6], [100, 0.8], [120, 0.7]] as const)
      for (const throttle of [0, 1]) {
        const rows = run(road, kmh, side * 8, (time) => ({ steer: Math.floor(time / side) % 2 ? -1 : 1, throttle }));
        expect(worstSlip(road, rows), `${kmh} km/h, ${side} s a side, Throttle ${throttle}`).toBeLessThan(12);
      }
  });

  it("a fast weave, ten swings on full Throttle from 130 to 170 km/h, stays in line too", () => {
    for (const [kmh, side] of [[130, 0.5], [130, 0.6], [140, 0.6], [160, 0.7], [170, 0.5], [170, 0.7]] as const) {
      const rows = run(road, kmh, side * 10, (time) => ({ steer: Math.floor(time / side) % 2 ? -1 : 1, throttle: 1 }));
      expect(worstSlip(road, rows), `${kmh} km/h, ${side} s a side`).toBeLessThan(8);
      expect(most(rows, (s) => s.driven.freed)).toBe(0);
    }
  });

  it("rolling backwards in a forward gear the Throttle and the Steer buttons are still the Player's, and it drives off forwards", () => {
    let sim = createSim(road, lot, { ...lot.spawn, speed: 20, travel: 170 * DEG });
    let forwardsAt = Number.POSITIVE_INFINITY;
    let shut = 0;
    for (let i = 1; i <= 600; i++) {
      sim = stepSim(sim, { ...NONE, steer: 1, throttle: 1 }, DT);
      const s = readSim(sim);
      if (s.velocity.forward < -5 && s.driven.throttle < 0.05) shut += DT;
      if (s.velocity.forward > 1) forwardsAt = Math.min(forwardsAt, i * DT);
    }
    expect(forwardsAt).toBeLessThan(3);
    expect(shut).toBeLessThan(0.5);
  });

  it("a Steer press one substep long is no Feint either, at any frame rate", () => {
    let sim = createSim(road, lot, { ...lot.spawn, speed: 100 / KMH });
    let freed = 0;
    for (let i = 0; i < 240; i++) {
      sim = stepSim(sim, { ...NONE, throttle: 0.65, steer: i === 60 ? 1 : -1 }, 1 / 120);
      freed = Math.max(freed, readSim(sim).driven.freed);
    }
    expect(freed).toBe(0);
  });

  it("the Brake still shuts the Throttle with the wheelspin limit turned off", () => {
    const off: Tuning = { ...road, driver: { ...road.driver, helps: { ...road.driver.helps, wheelspinLimit: 1 } } };
    expect(stopped(run(off, 100, 30, () => ({ brake: 0.3, throttle: 1 })))).toBeLessThan(110);
    expect(most(run(off, 0, 3, () => ({ brake: 0.3, throttle: 1 })), (s) => s.speed)).toBeLessThan(0.05);
  });

  it("with the Driver's gears it changes up well short of the redline, and a stop held on the Brake does not back up at once", () => {
    const auto = run(road, 0, 20, () => ({ manualGears: false, throttle: 0.35 }));
    for (let i = 1; i < auto.length; i++)
      if (auto[i]!.s.engine.gear > auto[i - 1]!.s.engine.gear) expect(auto[i - 1]!.s.engine.rpm).toBeLessThan(5600);
    expect(auto.at(-1)!.s.engine.gear).toBeGreaterThan(1);
    // Stopped, it stands a second and a half on the held Brake before it backs up; the drift car, half a second.
    const backsUpAfter = (t: Tuning) => {
      const rows = run(t, 30, 5, () => ({ manualGears: false, brake: 1 }));
      return rows.find((r) => r.s.velocity.forward * KMH < -1)!.t - rows.find((r) => r.s.speed < 0.05)!.t;
    };
    expect(backsUpAfter(road)).toBeGreaterThan(1.5);
    expect(backsUpAfter(drift)).toBeLessThan(1);
  });
});

describe("the road car still drifts when the Player asks: the Handbrake or a Clutch kick, and the slide is theirs", () => {
  const bodySlip = (s: Snapshot) => Math.atan2(s.velocity.left, Math.max(1, Math.abs(s.velocity.forward))) / DEG;
  // The wheel driven against the Steer button the Player holds, seconds of it.
  const against = (rows: Row[]) => rows.filter((r) => r.c.steer !== 0 && r.s.driven.steer * r.c.steer < -0.05).length * DT;

  it("Steer left and Throttle held, a Handbrake pull turns it harder left, never the other way (Gabriel's recording, 2026-12-10: \"I'm holding down left and when I try to slide I go the other way\")", () => {
    const pull = (t: Tuning, handbrake: number) => run(t, 55, 2.2, (time) => ({ steer: 1, throttle: 1, handbrake: time >= 1 ? handbrake : 0 }));
    const turned = (rows: Row[]) => (rows.at(-1)!.s.yaw - rows.find((r) => r.t >= 1)!.s.yaw) / DEG;
    const rows = pull(road, 1);
    expect(against(rows)).toBe(0);
    for (const r of rows) expect(r.s.yawRate, `at ${r.t.toFixed(2)} s`).toBeGreaterThan(0);
    // Further round than the same turn with no Handbrake, and as far as the drift car's.
    expect(turned(rows)).toBeGreaterThan(turned(pull(road, 0)) * 1.5);
    expect(turned(rows)).toBeGreaterThan(turned(pull(drift, 1)) * 0.8);
    expect(most(rows, (s) => -bodySlip(s))).toBeGreaterThan(40);
  });

  it("after the pull the slide stays the Player's while the rears slide: the wheel is never taken from the held button", () => {
    // Long pulls too, where the car goes fully sideways and its forward speed falls under the tyres' slip floor
    // (the cars session's sweep, 2026-12-10: the help came back there with 80° of rear slip).
    for (const kmh of [40, 55, 80, 130])
      for (const pull of [0.6, 1.2]) {
        const rows = run(road, kmh, 6, (time) => ({ steer: 1, throttle: 1, handbrake: time >= 1 && time < 1 + pull ? 1 : 0 }));
        expect(against(rows), `a ${pull} s pull from ${kmh} km/h`).toBe(0);
        // Let loose for as long as the rears slide past where the stability help would have caught them.
        for (const r of rows)
          if (r.t > 1 + pull && r.s.speed > 2 && rearSlip(road, r.s) > road.driver.helps.stabilityDeg + 0.5) expect(r.s.driven.freed, `at ${r.t.toFixed(2)} s`).toBeGreaterThan(0);
      }
  });

  it("the slide over, a Throttle still held is never shut for long while the open diff's inner rear spins down", () => {
    for (const kmh of [30, 50, 80])
      for (const pull of [1, 1.5]) {
        const rows = run(road, kmh, pull + 10, (time) => ({ steer: 1, throttle: 1, handbrake: time < pull ? 1 : 0 }));
        let shut = 0;
        let longest = 0;
        for (const r of rows.filter((x) => x.t > pull)) {
          shut = r.s.driven.shiftLeft === 0 && r.s.driven.throttle < 0.05 ? shut + DT : 0;
          longest = Math.max(longest, shut);
        }
        expect(longest, `a ${pull} s pull from ${kmh} km/h`).toBeLessThan(0.45);
      }
  });

  it("a dab of the Handbrake swings the tail out; let go of everything, it gathers itself up with no swing back, and the stability help is at work again", () => {
    const rows = run(road, 60, 6, (time) => ({ steer: time < 1.5 ? 1 : 0, throttle: time < 1.5 ? 1 : 0, handbrake: time >= 1 && time < 1.5 ? 1 : 0 }));
    expect(most(rows, (s) => -bodySlip(s))).toBeGreaterThan(25);
    expect(most(rows, (s) => -bodySlip(s))).toBeLessThan(60);
    // Never out the other side.
    expect(most(rows.filter((r) => r.t > 1.5), (s) => bodySlip(s))).toBeLessThan(8);
    const end = rows.at(-1)!.s;
    expect(Math.abs(end.yawRate) / DEG).toBeLessThan(0.5);
    expect(end.velocity.forward * KMH).toBeGreaterThan(20);
    expect(end.driven.freed).toBe(0);
    expect(end.driven.rearGrip).toBe(road.driver.helps.roadRearGrip);
  });

  it("a Clutch kick on full Throttle in a bend lets the tail out too", () => {
    const rows = run(road, 50, 4, (time) => ({ steer: 1, throttle: 1, clutchKick: time >= 1 && time < 1.5 }));
    expect(most(rows, (s) => -bodySlip(s))).toBeGreaterThan(40);
    expect(against(rows)).toBe(0);
  });

  it("the slide over, the stability help comes back though Steer and Throttle stay held: an open diff's spinning inner rear does not keep it away", () => {
    const rows = run(road, 40, 10, (time) => ({ steer: 1, throttle: 1, handbrake: time >= 1 && time < 1.15 ? 1 : 0 }));
    const backAt = rows.find((r) => r.t > 1.15 && r.s.driven.freed === 0)?.t ?? Number.POSITIVE_INFINITY;
    expect(backAt).toBeLessThan(9);
    expect(rows.at(-1)!.s.driven.rearGrip).toBe(road.driver.helps.roadRearGrip);
  });

  it("spun round and rolling backwards with Steer and Throttle held, the Throttle is never dead for long and it drives off forwards", () => {
    let sim = createSim(road, lot, { ...lot.spawn, speed: 5, travel: 180 * DEG });
    let dead = 0;
    let longest = 0;
    let forwardsAt = Number.POSITIVE_INFINITY;
    for (let i = 1; i <= 360; i++) {
      sim = stepSim(sim, { ...NONE, steer: 1, throttle: 1 }, DT);
      const s = readSim(sim);
      dead = s.velocity.forward < -0.5 && s.driven.throttle < 0.05 ? dead + DT : 0;
      longest = Math.max(longest, dead);
      if (s.velocity.forward > 1) forwardsAt = Math.min(forwardsAt, i * DT);
    }
    expect(longest).toBeLessThan(0.5);
    expect(forwardsAt).toBeLessThan(4.5);
  });

  it("spun round by the Handbrake and rolling backwards sideways, still let loose, the Throttle and the wheel stay the Player's", () => {
    let sim = createSim(road, lot, { ...lot.spawn, speed: 60 / KMH });
    let worst = 1;
    let back = 0;
    let backFor = 0;
    for (let i = 1; i <= 600; i++) {
      const time = i * DT;
      sim = stepSim(sim, { ...NONE, steer: 1, throttle: 1, handbrake: time >= 1 && time < 2.2 ? 1 : 0 }, DT);
      const s = readSim(sim);
      const rolling = time > 2.2 && s.velocity.forward < -1 && s.speed > road.driver.helps.fromSpeed;
      back = rolling ? back + DT : 0;
      backFor = Math.max(backFor, back);
      // Past the moment the wheel takes to wind back from the slide it was guarding going forwards.
      if (back > 0.15) worst = Math.min(worst, s.driven.throttle, s.driven.steer);
    }
    expect(backFor).toBeGreaterThan(0.3);
    expect(worst).toBeGreaterThan(0.95);
  });

  it("with the wheelspin limit turned off (the Test drives page can), Road grip stays: the car corners on it as saved", () => {
    const off: Tuning = { ...road, driver: { ...road.driver, helps: { ...road.driver.helps, wheelspinLimit: 1 } } };
    const rows = run(off, 60, 1, () => ({ steer: 1, throttle: 0.65 }));
    expect(rows.at(-1)!.s.driven.rearGrip).toBe(road.driver.helps.roadRearGrip);
    expect(drift.driver.helps.wheelspinLimit).toBeLessThan(1);
    const driftOff: Tuning = { ...drift, driver: { ...drift.driver, helps: { ...drift.driver.helps, wheelspinLimit: 1 } } };
    expect(run(driftOff, 60, 1, () => ({ steer: 1, throttle: 0.65 })).at(-1)!.s.driven.rearGrip).toBe(1);
  });

  it("a Tuning with tractionHoldSeconds 0 still drives, its numbers all finite", () => {
    const none: Tuning = { ...road, driver: { ...road.driver, helps: { ...road.driver.helps, tractionHoldSeconds: 0 } } };
    for (const r of run(none, 60, 3, (time) => ({ steer: 1, throttle: 1, handbrake: time > 1 && time < 1.5 ? 1 : 0 })))
      expect(Number.isFinite(r.s.driven.throttle) && Number.isFinite(r.s.driven.rearGrip) && Number.isFinite(r.s.speed)).toBe(true);
  });

  it("a Tuning kept from before stabilityDeg (this morning's Recording) still drives: the help goes by its spinGuardDeg", () => {
    const helps: Record<string, number> = { ...road.driver.helps, spinGuard: 1, spinGuardDeg: 6 };
    delete helps.stabilityDeg;
    const old = { ...road, driver: { ...road.driver, helps } } as unknown as Tuning;
    const rows = run(old, 100, 3, (time) => ({ steer: 1, throttle: 1, handbrake: time > 1 && time < 1.3 ? 1 : 0 }));
    for (const r of rows) expect(Number.isFinite(r.s.yawRate) && Number.isFinite(r.s.speed)).toBe(true);
  });

  it("without the Handbrake or a kick the same held turn never slides: the help catches only what was not asked for", () => {
    const rows = run(road, 55, 6, () => ({ steer: 1, throttle: 1 }));
    expect(worstSlip(road, rows)).toBeLessThan(6);
    expect(most(rows, (s) => s.driven.freed)).toBe(0);
  });
});

describe("the road car's switches", () => {
  it("are all off in the saved drift car, so it drives as it always did", () => {
    expect(drift.car.steerGripEase).toBe(0);
    expect(drift.car.absRearSlip).toBe(0);
    expect(drift.driver.helps.stability).toBe(0);
    expect(drift.driver.helps.overrideAt).toBe(0);
    expect(drift.driver.burnoutRpm).toBeGreaterThan(0);
  });

  it("the drift car has every key the road car has, so a car laid over it can say any of them", () => {
    const keys = (o: object, at = ""): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${at}${k}.`) : [`${at}${k}`]));
    expect(keys(drift.car)).toEqual(keys(road.car));
    expect(keys(drift.driver)).toEqual(keys(road.driver));
  });

  it("the rear Anti-lock keeps a rear wheel turning on the Hard Brake in a bend, where without it the open diff's inner rear locks", () => {
    const least = (t: Tuning) => Math.min(...run(t, 100, 6, (time) => ({ steer: 1, brake: time > 1 ? 1 : 0, throttle: time > 1 ? 0 : 0.65 })).filter((r) => r.s.speed > 5).map((r) => Math.min(r.s.wheels.rearLeft.slipRatio, r.s.wheels.rearRight.slipRatio)));
    const without: Tuning = { ...road, car: { ...road.car, absRearSlip: 0 } };
    expect(least(road)).toBeGreaterThan(-0.2);
    expect(least(without)).toBeLessThan(-0.9);
  });
});
