import { describe, expect, it } from "vitest";
import { createVoice, type Mic, type Tape } from "../src/voice";

/** A microphone that answers when the test says so, and keeps what was done to it. */
const fakeMic = (heard = "hello") => {
  const seen = { asked: 0, paused: [] as boolean[], stopped: 0 };
  let answer: (tape: Tape) => void = () => {};
  let refuse: (why: Error) => void = () => {};
  const tape: Tape = {
    pause: (on) => void seen.paused.push(on),
    stop: () => (seen.stopped++, Promise.resolve(new Blob([heard], { type: "audio/webm;codecs=opus" }))),
  };
  const mic: Mic = () =>
    new Promise<Tape>((yes, no) => {
      seen.asked++;
      answer = yes;
      refuse = no;
    });
  return { mic, seen, allow: () => answer(tape), refuse: (why: string) => refuse(new Error(why)) };
};

/** Lets the promises a test has settled run on. */
const settle = () => new Promise((done) => setTimeout(done, 0));

describe("the Voice", () => {
  it("is off where there is no microphone to ask, as in the live game: nothing is heard or said of it", async () => {
    const voice = createVoice(null);
    let live = 0;
    await voice.start(() => live++);
    expect(live).toBe(0);
    expect(voice.listening()).toBe(false);
    expect(voice.why()).toBe("");
    expect(await voice.stop()).toBeNull();
  });

  it("listens once the microphone is allowed, and Stop gives what was heard and lets the microphone go", async () => {
    const { mic, seen, allow } = fakeMic("drive talk");
    const voice = createVoice(mic);
    let live = 0;
    const started = voice.start(() => live++);
    expect(voice.listening()).toBe(false);
    allow();
    await started;
    expect(live).toBe(1);
    expect(voice.listening()).toBe(true);
    const said = await voice.stop();
    expect(await said!.text()).toBe("drive talk");
    expect(said!.type).toBe("audio/webm;codecs=opus");
    expect(seen.stopped).toBe(1);
    expect(voice.listening()).toBe(false);
    expect(await voice.stop()).toBeNull();
  });

  it("says why when the microphone is refused, and the drive goes on without it", async () => {
    const { mic, refuse } = fakeMic();
    const voice = createVoice(mic);
    let live = 0;
    const started = voice.start(() => live++);
    refuse("needs https");
    await started;
    expect(live).toBe(0);
    expect(voice.listening()).toBe(false);
    expect(voice.why()).toBe("needs https");
    expect(await voice.stop()).toBeNull();
  });

  it("forgets an old refusal on the next Record", async () => {
    const first = fakeMic();
    const voice = createVoice(first.mic);
    const started = voice.start();
    first.refuse("microphone not allowed");
    await started;
    void voice.start();
    expect(voice.why()).toBe("");
  });

  it("lets go of a microphone that answers after Stop", async () => {
    const { mic, seen, allow } = fakeMic();
    const voice = createVoice(mic);
    let live = 0;
    const started = voice.start(() => live++);
    expect(await voice.stop()).toBeNull();
    allow();
    await started;
    await settle();
    expect(live).toBe(0);
    expect(seen.stopped).toBe(1);
    expect(voice.listening()).toBe(false);
  });

  it("stops and starts with the game, also when the game paused before the microphone answered", async () => {
    const { mic, seen, allow } = fakeMic();
    const voice = createVoice(mic);
    const started = voice.start();
    voice.pause(true);
    allow();
    await started;
    expect(seen.paused).toEqual([true]);
    voice.pause(false);
    voice.pause(true);
    expect(seen.paused).toEqual([true, false, true]);
  });

  it("is nothing when the microphone heard nothing", async () => {
    const { mic, allow } = fakeMic("");
    const voice = createVoice(mic);
    const started = voice.start();
    allow();
    await started;
    expect(await voice.stop()).toBeNull();
  });
});
