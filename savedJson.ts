import { writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const BIGGEST = 200_000;
const THIS_COMPUTER = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/**
 * On the dev server only: a part's page saves what is edited on it with PUT `route`, which checks it
 * with `parse` and writes `file`, the one file it may write (nothing from the request names a file).
 * `event` tells every page whose save it was, so the game and other open editors load it.
 */
export const savedJson = <T>(o: { name: string; route: string; file: string; parse: (data: unknown) => T; text: (value: T) => string; event: string; header: string }): Plugin => {
  /** Which editor's save last wrote the file, and when, so the pages can be told whose change it was. */
  let writer: { by: string; at: number } | undefined;
  return {
    name: o.name,
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(o.route, (req, res) => {
        const answer = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method !== "PUT") return answer(405, { error: "PUT only" });
        // The server is open to the Wi-Fi for the phone (--host 0.0.0.0), but only this computer saves.
        if (!THIS_COMPUTER.includes(req.socket.remoteAddress ?? "")) return answer(403, { error: "saved only from the computer the game runs on" });
        // And only this server's own pages: another site's page can't send JSON without asking first, and is never told yes.
        const from = req.headers["sec-fetch-site"];
        if ((from && from !== "same-origin") || !(req.headers["content-type"] ?? "").startsWith("application/json")) return answer(403, { error: "not from the game's own page" });
        const by = String(req.headers[o.header] ?? "").slice(0, 20);
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > BIGGEST) req.destroy();
        });
        req.on("end", () => {
          try {
            const value = o.parse(JSON.parse(body));
            writer = { by, at: Date.now() };
            writeFileSync(o.file, o.text(value));
            answer(200, { saved: true });
          } catch (error) {
            answer(400, { error: error instanceof Error ? error.message : "not read" });
          }
        });
      });
    },
    // The page that saved already shows it, so it is not reloaded; every page is told whose save it
    // was (nobody's, for a hand edit or a pull), and the game and any other open editor load it.
    handleHotUpdate({ file, server }) {
      if (path.normalize(file) !== o.file) return;
      const by = writer && Date.now() - writer.at < 5000 ? writer.by : "";
      writer = undefined;
      server.ws.send({ type: "custom", event: o.event, data: { by } });
      return [];
    },
  };
};
