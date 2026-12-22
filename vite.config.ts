import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { designSystem } from "./designSystem";
import { hudLayout } from "./hudLayout";
import { mapRoads } from "./mapRoads";
import { recordings } from "./recordings";
import { serviceWorker } from "./serviceWorker";
import { testRunner } from "./testRunner";
import { carsSave, tuningSave } from "./tuningSave";

const here = path.dirname(fileURLToPath(import.meta.url));

// This hub asks a port its folder's name to tell whether this game is the one running there.
const hubName = (): Plugin => ({
  name: "hub-name",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/api/name", (_req, res) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ name: path.basename(here) }));
    });
  },
});

export default defineConfig({
  plugins: [hubName(), designSystem(), mapRoads(), hudLayout(), recordings(), testRunner(), tuningSave(), carsSave(), serviceWorker()],
  // The game, the Style guide beside it, and a page for each part (src/parts/<part>/page.ts), opened from This hub's rail.
  // The Tests page (tests.html) is the dev server's only, as it runs the tests there (testRunner.ts): never built.
  build: {
    rollupOptions: {
      input: Object.fromEntries(["index", "design", "map", "car", "hud", "drives"].map((p) => [p === "index" ? "main" : p, path.join(here, `${p}.html`)])),
    },
  },
  // The hub asks 127.0.0.1, and "localhost" can resolve to IPv6 only; `--host` opens it to the Wi-Fi.
  // A phone is given the microphone (the Voice, DSM-47) only over https, which `tailscale serve 5211`
  // gives at the computer's own .ts.net name; Vite turns away a name it was not told of.
  server: { host: "127.0.0.1", port: 5211, strictPort: true, allowedHosts: [".ts.net"] },
  // A test of a second or so alone takes several times that beside the others on a busy computer: the 5 s default failed good commits.
  test: { include: ["test/**/*.test.ts"], testTimeout: 30_000 },
});
