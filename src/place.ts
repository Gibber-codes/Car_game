/** Where the car drives: the Drift pad's tarmac, the grass beyond it, and its Cones. Metres, ISO frame (+y left). */
export interface Place {
  /** The tarmac is the rectangle |x| ≤ halfLength, |y| ≤ halfWidth; grass goes on beyond it. */
  tarmac: { halfLength: number; halfWidth: number };
  /** How much of the tarmac's grip the grass gives, 0 to 1 (a guess, to tune). */
  grassGrip: number;
  cones: { x: number; y: number }[];
}

export const driftPad: Place = {
  tarmac: { halfLength: 60, halfWidth: 40 },
  grassGrip: 0.55,
  cones: [
    { x: -25, y: 0 },
    { x: 25, y: 0 },
  ],
};
