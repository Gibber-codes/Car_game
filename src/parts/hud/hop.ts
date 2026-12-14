/**
 * The hop button: one button that gets the Player out of the car, and on foot into the car they stand
 * beside. What it would do is the world's to say (`hopOf` in `src/world.ts`, whose answer fits `HopAsk`);
 * here is only what the button says for it, and the tap and the key that press it.
 */

/** What pressing the button would do now: get `out` of the car, get `in` to `car`, or nothing (`can` null) and `why`. */
export interface HopAsk {
  can: "out" | "in" | null;
  car?: { name: string };
  why?: string;
}

/** What the button shows: its words, the car's name under them (getting in only), whether it is there at all, and whether it is dimmed, as a button that will not do anything yet. */
export interface HopLabel {
  text: string;
  car: string;
  hidden: boolean;
  dimmed: boolean;
}

/**
 * The button's label for what it would do. In a car: "Get out", or dimmed with the reason it cannot yet
 * (going too fast; walled in on every side). On foot: "Get in" and the name of the car in reach, and no
 * button at all with no car near, so it never asks to be pressed for nothing.
 */
export const hopLabel = (ask: HopAsk): HopLabel => {
  if (ask.can === "out") return { text: "Get out", car: "", hidden: false, dimmed: false };
  if (ask.can === "in") return { text: "Get in", car: ask.car?.name ?? "", hidden: false, dimmed: false };
  if (ask.why === "too fast") return { text: "Stop to get out", car: "", hidden: false, dimmed: true };
  if (ask.why === "no room") return { text: "No room to get out", car: "", hidden: false, dimmed: true };
  return { text: "Get in", car: "", hidden: true, dimmed: false };
};

/**
 * The hop button on the page. `press` is called on a tap of its own (the touch itself, as the pause button:
 * a phone sends no click while another finger is down on the Pads) and on the F key, once a press, never on
 * the key's repeat. It is not one of the thumbs' Sections: a thumb slid onto it from a Pad presses nothing.
 * `show` sets its label each frame; it touches the page only when the label changes.
 */
export const createHop = (button: HTMLElement, press: () => void, on: { keys?: boolean } = {}) => {
  const words = button.querySelector<HTMLElement>("span")!, car = button.querySelector<HTMLElement>("small")!;
  button.addEventListener("pointerdown", () => press());
  if (on.keys !== false)
    addEventListener("keydown", (e) => {
      // Not Ctrl+F or ⌘F, which is the browser's Find.
      if (e.key.toLowerCase() === "f" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) press();
    });
  let shown = "";
  return {
    show: (ask: HopAsk) => {
      const label = hopLabel(ask);
      const key = JSON.stringify(label);
      if (key === shown) return;
      shown = key;
      words.textContent = label.text;
      car.textContent = label.car;
      button.hidden = label.hidden;
      button.classList.toggle("dim", label.dimmed);
      button.setAttribute("aria-disabled", String(label.dimmed));
    },
  };
};
