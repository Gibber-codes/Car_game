import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { recordingName, saveRecording } from "../recordings";
import { createSim, readSim, stepSim, type Controls, type Tuning } from "../src/parts/car/sim";
import { theTrack } from "../src/parts/map/drawn";
import { BIGGEST, LONGEST, checkRecording, createRecorder, recordingText } from "../src/recording";
import tuning from "../src/tuning.json";

const throttle: Controls = { steer: 0, throttle: 1, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

/** Drives `frames` frames with Record on, as the game does, and stops. */
const recordDrive = (frames: number) => {
  const rec = createRecorder(tuning as Tuning, () => new Date("2026-12-02T20:00:00Z"));
  let sim = createSim(tuning as Tuning, theTrack, theTrack.spawn);
  rec.start();
  for (let i = 0; i < frames; i++) {
    sim = stepSim(sim, throttle, 1 / 60);
    rec.add(1 / 60, throttle, readSim(sim));
  }
  return rec.stop();
};

describe("a Recording", () => {
  it("holds the Tuning once and each frame's controls, frame time and snapshot", () => {
    const done = recordDrive(30)!;
    expect(done.tuning).toEqual(tuning);
    expect(done.frames).toHaveLength(30);
    expect(done.frames[0]!.controls.throttle).toBe(1);
    expect(done.frames[0]!.dt).toBeCloseTo(1 / 60);
    expect(done.frames[29]!.snapshot.speed).toBeGreaterThan(done.frames[0]!.snapshot.speed);
    expect(done.startedAt).toBe("2026-12-02T20:00:00.000Z");
  });

  it("is nothing when Record was never pressed, or stopped before a frame", () => {
    const rec = createRecorder(tuning as Tuning);
    expect(rec.add(1 / 60, throttle, readSim(createSim(tuning as Tuning, theTrack, theTrack.spawn)))).toBe(false);
    expect(rec.stop()).toBeNull();
    rec.start();
    expect(rec.stop()).toBeNull();
  });

  it("keeps where Reset was pressed", () => {
    const rec = createRecorder(tuning as Tuning);
    const snap = readSim(createSim(tuning as Tuning, theTrack, theTrack.spawn));
    rec.start();
    rec.add(1 / 60, throttle, snap);
    rec.reset();
    rec.add(1 / 60, throttle, snap);
    expect(rec.stop()!.resets).toEqual([1]);
  });

  it("stops taking frames past the longest drive", () => {
    const rec = createRecorder(tuning as Tuning);
    const snap = readSim(createSim(tuning as Tuning, theTrack, theTrack.spawn));
    rec.start();
    let taken = 0;
    for (let i = 0; i < LONGEST + 5; i++) if (rec.add(1, throttle, snap)) taken++;
    expect(taken).toBe(LONGEST);
  });

  it("reads back with its shape, rounded to four decimals", () => {
    const back = checkRecording(JSON.parse(recordingText(recordDrive(10)!)));
    expect(back.frames).toHaveLength(10);
    expect(back.frames[0]!.dt).toBe(0.0167);
  });
});

describe("the dev server's save", () => {
  let folder = "";
  afterEach(() => folder && rmSync(folder, { recursive: true, force: true }));
  const scratch = () => (folder = mkdtempSync(path.join(tmpdir(), "drift-rec-")));
  const at = new Date(2026, 11, 2, 9, 5, 7);

  it("writes a Recording as one new file named for when it came", () => {
    const dir = scratch();
    const text = recordingText(recordDrive(5)!);
    expect(saveRecording(text, dir, at)).toEqual({ status: 200, body: { saved: "2026-12-02_09-05-07.json", frames: 5 } });
    expect(readdirSync(dir)).toEqual(["2026-12-02_09-05-07.json"]);
    expect(readFileSync(path.join(dir, "2026-12-02_09-05-07.json"), "utf8")).toBe(text);
  });

  it("never writes over one from the same second", () => {
    const dir = scratch();
    const text = recordingText(recordDrive(2)!);
    saveRecording(text, dir, at);
    expect(saveRecording(text, dir, at).body).toMatchObject({ saved: "2026-12-02_09-05-07-1.json" });
    expect(readdirSync(dir)).toHaveLength(2);
  });

  it("refuses anything that isn't a Recording, and writes nothing", () => {
    const dir = scratch();
    const good = JSON.parse(recordingText(recordDrive(2)!));
    for (const bad of ["not json", "{}", JSON.stringify({ ...good, frames: [] }), JSON.stringify({ ...good, tuning: null }), JSON.stringify({ ...good, frames: [{ dt: "x" }] })])
      expect(saveRecording(bad, dir, at).status).toBe(400);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("refuses one past the size limit", () => {
    const dir = scratch();
    expect(saveRecording(" ".repeat(BIGGEST + 1), dir, at).status).toBe(413);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("takes no file name from the Recording: a path in it lands nowhere else", () => {
    const dir = scratch();
    const sneaky = { ...JSON.parse(recordingText(recordDrive(2)!)), startedAt: "2026-12-02T00:00:00Z", name: "../../evil.json" };
    expect(saveRecording(JSON.stringify(sneaky), dir, at).body).toMatchObject({ saved: "2026-12-02_09-05-07.json" });
    expect(readdirSync(dir)).toEqual(["2026-12-02_09-05-07.json"]);
    expect(recordingName(at, 3)).toBe("2026-12-02_09-05-07-3.json");
  });
});
