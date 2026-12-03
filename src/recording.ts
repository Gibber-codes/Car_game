import type { Controls, Snapshot, Tuning } from "./parts/car/sim";

/** One frame of a drive: the frame time, the Player's controls and what readSim gave after the step. */
export interface Frame {
  dt: number;
  controls: Controls;
  snapshot: Snapshot;
}

/** A drive saved for Claude to read (plan DSM-P1): the Tuning once, every frame, and where the Player pressed Reset. */
export interface Recording {
  kind: "drift-sim recording";
  version: 1;
  /** When Record was pressed, as the phone's clock had it (ISO). */
  startedAt: string;
  tuning: Tuning;
  frames: Frame[];
  /** The frame index each Reset came before. */
  resets: number[];
  /**
   * Only when the Player's Voice was recorded too (DSM-47): the index of the frame it begins on. The
   * sound is the file beside this one with the same name, and it stops whenever the game is paused, so
   * a moment in it is that long after `fromFrame` by the frames' `dt`.
   */
  voice?: { fromFrame: number };
}

/** A drive stops recording by itself after this long, seconds, so a forgotten one never fills the phone's memory. */
export const LONGEST = 120;
/** The biggest Recording the dev server takes, bytes. */
export const BIGGEST = 64 * 1024 * 1024;
/** The biggest Voice it takes, bytes: many times what LONGEST of talk comes to. */
export const BIGGEST_VOICE = 16 * 1024 * 1024;

export const createRecorder = (tuning: Tuning, now = () => new Date()) => {
  let rec: Recording | null = null;
  let seconds = 0;
  return {
    start() {
      rec = { kind: "drift-sim recording", version: 1, startedAt: now().toISOString(), tuning, frames: [], resets: [] };
      seconds = 0;
    },
    recording: () => rec !== null,
    seconds: () => seconds,
    /** Adds a frame; false once the drive has run past LONGEST and stopped taking frames. */
    add(dt: number, controls: Controls, snapshot: Snapshot) {
      if (!rec) return false;
      if (seconds >= LONGEST) return false;
      // Copied, since the controls object may be reused next frame.
      rec.frames.push({ dt, controls: { ...controls }, snapshot });
      seconds += dt;
      return true;
    },
    reset() {
      rec?.resets.push(rec.frames.length);
    },
    /** The microphone began listening: the Voice starts on the next frame. */
    voiceBegan() {
      if (rec) rec.voice = { fromFrame: rec.frames.length };
    },
    /** Ends the drive and hands it back, or null if Record was never pressed or no frame came. */
    stop(): Recording | null {
      const done = rec;
      rec = null;
      return done && done.frames.length > 0 ? done : null;
    },
  };
};

// Four decimals keep a Recording about half the size; nothing the game shows needs more.
export const recordingText = (rec: Recording) =>
  JSON.stringify(rec, (_key, value) => (typeof value === "number" && !Number.isInteger(value) ? Math.round(value * 1e4) / 1e4 : value));

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Throws, saying what is wrong, unless `x` has a Recording's shape. */
export const checkRecording = (x: unknown): Recording => {
  if (!isObject(x) || x.kind !== "drift-sim recording" || x.version !== 1) throw new Error("not a drift-sim recording");
  if (typeof x.startedAt !== "string" || Number.isNaN(Date.parse(x.startedAt))) throw new Error("startedAt is not a time");
  if (!isObject(x.tuning) || !isObject(x.tuning.car)) throw new Error("no Tuning");
  if (!Array.isArray(x.frames) || x.frames.length === 0) throw new Error("no frames");
  x.frames.forEach((f, i) => {
    if (!isObject(f) || typeof f.dt !== "number" || !isObject(f.controls) || !isObject(f.snapshot)) throw new Error(`frame ${i} is not a frame`);
  });
  if (!Array.isArray(x.resets) || !x.resets.every((r) => Number.isInteger(r))) throw new Error("resets are not frame numbers");
  if (x.voice !== undefined) {
    const from = isObject(x.voice) ? x.voice.fromFrame : null;
    if (typeof from !== "number" || !Number.isInteger(from) || from < 0 || from > x.frames.length) throw new Error("the Voice begins on no frame");
  }
  return x as unknown as Recording;
};
