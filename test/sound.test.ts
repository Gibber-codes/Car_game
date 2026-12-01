import { describe, expect, it } from "vitest";
import { figureEight } from "../src/place";
import { createSim, readSim, type Snapshot } from "../src/sim";
import { createSound, soundMix, type Store } from "../src/sound";
import tuning from "../src/tuning.json";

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

  it("the tyres make no squeal on grass", () => {
    const rolling = revving(2000);
    const wheels = Object.fromEntries(Object.entries(rolling.wheels).map(([k, w]) => [k, { ...w, slipAngle: 0.6, surface: "grass" as const }])) as Snapshot["wheels"];
    expect(soundMix({ ...rolling, speed: 15, wheels }, REDLINE).squealGain).toBe(0);
  });
});
