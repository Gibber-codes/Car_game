import { describe, expect, it } from "vitest";
import { stopZoom } from "../src/noZoom";

const touch = (type: string, touches = 1) => Object.assign(new Event(type, { cancelable: true }), { touches: { length: touches } });

describe("the page never zooms on a phone", () => {
  it("cancels Safari's pinch gestures", () => {
    const page = new EventTarget();
    stopZoom(page);
    for (const g of ["gesturestart", "gesturechange", "gestureend"]) {
      const e = new Event(g, { cancelable: true });
      page.dispatchEvent(e);
      expect(e.defaultPrevented, g).toBe(true);
    }
  });

  it("cancels a move with two fingers down, never one", () => {
    const page = new EventTarget();
    stopZoom(page);
    const two = touch("touchmove", 2);
    const one = touch("touchmove", 1);
    page.dispatchEvent(two);
    page.dispatchEvent(one);
    expect(two.defaultPrevented).toBe(true);
    expect(one.defaultPrevented).toBe(false);
  });

  it("cancels a quick second tap, not a slow one", () => {
    let t = 0;
    const page = new EventTarget();
    stopZoom(page, () => t);
    const first = touch("touchend");
    page.dispatchEvent(first);
    t = 200;
    const quick = touch("touchend");
    page.dispatchEvent(quick);
    t = 1000;
    const slow = touch("touchend");
    page.dispatchEvent(slow);
    expect([first.defaultPrevented, quick.defaultPrevented, slow.defaultPrevented]).toEqual([false, true, false]);
  });
});

describe("a long press", () => {
  it("opens no menu", () => {
    const page = new EventTarget();
    stopZoom(page);
    const e = new Event("contextmenu", { cancelable: true });
    page.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});
