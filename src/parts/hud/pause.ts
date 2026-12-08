/** The pause button and the pause menu it opens, with the Settings sheet behind the menu's Settings. */
export interface PauseParts {
  button: HTMLElement;
  menu: HTMLElement;
  resume: HTMLElement;
  reset: HTMLElement;
  record: HTMLElement;
  settings: HTMLElement;
  sheet: HTMLElement;
  closeSettings: HTMLElement;
  /** How to play, and its sheet, opened from the menu like Settings. */
  help?: HTMLElement;
  helpSheet?: HTMLElement;
  closeHelp?: HTMLElement;
}

/**
 * The pause menu (DSM-38): the pause button, or Esc, opens it and the game freezes until Resume. Reset car
 * and Record do their thing and go back to the game; Settings opens the Settings sheet, whose Close
 * goes back to the menu. `changed` is told each time the game pauses or goes on.
 */
export const createPause = (p: PauseParts, on: { reset: () => void; record?: () => void; changed?: (paused: boolean) => void; keys?: boolean }) => {
  let paused = false;
  const set = (now: boolean) => {
    paused = now;
    p.menu.hidden = !now;
    if (!now) p.sheet.hidden = true;
    if (!now && p.helpSheet) p.helpSheet.hidden = true;
    on.changed?.(now);
  };
  // On the touch itself, not a click: a phone sends no click while another finger is down, as on Throttle.
  p.button.addEventListener("pointerdown", () => set(true));
  p.resume.addEventListener("pointerdown", () => set(false));
  p.reset.addEventListener("pointerdown", () => {
    on.reset();
    set(false);
  });
  p.record.addEventListener("pointerdown", () => {
    on.record?.();
    set(false);
  });
  // A click, so the lift of this touch never lands on a box in the sheet it opens.
  p.settings.addEventListener("click", () => {
    p.menu.hidden = true;
    p.sheet.hidden = false;
  });
  p.closeSettings.addEventListener("click", () => {
    p.sheet.hidden = true;
    p.menu.hidden = !paused;
  });
  p.help?.addEventListener("click", () => {
    p.menu.hidden = true;
    p.helpSheet!.hidden = false;
  });
  p.closeHelp?.addEventListener("click", () => {
    p.helpSheet!.hidden = true;
    p.menu.hidden = !paused;
  });
  if (on.keys !== false)
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.repeat) set(!paused);
    });
  return { paused: () => paused };
};
