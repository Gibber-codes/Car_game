import { carsFrom } from "../parts/car/carsFile";
import type { Tuning } from "../parts/car/sim";
import { applyChanges, knobsOf, read } from "./knobs";

type Group = Record<string, unknown>;
const isGroup = (v: unknown): v is Group => typeof v === "object" && v !== null && !Array.isArray(v);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * `entry` saying `value` at `path` as its own, or, where that is the drift car's anyway, no longer saying it
 * (and dropping a group left empty), so a car says only what makes it itself.
 */
const own = (entry: Group, drift: Tuning, path: string[], value: unknown) => {
  const at = path.reduce<unknown>((o, k) => (o as Group)[k], drift);
  const groups = [entry];
  for (const k of path.slice(0, -1)) {
    const g = groups.at(-1)!;
    if (!isGroup(g[k])) g[k] = {};
    groups.push(g[k] as Group);
  }
  const last = path.at(-1)!;
  if (!same(value, at)) return void (groups.at(-1)![last] = Array.isArray(value) ? [...value] : value);
  delete groups.at(-1)![last];
  for (let i = groups.length - 1; i > 0 && !Object.keys(groups[i]!).length; i--) delete groups[i - 1]![path[i - 1]!];
};

/**
 * On the dev server, the Test drives page's Save for a car the cars file holds (`src/cars.json`), not the Road
 * car (whose numbers are `src/tuning.json`'s, `tuningSave.ts`): `file`, the cars file as it is now, with the knobs
 * changed for the car `{ car }` names put among that car's own numbers over the drift car. Each must be a knob's
 * and inside its limits (`applyChanges`); a gear's ratio is said as the whole list, as the cars file lays it.
 * The file asked of is not changed. Else an error.
 */
export const carsWith = (file: unknown, road: Tuning, drift: Tuning, data: unknown): unknown => {
  const id = (data as { car?: unknown })?.car;
  const cars = carsFrom(road, drift, file);
  const i = cars.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`"${String(id)}" is not one of the cars`);
  if (i === 0) throw new Error(`the ${cars[0]!.name}'s numbers are saved in tuning.json`);
  const now = cars[i]!.tuning;
  const next = applyChanges(now, data);
  const out = JSON.parse(JSON.stringify(file)) as { cars: Group[] };
  for (const k of knobsOf(now)) {
    if (read(next, k.path) === read(now, k.path)) continue;
    const list = k.path.findIndex((p) => typeof p === "number");
    const path = (list < 0 ? k.path : k.path.slice(0, list)) as string[];
    own(out.cars[i]!, drift, path, path.reduce<unknown>((o, p) => (o as Group)[p], next));
  }
  // It still loads, and the car is the one asked for.
  const saved = carsFrom(road, drift, out)[i]!.tuning;
  if (!same(saved, next)) throw new Error("the saved car would not be the one asked for");
  return out;
};
