import path from "node:path";
import { fileURLToPath } from "node:url";
import { savedJson } from "./savedJson";
import { parseRoads, roadsText } from "./src/parts/map/roads";

/** The Map page saves the roads drawn on it with PUT /api/map/roads, which writes src/parts/map/roads.json. */
export const mapRoads = () =>
  savedJson({
    name: "map-roads",
    route: "/api/map/roads",
    file: path.join(path.dirname(fileURLToPath(import.meta.url)), "src", "parts", "map", "roads.json"),
    parse: parseRoads,
    text: roadsText,
    event: "map:roads",
    header: "x-map-editor",
  });
