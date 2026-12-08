import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import saved from "../src/tuning.json";
import { sameShape, tuningText } from "../src/tuningText";

const copy = () => JSON.parse(JSON.stringify(saved));

describe("the Tuning saved from the Test drives page", () => {
  it("is written just as tuning.json is, so a save changes only the numbers changed", () => {
    const file = readFileSync(new URL("../src/tuning.json", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    expect(tuningText(saved)).toBe(file);
  });

  it("may change numbers", () => {
    const next = copy();
    next.car.mass = 1100;
    next.car.gearbox.ratios[0] = 3.3;
    expect(sameShape(saved, next).car.mass).toBe(1100);
  });

  it("may not add, drop or rename anything, or change what is not a number", () => {
    const added = { ...copy(), extra: 1 };
    expect(() => sameShape(saved, added)).toThrow(/extra/);
    const dropped = copy();
    delete dropped.car.mass;
    expect(() => sameShape(saved, dropped)).toThrow(/car\.mass/);
    const engine = copy();
    engine.car.engine = "V8";
    expect(() => sameShape(saved, engine)).toThrow(/car\.engine/);
    const shorter = copy();
    shorter.car.gearbox.ratios.pop();
    expect(() => sameShape(saved, shorter)).toThrow(/ratios/);
    const nan = copy();
    nan.car.mass = "heavy";
    expect(() => sameShape(saved, nan)).toThrow(/car\.mass/);
    // A key only on an object's prototype is not in the Tuning.
    const proto = copy();
    proto.car.constructor = 5;
    expect(() => sameShape(saved, proto)).toThrow(/constructor/);
  });
});
