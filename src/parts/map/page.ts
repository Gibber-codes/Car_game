import { figure, loadIcons } from "../../design/styles";
import { drawnRoads, emptyLot, theTrack } from "./drawn";
import { mapEditor } from "./editor";
import { junctionMarks } from "./place";
import { pathFacts, planOf } from "./plan";

const m = (v: number) => `${+v.toFixed(2)} m`;

/**
 * The map's section on the Style guide: the track from above, north up, sizes in metres: the tyre wall
 * from place.ts with what is drawn on the Map page (roads.json). A picture; the drawing is on the Map page.
 */
export const showMap = (root: HTMLElement) => {
  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">The track</h3>
        <p class="section-lede">From above, north up, sizes in metres. The roads and grass are drawn on the Map page and kept in <code>src/parts/map/roads.json</code>.</p>
      </div>
      <div class="figures" data-testid="track-figures"></div>
      <div class="plan" data-testid="plan"></div>
      <dl class="facts" data-testid="path-facts"></dl>
    </section>`;
  const $ = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  const place = theTrack;
  $("plan").innerHTML = planOf(place);
  const facts = pathFacts(place);
  $("track-figures").innerHTML = [
    place.wall ? figure(`${m(2 * place.wall.rx)} × ${m(2 * place.wall.ry)}`, "inside the tyre wall") : "",
    figure(`${facts.reduce((s, f) => s + f.length, 0)} m`, "of road, on the centrelines"),
    figure(`${place.paths.length}`, "paths"),
    figure(`${Math.round(place.grassGrip * 100)}%`, "of road grip on grass"),
    figure(`${place.grass?.length ?? 0}`, "patches of grass on the concrete"),
    figure(`${junctionMarks(place).length}`, "yellow-dashed junctions on the first road's edges"),
  ].join("");
  $("path-facts").innerHTML = facts
    .map((f) => {
      const edges = [f.curb ? `${m(f.curb)} curb` : "no curb", f.grass ? `${m(f.grass)} grass` : "no grass edge", ...(f.apron ? [`${m(f.apron)} concrete apron with bumpers`] : [])].join(", ");
      return `<div class="fact"><dt>${f.name}</dt><dd>${f.narrowest === f.widest ? m(f.width) : `${m(f.narrowest)} to ${m(f.widest)}`} wide${f.surface === "concrete" ? " concrete" : ""}, ${f.length} m ${f.closed ? "round" : "long"}; ${edges}</dd></div>`;
    })
    .join("");
};

/**
 * The Map page: the editor filling the window (editor.ts). The map is drawn and saved on the dev server;
 * a built page, with no dev server to save through, can only look round the map.
 */
export const showMapEditor = (root: HTMLElement) => {
  const editor = mapEditor(root, emptyLot, drawnRoads, import.meta.env.DEV);
  void loadIcons().then(editor.useIcons);
};
