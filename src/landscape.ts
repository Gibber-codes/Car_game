/**
 * On a phone, the first touch takes the game full screen and locks it to landscape. Browsers
 * allow the lock only in full screen, and full screen only from a touch's release, so it waits
 * for one. iOS Safari can do neither; there the Player turns the phone themselves.
 */
export const lockLandscapeOnFirstTouch = () => {
  const go = async (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    removeEventListener("pointerup", go, true);
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      await screen.orientation.lock("landscape");
    } catch {
      // Not allowed here (a desktop, iOS, or an app's web view that turns the phone itself).
    }
  };
  addEventListener("pointerup", go, true);
};
