import list from "../../cars.json";
import drift from "../../cars/drift-car.json";
import saved from "../../tuning.json";
import { carsFrom, startFrom, type CarSpec } from "./carsFile";
import type { Tuning } from "./sim";

export { carsFrom, startFrom, type CarSpec } from "./carsFile";

/**
 * The cars: each one's name, its look and the Tuning it drives with. Pure data, no three.js: the game makes
 * one sim for each car from its `tuning`, and `model.ts` builds its body from its `look`.
 *
 * The first car in `src/cars.json`, the Road car, is `src/tuning.json`'s car exactly, so it says no numbers of
 * its own. Every other car is written as only what makes it itself (and the Test drives page saves the car the
 * game starts in that way, `src/drives/carSave.ts`): its own `car` and `driver` numbers, laid over the saved drift car
 * (`src/cars/drift-car.json`, a whole Tuning, the car as it was on 2026-12-09), which the Coupé is exactly.
 * They lie over that and not over tuning.json so that tuning the Road car never shifts the knobs the others
 * leave unsaid (Gabriel, 2026-12-09: the Road car is to drive like a normal car, the drift car kept).
 */
/** The game's cars: the Road car (`src/tuning.json`'s), then `src/cars.json`'s others over the saved drift car. */
export const theCars: CarSpec[] = carsFrom(saved as Tuning, drift as Tuning, list);

/** The car the game starts in, unless the address names another (`/?car=road`): the Muscle car. */
export const startCar: string = startFrom(theCars, list);
