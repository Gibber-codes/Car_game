import "./editor.css";
import type { mountHud } from "./hud";
import { DEFAULT_LAYOUT, dragged, fit, overlaps, PART_IDS, PARTS, shown, stick, type Grip, type PartId, type Place, type ScreenLayout } from "./screenLayout";

// The HUD page's editor, shaped after the Map page's: the HUD fills the view on a phone-shaped screen,
// the tools float at the top of it and the phone's choices at its foot, the header keeps the save state
// and undo, and the side pane lists the buttons and says where the picked one sits. A button is dragged
// to move it and pulled by an edge or a corner to size it. Each finished change is saved to
// screenLayout.json through the dev server (hudLayout.ts), which the game then loads.

type Hud = ReturnType<typeof mountHud>;
type Tool = "move" | "press";
type Icon = (name: string) => Element;

/** Phones on their side to place the buttons on, in CSS px. The first is the one the layout was measured on. */
const PHONES = [
  { name: "iPhone 14", w: 844, h: 390 },
  { name: "Small phone", w: 667, h: 375 },
  { name: "Pixel 7", w: 915, h: 412 },
];
const TOOLS: Record<Tool, { name: string; key: string; icon: string; about: string }> = {
  move: { name: "Move and size", key: "1", icon: "open_with", about: "Pick a button on the screen or in the list. Drag it to move it; pull an edge or a corner to size it. Its edges stick to the others' and the screen's; hold Alt to place it freely. The arrow keys nudge it." },
  press: { name: "Press", key: "2", icon: "touch_app", about: "The buttons work as in the game: press them and see what they send under Try it." },
};
const TOOL_KEYS: Record<string, Tool> = { "1": "move", "2": "press" };
const GRIPS: Grip[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
/** How close an edge comes to another before it sticks, a share of the screen. */
const REACH = 0.8;
const UNDOS = 100;
/** How far a press moves, px, before it is a drag rather than a pick. */
const STILL = 3;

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

const chromeOf = (canSave: boolean) => `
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
      <div class="hud-stage-box"><div class="hud-stage" data-testid="hud-stage"><div class="hud-car" aria-hidden="true"></div><div class="hud-frames" data-testid="hud-frames"></div></div></div>
      <div class="hud-pane-bottom"><div class="toolbar hud-choices" role="toolbar" aria-label="The phone">
        <select class="hud-field" data-phone aria-label="Phone">${PHONES.map((p, i) => `<option value="${i}">${p.name} · ${p.w} × ${p.h}</option>`).join("")}</select>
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
        ${canSave ? label("Keys") + stat("Tools", "<kbd>1</kbd> <kbd>2</kbd>") + stat("Nudge", "<kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Shift</kbd> for more") + stat("Place freely", "hold <kbd>Alt</kbd>") + stat("Undo", "<kbd>Ctrl</kbd> <kbd>Z</kbd>") : ""}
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
  let phone = PHONES[0]!;
  let hud: Hud | undefined;
  let drag: { id: PartId; grip: Grip; x: number; y: number; from: Place; before: ScreenLayout; moved: boolean } | undefined;
  const past: ScreenLayout[] = [], future: ScreenLayout[] = [];
  let saveText = canSave ? "Saved" : "View only";
  let saves = 0;
  let icon: Icon | undefined;
  /** This editor's name on its saves, so it can tell its own from another tab's. */
  const me = Math.random().toString(36).slice(2, 10);

  root.classList.add("hud-editor");
  root.innerHTML = chromeOf(canSave);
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
    const r = pane.getBoundingClientRect();
    const k = Math.max(0.2, Math.min((r.width - 48) / phone.w, (r.height - 150) / phone.h, 1.75));
    Object.assign(box.style, { width: `${phone.w * k}px`, height: `${phone.h * k}px` });
    Object.assign(stage.style, { width: `${phone.w}px`, height: `${phone.h}px`, transform: `scale(${k})` });
  };
  new ResizeObserver(fitStage).observe(pane);

  /** The frames over the buttons, while moving and sizing: the picked one with its grips. */
  const frames = () => {
    const seen = shown(layout, mirrored());
    const clash = new Set(overlaps(layout).flat());
    layer.innerHTML = PART_IDS.map((id) => {
      const p = seen[id], on = id === picked;
      const grips = on ? GRIPS.map((g) => `<span class="hud-grip" data-grip="${g}"></span>`).join("") : "";
      return `<div class="hud-frame${on ? " is-picked" : ""}${clash.has(id) ? " is-clash" : ""}" data-part="${id}" style="left:${p.x}%;top:${p.y}%;width:${p.w}%;height:${p.h}%"><span class="hud-frame-name">${nameOf(id)}</span>${grips}</div>`;
    }).join("");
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
    $('[data-side="list"]').innerHTML = label("On the screen") + PART_IDS.map(row).join("") + (canSave ? `<div class="side-actions">${act("all", "restart_alt", "Put every button back where it started", PART_IDS.every((id) => same(layout[id], DEFAULT_LAYOUT[id])))}</div>` : "");

    const p = picked && seen[picked];
    $('[data-side="picked"]').innerHTML =
      picked && p && canSave
        ? [
            label(`Picked: ${nameOf(picked)}`),
            field("x", "From the left", p.x),
            field("y", "From the top", p.y),
            field("w", "Width", p.w),
            field("h", "Height", p.h),
            stat("On this phone", `${Math.round((p.w * phone.w) / 100)} × ${Math.round((p.h * phone.h) / 100)} px`),
            `<div class="side-actions">${act("one", "undo", "Put it back where it started", same(layout[picked], DEFAULT_LAYOUT[picked]))}</div>`,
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
  const change = (next: ScreenLayout, was = layout) => {
    if (PART_IDS.every((id) => same(next[id], was[id]))) return (layout = next), draw(), chrome();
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

  // Moving and sizing: a press on a frame picks it and drags it, one on a grip sizes it.
  layer.addEventListener("pointerdown", (e) => {
    const target = e.target as Element;
    const frame = target.closest<HTMLElement>("[data-part]");
    if (!frame) return pick(undefined);
    const id = frame.dataset.part as PartId;
    const grip = (target.closest<HTMLElement>("[data-grip]")?.dataset.grip ?? "move") as Grip;
    if (id !== picked) pick(id);
    drag = { id, grip, x: e.clientX, y: e.clientY, from: shown(layout, mirrored())[id], before: layout, moved: false };
    layer.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  layer.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < STILL) return;
    drag.moved = true;
    const r = stage.getBoundingClientRect();
    let next = dragged(drag.from, drag.grip, ((e.clientX - drag.x) / r.width) * 100, ((e.clientY - drag.y) / r.height) * 100);
    if (!e.altKey) {
      const seen = shown(layout, mirrored());
      next = stick(next, drag.grip, PART_IDS.filter((id) => id !== drag!.id).map((id) => seen[id]), REACH);
    }
    layout = withPlace(drag.id, next);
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
    one: () => picked && change({ ...layout, [picked]: DEFAULT_LAYOUT[picked] }),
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
      phone = PHONES[Number(el.value)] ?? PHONES[0]!;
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
    change(withPlace(picked, fit({ ...shown(layout, mirrored())[picked], [k]: v })));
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
      change(withPlace(picked, dragged(shown(layout, mirrored())[picked], "move", dx * by, dy * by)));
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
