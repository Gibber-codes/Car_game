import { showCar } from "../parts/car/page";
import { showHudLayout } from "../parts/hud/layoutPage";
import { showMap } from "../parts/map/page";
import { useDesignSystem } from "./styles";

// The Style guide: every part's section on one page. Each part also has a page of its own (map.html, car.html, hud.html).
useDesignSystem();
showHudLayout(document.querySelector<HTMLElement>('[data-part="hud"]')!);
showMap(document.querySelector<HTMLElement>('[data-part="map"]')!);
showCar(document.querySelector<HTMLElement>('[data-part="car"]')!);
