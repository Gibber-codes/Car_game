import "./editor.css";
import { outlineOf, pathOf, withRoads } from "./drawn";
import { distanceTo, dotOf, handleAt, heightOf, insideOutline, junctionMarks, moreOf, ownHandle, ownWidth, stretches, surfaceAt, tiltOf, widthAt, type Dot, type Place, type Point } from "./place";
import { pathFacts, planOf } from "./plan";
import { fewest, joins, MOST_POINTS, MOST_ROADS, NARROWEST, nextName, ROAD_KINDS, WIDEST, widthOf, type Kind, type Road } from "./roads";

// The Map page's editor, shaped after GibberForge's Terrain screen (brain/references): the plan fills
// the window, the tools float at the top of it and the views at its foot, the header keeps the save
// state and undo, and the side pane lists what is on the map and says what is picked and what is under
// the pointer. Everything on the map is drawn here, the figure 8 too, and edited the way a vector
// drawing is: pick a thing, then move, add or remove its dots. Each finished change is saved to
// roads.json through the dev server (mapRoads.ts), which the game then loads.

type Tool = "select" | Kind;
type Icon = (name: string) => Element;
/** What the plan shows: an SVG viewBox, in metres. */
interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

const laying = (what: string) => `Click the map for each point. Enter or a double-click finishes it${what}.`;
const TOOLS: Record<Tool, { name: string; key: string; icon: string; about: string }> = {
  select: { name: "Select", key: "1", icon: "near_me", about: "Pick a road or a patch of grass, on the map or in the list, to see its dots. Drag a dot to move it, press on the line to add one, Delete to take one out. A picked dot shows its blue curve handle: turn it to change the curve, pull it longer to strengthen it. Drag the ground to slide the map." },
  asphalt: { name: "Asphalt road", key: "2", icon: "timeline", about: `Lays an asphalt road ${ROAD_KINDS.asphalt.width} m wide. ${laying("; a click on its first dot joins its ends")}` },
  concrete: { name: "Concrete road", key: "3", icon: "polyline", about: `Lays a concrete road ${ROAD_KINDS.concrete.width} m wide, with yellow dashes along its edges. ${laying("; a click on its first dot joins its ends")}` },
  grass: { name: "Grass", key: "4", icon: "eco", about: `Lays a patch of grass on the concrete: click round its edge. ${laying("")} Roads run over it.` },
};
const TOOL_KEYS: Record<string, Tool> = { "1": "select", "2": "asphalt", "3": "concrete", "4": "grass" };
/** Which is on top where two things overlap, as the plan draws them: asphalt over concrete over grass. */
const RANK: Record<Kind, number> = { grass: 0, concrete: 1, asphalt: 2 };

