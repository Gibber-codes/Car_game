/**
 * Getting the game onto the phone's home screen, to play full screen and with no signal. Chrome
 * offers its own install prompt, kept for the Install button; an iPhone has none, so it is told the
 * way (Share, then Add to Home Screen). Installed, there is nothing to show. On a phone's first visit
 * where it can be installed, a sheet asks once (`shouldAsk`); after that the Install row in Settings stays.
 */
export type InstallWay = "prompt" | "ios" | "none";

export const installWay = (ua: string, touchPoints: number, installed: boolean, canPrompt: boolean): InstallWay => {
  if (installed) return "none";
  if (canPrompt) return "prompt";
  // iPadOS says it is a Mac; its touch screen gives it away.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1) ? "ios" : "none";
};

/** Whether to ask on its own, once: only where the game can be installed, never again once answered, and only on a touch screen. */
export const shouldAsk = (way: InstallWay, asked: boolean, touchPoints: number) => way !== "none" && !asked && touchPoints > 0;

const ASKED = "drift-sim.installAsked";
const wasAsked = () => {
  try {
    return localStorage.getItem(ASKED) === "yes";
  } catch {
    return false;
  }
};
const markAsked = () => {
  try {
    localStorage.setItem(ASKED, "yes");
  } catch {}
};

/** The sheet that asks, on a first visit, to put the game on the home screen. */
export interface AskParts {
  sheet: HTMLElement;
  install: HTMLElement;
  ios: HTMLElement;
  later: HTMLElement;
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

export const setUpInstall = (parts: { row: HTMLElement; button: HTMLElement; ios: HTMLElement }, ask?: AskParts) => {
  if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  const installed = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  let prompt: InstallPrompt | undefined;
  const show = () => {
    const way = installWay(navigator.userAgent, navigator.maxTouchPoints, installed, prompt !== undefined);
    parts.row.hidden = way === "none";
    parts.button.hidden = way !== "prompt";
    parts.ios.hidden = way !== "ios";
    // Asked once, on its own, the first time the game can be installed here.
    if (ask && ask.sheet.hidden && shouldAsk(way, wasAsked(), navigator.maxTouchPoints)) {
      ask.install.hidden = way !== "prompt";
      ask.ios.hidden = way !== "ios";
      ask.sheet.hidden = false;
      markAsked();
    }
  };
  const install = () => {
    prompt?.prompt().catch(() => {});
    prompt = undefined;
    if (ask) ask.sheet.hidden = true;
    show();
  };
  ask?.install.addEventListener("click", install);
  ask?.later.addEventListener("click", () => (ask.sheet.hidden = true));
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    prompt = e as InstallPrompt;
    show();
  });
  addEventListener("appinstalled", () => {
    prompt = undefined;
    parts.row.hidden = true;
  });
  parts.button.addEventListener("click", install);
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
