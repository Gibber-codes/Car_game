import { defineConfig, devices } from "@playwright/test";

// The built game on its own port (5212, or E2E_PORT when another job is using it): Vite refuses a second dev server for this folder while This hub's runs on 5211.
const PORT = Number(process.env.E2E_PORT ?? 5212);

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  projects: [{ name: "phone", use: { ...devices["Pixel 7 landscape"] } }],
  webServer: {
    command: `npx vite build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
  },
});
