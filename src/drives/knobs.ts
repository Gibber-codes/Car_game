import type { Tuning } from "../parts/car/sim";

/**
 * The numbers the Test drives page offers to change, by where they are in the Tuning, with a name, the
 * range of its slider and the limits it must keep to. A share is 0 to 1; any other number may go from
 * half to twice what is saved, never past its limits.
 */
export interface Knob {
  path: (string | number)[];
  name: string;
  about: string;
  /** The least and most it may be: anything past them is refused, on the page and by the Save. */
  limits: [number, number];
  share?: boolean;
}

/** The knobs for this Tuning: a Gear knob for each of its gears. */
export const knobGroups = (t: Tuning): { title: string; knobs: Knob[] }[] => [
  {
    title: "The car",
    knobs: [
      { path: ["car", "mass"], name: "Weight, kg", about: "Heavier pulls away slower.", limits: [300, 3000] },
      { path: ["car", "frontWeight"], name: "Weight on the front", about: "The share on the front wheels; less puts more on the driven rears.", share: true, limits: [0.2, 0.8] },
      { path: ["car", "cgHeight"], name: "Centre of mass height, m", about: "Higher, more weight moves to the rears as it pulls away.", limits: [0.1, 1.5] },
    ],
  },
  {
    title: "Tyres",
    knobs: [
      { path: ["car", "tyre", "grip"], name: "Grip", about: "The tyres' peak force as a share of their load.", limits: [0.2, 3] },
      { path: ["car", "tyre", "rearGrip"], name: "Rear grip", about: "The rears' grip as a share of the fronts'.", limits: [0.3, 2] },
      { path: ["car", "tyre", "peakSlipDeg"], name: "Peak slip, degrees", about: "How far the tyre slips before its grip peaks.", limits: [1, 30] },
    ],
  },
  {
    title: "Engine and gearbox",
    knobs: [
      { path: ["car", "clutchNm"], name: "Clutch, Nm", about: "The most torque the clutch passes.", limits: [50, 3000] },
      { path: ["car", "gearbox", "finalDrive"], name: "Final drive", about: "Higher, quicker in every gear and a lower top speed.", limits: [1, 8] },
      ...t.car.gearbox.ratios.map((_, i) => ({ path: ["car", "gearbox", "ratios", i], name: `Gear ${i + 1}`, about: `The ratio of gear ${i + 1}.`, limits: [0.3, 6] as [number, number] })),
    ],
  },
  {
    title: "The Driver",
    knobs: [
      { path: ["driver", "launchRpm"], name: "Launch revs", about: "On a light Throttle the Driver slips the clutch to hold about these revs.", limits: [800, 8000] },
      { path: ["driver", "shiftSeconds"], name: "Shift time, s", about: "How long a shift keeps the clutch out and the throttle cut.", limits: [0.02, 1] },
      { path: ["driver", "clutchInPerSecond"], name: "Clutch back in, per s", about: "How fast the clutch comes back in after a shift.", limits: [0.5, 60] },
      { path: ["driver", "blipRpm"], name: "Blip, rpm", about: "Mid-shift, how far the revs may fall short before the Driver blips.", limits: [50, 3000] },
      {
        path: ["driver", "helps", "wheelspinLimit"],
        name: "Wheelspin limit",
        about: "The throttle is cut as the rears spin this share faster than the road (0.08 is 8% faster). 1 turns the help off.",
        share: true,
        limits: [0.01, 1],
      },
    ],
  },
];

export const knobsOf = (t: Tuning) => knobGroups(t).flatMap((g) => g.knobs);

export const keyOf = (k: Knob) => k.path.join(".");

/** The number at `path` in the Tuning. */
export const read = (t: Tuning, path: Knob["path"]): number => path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)[k], t) as number;

/** The Tuning with the number at `path` set to `v`, the rest shared. */
export const withValue = (t: Tuning, path: Knob["path"], v: number): Tuning => {
  const set = (o: unknown, i: number): unknown => {
    const k = path[i]!;
    const copy = (Array.isArray(o) ? [...o] : { ...(o as object) }) as Record<string | number, unknown>;
    copy[k] = i === path.length - 1 ? v : set(copy[k], i + 1);
    return copy;
  };
  return set(t, 0) as Tuning;
};

/** Whether `v` is a number knob `k` may be. */
export const allowed = (k: Knob, v: number) => Number.isFinite(v) && v >= k.limits[0] && v <= k.limits[1];

/** A knob's slider: a share 0 to 1, else half to twice the saved number; inside its limits; a two-hundredth of the way a step. */
export const rangeOf = (k: Knob, saved: number) => {
  // A saved number past the limits (a hand edit) is taken at the nearest limit, so the least stays below the most.
  const s = Math.min(k.limits[1], Math.max(k.limits[0], saved));
  const [lo, hi] = k.share ? [0, 1] : [s / 2, s * 2];
  const [min, max] = [Math.max(k.limits[0], Math.min(lo, hi)), Math.min(k.limits[1], Math.max(lo, hi))];
  return { min, max, step: (max - min) / 200 };
};

/** One knob changed, as the Save sends it. */
export interface Change {
  path: Knob["path"];
  value: number;
}

/** The knobs changed in `now` from `base`, as the Save sends them. */
export const changesOf = (base: Tuning, now: Tuning): Change[] =>
  knobsOf(base)
    .filter((k) => read(now, k.path) !== read(base, k.path))
    .map((k) => ({ path: k.path, value: read(now, k.path) }));

/**
 * The Save on the server: `current` (the file as it is now) with only the changes asked, each one a knob's
 * and inside its limits, so a number changed in the file since the page was opened is kept. Else an error.
 */
export const applyChanges = (current: Tuning, data: unknown): Tuning => {
  const changes = (data as { changes?: unknown })?.changes;
  if (!Array.isArray(changes) || !changes.length) throw new Error("no changes to save");
  const knobs = knobsOf(current);
  return changes.reduce<Tuning>((t, c: Partial<Change>) => {
    const k = Array.isArray(c?.path) ? knobs.find((x) => keyOf(x) === c.path!.join(".")) : undefined;
    if (!k) throw new Error(`${Array.isArray(c?.path) ? c.path.join(".") : "a change"}: not a number the page may change`);
    if (typeof c.value !== "number" || !allowed(k, c.value)) throw new Error(`${k.name}: must be from ${k.limits[0]} to ${k.limits[1]}`);
    return withValue(t, k.path, c.value);
  }, current);
};
