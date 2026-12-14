import type { Snapshot } from "./parts/car/sim";

/** The phone's saved settings: localStorage, or a stand-in in the tests. */
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SOUND_KEY = "drift-sim.sound";

// Off until the game is published to a live audience: turning this on is a go-live step (see CLAUDE.md).
const SOUND_DEFAULT = false;

/** Below this much slide (slip angle in radians, or slip ratio) the tyres are quiet; at SQUEAL_FULL above it, flat out. */
const SQUEAL_START = 0.12;
const SQUEAL_FULL = 0.5;

/** How loud the engine is to the Player stood outside the car, beside how loud it is from the seat. */
const FROM_OUTSIDE = 0.35;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * What the sound should be for a snapshot, with no Web Audio in it: the engine's note (Hz, the firing
 * frequency of a four, rpm / 30) and loudness, and the tyres' squeal loudness and pitch. `redlineRpm` is
 * the snapshot's own car's. `onFoot`, the Player is out of the car and it is the one they left: its engine
 * is heard at the same note, quietly.
 */
export const soundMix = (snap: Snapshot, redlineRpm: number, onFoot = false) => {
  const rpm = Math.max(0, snap.engine.rpm);
  const revs = clamp01(rpm / redlineRpm);
  let slide = 0;
  for (const w of Object.values(snap.wheels))
    if (w.surface === "tarmac") slide = Math.max(slide, Math.hypot(Math.abs(w.slipAngle), Math.abs(w.slipRatio)));
  const squeal = clamp01((slide - SQUEAL_START) / SQUEAL_FULL) * clamp01(snap.speed / 4);
  return {
    engineHz: rpm / 30,
    engineGain: (0.05 + 0.1 * snap.driven.throttle + 0.05 * revs) * (onFoot ? FROM_OUTSIDE : 1),
    squealGain: squeal * 0.3,
    squealHz: 900 + 500 * squeal,
    /** A hit on the tyre wall this frame, 0 to 1 by how hard; below 1 m/s, none. */
    thump: snap.wall.impact >= 1 ? clamp01(snap.wall.impact / 15) : 0,
  };
};

/** One AudioContext's worth of sound: the engine, the squeal, and the one-off clunks and thumps. */
const createRig = (ctx: AudioContext) => {
  const out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);

  // The engine: a sawtooth with a square an octave up, through a low-pass that opens with the throttle.
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 600;
  tone.connect(engineGain).connect(out);
  const low = ctx.createOscillator();
  low.type = "sawtooth";
  const high = ctx.createOscillator();
  high.type = "square";
  const highGain = ctx.createGain();
  highGain.gain.value = 0.3;
  low.connect(tone);
  high.connect(highGain).connect(tone);
  low.start();
  high.start();

  // One second of noise, made once, for the squeal (looped) and the one-off hits.
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const squealGain = ctx.createGain();
  squealGain.gain.value = 0;
  const squealBand = ctx.createBiquadFilter();
  squealBand.type = "bandpass";
  squealBand.Q.value = 12;
  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  hiss.connect(squealBand).connect(squealGain).connect(out);
  hiss.start();

  /** A short burst of low noise: a gear's clunk or a hit on the wall. */
  const hit = (loudness: number, hz: number, seconds: number) => {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(loudness, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5, seconds);
  };

  // How quickly the steady sounds follow the car, seconds.
  const FOLLOW = 0.03;
  return {
    set: (mix: ReturnType<typeof soundMix>, throttle: number) => {
      const t = ctx.currentTime;
      low.frequency.setTargetAtTime(mix.engineHz, t, FOLLOW);
      high.frequency.setTargetAtTime(mix.engineHz * 2, t, FOLLOW);
      tone.frequency.setTargetAtTime(400 + 1400 * throttle, t, FOLLOW);
      engineGain.gain.setTargetAtTime(mix.engineGain, t, FOLLOW);
      squealGain.gain.setTargetAtTime(mix.squealGain, t, FOLLOW);
      squealBand.frequency.setTargetAtTime(mix.squealHz, t, FOLLOW);
    },
    clunk: () => hit(0.35, 300, 0.08),
    thump: (loudness: number) => hit(loudness, 180, 0.25),
  };
};

/**
 * The game's sound, behind the Player's Sound setting, kept on this phone and off by default.
 * `makeContext` makes the AudioContext; it is only called from `unlock`, on a tap after Sound is on,
 * because a phone lets a page play sound only from a tap. Returns null where there is no Web Audio.
 * `redlineRpm` is the redline of the car the game starts in; `update` is told another car's.
 */
export const createSound = (store: Store, makeContext: () => AudioContext | null, redlineRpm = 7000) => {
  let on = (() => {
    try {
      const saved = store.getItem(SOUND_KEY);
      return saved === null ? SOUND_DEFAULT : saved === "on";
    } catch {
      return SOUND_DEFAULT;
    }
  })();
  let tried = false;
  let ctx: AudioContext | null = null;
  let rig: ReturnType<typeof createRig> | null = null;
  let gear: number | null = null;

  const playing = () => (on && rig && ctx?.state === "running" ? rig : null);

  return {
    enabled: () => on,
    setEnabled: (next: boolean) => {
      on = next;
      try {
        store.setItem(SOUND_KEY, on ? "on" : "off");
      } catch {}
      if (!ctx) return;
      if (on) void ctx.resume();
      else void ctx.suspend();
    },
    /** Called on every tap: makes the AudioContext the first time Sound is on, and wakes it after. */
    unlock: () => {
      if (!on) return;
      if (!tried) {
        tried = true;
        try {
          ctx = makeContext();
        } catch {
          ctx = null;
        }
        try {
          if (ctx) rig = createRig(ctx);
        } catch {
          rig = null;
        }
      }
      // An iPhone keeps it suspended until a tap it counts (a lift, not a touch-down), and suspends it again on a call: ask on every tap.
      if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
    },
    /** A hidden page goes quiet; back on screen, it picks up again if Sound is on. */
    pause: (hidden: boolean) => {
      if (!ctx) return;
      if (hidden || !on) void ctx.suspend();
      else void ctx.resume();
    },
    /**
     * A frame's sound, for the snapshot of the car being driven. `heard` says what the game's one car never
     * needed said: that car's own redline, and whether the Player is on foot, the snapshot being of the car
     * they left (its engine quiet, and no gear's clunk: nor one on getting in, whatever gear the car they
     * get into stands in).
     */
    update: (snap: Snapshot, heard: { redlineRpm?: number; onFoot?: boolean } = {}) => {
      const r = playing();
      if (heard.onFoot) gear = null;
      else {
        if (gear !== null && snap.engine.gear !== gear) r?.clunk();
        gear = snap.engine.gear;
      }
      const mix = soundMix(snap, heard.redlineRpm ?? redlineRpm, heard.onFoot);
      r?.set(mix, snap.driven.throttle);
      if (mix.thump > 0) r?.thump(mix.thump);
    },
    /** A hit on the tyre wall at `impact` m/s, from the console; the game's own hits come in the snapshot. Below 1 m/s, nothing. */
    thump: (impact: number) => {
      if (impact >= 1) playing()?.thump(clamp01(impact / 15));
    },
  };
};
