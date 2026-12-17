/**
 * How a car looks, apart from how it drives: which body is built round its measurements and what colour
 * it is painted. Pure data, no three.js, so the cars' list (`cars.ts`) and the tests read it without a page;
 * `model.ts` builds the body from it.
 */
export const BODY_STYLES = ["coupe", "hatch", "muscle", "pickup", "metro"] as const;
export type BodyStyle = (typeof BODY_STYLES)[number];

export interface CarLook {
  /** Which body: the first car's coupé, a hatchback, a muscle car, a pickup, or the Geo Metro from the Mobile Mechanic videos (`metro.ts`). */
  body: BodyStyle;
  /** The paint, a CSS colour such as "#d9452b". */
  paint: string;
  /** How far the body leans on its springs beside the first car: 1 the same, more for a soft, tall one. 1 if left out. */
  lean?: number;
}

/** The first car's look, and the one a car is given when none is said. */
export const FIRST_LOOK: CarLook = { body: "coupe", paint: "#d9452b" };
