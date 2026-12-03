/** A microphone being listened to. */
export interface Tape {
  /** Stops the listening and starts it again, with the game. */
  pause(on: boolean): void;
  /** Ends it, lets the microphone go and gives what was heard. */
  stop(): Promise<Blob>;
}

/** Asks for the microphone; throws an Error whose message says why in a few words when there is none to have. */
export type Mic = () => Promise<Tape>;

/**
 * The Voice (DSM-47): what the Player says while a Recording is on, heard through `mic` from Record to
 * Stop. With no `mic` (the live game) it is off and nothing is asked. A drive never waits on it: a
 * microphone that is refused, or slow to answer, leaves the Recording without one, and `why` says so.
 */
export const createVoice = (mic: Mic | null) => {
  // Each Record's number, so a microphone that answers after Stop is let go, not kept.
  let take = 0;
  let tape: Tape | null = null;
  let paused = false;
  let why = "";
  return {
    /** Asks for the microphone; `live` is told once it is listening. */
    async start(live?: () => void) {
      const mine = ++take;
      tape = null;
      why = "";
      if (!mic) return;
      try {
        const got = await mic();
        if (mine !== take) return void got.stop().catch(() => {});
        tape = got;
        if (paused) got.pause(true);
        live?.();
      } catch (error) {
        if (mine === take) why = error instanceof Error && error.message ? error.message : "microphone not working";
      }
    },
    listening: () => tape !== null,
    /** Why the last Record got no Voice, or "" when it has one, is still asking, or the Voice is off. */
    why: () => why,
    /** The game paused or went on: the Voice keeps time with the frames. */
    pause(on: boolean) {
      paused = on;
      tape?.pause(on);
    },
    /** Ends the listening and gives what was heard, or null when nothing was. */
    async stop(): Promise<Blob | null> {
      take++;
      const done = tape;
      tape = null;
      if (!done) return null;
      try {
        const heard = await done.stop();
        return heard.size > 0 ? heard : null;
      } catch {
        return null;
      }
    },
  };
};

// Chrome and Firefox record opus in webm, an iPhone AAC in mp4; the browser's own pick if neither.
const KINDS = ["audio/webm;codecs=opus", "audio/mp4"];

/**
 * The phone's or the computer's microphone, recorded by the browser. It is only given to a page from
 * https or from the computer itself (localhost), so a phone on the Wi-Fi's plain http address gets
 * "needs https".
 */
export const browserMic: Mic = async () => {
  if (!window.isSecureContext) throw new Error("needs https");
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("this browser can't record");
  let stream: MediaStream;
  try {
    // Tidied for speech: the phone's own speaker (the engine note) and the room are turned down.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    throw new Error(name === "NotAllowedError" || name === "SecurityError" ? "microphone not allowed" : name === "NotFoundError" ? "no microphone" : "microphone not working");
  }
  const letGo = () => stream.getTracks().forEach((track) => track.stop());
  const heard: Blob[] = [];
  let rec: MediaRecorder;
  try {
    const kind = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
    // 48 kbit/s is plenty for talk: two minutes come to under 1 MB.
    rec = new MediaRecorder(stream, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 48_000 });
    rec.addEventListener("dataavailable", (e) => e.data.size > 0 && heard.push(e.data));
    rec.start();
  } catch {
    letGo();
    throw new Error("this browser can't record");
  }
  return {
    pause(on) {
      if (on && rec.state === "recording") rec.pause();
      if (!on && rec.state === "paused") rec.resume();
    },
    stop: () =>
      new Promise<Blob>((resolve) => {
        const done = () => {
          letGo();
          resolve(new Blob(heard, { type: rec.mimeType }));
        };
        // Already ended by itself: the microphone was pulled out, say.
        if (rec.state === "inactive") return done();
        rec.addEventListener("stop", done, { once: true });
        rec.stop();
      }),
  };
};
