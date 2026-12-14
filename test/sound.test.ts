import { describe, expect, it } from "vitest";
import { figureEight } from "../src/parts/map/place";
import { createSim, readSim, type Snapshot } from "../src/parts/car/sim";
import { createSound, soundMix, type Store } from "../src/sound";
import tuning from "../src/cars/drift-car.json";

const REDLINE = 7000;

/** A phone's saved settings, kept in memory. */
const phone = (): Store => {
  const kept = new Map<string, string>();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) };
};

/** A real snapshot with the engine at `rpm` and the throttle at `throttle`. */
const revving = (rpm: number, throttle = 0.5): Snapshot => {
  const snap = readSim(createSim(tuning, figureEight, figureEight.spawn));
  return { ...snap, engine: { ...snap.engine, rpm }, driven: { ...snap.driven, throttle } };
};

describe("the Sound setting", () => {
  it("is off on a fresh phone, and a tap makes no sound at all", () => {
    let made = 0;
    const sound = createSound(phone(), () => (made++, null));
    expect(sound.enabled()).toBe(false);
    sound.unlock();
    sound.update(revving(3000));
    sound.thump(8);
    expect(made).toBe(0);
  });

  it("turned on, is remembered the next time the game opens", () => {
    const store = phone();
    createSound(store, () => null).setEnabled(true);
    expect(createSound(store, () => null).enabled()).toBe(true);
    createSound(store, () => null).setEnabled(false);
    expect(createSound(store, () => null).enabled()).toBe(false);
  });

  it("starts the sound only on the first tap after it is turned on, and once", () => {
    let made = 0;
    const sound = createSound(phone(), () => (made++, null));
    sound.setEnabled(true);
    expect(made).toBe(0);
    sound.unlock();
    sound.unlock();
    expect(made).toBe(1);
  });

  it("asks a suspended sound to resume on every tap until it runs", () => {
    let resumes = 0;
    const fake = { state: "suspended", resume: () => (resumes++, Promise.resolve()) };
    const sound = createSound(phone(), () => fake as unknown as AudioContext);
    sound.setEnabled(true);
    sound.unlock();
    sound.unlock();
    sound.unlock();
    expect(resumes).toBe(3);
    fake.state = "running";
    sound.unlock();
    expect(resumes).toBe(3);
  });

  it("still works on a phone that blocks saved settings", () => {
    const blocked: Store = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const sound = createSound(blocked, () => null);
    expect(sound.enabled()).toBe(false);
    sound.setEnabled(true);
    expect(sound.enabled()).toBe(true);
  });
});

describe("the sound's mix", () => {
  it("the engine's note rises with the revs", () => {
    const pitches = [900, 2000, 4000, 6500].map((rpm) => soundMix(revving(rpm), REDLINE).engineHz);
    for (let i = 1; i < pitches.length; i++) expect(pitches[i]).toBeGreaterThan(pitches[i - 1]!);
  });

  it("the engine is louder on the throttle", () => {
    expect(soundMix(revving(3000, 1), REDLINE).engineGain).toBeGreaterThan(soundMix(revving(3000, 0), REDLINE).engineGain);
  });

  it("the tyres are quiet rolling straight and squeal when sliding", () => {
    const rolling = revving(2000);
    expect(soundMix({ ...rolling, speed: 15 }, REDLINE).squealGain).toBe(0);
    const slide = (deg: number): Snapshot => {
      const wheels = Object.fromEntries(Object.entries(rolling.wheels).map(([k, w]) => [k, { ...w, slipAngle: (deg * Math.PI) / 180 }])) as Snapshot["wheels"];
      return { ...rolling, speed: 15, wheels };
    };
    const small = soundMix(slide(15), REDLINE).squealGain;
    const big = soundMix(slide(35), REDLINE).squealGain;
    expect(small).toBeGreaterThan(0);
    expect(big).toBeGreaterThan(small);
  });

  it("a hit on the wall thumps, louder the harder, and a touch or no hit makes none", () => {
    const hit = (impact: number) => soundMix({ ...revving(2000), wall: { touching: impact > 0, impact } }, REDLINE).thump;
    expect(hit(0)).toBe(0);
    expect(hit(0.5)).toBe(0);
    expect(hit(4)).toBeGreaterThan(0);
    expect(hit(12)).toBeGreaterThan(hit(4));
  });

  it("the tyres make no squeal on grass", () => {
    const rolling = revving(2000);
    const wheels = Object.fromEntries(Object.entries(rolling.wheels).map(([k, w]) => [k, { ...w, slipAngle: 0.6, surface: "grass" as const }])) as Snapshot["wheels"];
    expect(soundMix({ ...rolling, speed: 15, wheels }, REDLINE).squealGain).toBe(0);
  });
});

