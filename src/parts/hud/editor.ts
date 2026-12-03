import "./editor.css";
import type { mountHud } from "./hud";
import { BANDED, bandLines, bandMoved, bandsFitted, bandSlot, DEFAULT_LAYOUT, dividerMoved, dragged, filled, fit, overlaps, padDividers, padMoved, padOf, padSideOf, padSized, PART_IDS, PARTS, putBack, shown, SIDES, sizedInPad, stick, type Banded, type Divider, type Grip, type PartId, type Place, type ScreenLayout, type Side } from "./screenLayout";

// The HUD page's editor, shaped after the Map page's: the HUD fills the view on a phone-shaped screen,
// the tools float at the top of it and the phone's choices at its foot, the header keeps the save state
// and undo, and the side pane lists the buttons and says where the picked one sits. A button is dragged
// to move it and pulled by an edge or a corner to size it; a Pad moves and sizes whole, and the dotted
// Divider between two of its Sections is dragged to size them. Each finished change is saved to
// screenLayout.json through the dev server (hudLayout.ts), which the game then loads.

type Hud = ReturnType<typeof mountHud>;
type Tool = "move" | "press";
type Icon = (name: string) => Element;

/** The strips at a phone's edges the game keeps its buttons out of (the notch, the home bar), CSS px. */
type Safe = { l: number; r: number; t: number; b: number };
/** A phone on its side; `live` is the screen the page is on, measured again whenever it changes. */
type Phone = { name: string; w: number; h: number; safe: Safe; live?: true };
const NONE: Safe = { l: 0, r: 0, t: 0, b: 0 };
/** The home bar's strip on an iPhone held sideways, px (34 when upright). */
const HOME_BAR_SIDEWAYS = 21;
/**
 * Phones on their side to place the buttons on, in CSS px, with the safe area iOS gives the game in
 * landscape (env(safe-area-inset-*), which hud.css keeps the buttons inside). The layout was measured on
 * the iPhone 14.
 */
const PHONES: Phone[] = [
  { name: "iPhone 14", w: 844, h: 390, safe: { l: 47, r: 47, t: 0, b: 21 } },
  { name: "iPhone 15 / 16", w: 852, h: 393, safe: { l: 59, r: 59, t: 0, b: 21 } },
  { name: "iPhone 16 Pro", w: 874, h: 402, safe: { l: 62, r: 62, t: 0, b: 21 } },
  { name: "iPhone SE", w: 667, h: 375, safe: NONE },
  { name: "Pixel 7", w: 915, h: 412, safe: NONE },
];
/**
 * The screen the page is open on, safe area and all: on a phone held sideways, exactly what the game
 * will have. Held upright, the notch's strip is at the top and the home bar's at the foot, so they are
 * turned to where they will be sideways: the notch's on both sides (iOS gives both the same) and the
 * home bar's at the foot, shorter.
 */
