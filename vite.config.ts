import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { designSystem } from "./designSystem";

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
  plugins: [hubName(), designSystem()],
  // Two pages: the game, and the design page beside it (the track from above, the car to spin).
  build: { rollupOptions: { input: { main: path.join(here, "index.html"), design: path.join(here, "design.html") } } },
  // The hub asks 127.0.0.1, and "localhost" can resolve to IPv6 only; `--host` opens it to the Wi-Fi.
  server: { host: "127.0.0.1", port: 5211, strictPort: true },
  test: { include: ["test/**/*.test.ts"] },
});