const DRAFT = "new road";
const YELLOW = "#f2c230";
const HANDLE = "#7cc4ff";
/** The longest a curve handle can be pulled, metres. */
const LONGEST_HANDLE = 150;
/** Points land on a half-metre grid. */
const snap = (v: number) => Math.round(v * 2) / 2;
/** Points stay this far inside the plan's edge, metres. */
const INSET = 2;
/** How far in and out the view goes, against the whole map. */
const CLOSEST = 1 / 12, FURTHEST = 1.6;
const UNDOS = 100;
const sameSpot = (a: Dot, b: Dot) => a[0] === b[0] && a[1] === b[1];
/** `through` without a point that repeats the one before it (or, going round, the first): a stretch with no length can't be drawn. */
const tidy = (through: Dot[], round: boolean) => {
  const out = through.filter((p, i) => i === 0 || !sameSpot(p, through[i - 1]!));
  if (round && out.length > 1 && sameSpot(out[0]!, out.at(-1)!)) out.pop();
  return out;
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const m = (v: number) => `${+v.toFixed(1)} m`;
const isGrass = (road: Road) => road.kind === "grass";
const noun = (road: Road) => (isGrass(road) ? "patch" : "road");

/** A thing's smooth line: a road's centreline, a patch's outline. */
const lineOf = (road: Road) => (isGrass(road) ? { points: outlineOf(road), closed: true } : pathOf(road));
/** How far a spot is from a thing's line, metres. */
const gapTo = (road: Road, [x, y]: Point) => {
  const { points, closed } = lineOf(road);
  let best = Infinity;
  for (let i = closed ? 0 : 1; i < points.length; i++) best = Math.min(best, distanceTo(x, y, points[(i - 1 + points.length) % points.length]!, points[i]!));
  return best;
};
/** Whether a thing lies under a spot: a road within half its width there (its curb too), a patch inside its outline. */
const covers = (road: Road, p: Point) => {
  if (isGrass(road)) return insideOutline(outlineOf(road), p[0], p[1]);
  const path = pathOf(road);
  if (!path.widths) return gapTo(road, p) <= widthOf(road) / 2 + path.curb;
  // A road that widens: by the wider end of each stretch, which is within centimetres of the edge.
  const n = path.points.length;
  return stretches(path).some(([a, b], i) => distanceTo(p[0], p[1], a, b) <= Math.max(widthAt(path, i), widthAt(path, (i + 1) % n)) / 2 + path.curb);
};
/** How a road's width runs, in words: "8 m", or "8 to 11 m" on one that widens. */
const widthSays = (road: Road) => {
  const widths = pathOf(road).widths;
  return widths ? `${+Math.min(...widths).toFixed(1)} to ${m(Math.max(...widths))}` : m(widthOf(road));
};
/** Which sides of dot `i` its curve handle shows a knob on: on (1) and back (-1), or the one side an open line's end has. */
const handleSides = (road: Road, i: number): (1 | -1)[] => (joins(road) ? [1, -1] : i === 0 ? [1] : i === road.through.length - 1 ? [-1] : [1, -1]);
const hasHandle = (dot: Dot | undefined) => !!dot && !!ownHandle(dot);
/** What can run along an asphalt road's edges. */
const EDGES = { white: "white lines", yellow: "yellow lines", curb: "red and white curb" };
/** What can run along a concrete road's edges: its yellow dashes always, and a small curb beyond them if chosen. */
const CONCRETE_EDGES = { yellow: "yellow dashes", curb: "yellow dashes and a curb" };
type Edges = keyof typeof EDGES;
const edgesOf = (road: Road): Edges => (road.curb ? "curb" : road.lines === "yellow" || road.kind === "concrete" ? "yellow" : "white");
/** A curb's width when one is chosen, metres: a small one on concrete. A wheel on a curb ends a Drift. */
const curbFor = (road: Road) => (road.kind === "concrete" ? 0.5 : 1);
const svgLine = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${+x.toFixed(2)},${+(-y).toFixed(2)}`).join("");

const stat = (k: string, v: string, id = "") => `<div class="side-stat"><span class="side-stat-k">${k}</span><span class="side-stat-v"${id ? ` data-at="${id}"` : ""}>${v}</span></div>`;
const label = (text: string) => `<div class="side-label-row"><span class="side-label">${text}</span></div>`;
const act = (name: string, icon: string, text: string, key: string, kind = "ghost", off = false) =>
  `<button class="${kind}" type="button" data-act="${name}"${off ? " disabled" : ""}><span data-icon="${icon}"></span>${text}${key ? `<kbd>${key}</kbd>` : ""}</button>`;
const iconButton = (attr: string, icon: string, text: string, key = "") =>
  `<button class="icon-btn is-quiet" type="button" ${attr} aria-label="${text}" title="${text}${key ? ` (${key})` : ""}"><span data-icon="${icon}"></span><span class="tool-label">${text}</span></button>`;
const toolButton = (tool: Tool) => iconButton(`data-tool="${tool}"`, TOOLS[tool].icon, TOOLS[tool].name, TOOLS[tool].key);

const chromeOf = (canSave: boolean) => `
  <header class="topbar">
    <h1>Map</h1>
    <span class="screen-meta" data-testid="map-meta"></span>
    <div class="topbar-right">
      <span class="save-state" data-testid="save-state"></span>
      ${canSave ? iconButton('data-act="undo"', "undo", "Undo", "Ctrl+Z") + iconButton('data-act="redo"', "redo", "Redo", "Ctrl+Shift+Z") : ""}
    </div>
  </header>
  <main>
    <div class="map-pane">
      <div class="plan" data-testid="plan" aria-label="The track from above"></div>
      ${
        canSave
          ? `<div class="map-pane-top"><div class="toolbar" role="toolbar" aria-label="Tools">
              ${toolButton("select")}
              <span class="sep-v" aria-hidden="true"></span>
              ${toolButton("asphalt")}${toolButton("concrete")}${toolButton("grass")}
            </div></div>`
          : ""
      }
      <div class="map-pane-bottom"><div class="toolbar" role="toolbar" aria-label="Views">
        <button class="ghost is-small" type="button" data-view="whole"><span data-icon="zoom_out_map"></span>Whole map</button>
        <span class="sep-v" aria-hidden="true"></span>
        ${iconButton('data-view="out"', "zoom_out", "Zoom out")}
        ${iconButton('data-view="in"', "zoom_in", "Zoom in")}
      </div></div>
    </div>
    <aside class="screen-side map-side">
      <div class="side-head-row">
        <span class="side-mark" data-side="mark"></span>
        <div class="side-ident"><div class="side-title" data-side="title"></div><div class="side-sub" data-side="key"></div></div>
      </div>
      <div class="side-body" data-testid="map-side">
        <div data-side="tool"></div>
        <div data-side="list" data-testid="map-list"></div>
        <div data-side="picked"></div>
        ${label("Under the pointer")}
        ${stat("East", "–", "x")}${stat("North", "–", "y")}${stat("Ground", "–", "ground")}
        <div data-side="track"></div>
        ${label("Moving round")}
        ${stat("Zoom", "Scroll")}${stat("Slide", "Drag the ground, or right-drag")}
        ${canSave ? stat("Tools", "<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>") + stat("Undo", "<kbd>Ctrl</kbd> <kbd>Z</kbd>") : ""}
      </div>
    </aside>
  </main>`;

/**
 * Fills `root` with the editor. `base` is the place things are laid on and `saved` what to start from.
 * Without `canSave` (a built page, with no dev server to save through) the map can only be looked
 * round. Returns `useIcons`, to hand it the design system's icons once they have loaded.
 */
export const mapEditor = (root: HTMLElement, base: Place, saved: Road[], canSave: boolean) => {
  // A road here is never changed in place: each change makes a new one, so Undo's copies stay as they were.
  let roads: Road[] = saved;
  let current = withRoads(base, roads);
  let facts = pathFacts(current);
  let tool: Tool = "select";
  /** The points laid so far, while a laying tool is on. */
  let draft: Point[] | undefined;
  let picked: { road: string; dot?: number } | undefined;
  /** A dot being dragged, or with `handle`, that side's knob of its curve handle. */
  let drag: { road: number; point: number; moved: boolean; before: Road[]; handle?: 1 | -1 } | undefined;
  let slide: { x: number; y: number; from: View; perPixel: number } | undefined;
  const past: Road[][] = [], future: Road[][] = [];
  let note = "";
  let saveText = canSave ? "Saved" : "View only";
  let saves = 0;
  let queued = false;
  let icon: Icon | undefined;
  /** This editor's name on its saves, so it can tell its own from another tab's. */
  const me = Math.random().toString(36).slice(2, 10);

  root.classList.add("map-editor");
  root.innerHTML = chromeOf(canSave);
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const plan = $('[data-testid="plan"]');

  // The whole map's view is the place's own, without what is drawn, so it never shifts as a thing is drawn.
  const [fx, fy, fw, fh] = planOf(base).match(/viewBox="([^"]+)"/)![1]!.split(" ").map(Number) as [number, number, number, number];
  const frame: View = { x: fx, y: fy, w: fw, h: fh };
  let view: View = { ...frame };

  const fill = (within: ParentNode) => {
    if (!icon) return;
    for (const el of within.querySelectorAll<HTMLElement>("[data-icon]")) if (!el.firstChild) el.append(icon(el.dataset.icon!));
  };

  const mine = () => roads.findIndex((r) => r.name === picked?.road);

  /** What is on the plan now: the things drawn, and the one being laid once it has points enough. */
  const shown = (): Road[] => {
    const kind = tool as Kind;
    return draft && draft.length >= fewest({ kind }) ? [...roads, { name: DRAFT, kind, through: draft }] : roads;
  };

  /** Over the plan: the picked thing's line and its dots, and the dots of the thing being laid. */
  const overlay = () => {
    const dot = ([x, y]: Dot, key: string, chosen = false) => `<circle data-dot="${key}" cx="${x}" cy="${-y}" fill="${chosen ? "#ffffff" : YELLOW}" stroke="${chosen ? YELLOW : "#1c1c1e"}"/>`;
    const line = (d: string, dashed = false) => `<path data-picked d="${d}" fill="none" stroke="${YELLOW}" stroke-linejoin="round"${dashed ? ' data-dashed=""' : ""}/>`;
    const parts: string[] = [];
    const road = canSave ? roads[mine()] : undefined;
    if (road) {
      const { points, closed } = lineOf(road);
      parts.push(line(svgLine(points) + (closed ? "Z" : "")));
      // The picked dot's curve handle: a knob each side of it (one, at a line's end), to turn and to stretch.
      const i = picked?.dot, p = i === undefined ? undefined : road.through[i];
      if (p && i !== undefined) {
        const [hx, hy] = handleAt(road.through, i, closed);
        for (const side of handleSides(road, i)) {
          const [kx, ky] = [p[0] + side * hx, -(p[1] + side * hy)];
          parts.push(`<path data-handle-line d="M${p[0]},${-p[1]}L${kx},${ky}" stroke="${HANDLE}"/>`, `<circle data-handle="${side}" cx="${kx}" cy="${ky}" fill="${HANDLE}" stroke="#1c1c1e"/>`);
        }
      }
      parts.push(...road.through.map((q, j) => dot(q, String(j), j === i)));
    }
    // The first dot of a road being laid is white once a click on it would join the ends.
    if (draft?.length) parts.push(line(svgLine(draft), true), ...draft.map((p, k) => dot(p, `d${k}`, k === 0 && draft!.length >= 3)));
    return `<g data-dots>${parts.join("")}</g>`;
  };

  /** Puts the view on the plan, and keeps the dots and the picked line the same size on the screen whatever the zoom. */
  const look = () => {
    const svg = plan.querySelector("svg");
    if (!svg) return;
    svg.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
    const r = clamp((1.6 * view.w) / frame.w, 0.35, 2.6);
    for (const c of svg.querySelectorAll("[data-dot]")) c.setAttribute("r", String(r)), c.setAttribute("stroke-width", String(r / 4));
    for (const c of svg.querySelectorAll("[data-handle]")) c.setAttribute("r", String(r * 0.8)), c.setAttribute("stroke-width", String(r / 5));
    for (const l of svg.querySelectorAll("[data-handle-line]")) l.setAttribute("stroke-width", String(r / 4));
    for (const l of svg.querySelectorAll<SVGElement>("[data-picked]")) {
      l.setAttribute("stroke-width", String(r / 3));
      if (l.dataset.dashed !== undefined) l.setAttribute("stroke-dasharray", `${r} ${r}`);
    }
  };

  const draw = () => {
    queued = false;
    plan.innerHTML = planOf(withRoads(base, shown()), base).replace("</svg>", `${overlay()}</svg>`);
    plan.dataset.tool = tool;
    look();
  };
  /** Draws once a frame at most, for a drag. */
  const soon = () => {
    if (!queued) (queued = true), requestAnimationFrame(draw);
  };

  /** The header, the tools and the side pane's top, for the tool, the thing being laid and what is picked. */
  const chrome = () => {
    for (const b of root.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    for (const [name, list] of [["undo", past], ["redo", future]] as const) {
      const b = root.querySelector<HTMLButtonElement>(`[data-act="${name}"]`);
      if (b) b.disabled = !list.length;
    }
    const state = $('[data-testid="save-state"]');
    state.textContent = saveText;
    state.classList.toggle("is-dirty", saveText.startsWith("Not saved"));

    const t = TOOLS[tool];
    $('[data-side="mark"]').innerHTML = `<span data-icon="${t.icon}"></span>`;
    $('[data-side="title"]').textContent = t.name;
    $('[data-side="key"]').textContent = canSave ? `key ${t.key}` : "view only";
    $('[data-side="tool"]').innerHTML =
      `<p class="side-desc">${canSave ? t.about : "The map is drawn on the dev server (npm run dev). Here it can be looked round."}</p>` + (note ? `<p class="side-desc map-note" role="status">${note}</p>` : "");

    // Everything on the map, to pick from: the way to a road that lies under another.
    const row = (road: Road) => {
      const fact = facts.find((f) => f.name === road.name);
      const says = isGrass(road) ? "grass" : `${widthSays(road)}${road.kind === "concrete" ? " concrete" : ""}, ${fact?.length ?? "–"} m ${joins(road) ? "round" : "long"}`;
      const inner = `<span class="side-stat-k">${road.name}</span><span class="side-stat-v">${says}</span>`;
      return canSave ? `<button class="side-stat map-row" type="button" data-pick="${road.name}" aria-pressed="${road.name === picked?.road}">${inner}</button>` : `<div class="side-stat">${inner}</div>`;
    };
    $('[data-side="list"]').innerHTML = label("On the map") + (roads.length ? roads.map(row).join("") : `<p class="side-desc">Nothing yet: bare concrete inside the tyre wall.</p>`);

    const parts: string[] = [];
    const road = roads[mine()];
    if (draft?.length) {
      const kind = tool as Kind, what = kind === "grass" ? "patch" : "road";
      parts.push(
        label(`The new ${what}`),
        stat("Kind", kind),
        stat("Points", `${draft.length} of ${MOST_POINTS}`),
        `<div class="side-actions">${act("finish", "check", `Finish the ${what}`, "Enter", "primary", draft.length < fewest({ kind }))}${act("back", "undo", "Take back a point", "Backspace")}${act("drop", "close", `Drop this ${what}`, "Esc")}</div>`,
      );
    } else if (road && canSave) {
      const what = noun(road), fact = facts.find((f) => f.name === road.name);
      const sizes = isGrass(road)
        ? []
        : [
            stat("Width", `<input class="map-field" type="number" data-field="width" aria-label="Width in metres" min="${NARROWEST}" max="${WIDEST}" step="0.5" value="${widthOf(road)}"> m`),
            // What runs along an asphalt road's edges; a concrete road's are always its yellow dashes.
            stat("Edges", `<select class="map-field" data-field="edges" aria-label="Edges">${Object.entries(road.kind === "asphalt" ? EDGES : CONCRETE_EDGES).map(([k, text]) => `<option value="${k}"${k === edgesOf(road) ? " selected" : ""}>${text}</option>`).join("")}</select>`),
            stat("Length", fact ? `${fact.length} m` : "–"),
            stat("Ends", joins(road) ? "joined" : "open"),
          ];
      const ends = isGrass(road) ? "" : joins(road) ? act("ends", "link_off", "Open the ends", "") : act("ends", "link", "Join the ends", "", "ghost", road.through.length < 3);
      parts.push(
        label(`The picked ${what}`),
        stat("Name", road.name),
        stat("Kind", road.kind),
        ...sizes,
        stat("Picked dot", picked?.dot === undefined ? "none" : `${picked.dot + 1} of ${road.through.length}`),
        ...(picked?.dot === undefined || !heightOf(road.through[picked.dot]!) ? [] : [stat("Its height", m(heightOf(road.through[picked.dot]!)))]),
        // The picked dot's own width: left empty, it is as wide as the road.
        ...(picked?.dot === undefined || isGrass(road)
          ? []
          : [stat("Its width", `<input class="map-field" type="number" data-field="dot-width" aria-label="The dot's width in metres" min="${NARROWEST}" max="${WIDEST}" step="0.5" placeholder="${widthOf(road)}" value="${ownWidth(road.through[picked.dot]!) ?? ""}"> m`)]),
        ...(picked?.dot === undefined || !tiltOf(road.through[picked.dot]!) ? [] : [stat("Its tilt", `${tiltOf(road.through[picked.dot]!)}°`)]),
        ...(picked?.dot === undefined ? [] : [stat("Its curve", hasHandle(road.through[picked.dot]) ? `handle ${m(Math.hypot(...handleAt(road.through, picked.dot, joins(road))))}` : "automatic")]),
        `<div class="side-actions">${act("dot", "remove", "Remove the dot", "Del", "ghost", picked?.dot === undefined)}${act("curve", "sync", "Reset the dot's curve", "", "ghost", !hasHandle(road.through[picked?.dot ?? -1]))}${ends}${act("delete", "delete", `Delete the ${what}`, picked?.dot === undefined ? "Del" : "", "ghost danger")}</div>`,
      );
    }
    $('[data-side="picked"]').innerHTML = parts.join("");
    fill(root);
  };

  /** The track's figures, in the side pane and the header, after a change. */
  const tell = () => {
    const total = facts.reduce((s, f) => s + f.length, 0);
    const grass = roads.filter(isGrass).length;
    $('[data-testid="map-meta"]').textContent = `${facts.length} ${facts.length === 1 ? "road" : "roads"} · ${total} m of road · ${grass} ${grass === 1 ? "patch" : "patches"} of grass`;
    $('[data-side="track"]').innerHTML = [
      label("The track"),
      current.wall ? stat("Inside the tyre wall", `${m(2 * current.wall.rx)} × ${m(2 * current.wall.ry)}`) : "",
      stat("Ground", current.ground ?? "concrete"),
      stat("Road, on the centrelines", `${total} m`),
      stat("Grip on grass", `${Math.round(current.grassGrip * 100)}%`),
      stat("Dashed junctions on the first road", `${junctionMarks(current).length}`),
    ].join("");
  };

  const save = async () => {
    if (!canSave) return;
    const turn = ++saves;
    saveText = "Saving…";
    let said: string;
    try {
      const res = await fetch("/api/map/roads", { method: "PUT", headers: { "Content-Type": "application/json", "X-Map-Editor": me }, body: JSON.stringify(roads) });
      const body = (await res.json()) as { error?: string };
      said = res.ok ? "Saved" : `Not saved: ${body.error ?? res.status}`;
    } catch {
      said = "Not saved: the dev server did not answer";
    }
    // Only the newest save's answer is shown.
    if (turn === saves) (saveText = said), chrome();
  };

  /** After the map has changed: the place the pointer reads, the figures, the file and the screen. */
  const changed = () => {
    current = withRoads(base, roads);
    facts = pathFacts(current);
    tell();
    void save();
    draw();
    chrome();
  };
  /** Makes `next` the map, keeping what it was for Undo. */
  const change = (next: Road[], was = roads) => {
    past.push(was);
    if (past.length > UNDOS) past.shift();
    future.length = 0;
    roads = next;
    changed();
  };
  const step = (from: Road[][], to: Road[][]) => {
    const back = from.pop();
    if (!back) return;
    to.push(roads);
    roads = back;
    picked = undefined;
    if (draft) draft = [];
    note = "";
    changed();
  };
  /** The picked thing changed into `to`, or taken off the map when `to` is nothing. */
  const swap = (to: Road | undefined) => {
    const i = mine();
    if (i < 0) return;
    if (!to) picked = undefined;
    change(to ? roads.map((r, j) => (j === i ? to : r)) : roads.filter((_, j) => j !== i));
  };

  /** Ends the thing being laid; `round` joins a road's ends. */
  const finish = (round = false) => {
    if (!draft) return;
    const kind = tool as Kind;
    const closed = kind !== "grass" && round;
    const through = tidy(draft, joins({ kind, closed }));
    draft = [];
    note = through.length && through.length < fewest({ kind, closed }) ? `A ${kind === "grass" ? "patch of grass" : "road that joins its ends"} needs three points.` : "";
    if (through.length < fewest({ kind, closed })) return draw(), chrome();
    const name = nextName(roads, kind);
    picked = { road: name };
    change([...roads, { name, kind, ...(closed ? { closed } : {}), through }]);
  };

  const setTool = (to: Tool) => {
    if (!canSave) return;
    finish();
    note = "";
    if (to !== "select" && roads.length >= MOST_ROADS) (to = "select"), (note = `${MOST_ROADS} roads and patches at most. Delete one first.`);
    tool = to;
    draft = to === "select" ? undefined : [];
    draw();
    chrome();
  };

  const pick = (name: string) => {
    if (!canSave) return;
    if (tool !== "select") setTool("select");
    picked = { road: name };
    note = "";
    draw();
    chrome();
  };

  const removeDot = () => {
    const road = roads[mine()];
    if (!road || picked?.dot === undefined) return;
    const through = tidy(road.through.filter((_, j) => j !== picked!.dot), joins(road));
    // The thing goes with its dot when too few would be left to draw it.
    const enough = through.length >= fewest(road);
    if (enough) picked = { road: road.name };
    swap(enough ? { ...road, through } : undefined);
  };
  /** Takes the picked dot's curve handle away, so the line finds its own way through it again. */
  const resetCurve = () => {
    const road = roads[mine()], i = picked?.dot;
    if (!road || i === undefined || !hasHandle(road.through[i])) return;
    swap({ ...road, through: road.through.map((p, k): Dot => (k === i ? dotOf(p[0], p[1], undefined, moreOf(p)) : p)) });
  };
  /** Joins a road's ends, or opens them again. */
  const toggleEnds = () => {
    const road = roads[mine()];
    if (!road || isGrass(road)) return;
    const { closed, ...open } = road;
    if (closed) return swap(open);
    const through = tidy(road.through, true);
    if (through.length < 3) return;
    swap({ ...open, closed: true, through });
  };

  /** Where a pointer is on the plan, in the place's metres. */
  const where = (e: { clientX: number; clientY: number }): Point => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(plan.querySelector("svg")!.getScreenCTM()!.inverse());
    return [p.x, -p.y];
  };
  /** The same, on the half-metre grid and kept inside the whole map's edge. */
  const at = (e: PointerEvent): Point => {
    const [x, y] = where(e);
    return [snap(clamp(x, frame.x + INSET, frame.x + frame.w - INSET)), snap(clamp(y, -(frame.y + frame.h) + INSET, -frame.y - INSET))];
  };

  /**
   * Which thing lies under a spot, the one drawn on top first: by its own shape, never by what the SVG
   * put there, so a road running under the tyre wall can still be picked.
   */
  const roadAt = (p: Point) => {
    let best = -1;
    roads.forEach((r, i) => {
      if (covers(r, p) && (best < 0 || RANK[r.kind] >= RANK[roads[best]!.kind])) best = i;
    });
    return best;
  };
  /** Whether a spot is on a thing's line, where a press adds a dot: anywhere on a road, near a patch's outline. */
  const onLine = (road: Road, p: Point) => (isGrass(road) ? gapTo(road, p) <= clamp((4 * view.w) / frame.w, 0.8, 5) : covers(road, p));

  /** Zooms by `by` (under 1 is closer), holding the spot `about` (the view's middle if none) still. */
  const zoom = (by: number, about?: Point) => {
    const w = clamp(view.w * by, frame.w * CLOSEST, frame.w * FURTHEST);
    const s = w / view.w;
    const [ax, ay] = about ? [about[0], -about[1]] : [view.x + view.w / 2, view.y + view.h / 2];
    view = { x: ax - (ax - view.x) * s, y: ay - (ay - view.y) * s, w, h: view.h * s };
    look();
  };

  const startSlide = (e: PointerEvent) => {
    slide = { x: e.clientX, y: e.clientY, from: view, perPixel: 1 / plan.querySelector("svg")!.getScreenCTM()!.a };
    plan.classList.add("is-sliding");
    plan.setPointerCapture(e.pointerId);
  };

  plan.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.button === 1 || e.button === 2) return startSlide(e);
    if (e.button !== 0) return;
    note = "";
    const dot = (e.target as Element).closest<SVGElement>("[data-dot]")?.dataset.dot;
    if (draft) {
      // A click on the first dot joins the ends; a second click on the last spot, a double-click, finishes.
      if (dot === "d0" && draft.length >= 3) return finish(true);
      const p = at(e), last = draft.at(-1);
      if (last && sameSpot(last, p)) return finish();
      if (draft.length >= MOST_POINTS) note = `${MOST_POINTS} points at most. Finish this one.`;
      else draft.push(p);
      return draw(), chrome();
    }
    if (!canSave) return startSlide(e);
    const i = mine(), road = roads[i], spot = where(e);
    const knob = (e.target as Element).closest<SVGElement>("[data-handle]")?.dataset.handle;
    if (road && knob && picked?.dot !== undefined) {
      drag = { road: i, point: picked.dot, moved: false, before: roads, handle: knob === "1" ? 1 : -1 };
      plan.setPointerCapture(e.pointerId);
    } else if (road && dot !== undefined) {
      picked = { road: road.name, dot: +dot };
      drag = { road: i, point: +dot, moved: false, before: roads };
      plan.setPointerCapture(e.pointerId);
    } else if (road && onLine(road, spot)) {
      // A press on the picked thing's line adds a dot there, between the two dots it lies nearest, and drags it.
      const through = road.through, n = through.length, spot0 = at(e);
      // On a road that widens, the new dot is as wide as the road is there, so adding it leaves the road as it was.
      const widths = isGrass(road) ? undefined : pathOf(road).widths;
      let nearest = 0;
      if (widths) pathOf(road).points.forEach((q, k, all) => Math.hypot(q[0] - spot0[0], q[1] - spot0[1]) < Math.hypot(all[nearest]![0] - spot0[0], all[nearest]![1] - spot0[1]) && (nearest = k));
      const p: Dot = widths ? dotOf(spot0[0], spot0[1], undefined, { w: Math.round(widths[nearest]! * 10) / 10 }) : spot0;
      const gap = (k: number) => distanceTo(p[0], p[1], through[k]!, through[(k + 1) % n]!);
      let best = 0;
      for (let k = 1; k < (joins(road) ? n : n - 1); k++) if (gap(k) < gap(best)) best = k;
      if (n >= MOST_POINTS) note = `${MOST_POINTS} points at most.`;
      else if (!sameSpot(p, through[best]!) && !sameSpot(p, through[(best + 1) % n]!)) {
        const before = roads;
        roads = roads.map((r, j) => (j === i ? { ...r, through: [...through.slice(0, best + 1), p, ...through.slice(best + 1)] } : r));
        picked = { road: road.name, dot: best + 1 };
        drag = { road: i, point: best + 1, moved: true, before };
        plan.setPointerCapture(e.pointerId);
      }
    } else {
      const hit = roadAt(spot);
      // Inside the picked patch, or on bare ground, a drag slides the map.
      if (hit >= 0 && hit !== i) picked = { road: roads[hit]!.name };
      else {
        if (hit < 0) picked = undefined;
        startSlide(e);
      }
    }
    draw();
    chrome();
  });

  plan.addEventListener("pointermove", (e) => {
    if (slide) {
      view = { ...slide.from, x: slide.from.x - (e.clientX - slide.x) * slide.perPixel, y: slide.from.y - (e.clientY - slide.y) * slide.perPixel };
      return look();
    }
    if (!plan.querySelector("svg")) return;
    const [x, y] = where(e);
    $('[data-at="x"]').textContent = m(x);
    $('[data-at="y"]').textContent = m(y);
    const ground = surfaceAt(current, x, y);
    $('[data-at="ground"]').textContent = ground === "tarmac" ? "asphalt" : ground;
    if (!drag) return;
    const to = at(e), d = drag;
    const road = roads[d.road]!, through = road.through, n = through.length;
    const put = (dot: Dot) => (roads = roads.map((r, j) => (j === d.road ? { ...r, through: through.map((p, k) => (k === d.point ? dot : p)) } : r)));
    if (d.handle) {
      // The knob follows the pointer, and the other side mirrors it: the handle is from the dot to the knob.
      const p = through[d.point]!, tenth = (v: number) => Math.round(v * 10) / 10;
      let [hx, hy] = [d.handle * (x - p[0]), d.handle * (y - p[1])];
      const over = Math.hypot(hx, hy) / LONGEST_HANDLE;
      if (over > 1) (hx /= over), (hy /= over);
      // It keeps what else it says of itself, such as its height.
      put(dotOf(p[0], p[1], [tenth(hx), tenth(hy)], moreOf(p)));
      d.moved = true;
      return soon();
    }
    // A dot never lands on the one before or after it.
    const beside = [d.point - 1, d.point + 1].map((k) => (joins(road) ? through[(k + n) % n] : through[k]));
    if ([...beside, through[d.point]].some((p) => p && sameSpot(p, to))) return;
    // It keeps its curve handle and its height as it moves.
    put(dotOf(to[0], to[1], ownHandle(through[d.point]!), moreOf(through[d.point]!)));
    d.moved = true;
    soon();
  });

  const drop = () => {
    if (slide) {
      slide = undefined;
      plan.classList.remove("is-sliding");
      return;
    }
    if (!drag) return;
    const { moved, before } = drag;
    drag = undefined;
    if (moved) return change(roads, before);
    roads = before;
  };
  plan.addEventListener("pointerup", drop);
  plan.addEventListener("pointercancel", drop);
  plan.addEventListener("contextmenu", (e) => e.preventDefault());
  plan.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.0015), where(e));
    },
    { passive: false },
  );

  const acts: Record<string, () => void> = {
    undo: () => step(past, future),
    redo: () => step(future, past),
    finish: () => finish(),
    back: () => (draft?.pop(), draw(), chrome()),
    drop: () => ((draft = draft && []), draw(), chrome()),
    dot: removeDot,
    curve: resetCurve,
    ends: toggleEnds,
    delete: () => swap(undefined),
  };
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    if (b.dataset.tool) setTool(b.dataset.tool as Tool);
    else if (b.dataset.act) acts[b.dataset.act]?.();
    else if (b.dataset.pick) pick(b.dataset.pick);
    else if (b.dataset.view === "whole") (view = { ...frame }), look();
    else if (b.dataset.view) zoom(b.dataset.view === "in" ? 0.7 : 1 / 0.7);
  });
  // The picked road's width and its edges, and the picked dot's own width, set in the side pane.
  root.addEventListener("change", (e) => {
    const input = (e.target as Element).closest<HTMLInputElement | HTMLSelectElement>("[data-field]");
    const road = roads[mine()];
    if (!input || !road || isGrass(road)) return;
    if (input.dataset.field === "edges") {
      const { curb, lines, ...plain } = road;
      const to = input.value as Edges;
      if (!Object.hasOwn(EDGES, to) || to === edgesOf(road)) return;
      return swap({ ...plain, ...(to === "curb" ? { curb: curbFor(road) } : to === "yellow" && road.kind === "asphalt" ? { lines: "yellow" as const } : {}) });
    }
    if (input.dataset.field === "dot-width") {
      const i = picked?.dot;
      if (i === undefined) return;
      const p = road.through[i]!;
      const { w, ...rest } = moreOf(p) ?? {};
      // Empty gives the dot back the road's width; else its own, within the road's limits.
      const want = input.value.trim() ? clamp(snap(Number(input.value)), NARROWEST, WIDEST) : undefined;
      if (want !== undefined && !Number.isFinite(want)) return chrome();
      if (want === w) return chrome();
      const more = { ...rest, ...(want !== undefined ? { w: want } : {}) };
      return swap({ ...road, through: road.through.map((q, k): Dot => (k === i ? dotOf(q[0], q[1], ownHandle(q), Object.keys(more).length ? more : undefined) : q)) });
    }
    const width = clamp(snap(Number(input.value)), NARROWEST, WIDEST);
    if (!input.value.trim() || !Number.isFinite(width) || width === widthOf(road)) return chrome();
    swap({ ...road, width });
  });

  addEventListener("keydown", (e) => {
    if (!canSave || (e.target as Element).closest?.("input, textarea, select")) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (ctrl && key === "z") step(e.shiftKey ? future : past, e.shiftKey ? past : future);
    else if (ctrl && key === "y") step(future, past);
    else if (ctrl || e.altKey) return;
    else if (Object.hasOwn(TOOL_KEYS, key)) setTool(TOOL_KEYS[key]!);
    else if (key === "enter" && draft?.length) finish();
    else if (key === "backspace" && draft?.length) acts.back!();
    else if (key === "escape") {
      // Esc drops the thing being laid, then leaves the tool, then lets go of what is picked.
      if (draft?.length) acts.drop!();
      else if (tool !== "select") setTool("select");
      else (picked = undefined), draw(), chrome();
    } else if (key === "delete" && picked) picked.dot === undefined ? swap(undefined) : removeDot();
    else return;
    e.preventDefault();
  });

  // A map saved from somewhere else (another tab, a pull, a hand edit): load it, so the next save here doesn't undo it.
  import.meta.hot?.on("map:roads", (news: { by?: string }) => {
    if (news?.by !== me) location.reload();
  });

  draw();
  tell();
  chrome();
  return {
    useIcons: (make: Icon | undefined) => {
      if (!make) return;
      icon = make;
      root.classList.add("has-icons");
      fill(root);
    },
  };
};
