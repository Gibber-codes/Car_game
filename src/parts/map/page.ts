import { figure } from "../../design/styles";
import { figureEight, junctionMarks } from "./place";
import { pathFacts, planOf } from "./plan";

const m = (v: number) => `${+v.toFixed(2)} m`;

/** The map's section: the track from above, north up, sizes in metres, drawn from place.ts. */
export const showMap = (root: HTMLElement) => {
  root.innerHTML = `
    <section class="section">
      <div class="section-head">
        <h3 class="section-title">The track</h3>
        <p class="section-lede">From above, north up, sizes in metres. Drawn from <code>src/parts/map/place.ts</code>.</p>
      </div>
      <div class="figures" data-testid="track-figures"></div>
      <div class="plan" data-testid="plan"></div>
      <dl class="facts" data-testid="path-facts"></dl>
    </section>`;
  const $ = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  const place = figureEight;
  $("plan").innerHTML = planOf(place);
  const facts = pathFacts(place);
  $("track-figures").innerHTML = [
    place.wall ? figure(`${m(2 * place.wall.rx)} × ${m(2 * place.wall.ry)}`, "inside the tyre wall") : "",
    figure(`${facts.reduce((s, f) => s + f.length, 0)} m`, "of road, on the centrelines"),
    figure(`${place.paths.length}`, "paths"),
    figure(`${Math.round(place.grassGrip * 100)}%`, "of road grip on grass"),
    figure(`${junctionMarks(place).length}`, "yellow-dashed junctions on the 8's edges"),
  ].join("");
  $("path-facts").innerHTML = facts
    .map((f) => {
      const edges = [f.curb ? `${m(f.curb)} curb` : "no curb", f.grass ? `${m(f.grass)} grass` : "no grass edge", ...(f.apron ? [`${m(f.apron)} concrete apron with bumpers`] : [])].join(", ");
      return `<div class="fact"><dt>${f.name}</dt><dd>${m(f.width)} wide, ${f.length} m ${f.closed ? "round" : "long"}; ${edges}</dd></div>`;
    })
    .join("");
};
