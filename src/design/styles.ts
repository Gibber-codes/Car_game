import "./pages.css";

// The design pages are styled live from the hub's design system, which the dev server and the preview serve
// at /design-system/ from the hub's own folder (designSystem.ts). Not there, the links fail and the page is plain.
export const useDesignSystem = () => {
  for (const sheet of ["tokens", "base", "components"]) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/design-system/css/${sheet}.css`;
    document.head.append(link);
  }
};

export const figure = (value: string, key: string) =>
  `<div class="figure"><span class="figure-v">${value}</span><span class="figure-k">${key}</span></div>`;
