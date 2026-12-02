import "./pages.css";

// The design pages are styled live from the hub's design system, which the dev server and the preview serve
// at /design-system/ from the hub's own folder (designSystem.ts). Not there, the links fail and the page is plain.
// `shell` adds the app shell's sheet (the header and the side pane), for a page that fills the window.
export const useDesignSystem = ({ shell = false } = {}) => {
  for (const sheet of ["tokens", "base", ...(shell ? ["shell"] : []), "components"]) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/design-system/css/${sheet}.css`;
    document.head.append(link);
  }
};

/** Makes one of the design system's icons by name. */
export type Icon = (name: string) => Element;

/** The design system's icons, once its script has loaded; undefined where the design system isn't served. */
export const loadIcons = () =>
  new Promise<Icon | undefined>((resolve) => {
    const script = document.createElement("script");
    script.src = "/design-system/js/icons.js";
    script.onload = () => resolve((window as { Icons?: { icon: Icon } }).Icons?.icon);
    script.onerror = () => resolve(undefined);
    document.head.append(script);
  });

export const figure = (value: string, key: string) =>
  `<div class="figure"><span class="figure-v">${value}</span><span class="figure-k">${key}</span></div>`;
