import { describe, expect, it } from "vitest";
import { BUTTON_SIZES, HUD, hudBoxes, SCREEN, type HudBox, type HudChoices } from "../src/parts/hud/layout";

const every: HudChoices[] = [];
for (const size of BUTTON_SIZES)
  for (const mirror of [false, true])
    for (const manualGears of [false, true]) every.push({ size, mirror, manualGears, drifting: true });

const name = (c: HudChoices) => `${c.size}${c.mirror ? ", mirrored" : ""}${c.manualGears ? ", manual" : ""}`;
const byId = (boxes: HudBox[], id: string) => boxes.find((b) => b.id === id)!;
const overlap = (a: HudBox, b: HudBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("the HUD layout (decision 0007, layout A)", () => {
  it("has the Steer buttons, the Pedals, the Clutch kick button, Reset, Settings, the Gauges and the Drift meter", () => {
    expect(HUD.map((p) => p.id).sort()).toEqual(
      ["brake", "clutchKick", "driftMeter", "gauges", "handbrake", "reset", "settings", "steerLeft", "steerRight", "throttle"].sort(),
    );
  });

  it("keeps every part on the screen, clear of its edges, at every Button size and mirrored", () => {
    for (const c of every)
      for (const b of hudBoxes(c)) {
        expect(b.x, `${b.id} ${name(c)}`).toBeGreaterThanOrEqual(12);
        expect(b.y, `${b.id} ${name(c)}`).toBeGreaterThanOrEqual(12);
        expect(b.x + b.w, `${b.id} ${name(c)}`).toBeLessThanOrEqual(SCREEN.width - 12);
        expect(b.y + b.h, `${b.id} ${name(c)}`).toBeLessThanOrEqual(SCREEN.height - 12);
      }
  });

  it("never lets two parts overlap, at every Button size and mirrored", () => {
    for (const c of every) {
      const boxes = hudBoxes(c);
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1)) expect(overlap(a, b), `${a.id} and ${b.id}, ${name(c)}`).toBe(false);
    }
  });

  it("puts the Gauges between the thumbs at the bottom middle and the Drift meter at the top middle", () => {
    const boxes = hudBoxes({ size: "M", mirror: false, manualGears: false, drifting: true });
    const gauges = byId(boxes, "gauges"), meter = byId(boxes, "driftMeter");
    expect(gauges.x + gauges.w / 2).toBeCloseTo(SCREEN.width / 2);
    expect(gauges.y).toBeGreaterThan(SCREEN.height / 2);
    expect(meter.x + meter.w / 2).toBeCloseTo(SCREEN.width / 2);
    expect(meter.y).toBeLessThan(SCREEN.height / 4);
    expect(byId(boxes, "steerRight").x + byId(boxes, "steerRight").w).toBeLessThan(gauges.x);
    expect(byId(boxes, "brake").x).toBeGreaterThan(gauges.x + gauges.w);
  });

  it("puts Throttle at the right edge, Clutch kick above it, and Reset and Settings top left", () => {
    const boxes = hudBoxes({ size: "M", mirror: false, manualGears: false, drifting: false });
    const throttle = byId(boxes, "throttle"), kick = byId(boxes, "clutchKick");
    expect(Math.max(...boxes.map((b) => b.x + b.w))).toBe(throttle.x + throttle.w);
    expect(kick.y + kick.h).toBeLessThan(throttle.y);
    expect(kick.x).toBeCloseTo(throttle.x);
    for (const id of ["reset", "settings"]) expect(byId(boxes, id).x).toBeLessThan(SCREEN.width / 4);
  });

  it("mirrored for left-handed play, the Pedals go left with Throttle at the edge, and ◀ stays left of ▶", () => {
    const boxes = hudBoxes({ size: "M", mirror: true, manualGears: false, drifting: false });
    const throttle = byId(boxes, "throttle");
    expect(Math.min(...boxes.map((b) => b.x))).toBe(throttle.x);
    expect(byId(boxes, "steerLeft").x).toBeGreaterThan(SCREEN.width / 2);
    expect(byId(boxes, "steerLeft").x).toBeLessThan(byId(boxes, "steerRight").x);
    // Reset and Settings stay top left: they are not for a thumb.
    expect(byId(boxes, "reset").x).toBeLessThan(SCREEN.width / 4);
  });

  it("shows the Drift meter only during a Drift, and the Gear flick only with Manual gears", () => {
    const calm = hudBoxes({ size: "M", mirror: false, manualGears: false, drifting: false });
    expect(calm.some((b) => b.id === "driftMeter")).toBe(false);
    expect(byId(calm, "steerLeft").hint).toBeUndefined();
    const manual = hudBoxes({ size: "M", mirror: false, manualGears: true, drifting: false });
    expect(byId(manual, "steerLeft").hint).toMatch(/flick/i);
    expect(byId(manual, "steerRight").hint).toMatch(/flick/i);
  });

  it("makes the buttons bigger with the Button size, and leaves the Gauges as they are", () => {
    const at = (size: HudChoices["size"]) => hudBoxes({ size, mirror: false, manualGears: false, drifting: true });
    const [s, m, l] = [at("S"), at("M"), at("L")];
    expect(byId(s, "throttle").h).toBeLessThan(byId(m, "throttle").h);
    expect(byId(m, "throttle").h).toBeLessThan(byId(l, "throttle").h);
    expect(byId(l, "gauges")).toEqual(byId(s, "gauges"));
  });
});
