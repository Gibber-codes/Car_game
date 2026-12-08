import { describe, expect, it } from "vitest";
import { installWay, shouldAsk } from "../src/install";
import { swSource } from "../serviceWorker";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36";

describe("installing the game", () => {
  it("shows Chrome's Install button when it offers one", () => expect(installWay(ANDROID, 5, false, true)).toBe("prompt"));
  it("tells an iPhone and an iPad the way, as they have no prompt", () => {
    expect(installWay(IPHONE, 5, false, false)).toBe("ios");
    expect(installWay(IPAD, 5, false, false)).toBe("ios");
  });
  it("shows nothing on a Mac, or once installed", () => {
    expect(installWay(IPAD, 0, false, false)).toBe("none");
    expect(installWay(IPHONE, 5, true, false)).toBe("none");
    expect(installWay(ANDROID, 5, true, true)).toBe("none");
  });
});

describe("the service worker", () => {
  it("keeps every file of the build under that build's version", () => {
    const sw = swSource(["/", "/assets/main-abc.js"], "v1");
    expect(sw).toContain('const CACHE = "drift-sim-v1"');
    expect(sw).toContain('["/","/assets/main-abc.js"]');
  });
});

describe("asking to install", () => {
  it("asks once, on a phone that can install the game", () => {
    expect(shouldAsk("prompt", false, 5)).toBe(true);
    expect(shouldAsk("ios", false, 5)).toBe(true);
  });
  it("never asks again once answered, where it cannot install, or with no touch screen", () => {
    expect(shouldAsk("prompt", true, 5)).toBe(false);
    expect(shouldAsk("none", false, 5)).toBe(false);
    expect(shouldAsk("prompt", false, 0)).toBe(false);
  });
});
