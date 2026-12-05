import type { Tuning } from "../parts/car/sim";

/**
 * The numbers the Test drives page offers to change, by where they are in the Tuning, with a name and the
 * range of its slider. A share is 0 to 1; any other number may go from half to twice what is saved.
 */
export interface Knob {
  path: (string | number)[];
  name: string;
  about: string;
  share?: boolean;
}

export const KNOB_GROUPS: { title: string; knobs: Knob[] }[] = [
  {
    title: "The car",
    knobs: [
      { path: ["car", "mass"], name: "Weight, kg", about: "Heavier pulls away slower." },
      { path: ["car", "frontWeight"], name: "Weight on the front", about: "The share on the front wheels; less puts more on the driven rears.", share: true },
      { path: ["car", "cgHeight"], name: "Centre of mass height, m", about: "Higher, more weight moves to the rears as it pulls away." },
    ],
  },
  {
    title: "Tyres",
    knobs: [
      { path: ["car", "tyre", "grip"], name: "Grip", about: "The tyres' peak force as a share of their load." },
      { path: ["car", "tyre", "rearGrip"], name: "Rear grip", about: "The rears' grip as a share of the fronts'." },
      { path: ["car", "tyre", "peakSlipDeg"], name: "Peak slip, degrees", about: "How far the tyre slips before its grip peaks." },
    ],
  },
  {
    title: "Engine and gearbox",
    knobs: [
      { path: ["car", "clutchNm"], name: "Clutch, Nm", about: "The most torque the clutch passes." },
      { path: ["car", "gearbox", "finalDrive"], name: "Final drive", about: "Higher, quicker in every gear and a lower top speed." },
      ...[0, 1, 2, 3, 4, 5].map((i) => ({ path: ["car", "gearbox", "ratios", i], name: `Gear ${i + 1}`, about: `The ratio of gear ${i + 1}.` })),
    ],
  },
  {
    title: "The Driver",
    knobs: [
      { path: ["driver", "launchRpm"], name: "Launch revs", about: "On a light Throttle the Driver slips the clutch to hold about these revs." },
      { path: ["driver", "shiftSeconds"], name: "Shift time, s", about: "How long a shift keeps the clutch out and the throttle cut." },
      { path: ["driver", "clutchInPerSecond"], name: "Clutch back in, per s", about: "How fast the clutch comes back in after a shift." },
      { path: ["driver", "blipRpm"], name: "Blip, rpm", about: "Mid-shift, how far the revs may fall short before the Driver blips." },
      { path: ["driver", "helps", "wheelspinLimit"], name: "Wheelspin limit", about: "The throttle is cut as the rears spin this much faster than the road. 1 is off." },
    ],
  },
];

export const KNOBS = KNOB_GROUPS.flatMap((g) => g.knobs);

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

/** A knob's slider: a share 0 to 1, else half to twice the saved number; a hundredth of the way a step. */
export const rangeOf = (k: Knob, saved: number) => {
  const [min, max] = k.share ? [0, 1] : saved > 0 ? [saved / 2, saved * 2] : [saved * 2, saved / 2];
  return { min, max, step: (max - min) / 200 };
};
