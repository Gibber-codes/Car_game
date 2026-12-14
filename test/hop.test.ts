import { describe, expect, it } from "vitest";
import { hopLabel } from "../src/parts/hud/hop";

// What the hop button says, for what the world says it would do if pressed (the world's `hopOf`).
describe("the hop button's label", () => {
  const road = { name: "Road car" }, muscle = { name: "Muscle car" };

  it("in a car that is stopped, says Get out", () => {
    expect(hopLabel({ can: "out", car: road })).toEqual({ text: "Get out", car: "", hidden: false, dimmed: false });
  });

  it("in a car going too fast to get out of, is dimmed and says to stop", () => {
    expect(hopLabel({ can: null, car: road, why: "too fast" })).toEqual({ text: "Stop to get out", car: "", hidden: false, dimmed: true });
  });

  it("in a car boxed in on every side, is dimmed and says there is no room", () => {
    expect(hopLabel({ can: null, car: road, why: "no room" })).toEqual({ text: "No room to get out", car: "", hidden: false, dimmed: true });
  });

  it("on foot beside a car, says Get in and names the car", () => {
    expect(hopLabel({ can: "in", car: muscle })).toEqual({ text: "Get in", car: "Muscle car", hidden: false, dimmed: false });
  });

  it("on foot with no car near, is not shown at all", () => {
    expect(hopLabel({ can: null, why: "no car near" }).hidden).toBe(true);
  });
});
