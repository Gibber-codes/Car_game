import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { savedJson } from "./savedJson";
import { carsWith } from "./src/drives/carSave";
import { applyChanges } from "./src/drives/knobs";
import type { Tuning } from "./src/parts/car/sim";
import { carsText, sameShape, tuningText } from "./src/tuningText";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "src/tuning.json");
const carsFile = path.join(here, "src/cars.json");
const driftFile = path.join(here, "src/cars/drift-car.json");
const readJson = (f: string): unknown => JSON.parse(readFileSync(f, "utf8"));

/**
 * On the dev server only: the Test drives page's Save, PUT `/api/tuning` with `{ changes }`, the knobs it
 * changed. They are put into `src/tuning.json` as it is now, so a number changed there since the page was
 * opened is kept; each must be a knob's and inside its limits (`applyChanges`), and only numbers change
 * (`sameShape`).
 */
export const tuningSave = () =>
  savedJson({
    name: "tuning-save",
    route: "/api/tuning",
    file,
    parse: (data) => {
      const current = readJson(file) as Tuning;
      return sameShape(current, applyChanges(current, data));
    },
    text: tuningText,
    event: "tuning:saved",
    header: "x-drives-page",
  });

/**
 * The same Save for a car the cars file holds (the Muscle car, the one the game starts in): PUT `/api/cars`
 * with `{ car, changes }`. They are put among that car's own numbers in `src/cars.json` as it is now
 * (`carsWith`), over the drift car.
 */
export const carsSave = () =>
  savedJson({
    name: "cars-save",
    route: "/api/cars",
    file: carsFile,
    parse: (data) => carsWith(readJson(carsFile), readJson(file) as Tuning, readJson(driftFile) as Tuning, data),
    text: carsText,
    event: "cars:saved",
    header: "x-drives-page",
  });