const thisScreen = (): Phone => {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.append(probe);
  const c = getComputedStyle(probe);
  const seen = { l: parseFloat(c.paddingLeft) || 0, r: parseFloat(c.paddingRight) || 0, t: parseFloat(c.paddingTop) || 0, b: parseFloat(c.paddingBottom) || 0 };
  probe.remove();
  const upright = innerHeight > innerWidth;
  const safe = upright ? { l: seen.t, r: seen.t, t: 0, b: seen.b ? Math.min(seen.b, HOME_BAR_SIDEWAYS) : 0 } : seen;
  const [w, h] = [Math.max(innerWidth, innerHeight), Math.min(innerWidth, innerHeight)];
  return { name: "This phone", w, h, safe, live: true };
};
/** On a touch screen the page offers the phone it is on, first. */
const phones = (): Phone[] => (matchMedia("(pointer: coarse)").matches ? [thisScreen(), ...PHONES] : PHONES);
const phoneText = (p: Phone) => `${p.name} · ${p.w} × ${p.h}`;
const TOOLS: Record<Tool, { name: string; key: string; icon: string; about: string }> = {
  move: { name: "Move and size", key: "1", icon: "open_with", about: "Pick a button on the screen or in the list. A pad is one object: drag any button in it to move the pad, pull its rim to size it, its buttons keeping their shares. Drag a dotted line inside a pad to size the buttons either side of it, or one inside the Throttle or the Brake to size its bands. Other buttons: drag to move, pull an edge or a corner to size. Edges stick to the others' and the screen's; hold Alt to place freely. The arrow keys nudge it." },
  press: { name: "Press", key: "2", icon: "touch_app", about: "The buttons work as in the game: press them and see what they send under Try it." },
};
const TOOL_KEYS: Record<string, Tool> = { "1": "move", "2": "press" };
const GRIPS: Grip[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
/** How close an edge comes to another before it sticks, a share of the screen. */
const REACH = 0.8;
const UNDOS = 100;
/** How far a press moves, px, before it is a drag rather than a pick. */
const STILL = 3;

const sameBands = (a: ScreenLayout, b: ScreenLayout) => BANDED.every((k) => a.bands[k].low === b.bands[k].low && a.bands[k].mid === b.bands[k].mid);
const unchanged = (a: ScreenLayout, b: ScreenLayout) => PART_IDS.every((id) => same(a[id], b[id])) && sameBands(a, b);
const pct = (v: number) => `${+v.toFixed(1)}%`;
const same = (a: Place, b: Place) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const stat = (k: string, v: string) => `<div class="side-stat"><span class="side-stat-k">${k}</span><span class="side-stat-v">${v}</span></div>`;
const label = (text: string) => `<div class="side-label-row"><span class="side-label">${text}</span></div>`;
const act = (name: string, icon: string, text: string, off = false) =>
  `<button class="ghost" type="button" data-act="${name}"${off ? " disabled" : ""}><span data-icon="${icon}"></span>${text}</button>`;
const iconButton = (attr: string, icon: string, text: string, key = "") =>
  `<button class="icon-btn is-quiet" type="button" ${attr} aria-label="${text}" title="${text}${key ? ` (${key})` : ""}"><span data-icon="${icon}"></span><span class="tool-label">${text}</span></button>`;
const field = (k: keyof Place, text: string, v: number) =>
  stat(text, `<input class="hud-field" type="number" data-field="${k}" aria-label="${text}, a share of the screen" min="0" max="100" step="0.5" value="${+v.toFixed(2)}"> %`);

const chromeOf = (canSave: boolean, phoneList: Phone[]) => `
  <header class="topbar">
    <h1>HUD</h1>
    <span class="screen-meta" data-testid="hud-meta"></span>
    <div class="topbar-right">
      <span class="save-state" data-testid="save-state"></span>
      ${canSave ? iconButton('data-act="undo"', "undo", "Undo", "Ctrl+Z") + iconButton('data-act="redo"', "redo", "Redo", "Ctrl+Shift+Z") : ""}
    </div>
  </header>
  <main>
    <div class="hud-pane">
      ${canSave ? `<div class="hud-pane-top"><div class="toolbar" role="toolbar" aria-label="Tools">${(["move", "press"] as const).map((t) => iconButton(`data-tool="${t}"`, TOOLS[t].icon, TOOLS[t].name, TOOLS[t].key)).join("")}</div></div>` : ""}
      <div class="hud-stage-box"><div class="hud-stage" data-testid="hud-stage"><div class="hud-car" aria-hidden="true"></div><div class="hud-safe" aria-hidden="true"></div><div class="hud-frames" data-testid="hud-frames"></div></div></div>
      <div class="hud-pane-bottom"><div class="toolbar hud-choices" role="toolbar" aria-label="The phone">
        <select class="hud-field" data-phone aria-label="Phone">${phoneList.map((p, i) => `<option value="${i}">${phoneText(p)}</option>`).join("")}</select>
        <span class="sep-v" aria-hidden="true"></span>
        <label><input type="checkbox" data-preview="mirror" /> Mirror</label>
        <label><input type="checkbox" data-preview="brakeHands" /> Brake with the steering</label>
      </div></div>
    </div>
    <aside class="screen-side hud-side">
      <div class="side-head-row">
        <span class="side-mark" data-side="mark"></span>
        <div class="side-ident"><div class="side-title" data-side="title"></div><div class="side-sub" data-side="key"></div></div>
      </div>
      <div class="side-body" data-testid="hud-side">
        <div data-side="tool"></div>
        <div data-side="list" data-testid="hud-list"></div>
        <div data-side="picked"></div>
        ${label("Try it")}
        <div class="hud-try" data-side="try"></div>
        ${canSave ? label("Keys") + stat("Tools", "<kbd>1</kbd> <kbd>2</kbd>") + stat("Nudge", "<kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Shift</kbd> for more") + stat("No sticking", "hold <kbd>Alt</kbd>") + stat("Undo", "<kbd>Ctrl</kbd> <kbd>Z</kbd>") : ""}
      </div>
    </aside>
  </main>`;

/**
 * Fills `root` with the editor, starting from `saved`. Without `canSave` (a built page, with no dev
 * server to save through) the buttons can only be pressed. The HUD is mounted by the page into `stage`
 * and handed back with `use`; the page fills `tryIt` with its fake gauges and the readout.
 */
export const hudEditor = (root: HTMLElement, saved: ScreenLayout, canSave: boolean) => {
  let layout = saved;
  let tool: Tool = canSave ? "move" : "press";
  let picked: PartId | undefined;
  const phoneList = phones();
  let phone = phoneList[0]!;
  let hud: Hud | undefined;
  /** A drag under way: a part alone, a Pad (moved, or sized by its rim) or a Divider. */
  let drag:
    | ({ x: number; y: number; before: ScreenLayout; moved: boolean } & (
        | { kind: "part"; id: PartId; grip: Grip; from: Place }
        | { kind: "pad"; side: Side; grip: Grip; from: Place }
        | { kind: "divider"; divider: Divider }
        | { kind: "band"; button: Banded; line: "low" | "mid"; h: number; up: number }
      ))
    | undefined;
  const past: ScreenLayout[] = [], future: ScreenLayout[] = [];
  let saveText = canSave ? "Saved" : "View only";
  let saves = 0;
  let icon: Icon | undefined;
  /** This editor's name on its saves, so it can tell its own from another tab's. */
  const me = Math.random().toString(36).slice(2, 10);

  root.classList.add("hud-editor");
  root.innerHTML = chromeOf(canSave, phoneList);
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const pane = $(".hud-pane"), box = $(".hud-stage-box"), stage = $('[data-testid="hud-stage"]'), layer = $('[data-testid="hud-frames"]');

  const fill = (within: ParentNode) => {
    if (!icon) return;
    for (const el of within.querySelectorAll<HTMLElement>("[data-icon]")) if (!el.firstChild) el.append(icon(el.dataset.icon!));
  };
  const mirrored = () => hud?.buttons.mirror.checked ?? false;
  const brakeHands = () => hud?.buttons.brakeHands.checked ?? false;
  /** A part's name as the screen shows it: the hands' and feet's places hold the Brake or the Handbrake. */
  const nameOf = (id: PartId) => (id === "hands" ? (brakeHands() ? "Brake" : "Handbrake") : id === "feet" ? (brakeHands() ? "Handbrake" : "Brake") : PARTS[id].name);
  /** Puts `place`, as seen on the screen now (mirrored or not), as part `id`'s. */
  const withPlace = (id: PartId, place: Place) => {
    const seen = { ...shown(layout, mirrored()), [id]: place };
    return shown(seen, mirrored());
  };

  /** The phone, as big as the view allows: drawn at its own size in px and scaled, so the HUD looks as it does on it. */
  const fitStage = () => {
    // The phone the page is on is measured again: it may have turned, or Safari's bars grown or shrunk.
    if (phone.live) {
      const now = thisScreen();
      if (phoneText(now) !== phoneText(phone) || JSON.stringify(now.safe) !== JSON.stringify(phone.safe)) {
        phone = phoneList[0] = now;
        $<HTMLSelectElement>("[data-phone]").options[0]!.text = phoneText(now);
        if (hud) chrome();
      }
    }
    const r = pane.getBoundingClientRect();
    const k = Math.max(0.2, Math.min((r.width - 48) / phone.w, (r.height - 150) / phone.h, 1.75));
    Object.assign(box.style, { width: `${phone.w * k}px`, height: `${phone.h * k}px` });
    Object.assign(stage.style, { width: `${phone.w}px`, height: `${phone.h}px`, transform: `scale(${k})` });
    // The phone's safe area, as the game has it: the buttons (hud.css) and the frames sit inside it.
    const s = phone.safe;
    for (const [side, v] of [["l", s.l], ["r", s.r], ["t", s.t], ["b", s.b]] as const) stage.style.setProperty(`--safe-${side}`, `${v}px`);
  };
  new ResizeObserver(fitStage).observe(pane);

  const boxCss = (p: Place) => `left:${p.x}%;top:${p.y}%;width:${p.w}%;height:${p.h}%`;
  const gripsOf = () => GRIPS.map((g) => `<span class="hud-grip" data-grip="${g}"></span>`).join("");
  /**
   * The frames over the buttons, while moving and sizing: each button's, the picked one's grips (a Pad's
   * on its rim, for a Section), and a handle on every Divider.
   */
  const frames = () => {
    const seen = shown(layout, mirrored());
    const clash = new Set(overlaps(layout).flat());
    const parts = PART_IDS.map((id) => {
      const on = id === picked, alone = !padSideOf(id);
      return `<div class="hud-frame${on ? " is-picked" : ""}${clash.has(id) ? " is-clash" : ""}" data-part="${id}" style="${boxCss(seen[id])}"><span class="hud-frame-name">${nameOf(id)}</span>${on && alone ? gripsOf() : ""}</div>`;
    });
    const pads = (Object.keys(SIDES) as Side[]).map((side) => {
      const on = picked !== undefined && padSideOf(picked) === side;
      return `<div class="hud-pad-frame${on ? " is-picked" : ""}" data-pad="${side}" style="${boxCss(padOf(seen, SIDES[side]))}">${on ? gripsOf() : ""}</div>`;
    });
    const lines = (Object.keys(SIDES) as Side[]).flatMap((side) =>
      padDividers(seen, side).map((d, i) => {
        const at = d.axis === "x" ? `left:${d.at}%;top:${d.from}%;height:${d.to - d.from}%` : `top:${d.at}%;left:${d.from}%;width:${d.to - d.from}%`;
        return `<div class="hud-divider axis-${d.axis}" data-divider="${side}:${i}" style="${at}" title="Drag to size the buttons either side"></div>`;
      }),
    );
    const bands = bandLines(seen, brakeHands()).map(
      (b) =>
        `<div class="hud-divider hud-band-line axis-y" data-band-line="${b.button}:${b.line}" style="top:${b.y}%;left:${b.from}%;width:${b.to - b.from}%" title="Drag to size the bands either side"></div>`,
    );
    layer.innerHTML = [...parts, ...pads, ...lines, ...bands].join("");
  };
  const draw = () => {
    hud?.place(layout);
    frames();
  };

  /** The header, the tools and the side pane, for the tool and what is picked. */
  const chrome = () => {
    root.dataset.tool = tool;
    for (const b of root.querySelectorAll<HTMLButtonElement>("[data-tool]")) b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    for (const [name, list] of [["undo", past], ["redo", future]] as const) {
      const b = root.querySelector<HTMLButtonElement>(`[data-act="${name}"]`);
      if (b) b.disabled = !list.length;
    }
    const state = $('[data-testid="save-state"]');
    state.textContent = saveText;
    state.classList.toggle("is-dirty", saveText.startsWith("Not saved"));
    const clashes = overlaps(layout);
    $('[data-testid="hud-meta"]').textContent = `${PART_IDS.length} buttons · ${phone.name}, ${phone.w} × ${phone.h}${clashes.length ? ` · ${clashes.length} overlapping` : ""}`;

    const t = TOOLS[tool];
    $('[data-side="mark"]').innerHTML = `<span data-icon="${t.icon}"></span>`;
    $('[data-side="title"]').textContent = t.name;
    $('[data-side="key"]').textContent = canSave ? `key ${t.key}` : "view only";
    const notes = clashes.map(([a, b]) => `<p class="side-desc hud-note" role="status">${nameOf(a)} overlaps ${nameOf(b)}: a thumb there holds only one of them.</p>`);
    $('[data-side="tool"]').innerHTML = `<p class="side-desc">${canSave ? t.about : "The buttons are placed on the dev server (npm run dev). Here they can be pressed."}</p>` + notes.join("");

    const seen = shown(layout, mirrored());
    const row = (id: PartId) => {
      const p = seen[id];
      const inner = `<span class="side-stat-k">${nameOf(id)}</span><span class="side-stat-v">${pct(p.w)} × ${pct(p.h)}</span>`;
      return canSave ? `<button class="side-stat hud-row" type="button" data-pick="${id}" aria-pressed="${id === picked}">${inner}</button>` : `<div class="side-stat">${inner}</div>`;
    };
    $('[data-side="list"]').innerHTML = label("On the screen") + PART_IDS.map(row).join("") + (canSave ? `<div class="side-actions">${act("all", "restart_alt", "Put every button back where it started", unchanged(layout, DEFAULT_LAYOUT))}</div>` : "");

    const p = picked && seen[picked];
    $('[data-side="picked"]').innerHTML =
      picked && p && canSave
        ? [
            label(`Picked: ${nameOf(picked)}`),
            field("x", "From the left", p.x),
            field("y", "From the top", p.y),
            field("w", "Width", p.w),
            field("h", "Height", p.h),
            stat("On this phone", `${Math.round((p.w * (phone.w - phone.safe.l - phone.safe.r)) / 100)} × ${Math.round((p.h * (phone.h - phone.safe.t - phone.safe.b)) / 100)} px`),
            ...BANDED.filter((b) => bandSlot(b, brakeHands()) === picked).map((b) => stat("Bands", `Low to ${pct(layout.bands[b].low)}, Mid to ${pct(layout.bands[b].mid)} up`)),
            `<div class="side-actions">${act("one", "undo", padSideOf(picked) ? "Put its pad back where it started" : "Put it back where it started", unchanged(putBack(layout, picked, brakeHands()), layout))}</div>`,
          ].join("")
        : "";
    fill(root);
  };

  const save = async () => {
    if (!canSave) return;
    const turn = ++saves;
    saveText = "Saving…";
    let said: string;
    try {
      const res = await fetch("/api/hud/layout", { method: "PUT", headers: { "Content-Type": "application/json", "X-Hud-Editor": me }, body: JSON.stringify(layout) });
      const body = (await res.json()) as { error?: string };
      said = res.ok ? "Saved" : `Not saved: ${body.error ?? res.status}`;
    } catch {
      said = "Not saved: the dev server did not answer";
    }
    // Only the newest save's answer is shown.
    if (turn === saves) (saveText = said), chrome();
  };

  /** Makes `next` the layout, keeping `was` for Undo, and saves it. */
  const change = (wanted: ScreenLayout, was = layout) => {
    // A Pad keeps no gaps, and a button made smaller keeps its bands a thumb tall.
    const next = bandsFitted(filled(wanted), brakeHands());
    if (unchanged(next, was)) return (layout = next), draw(), chrome();
    past.push(was);
    if (past.length > UNDOS) past.shift();
    future.length = 0;
    layout = next;
    draw();
    chrome();
    void save();
  };
  const step = (from: ScreenLayout[], to: ScreenLayout[]) => {
    const back = from.pop();
    if (!back) return;
    to.push(layout);
    layout = back;
    draw();
    chrome();
    void save();
  };
  const setTool = (t: Tool) => {
    if (!canSave) return;
    tool = t;
    if (t === "press") picked = undefined;
    frames();
    chrome();
  };
  const pick = (id: PartId | undefined) => {
    picked = id;
    if (id && tool !== "move") tool = "move";
    frames();
    chrome();
  };

  // Moving and sizing: a press on a Divider drags it; on a Pad's rim sizes the Pad; on a Section moves
  // its Pad; on any other button moves it, or sizes it by a grip.
  layer.addEventListener("pointerdown", (e) => {
    const target = e.target as Element;
    const start = { x: e.clientX, y: e.clientY, before: layout, moved: false };
    const seen = shown(layout, mirrored());
    const line = target.closest<HTMLElement>("[data-divider]")?.dataset.divider;
    const band = target.closest<HTMLElement>("[data-band-line]")?.dataset.bandLine;
    const padRim = target.closest<HTMLElement>("[data-pad]")?.dataset.pad as Side | undefined;
    const frame = target.closest<HTMLElement>("[data-part]");
    const grip = (target.closest<HTMLElement>("[data-grip]")?.dataset.grip ?? "move") as Grip;
    if (band) {
      const [button, which] = band.split(":") as [Banded, "low" | "mid"];
      drag = { ...start, kind: "band", button, line: which, h: seen[bandSlot(button, brakeHands())].h, up: layout.bands[button][which] };
    } else if (line) {
      const [side, i] = line.split(":") as [Side, string];
      const divider = padDividers(seen, side)[Number(i)];
      if (!divider) return;
      drag = { ...start, kind: "divider", divider };
    } else if (padRim) {
      drag = { ...start, kind: "pad", side: padRim, grip, from: padOf(seen, SIDES[padRim]) };
    } else if (frame) {
      const id = frame.dataset.part as PartId;
      if (id !== picked) pick(id);
      const side = padSideOf(id);
      drag = side ? { ...start, kind: "pad", side, grip: "move", from: padOf(seen, SIDES[side]) } : { ...start, kind: "part", id, grip, from: seen[id] };
    } else return pick(undefined);
    layer.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  layer.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < STILL) return;
    drag.moved = true;
    // Shares of the safe area, which the frames' layer fills.
    const r = layer.getBoundingClientRect();
    const [dx, dy] = [((e.clientX - drag.x) / r.width) * 100, ((e.clientY - drag.y) / r.height) * 100];
    const before = shown(drag.before, mirrored());
    // A band line moves as far up its button as the pointer does; Mirror never moves it.
    if (drag.kind === "band") {
      layout = bandMoved(drag.before, drag.button, drag.line, drag.up - (dy / drag.h) * 100, brakeHands());
      return draw();
    }
    if (drag.kind === "divider") {
      const d = drag.divider;
      layout = bandsFitted(shown(dividerMoved(before, d, d.at + (d.axis === "x" ? dx : dy)), mirrored()), brakeHands());
      return draw();
    }
    const mine = drag.kind === "pad" ? (SIDES[drag.side] as readonly PartId[]) : [drag.id];
    let next = dragged(drag.from, drag.grip, dx, dy);
    if (!e.altKey) next = stick(next, drag.grip, PART_IDS.filter((id) => !mine.includes(id)).map((id) => before[id]), REACH);
    if (drag.kind === "part") layout = withPlace(drag.id, next);
    else if (drag.grip === "move") layout = shown(padMoved(before, drag.side, next.x - drag.from.x, next.y - drag.from.y), mirrored());
    else {
      // A size that would leave a Section too small keeps the last one that fitted.
      const sized = padSized(before, drag.side, next);
      if (sized !== before) layout = shown(sized, mirrored());
    }
    layout = bandsFitted(layout, brakeHands());
    draw();
  });
  const letGo = () => {
    if (!drag) return;
    const { moved, before } = drag;
    drag = undefined;
    if (moved) change(layout, before);
  };
  layer.addEventListener("pointerup", letGo);
  layer.addEventListener("pointercancel", letGo);

  const acts: Record<string, () => void> = {
    undo: () => step(past, future),
    redo: () => step(future, past),
    all: () => change(DEFAULT_LAYOUT),
    // A Section is put back with its whole Pad and the bands in it, so the Pad stays whole.
    one: () => picked && change(putBack(layout, picked, brakeHands())),
  };
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    if (b.dataset.tool) setTool(b.dataset.tool as Tool);
    else if (b.dataset.act) acts[b.dataset.act]?.();
    else if (b.dataset.pick) pick(b.dataset.pick as PartId);
  });
  root.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.dataset.phone !== undefined) {
      phone = phoneList[Number(el.value)] ?? phoneList[0]!;
      fitStage();
      return chrome();
    }
    // Mirror and the Brake with the steering are the HUD's own Settings, set from here.
    const preview = el.dataset.preview as "mirror" | "brakeHands" | undefined;
    if (preview && hud) {
      hud.buttons[preview].checked = (el as HTMLInputElement).checked;
      return void hud.buttons[preview].dispatchEvent(new Event("change"));
    }
    const k = el.dataset.field as keyof Place | undefined;
    if (!k || !picked) return;
    const v = Number(el.value);
    if (!el.value.trim() || !Number.isFinite(v)) return chrome();
    const seen = shown(layout, mirrored());
    const next = fit({ ...seen[picked], [k]: v });
    const side = padSideOf(picked);
    if (k === "w" || k === "h") change(shown(sizedInPad(seen, picked, next), mirrored()));
    else if (side) change(shown(padMoved(seen, side, next.x - seen[picked].x, next.y - seen[picked].y), mirrored()));
    else change(withPlace(picked, next));
  });

  addEventListener("keydown", (e) => {
    // A ticked box keeps the keys; a field being typed in or a slider being nudged doesn't.
    if (!canSave || (e.target as Element).closest?.('input:not([type="checkbox"]), textarea, select')) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    const nudge: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (ctrl && key === "z") step(e.shiftKey ? future : past, e.shiftKey ? past : future);
    else if (ctrl && key === "y") step(future, past);
    else if (ctrl || e.altKey) return;
    else if (Object.hasOwn(TOOL_KEYS, key)) setTool(TOOL_KEYS[key]!);
    else if (key === "escape" && picked) pick(undefined);
    else if (Object.hasOwn(nudge, key) && picked && tool === "move") {
      const [dx, dy] = nudge[key]!, by = e.shiftKey ? 1 : 0.1;
      const seen = shown(layout, mirrored()), side = padSideOf(picked);
      change(side ? shown(padMoved(seen, side, dx * by, dy * by), mirrored()) : withPlace(picked, dragged(seen[picked], "move", dx * by, dy * by)));
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });

  // A layout saved from somewhere else (another tab, a pull, a hand edit): load it, so the next save here doesn't undo it.
  import.meta.hot?.on("hud:layout", (news: { by?: string }) => {
    if (news?.by !== me) location.reload();
  });

  fitStage();
  chrome();
  return {
    /** Where the page mounts the HUD. */
    stage,
    /** Where the page puts its fake gauges and what the buttons send. */
    tryIt: $('[data-side="try"]'),
    /** Hands the editor the HUD mounted in `stage`, to place and to frame. */
    use: (mounted: Hud) => {
      hud = mounted;
      for (const k of ["mirror", "brakeHands"] as const) {
        $<HTMLInputElement>(`[data-preview="${k}"]`).checked = hud.buttons[k].checked;
        // Set here or in the HUD's own Settings sheet, the frames and names follow.
        hud.buttons[k].addEventListener("change", () => {
          $<HTMLInputElement>(`[data-preview="${k}"]`).checked = hud!.buttons[k].checked;
          frames();
          chrome();
        });
      }
      draw();
      chrome();
    },
    useIcons: (make: Icon | undefined) => {
      if (!make) return;
      icon = make;
      root.classList.add("has-icons");
      fill(root);
    },
  };
};
