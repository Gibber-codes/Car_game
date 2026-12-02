/**
 * Keeps the page from zooming on a phone. iOS Safari ignores `user-scalable=no` and `touch-action`
 * for a pinch, so two thumbs on the Steer buttons and Pedals read as one, and a quick second tap
 * zooms too; only cancelling the touch itself stops it.
 */
const DOUBLE_TAP_MS = 350;

/** A tap here must keep its click (the Sound box in Settings), so its double tap is left alone. */
const keepsClick = (t: EventTarget | null) =>
  typeof Element !== "undefined" && t instanceof Element && t.closest("input, label, select, textarea, a") !== null;

export const stopZoom = (target: EventTarget = document, now: () => number = () => performance.now()) => {
  const cancel = (e: Event) => e.preventDefault();
  // A long press would open the page's menu over the Pedals.
  target.addEventListener("contextmenu", cancel);
  // Safari's own pinch events.
  for (const g of ["gesturestart", "gesturechange", "gestureend"]) target.addEventListener(g, cancel, { passive: false });
  target.addEventListener(
    "touchmove",
    (e) => {
      if ((e as TouchEvent).touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );
  let lastEnd = -Infinity;
  target.addEventListener(
    "touchend",
    (e) => {
      const t = now();
      if (t - lastEnd < DOUBLE_TAP_MS && !keepsClick(e.target)) e.preventDefault();
      lastEnd = t;
    },
    { passive: false },
  );
};
