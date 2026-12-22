import type { Page } from "@playwright/test";

/** How high the camera is over the ground the car stands on, metres. */
export const cameraUp = (page: Page) =>
  page.evaluate(() => {
    const w = (window as unknown as { driftSim: { camera(): { z: number }; snapshot(): { drawn: { z: number } } } }).driftSim;
    return w.camera().z - w.snapshot().drawn.z;
  });
