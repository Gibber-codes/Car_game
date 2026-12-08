import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { savedJson } from "./savedJson";
import { applyChanges } from "./src/drives/knobs";
import type { Tuning } from "./src/parts/car/sim";
import { sameShape, tuningText } from "./src/tuningText";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "src/tuning.json");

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
      const current = JSON.parse(readFileSync(file, "utf8")) as Tuning;
      return sameShape(current, applyChanges(current, data));
    },
    text: tuningText,
    event: "tuning:saved",
    header: "x-drives-page",
  });
