import { BODY_STYLES, type BodyStyle, type CarLook } from "./look";
import type { Tuning } from "./sim";

/**
 * How the cars file is read: what it may say, and the cars it makes. It imports no JSON: the Test drives page's
 * Save (`src/drives/carSave.ts`) reads the file through it inside Vite's own config (`tuningSave.ts`), and Vite
 * restarts the dev server whenever a file its config imports changes (`test/config.test.ts`). The game's own
 * cars are in `cars.ts`.
 */

/** One car: its name, its look and the Tuning it drives with. */
export interface CarSpec {
  /** What the code and a saved choice know it by: "coupe", "hatch". */
  id: string;
  /** What the Player reads: "Coupé", "Hatchback". */
  name: string;
  look: CarLook;
  tuning: Tuning;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** What a car in the cars file may say. Anything else is a slip of the hand (`drivr`), and is refused. */
const CAR_KEYS = ["id", "name", "note", "look", "car", "driver"];
const LOOK_KEYS = ["body", "paint", "lean"];

/**
 * `over` laid on `base`, deep: a group of numbers (the gearbox, the tyre, the helps) keeps whatever `over`
 * does not say, a list (the gearbox's ratios) is taken whole, since a car may have fewer gears or more. A
 * key the Tuning does not have, or a value not of the Tuning's kind, is refused, naming `who` and where.
 */
const laid = (base: unknown, over: unknown, who: string, at: string): unknown => {
  if (Array.isArray(base)) {
    if (!Array.isArray(over) || !over.every((v) => typeof v === "number" && Number.isFinite(v))) throw new Error(`${who}: ${at} is not a list of numbers`);
    return [...over];
  }
  if (isObject(base)) {
    if (!isObject(over)) throw new Error(`${who}: ${at} is not a group of the Tuning's numbers`);
    const out = { ...base };
    for (const [key, value] of Object.entries(over)) {
      if (!Object.hasOwn(base, key)) throw new Error(`${who}: ${at}.${key} is not in the Tuning`);
      out[key] = laid(base[key], value, who, `${at}.${key}`);
    }
    return out;
  }
  if (typeof base === "number" ? typeof over !== "number" || !Number.isFinite(over) : typeof over !== typeof base)
    throw new Error(`${who}: ${at} is not a ${typeof base}`);
  return over;
};

const lookOf = (look: unknown, who: string): CarLook => {
  if (!isObject(look)) throw new Error(`${who} has no look`);
  const stray = Object.keys(look).find((k) => !LOOK_KEYS.includes(k));
  if (stray) throw new Error(`${who}: look.${stray} is not part of a look (${LOOK_KEYS.join(", ")})`);
  const { body, paint, lean } = look;
  if (!BODY_STYLES.includes(body as BodyStyle)) throw new Error(`${who}: look.body is "${String(body)}", not one of ${BODY_STYLES.join(", ")}`);
  if (typeof paint !== "string" || !paint) throw new Error(`${who}: look.paint is not a colour`);
  if (lean !== undefined && (typeof lean !== "number" || !Number.isFinite(lean) || lean < 0)) throw new Error(`${who}: look.lean is not a number, 0 or more`);
  return { body: body as BodyStyle, paint, ...(lean === undefined ? {} : { lean }) };
};

/**
 * The cars a cars file holds (`{ "cars": [ ... ] }`). The first is the Road car: `road` exactly, so it may
 * say no `car` or `driver` numbers (those are tuning.json's to hold). Each of the others is given `base`
 * with its own `car` and `driver` numbers laid over it. A file that could not be driven is refused here,
 * with an error naming the car and the key, rather than left to go wrong in the game: a car with no id, name
 * or look, two cars with one id, a body that is not one of BODY_STYLES, a key that is not in the Tuning's
 * car or driver (a mistyped knob), a value of the wrong kind, an engine the Tuning does not have, a diff the
 * sim does not know, a gearbox with no ratios.
 */
export const carsFrom = (road: Tuning, base: Tuning, data: unknown): CarSpec[] => {
  const cars = isObject(data) ? data.cars : undefined;
  if (!Array.isArray(cars) || !cars.length) throw new Error('The cars file has no cars: it is { "cars": [ ... ] }');
  const ids = new Set<string>();
  return cars.map((entry: unknown, i): CarSpec => {
    const nth = `Car ${i + 1} in the cars file`;
    if (!isObject(entry)) throw new Error(`${nth} is not a car`);
    const { id, name } = entry;
    if (typeof id !== "string" || !id) throw new Error(`${nth} has no id`);
    const who = `The car "${id}"`;
    if (ids.has(id)) throw new Error(`${who} is in the cars file twice: an id is one car's`);
    ids.add(id);
    if (typeof name !== "string" || !name) throw new Error(`${who} has no name`);
    const stray = Object.keys(entry).find((k) => !CAR_KEYS.includes(k));
    if (stray) throw new Error(`${who}: "${stray}" is not part of a car (${CAR_KEYS.join(", ")})`);
    const look = lookOf(entry.look, who);
    if (i === 0) {
      const own = ["car", "driver"].find((k) => entry[k] !== undefined);
      if (own) throw new Error(`${who} is the first car, the Road car: its ${own} numbers belong in tuning.json, not the cars file`);
      return { id, name, look, tuning: road };
    }
    const car = laid(base.car, entry.car ?? {}, who, "car") as Tuning["car"];
    const driver = laid(base.driver, entry.driver ?? {}, who, "driver") as Tuning["driver"];
    if (!Object.hasOwn(base.engines, car.engine)) throw new Error(`${who}: car.engine is "${car.engine}", which is not one of the Tuning's engines`);
    if (car.diff !== "locked" && car.diff !== "open") throw new Error(`${who}: car.diff is "${car.diff}", not "locked" or "open"`);
    if (!car.gearbox.ratios.length || car.gearbox.ratios.some((r) => r <= 0)) throw new Error(`${who}: car.gearbox.ratios must be one ratio above 0 for each gear, at least one`);
    return { id, name, look, tuning: { ...base, car, driver } };
  });
};

/**
 * The car a cars file says the game starts in (`"start"`, an id), or its first car if it says none. One that
 * names no car in the file is refused, as a mistyped knob is.
 */
export const startFrom = (cars: readonly CarSpec[], data: unknown): string => {
  const start = isObject(data) ? data.start : undefined;
  if (start === undefined) return cars[0]!.id;
  if (typeof start !== "string" || !cars.some((c) => c.id === start)) throw new Error(`The cars file starts in "${String(start)}", which is not one of its cars`);
  return start;
};
