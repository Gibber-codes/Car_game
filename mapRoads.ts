import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { parseRoads, roadsText } from "./src/parts/map/roads";

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "src", "parts", "map", "roads.json");
const BIGGEST = 200_000;
const THIS_COMPUTER = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

/**
 * On the dev server only: the Map page saves the roads drawn on it with PUT /api/map/roads, which checks
 * them and writes that one file, src/parts/map/roads.json. Nothing from the request names a file.
 */
export const mapRoads = (): Plugin => {
  /** Which editor's save last wrote the file, and when, so the pages can be told whose change it was. */
  let writer: { by: string; at: number } | undefined;
  return {
    name: "map-roads",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/map/roads", (req, res) => {
        const answer = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method !== "PUT") return answer(405, { error: "PUT only" });
        // The server is open to the Wi-Fi for the phone (--host 0.0.0.0), but only this computer saves.
        if (!THIS_COMPUTER.includes(req.socket.remoteAddress ?? "")) return answer(403, { error: "roads are saved from the computer the game runs on" });
        // And only this server's own pages: another site's page can't send JSON without asking first, and is never told yes.
        const from = req.headers["sec-fetch-site"];
        if ((from && from !== "same-origin") || !(req.headers["content-type"] ?? "").startsWith("application/json")) return answer(403, { error: "not from the Map page" });
        const by = String(req.headers["x-map-editor"] ?? "").slice(0, 20);
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > BIGGEST) req.destroy();
        });
        req.on("end", () => {
          try {
            const roads = parseRoads(JSON.parse(body));
            writer = { by, at: Date.now() };
            writeFileSync(FILE, roadsText(roads));
            answer(200, { saved: roads.length });
          } catch (error) {
            answer(400, { error: error instanceof Error ? error.message : "not read" });
          }
        });
      });
    },
    // The page that saved already shows its roads, so it is not reloaded; every page is told whose save it
    // was (nobody's, for a hand edit or a pull), and the game and any other open editor load the new roads.
    handleHotUpdate({ file, server }) {
      if (path.normalize(file) !== FILE) return;
      const by = writer && Date.now() - writer.at < 5000 ? writer.by : "";
      writer = undefined;
      server.ws.send({ type: "custom", event: "map:roads", data: { by } });
      return [];
    },
  };
};