describe("the sound with more than one car, and the Player on foot", () => {
  /**
   * A stand-in for the phone's speaker: an AudioContext that is running, and keeps what the game asks of it,
   * every level a volume was set to and how many one-off sounds (a clunk, a thump) were started.
   */
  const speaker = () => {
    const heard = { levels: [] as number[], hits: 0 };
    const param = (log?: number[]) => ({ value: 0, setTargetAtTime: (v: number) => void log?.push(v), setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} });
    const node = <T extends object>(more: T) => ({ connect: <N>(to: N) => to, start: () => {}, ...more });
    const ctx = {
      state: "running",
      currentTime: 0,
      sampleRate: 8,
      destination: node({}),
      createGain: () => node({ gain: param(heard.levels) }),
      createBiquadFilter: () => node({ type: "", frequency: param(), Q: param() }),
      createOscillator: () => node({ type: "", frequency: param() }),
      createBuffer: () => ({ getChannelData: () => new Float32Array(8) }),
      // The squeal's hiss loops for good; anything else started is a one-off.
      createBufferSource: () => {
        const source = { connect: <N>(to: N) => to, buffer: null, loop: false, start: () => void (source.loop || heard.hits++) };
        return source;
      },
      resume: () => Promise.resolve(),
      suspend: () => Promise.resolve(),
    };
    const sound = createSound(phone(), () => ctx as unknown as AudioContext);
    sound.setEnabled(true);
    sound.unlock();
    return { sound, heard };
  };
  const inGear = (gear: number, rpm = 2000): Snapshot => {
    const snap = revving(rpm);
    return { ...snap, engine: { ...snap.engine, gear } };
  };

  it("from outside the car the engine is heard quietly, at the same note: about a third as loud as from the seat", () => {
    // Idling at 900 with the Throttle shut, from the seat: 0.05 + 0.05 × 900 / 7000 = 0.0564.
    const seat = soundMix(revving(900, 0), REDLINE), outside = soundMix(revving(900, 0), REDLINE, true);
    expect(seat.engineGain).toBeCloseTo(0.0564, 4);
    expect(outside.engineGain).toBeCloseTo(0.35 * 0.0564, 4);
    expect(outside.engineHz).toBe(seat.engineHz);
  });

  it("is told the redline of the car being driven: the Pickup's lazy six at its 4,800 is as loud as it gets", () => {
    const { sound, heard } = speaker();
    // Full Throttle at 4,800 rpm. Against the 7,000 the sound was made with: 0.05 + 0.1 + 0.05 × 4800 / 7000 = 0.1843.
    sound.update(revving(4800, 1));
    expect(heard.levels.some((v) => Math.abs(v - 0.1843) < 1e-4)).toBe(true);
    expect(heard.levels.some((v) => Math.abs(v - 0.2) < 1e-4)).toBe(false);
    // Against its own 4,800 it is at its redline: 0.05 + 0.1 + 0.05 = 0.2.
    sound.update(revving(4800, 1), { redlineRpm: 4800 });
    expect(heard.levels.some((v) => Math.abs(v - 0.2) < 1e-4)).toBe(true);
  });

  it("clunks on a gear change in the car, and not for the gear of a car the Player has just got into", () => {
    const { sound, heard } = speaker();
    sound.update(inGear(1));
    sound.update(inGear(2));
    expect(heard.hits).toBe(1);
    // Out on foot, the car left in second; then into another car stood in first: no gear was changed.
    sound.update(inGear(2), { onFoot: true });
    sound.update(inGear(1), { onFoot: true });
    sound.update(inGear(1));
    expect(heard.hits).toBe(1);
    // In that car, its own next change clunks as ever.
    sound.update(inGear(2));
    expect(heard.hits).toBe(2);
  });

  it("on foot the engine is set to its quiet level", () => {
    const { sound, heard } = speaker();
    sound.update(revving(900, 0), { onFoot: true });
    expect(heard.levels.some((v) => Math.abs(v - 0.35 * 0.0564) < 1e-4)).toBe(true);
    expect(heard.levels.some((v) => Math.abs(v - 0.0564) < 1e-4)).toBe(false);
  });
});
