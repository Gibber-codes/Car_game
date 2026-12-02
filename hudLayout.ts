import path from "node:path";
import { fileURLToPath } from "node:url";
import { savedJson } from "./savedJson";
import { layoutText, parseLayout } from "./src/parts/hud/screenLayout";

/** The HUD page saves the Screen layout placed on it with PUT /api/hud/layout, which writes src/parts/hud/screenLayout.json. */
export const hudLayout = () =>
  savedJson({
    name: "hud-layout",
    route: "/api/hud/layout",
    file: path.join(path.dirname(fileURLToPath(import.meta.url)), "src", "parts", "hud", "screenLayout.json"),
    parse: parseLayout,
    text: layoutText,
    event: "hud:layout",
    header: "x-hud-editor",
  });
