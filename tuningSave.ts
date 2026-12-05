import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { savedJson } from "./savedJson";
import { sameShape, tuningText } from "./src/tuningText";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "src/tuning.json");

/**
 * On the dev server only: the Test drives page's Save, PUT `/api/tuning`, writes `src/tuning.json`, which the
 * game drives with. Only numbers change: the file as it is now says the shape (`sameShape`).
 */
export const tuningSave = () =>
  savedJson({
    name: "tuning-save",
    route: "/api/tuning",
    file,
    parse: (data) => sameShape(JSON.parse(readFileSync(file, "utf8")), data),
    text: tuningText,
    event: "tuning:saved",
    header: "x-drives-page",
  });
