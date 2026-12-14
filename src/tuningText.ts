/**
 * The Tuning as `src/tuning.json` holds it, for the Test drives page's Save (`tuningSave.ts`): written the
 * way the file is, a list of numbers on one line and a list of lists one to a line, and checked against the
 * file before it is written, so a save can change numbers but never the file's shape.
 */

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

const isObject = (v: unknown): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Not a group or a list of them: a number, a word, or a list of numbers. */
const flat = (v: Json) => !isObject(v) && !(Array.isArray(v) && v.some((x) => Array.isArray(x) || isObject(x)));

/**
 * A file's text: a list of numbers on one line, a list of lists one to a line. With `width`, a group of flat
 * values is written on one line too while that line, with its comma, fits in `width`.
 */
const jsonText = (value: unknown, width = 0): string => {
  const write = (v: Json, pad: string, lead: number): string => {
    if (Array.isArray(v)) {
      if (v.every((x) => !Array.isArray(x) && !isObject(x))) return `[${v.map((x) => JSON.stringify(x)).join(", ")}]`;
      const inner = pad + "  ";
      return `[\n${v.map((x) => inner + write(x, inner, inner.length)).join(",\n")}\n${pad}]`;
    }
    if (isObject(v)) {
      const inner = pad + "  ";
      const keys = Object.keys(v);
      if (!keys.length) return "{}";
      if (width && Object.values(v).every(flat)) {
        const line = `{ ${keys.map((k) => `${JSON.stringify(k)}: ${write(v[k]!, "", 0)}`).join(", ")} }`;
        if (lead + line.length + 1 <= width) return line;
      }
      return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${write(v[k]!, inner, inner.length + JSON.stringify(k).length + 2)}`).join(",\n")}\n${pad}}`;
    }
    return JSON.stringify(v);
  };
  return write(value as Json, "", 0) + "\n";
};

/** The Tuning as its file's text. */
export const tuningText = (value: unknown): string => jsonText(value);

/** The cars file's text (`src/cars.json`), for a Garage car's numbers saved from the Test drives page (`carSave.ts`). */
export const carsText = (value: unknown): string => jsonText(value, 120);

/**
 * `next` if it is the Tuning `now` with only numbers changed: the same keys in every object, the same
 * length of every list, every number a finite number and every other value as it was. Else an error naming
 * where it differs.
 */
export const sameShape = <T>(now: T, next: unknown, at = "the Tuning"): T => {
  const check = (a: unknown, b: unknown, where: string) => {
    if (typeof a === "number") {
      if (typeof b !== "number" || !Number.isFinite(b)) throw new Error(`${where}: not a number`);
      return;
    }
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || b.length !== a.length) throw new Error(`${where}: not a list of ${a.length}`);
      a.forEach((x, i) => check(x, b[i], `${where}[${i}]`));
      return;
    }
    if (isObject(a)) {
      if (!isObject(b)) throw new Error(`${where}: missing`);
      const [ka, kb] = [Object.keys(a), Object.keys(b)];
      const extra = kb.find((k) => !Object.hasOwn(a, k));
      if (extra) throw new Error(`${where}.${extra}: not in the Tuning`);
      for (const k of ka) {
        if (!Object.hasOwn(b, k)) throw new Error(`${where}.${k}: missing`);
        check(a[k], b[k], `${where}.${k}`);
      }
      return;
    }
    if (a !== b) throw new Error(`${where}: only numbers may change`);
  };
  check(now, next, at);
  return next as T;
};
