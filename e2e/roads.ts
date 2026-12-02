import { readFileSync } from "node:fs";
import { parseRoads } from "../src/parts/map/roads";

/** The names of the roads drawn on the Map page (roads.json), which the pages' plans must show; the map is Gabriel's to change, so none is named here. */
export const roadNames = () =>
  parseRoads(JSON.parse(readFileSync(new URL("../src/parts/map/roads.json", import.meta.url), "utf8")))
    .filter((r) => r.kind !== "grass")
    .map((r) => r.name);
