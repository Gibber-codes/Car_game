import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { carsWith } from "../src/drives/carSave";
import live from "../src/cars.json";
import driftJson from "../src/cars/drift-car.json";
import roadJson from "../src/tuning.json";
import { carsFrom } from "../src/parts/car/carsFile";
import type { Tuning } from "../src/parts/car/sim";
import { carsText } from "../src/tuningText";

const [road, drift] = [roadJson as Tuning, driftJson as Tuning];
/** The game's cars with the Muscle car saying only its length, as it was first given: the page saves more into the game's own. */
const list = { ...live, cars: live.cars.map((c) => (c.id === "muscle" ? { id: c.id, name: c.name, look: c.look, car: { wheelbase: 2.3, yawInertia: 2120 } } : c)) };
type Entry = { id: string; car?: Record<string, unknown>; driver?: Record<string, unknown> };
const entryOf = (file: unknown, id: string) => (file as { cars: Entry[] }).cars.find((c) => c.id === id)!;
const carOf = (file: unknown, id: string) => carsFrom(road, drift, file).find((c) => c.id === id)!;

/** The Test drives page tunes the car the game starts in, the Muscle car, whose numbers are its own in the cars file. */
describe("a Garage car's numbers saved from the Test drives page", () => {
  it("is written just as cars.json is, so a save changes only the numbers changed", () => {
    const file = readFileSync(new URL("../src/cars.json", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    expect(carsText(live)).toBe(file);
  });

  it("puts a changed number among the car's own, and the car drives with it; no other car moves", () => {
    const out = carsWith(list, road, drift, { car: "muscle", changes: [{ path: ["car", "mass"], value: 1300 }, { path: ["driver", "helps", "wheelspinLimit"], value: 0.2 }] });
    expect(entryOf(out, "muscle").car).toEqual({ wheelbase: 2.3, yawInertia: 2120, mass: 1300 });
    expect(entryOf(out, "muscle").driver).toEqual({ helps: { wheelspinLimit: 0.2 } });
    expect(carOf(out, "muscle").tuning.car.mass).toBe(1300);
    expect(carOf(out, "muscle").tuning.driver.helps.wheelspinLimit).toBe(0.2);
    for (const id of ["road", "coupe", "hatch", "pickup"]) expect(carOf(out, id)).toEqual(carOf(list, id));
    // The file the page read is not changed in place.
    expect(entryOf(list, "muscle").car).toEqual({ wheelbase: 2.3, yawInertia: 2120 });
  });

  it("says a gear's ratio as the whole gearbox's list, as the cars file lays it", () => {
    const out = carsWith(list, road, drift, { car: "muscle", changes: [{ path: ["car", "gearbox", "ratios", 1], value: 2.5 }] });
    const ratios = [...drift.car.gearbox.ratios];
    ratios[1] = 2.5;
    expect(entryOf(out, "muscle").car!.gearbox).toEqual({ ratios });
    expect(carOf(out, "muscle").tuning.car.gearbox).toEqual({ ...drift.car.gearbox, ratios });
  });

  it("drops a number put back to the drift car's, so the car says only what makes it itself", () => {
    const heavier = carsWith(list, road, drift, { car: "muscle", changes: [{ path: ["car", "mass"], value: 1300 }, { path: ["car", "tyre", "grip"], value: 1.5 }] });
    const back = carsWith(heavier, road, drift, { car: "muscle", changes: [{ path: ["car", "mass"], value: drift.car.mass }, { path: ["car", "tyre", "grip"], value: drift.car.tyre.grip }] });
    expect(entryOf(back, "muscle").car).toEqual({ wheelbase: 2.3, yawInertia: 2120 });
    expect(carsText(back)).toBe(carsText(list));
  });

  it("keeps a number changed in the file since the page was opened", () => {
    const edited = JSON.parse(JSON.stringify(list));
    entryOf(edited, "muscle").car!.clutchNm = 700;
    const out = carsWith(edited, road, drift, { car: "muscle", changes: [{ path: ["car", "mass"], value: 1300 }] });
    expect(carOf(out, "muscle").tuning.car.clutchNm).toBe(700);
  });

  it("refuses the Road car (its numbers are tuning.json's), a car not in the file, a number past its limits or not a knob", () => {
    const mass = [{ path: ["car", "mass"], value: 1300 }];
    expect(() => carsWith(list, road, drift, { car: "road", changes: mass })).toThrow(/tuning\.json/);
    expect(() => carsWith(list, road, drift, { car: "nope", changes: mass })).toThrow(/not one of the cars/);
    expect(() => carsWith(list, road, drift, { changes: mass })).toThrow(/not one of the cars/);
    expect(() => carsWith(list, road, drift, { car: "muscle", changes: [{ path: ["car", "mass"], value: 1 }] })).toThrow(/Weight/);
    expect(() => carsWith(list, road, drift, { car: "muscle", changes: [{ path: ["car", "wheelbase"], value: 3 }] })).toThrow(/not a number the page may change/);
    expect(() => carsWith(list, road, drift, { car: "muscle", changes: [] })).toThrow(/no changes/);
  });

  it("writes a group of the car's own numbers on one line while it fits, and over several once it does not", () => {
    const out = carsWith(list, road, drift, {
      car: "muscle",
      changes: [
        { path: ["car", "mass"], value: 1300 },
        { path: ["car", "frontWeight"], value: 0.5 },
        { path: ["car", "cgHeight"], value: 0.45 },
        { path: ["car", "clutchNm"], value: 700 },
        { path: ["car", "tyre", "grip"], value: 1.5 },
      ],
    });
    const text = carsText(out);
    expect(text).toContain('"tyre": { "grip": 1.5 }');
    expect(text).toMatch(/"car": \{\n {8}"wheelbase": 2\.3,/);
    expect(JSON.parse(text)).toEqual(out);
    for (const line of text.split("\n")) if (!line.includes('"note"')) expect(line.length, line).toBeLessThanOrEqual(120);
  });
});
