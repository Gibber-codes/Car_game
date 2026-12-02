/**
 * Getting the game onto the phone's home screen, to play full screen and with no signal. Chrome
 * offers its own install prompt, kept for the Install button; an iPhone has none, so it is told the
 * way (Share, then Add to Home Screen). Installed, there is nothing to show.
 */
export type InstallWay = "prompt" | "ios" | "none";

export const installWay = (ua: string, touchPoints: number, installed: boolean, canPrompt: boolean): InstallWay => {
  if (installed) return "none";
  if (canPrompt) return "prompt";
  // iPadOS says it is a Mac; its touch screen gives it away.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1) ? "ios" : "none";
};

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

export const setUpInstall = (parts: { row: HTMLElement; button: HTMLElement; ios: HTMLElement }) => {
  if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  const installed = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  let prompt: InstallPrompt | undefined;
  const show = () => {
    const way = installWay(navigator.userAgent, navigator.maxTouchPoints, installed, prompt !== undefined);
    parts.row.hidden = way === "none";
    parts.button.hidden = way !== "prompt";
    parts.ios.hidden = way !== "ios";
  };
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    prompt = e as InstallPrompt;
    show();
  });
  addEventListener("appinstalled", () => {
    prompt = undefined;
    parts.row.hidden = true;
  });
  parts.button.addEventListener("click", () => {
    prompt?.prompt().catch(() => {});
    prompt = undefined;
    show();
  });
  show();
};

/** Keeps the screen on while the game is in front, where the phone allows it. */
export const stayAwake = () => {
  const wake = (navigator as { wakeLock?: { request(type: "screen"): Promise<unknown> } }).wakeLock;
  if (!wake) return;
  const ask = () => {
    if (document.visibilityState === "visible") wake.request("screen").catch(() => {});
  };
  // A phone grants it only after a tap; it is let go when the game is hidden, so asked again on return.
  addEventListener("pointerup", ask, { once: true, capture: true });
  document.addEventListener("visibilitychange", ask);
};
