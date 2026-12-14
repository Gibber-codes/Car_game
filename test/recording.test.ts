import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { recordingName, saveRecording, saveVoice } from "../recordings";
import { theCars } from "../src/parts/car/cars";
import { createSim, readSim, stepSim, type Controls, type Tuning } from "../src/parts/car/sim";
import { theTrack } from "../src/parts/map/drawn";
import { BIGGEST, BIGGEST_VOICE, LONGEST, checkRecording, createRecorder, recordingText } from "../src/recording";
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

  it("keeps the frame its Voice began on, and has none when the microphone never listened", () => {
    const rec = createRecorder(tuning as Tuning);
    const snap = readSim(createSim(tuning as Tuning, theTrack, theTrack.spawn));
    rec.start();
    for (let i = 0; i < 3; i++) rec.add(1 / 60, throttle, snap);
    rec.voiceBegan();
    rec.add(1 / 60, throttle, snap);
    const done = rec.stop()!;
    expect(done.voice).toEqual({ fromFrame: 3 });
    expect(checkRecording(JSON.parse(recordingText(done))).voice).toEqual({ fromFrame: 3 });
    expect(recordDrive(2)!.voice).toBeUndefined();
    // A microphone that answers with Record off marks nothing.
    rec.voiceBegan();
    expect(rec.stop()).toBeNull();
  });

  const tuningOf = (id: string) => theCars.find((c) => c.id === id)!.tuning;

  it("keeps the Tuning of the car being driven when Record was pressed, not the car the game starts in", () => {
    const pickup = tuningOf("pickup");
    const rec = createRecorder(tuning as Tuning);
    rec.start(pickup);
    rec.add(1 / 60, throttle, readSim(createSim(pickup, theTrack, theTrack.spawn)), pickup);
    const done = rec.stop()!;
    expect(done.tuning).toBe(pickup);
    // Its straight six and five gears, from src/cars.json.
    expect(done.tuning.car.engine).toBe("4.0_I6");
    expect(done.tuning.car.gearbox.ratios).toHaveLength(5);
    // Started again with no car said, it is the car it was made with.
    rec.start();
    rec.add(1 / 60, throttle, readSim(createSim(tuning as Tuning, theTrack, theTrack.spawn)));
    expect(rec.stop()!.tuning).toBe(tuning);
  });

  it("is one car's: it goes on while that car stands and the Player is on foot, and takes no frame of a different car", () => {
    const [muscle, pickup] = [tuningOf("muscle"), tuningOf("pickup")];
    const standing = readSim(createSim(muscle, theTrack, theTrack.spawn));
    const rec = createRecorder(tuning as Tuning);
    rec.start(muscle);
    // On foot the game still hands it the car they left, each frame, so the frames keep time with the Voice.
    for (let i = 0; i < 3; i++) expect(rec.add(1 / 60, throttle, standing, muscle)).toBe(true);
    // Into the Pickup: its frame is refused, as one past the longest drive is, and the game saves what it has.
    expect(rec.add(1 / 60, throttle, readSim(createSim(pickup, theTrack, theTrack.spawn)), pickup)).toBe(false);
    expect(rec.recording()).toBe(true);
    const done = rec.stop()!;
    expect(done.frames).toHaveLength(3);
    expect(done.tuning).toBe(muscle);
  });

  it("marks the frames the Player was on foot for, whose controls walked them and drove nothing", () => {
    const muscle = tuningOf("muscle");
    const standing = readSim(createSim(muscle, theTrack, theTrack.spawn));
    const rec = createRecorder(tuning as Tuning);
    rec.start(muscle);
    rec.add(1 / 60, throttle, standing, muscle);
    rec.add(1 / 60, throttle, standing, muscle, true);
    const { frames } = rec.stop()!;
    expect(frames[0]).not.toHaveProperty("onFoot");
    expect(frames[1]!.onFoot).toBe(true);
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
    for (const bad of [
      "not json",
      "{}",
      JSON.stringify({ ...good, frames: [] }),
      JSON.stringify({ ...good, tuning: null }),
      JSON.stringify({ ...good, frames: [{ dt: "x" }] }),
      JSON.stringify({ ...good, voice: { fromFrame: "soon" } }),
      JSON.stringify({ ...good, voice: { fromFrame: 99 } }),
    ])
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

  describe("of a Voice", () => {
    const name = "2026-12-02_09-05-07.json";
    /** The first bytes of each kind of sound file a phone records, padded out. */
    const sound = (kind: "webm" | "mp4" | "ogg") => {
      const head = { webm: [0x1a, 0x45, 0xdf, 0xa3], mp4: [0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70], ogg: [0x4f, 0x67, 0x67, 0x53] }[kind];
      return Buffer.concat([Buffer.from(head), Buffer.alloc(64, 7)]);
    };
    /** A folder with one Recording in it, as the game leaves it before it sends the Voice. */
    const withRecording = () => {
      const dir = scratch();
      saveRecording(recordingText(recordDrive(2)!), dir, at);
      return dir;
    };

    it("writes it beside its Recording, under the same name", () => {
      const dir = withRecording();
      expect(saveVoice(sound("webm"), "audio/webm;codecs=opus", name, dir)).toEqual({ status: 200, body: { saved: "2026-12-02_09-05-07.webm" } });
      expect(readdirSync(dir).sort()).toEqual(["2026-12-02_09-05-07.json", "2026-12-02_09-05-07.webm"]);
      expect(readFileSync(path.join(dir, "2026-12-02_09-05-07.webm")).equals(sound("webm"))).toBe(true);
    });

    it("takes an iPhone's mp4 and Firefox's ogg too", () => {
      const dir = withRecording();
      expect(saveVoice(sound("mp4"), "audio/mp4", name, dir).body).toEqual({ saved: "2026-12-02_09-05-07.m4a" });
      saveRecording(recordingText(recordDrive(2)!), dir, at);
      expect(saveVoice(sound("ogg"), "audio/ogg; codecs=opus", "2026-12-02_09-05-07-1.json", dir).body).toEqual({ saved: "2026-12-02_09-05-07-1.ogg" });
    });

    it("goes only beside a Recording that is there: no other name or path is written to", () => {
      const dir = withRecording();
      for (const bad of ["../2026-12-02_09-05-07.json", "evil.json", "2026-12-02_09-05-07.json/../x", "2026-12-02_09-05-07.webm", "", "..\\2026-12-02_09-05-07.json"])
        expect(saveVoice(sound("webm"), "audio/webm", bad, dir).status).toBe(400);
      expect(saveVoice(sound("webm"), "audio/webm", "2026-12-02_09-05-08.json", dir).status).toBe(404);
      expect(readdirSync(dir)).toEqual([name]);
    });

    it("refuses what isn't a sound file of the kind it says", () => {
      const dir = withRecording();
      expect(saveVoice(sound("webm"), "application/json", name, dir).status).toBe(415);
      expect(saveVoice(sound("webm"), "audio/wav", name, dir).status).toBe(415);
      expect(saveVoice(Buffer.from("<script>alert(1)</script> and some more text"), "audio/webm", name, dir).status).toBe(400);
      expect(saveVoice(sound("mp4"), "audio/webm", name, dir).status).toBe(400);
      expect(saveVoice(Buffer.alloc(0), "audio/webm", name, dir).status).toBe(400);
      expect(readdirSync(dir)).toEqual([name]);
    });

    it("refuses one past the size limit", () => {
      const dir = withRecording();
      const big = Buffer.concat([sound("webm"), Buffer.alloc(BIGGEST_VOICE)]);
      expect(saveVoice(big, "audio/webm", name, dir).status).toBe(413);
      expect(readdirSync(dir)).toEqual([name]);
    });

    it("never writes over a Voice, nor gives a Recording a second one", () => {
      const dir = withRecording();
      saveVoice(sound("webm"), "audio/webm", name, dir);
      expect(saveVoice(sound("webm"), "audio/webm", name, dir).status).toBe(409);
      expect(saveVoice(sound("mp4"), "audio/mp4", name, dir).status).toBe(409);
      expect(readdirSync(dir)).toHaveLength(2);
    });
  });
});
