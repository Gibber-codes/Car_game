import { figure, loadIcons } from "../../design/styles";
import { drawnRoads, emptyLot, theTrack } from "./drawn";
import { mapEditor } from "./editor";
import { junctionMarks } from "./place";
import { pathFacts, planOf } from "./plan";

const m = (v: number) => `${+v.toFixed(2)} m`;

/**
 * The map's section on the Style guide: the track from above, north up, sizes in metres: the Stadium's
 * wall and floor with its roads (roads.json) laid on them. A picture; the drawing is on the Map page.
 */
export const showMap = (root: HTMLElement) => {
  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">The track</h3>
        <p class="section-lede">The Stadium from above, north up, sizes in metres. A road with a shaded bank beside it is raised, the wider the bank the higher, and the bridge is drawn over the road beneath it. The roads are kept in <code>src/parts/map/roads.json</code> and moved on the Map page.</p>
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
    figure(m(Math.max(...facts.map((f) => f.highest), 0)), "up, where a road is highest"),
    figure(`${Math.round(place.grassGrip * 100)}%`, "of road grip on grass"),
    figure(`${place.grass?.length ?? 0}`, "patches of grass on the concrete"),
    figure(`${junctionMarks(place).length}`, "yellow-dashed junctions on the first road's edges"),
  ].join("");
  $("path-facts").innerHTML = facts
    .map((f) => {
      const edges = [f.curb ? `${m(f.curb)} curb` : "no curb", f.grass ? `${m(f.grass)} grass` : "no grass edge", ...(f.apron ? [`${m(f.apron)} concrete apron with bumpers`] : [])].join(", ");
      return `<div class="fact"><dt>${f.name}</dt><dd>${f.narrowest === f.widest ? m(f.width) : `${m(f.narrowest)} to ${m(f.widest)}`} wide${f.surface === "concrete" ? " concrete" : ""}, ${f.length} m ${f.closed ? "round" : "long"}${f.highest ? `, up to ${m(f.highest)} high` : ""}; ${edges}</dd></div>`;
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
