import { keptText } from "./kept";

/** The Chase cam's views, in the order Z goes through them. What each looks like is the scene's (src/view/scene.ts). */
export const CHASE_VIEWS = ["behind", "bumper", "high"] as const;
export type ChaseView = (typeof CHASE_VIEWS)[number];

/** Each view's name in Settings. */
export const VIEW_NAMES: Record<ChaseView, string> = { behind: "Behind", bumper: "Bumper", high: "High" };

/** The view after this one, round to the first. */
export const nextView = (view: ChaseView): ChaseView => CHASE_VIEWS[(CHASE_VIEWS.indexOf(view) + 1) % CHASE_VIEWS.length]!;

/** The view a kept choice names; the first, behind, when none is kept, or it names no view. */
export const viewOf = (kept: string | null): ChaseView => CHASE_VIEWS.find((v) => v === kept) ?? CHASE_VIEWS[0];

/**
 * The Chase cam view, picked with its buttons in Settings (`row`, one per view, `data-view`) or cycled with
 * Z, and kept on the phone. `changed` is told the view at once, as kept, and again on each change. `driving`:
 * on foot the camera is the Player's eyes, so Z does nothing there; Settings still picks.
 */
export const createChaseView = (row: HTMLElement, on: { changed: (view: ChaseView) => void; driving: () => boolean }) => {
  const kept = keptText("drift-sim.chaseView");
  const buttons = [...row.querySelectorAll<HTMLElement>("[data-view]")];
  let view = viewOf(kept.read());
  const show = () => {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.view === view));
    on.changed(view);
  };
  const pick = (next: ChaseView) => {
    view = next;
    kept.write(view);
    show();
  };
  for (const b of buttons) b.addEventListener("click", () => pick(viewOf(b.dataset.view ?? null)));
  addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "z" && !e.repeat && !e.ctrlKey && !e.metaKey && on.driving()) pick(nextView(view));
  });
  show();
};
