import { defineConfig, devices } from "@playwright/test";

// Its own port, so a game already running on 5211 is never touched.
const PORT = 5212;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: "phone", use: { ...devices["Pixel 7 landscape"] } }],
  webServer: { command: `npx vite --port ${PORT} --strictPort`, url: `http://127.0.0.1:${PORT}/api/name`, reuseExistingServer: false },
});
