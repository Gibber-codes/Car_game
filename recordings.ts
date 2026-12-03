import type { IncomingMessage, ServerResponse } from "node:http";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { BIGGEST, BIGGEST_VOICE, checkRecording } from "./src/recording";

const FOLDER = path.join(path.dirname(fileURLToPath(import.meta.url)), "recordings");

/** The file a Recording is kept in, named for when it reached the computer, never for anything in the request. */
export const recordingName = (at: Date, n = 0) => {
  const p = (v: number) => String(v).padStart(2, "0");
  const stamp = `${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}_${p(at.getHours())}-${p(at.getMinutes())}-${p(at.getSeconds())}`;
  return `${stamp}${n ? `-${n}` : ""}.json`;
};

/**
 * Checks a posted Recording and writes it as one new file in `folder`; answers the status and body to send.
 * An existing file is never overwritten: a second in the same second gets -1, -2.
 */
export const saveRecording = (text: string, folder: string, at = new Date()): { status: number; body: object } => {
  if (text.length > BIGGEST) return { status: 413, body: { error: "too big" } };
  let rec;
  try {
    rec = checkRecording(JSON.parse(text));
  } catch (error) {
    return { status: 400, body: { error: error instanceof Error ? error.message : "not read" } };
  }
  mkdirSync(folder, { recursive: true });
  for (let n = 0; n < 100; n++) {
    const name = recordingName(at, n);
    try {
      writeFileSync(path.join(folder, name), text, { flag: "wx" });
      return { status: 200, body: { saved: name, frames: rec.frames.length } };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  return { status: 409, body: { error: "too many this second" } };
};

/** The sound files a Voice may come as, by the type the browser gives: the file's ending and its first bytes. */
const VOICES: Record<string, { ending: string; starts: (sound: Buffer) => boolean }> = {
  "audio/webm": { ending: "webm", starts: (sound) => sound.readUInt32BE(0) === 0x1a45dfa3 },
  "audio/mp4": { ending: "m4a", starts: (sound) => sound.toString("latin1", 4, 8) === "ftyp" },
  "audio/ogg": { ending: "ogg", starts: (sound) => sound.toString("latin1", 0, 4) === "OggS" },
};
// A Recording's name as recordingName makes it, and nothing else: no folder, no dots.
const RECORDING_NAME = /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d(-\d\d?)?\.json$/;

/**
 * Checks a posted Voice (DSM-47) and writes it beside its Recording, under the same name with the
 * sound's ending. `recording` is the name saveRecording answered with: it must be one of ours and
 * already there, and a Recording gets one Voice, never written over.
 */
export const saveVoice = (sound: Buffer, type: string, recording: string, folder: string): { status: number; body: object } => {
  if (!RECORDING_NAME.test(recording)) return { status: 400, body: { error: "not a Recording's name" } };
  const kind = VOICES[type.split(";")[0]!.trim().toLowerCase()];
  if (!kind) return { status: 415, body: { error: "not a sound file" } };
  if (sound.length > BIGGEST_VOICE) return { status: 413, body: { error: "too big" } };
  if (sound.length < 12 || !kind.starts(sound)) return { status: 400, body: { error: "not the sound it says" } };
  if (!existsSync(path.join(folder, recording))) return { status: 404, body: { error: "no such Recording" } };
  const stem = recording.slice(0, -".json".length);
  if (Object.values(VOICES).some((v) => existsSync(path.join(folder, `${stem}.${v.ending}`)))) return { status: 409, body: { error: "it has its Voice" } };
  const name = `${stem}.${kind.ending}`;
  try {
    writeFileSync(path.join(folder, name), sound, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    return { status: 409, body: { error: "it has its Voice" } };
  }
  return { status: 200, body: { saved: name } };
};

/**
 * Reads a POST of `type` (a type's beginning) of at most `biggest` bytes from the game's own page, and
 * answers with what `save` makes of it.
 */
const take = (req: IncomingMessage, res: ServerResponse, type: string, biggest: number, save: (posted: Buffer) => { status: number; body: object }) => {
  const answer = (status: number, body: object) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") return answer(405, { error: "POST only" });
  // Another site's page can't send JSON or sound without asking first, and is never told yes.
  const from = req.headers["sec-fetch-site"];
  if ((from && from !== "same-origin") || !(req.headers["content-type"] ?? "").startsWith(type)) return answer(403, { error: "not from the game" });
  if (Number(req.headers["content-length"] ?? 0) > biggest) return answer(413, { error: "too big" });
  const chunks: Buffer[] = [];
  let size = 0;
  let over = false;
  req.on("data", (chunk: Buffer) => {
    if (over) return;
    chunks.push(chunk);
    size += chunk.length;
    if (size > biggest) {
      over = true;
      answer(413, { error: "too big" });
      req.destroy();
    }
  });
  req.on("end", () => {
    if (over) return;
    try {
      const { status, body } = save(Buffer.concat(chunks));
      answer(status, body);
    } catch {
      answer(500, { error: "not written" });
    }
  });
};

/**
 * On the dev server only: the game posts a Recording to POST /api/recordings, which lands in the
 * git-ignored recordings/ folder for Claude to read, and then the Player's Voice, if the microphone
 * heard one, to POST /api/recordings/voice?for=<the name it was saved as>. Taken from the phone over
 * the Wi-Fi too, since that is where it is driven, but only from this server's own page.
 */
export const recordings = (): Plugin => ({
  name: "recordings",
  apply: "serve",
  configureServer(server) {
    // First, since the Recordings' own address begins the Voice's.
    server.middlewares.use("/api/recordings/voice", (req, res) => {
      const recording = new URL(req.url ?? "", "http://game").searchParams.get("for") ?? "";
      take(req, res, "audio/", BIGGEST_VOICE, (sound) => saveVoice(sound, req.headers["content-type"] ?? "", recording, FOLDER));
    });
    server.middlewares.use("/api/recordings", (req, res) => take(req, res, "application/json", BIGGEST, (text) => saveRecording(text.toString("utf8"), FOLDER)));
  },
});
