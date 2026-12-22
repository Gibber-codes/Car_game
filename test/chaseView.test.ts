import { describe, expect, it } from "vitest";
import { nextView, viewOf } from "../src/parts/hud/chaseView";

describe("the Chase cam view setting", () => {
  it("cycles behind, bumper, high, and round to behind", () => {
    expect(nextView("behind")).toBe("bumper");
    expect(nextView("bumper")).toBe("high");
    expect(nextView("high")).toBe("behind");
  });

  it("is behind on a fresh phone, or when what was kept is no view", () => {
    expect(viewOf(null)).toBe("behind");
    expect(viewOf("cockpit")).toBe("behind");
    expect(viewOf("high")).toBe("high");
  });
});
