import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { BIGGEST, checkRecording } from "./src/recording";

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

/**
 * On the dev server only: the game posts a Recording to POST /api/recordings, which lands in the
 * git-ignored recordings/ folder for Claude to read. Taken from the phone over the Wi-Fi too, since
 * that is where it is driven, but only from this server's own page.
 */
export const recordings = (): Plugin => ({
  name: "recordings",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/api/recordings", (req, res) => {
      const answer = (status: number, body: object) => {
        res.statusCode = status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(body));
      };
      if (req.method !== "POST") return answer(405, { error: "POST only" });
      // Another site's page can't send JSON without asking first, and is never told yes.
      const from = req.headers["sec-fetch-site"];
      if ((from && from !== "same-origin") || !(req.headers["content-type"] ?? "").startsWith("application/json")) return answer(403, { error: "not from the game" });
      if (Number(req.headers["content-length"] ?? 0) > BIGGEST) return answer(413, { error: "too big" });
      let body = "";
      let over = false;
      req.on("data", (chunk) => {
        if (over) return;
        body += chunk;
        if (body.length > BIGGEST) {
          over = true;
          answer(413, { error: "too big" });
          req.destroy();
        }
      });
      req.on("end", () => {
        if (over) return;
        try {
          const { status, body: out } = saveRecording(body, FOLDER);
          answer(status, out);
        } catch {
          answer(500, { error: "not written" });
        }
      });
    });
  },
});
