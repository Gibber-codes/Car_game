import type { Material, Mesh, Object3D } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * The Metro's look: the Geo Metro from the Mobile Mechanic videos (`Models/Geo Metro.blend` in that project's
 * OneDrive folder, built for them from real measurements, decision 0003 there), made phone-light by
 * `tools/metro/export_metro.py` into `public/models/geo-metro.glb`. Its body and one wheel come out already in the
 * car's frame (x forward, y up, z to its right): the body's origin on the ground halfway between the axles, the
 * wheel's at its hub, its outside to the car's left.
 *
 * Loaded once, on a page only; until it is in (and in the tests) the car is the hatchback built in code.
 */
export const METRO_MODEL = "/models/geo-metro.glb";

/** Where the Draco decoder is served from, as for the repair shop (`src/parts/map/shopView.ts`). */
const DRACO = "/draco/";

/** The real Metro's measurements, metres, as the model has them: what it is sized from to fit a car. `halfWidth` is to its painted sides. */
export const METRO = { wheelbase: 2.3658, halfTrack: 0.6825, wheelRadius: 0.2867, halfWidth: 0.788 };

/** The paint's name in the Blender file: those faces are painted the car's own colour. */
const PAINT = "Metro red";

export interface MetroParts {
  body: Object3D;
  wheel: Object3D;
}

let loading: Promise<MetroParts> | undefined;

/** The Metro's body and wheel, read once and shared: put a clone of each on a car. Undefined outside a page. */
export const loadMetro = (): Promise<MetroParts> | undefined => {
  if (typeof window === "undefined") return undefined;
  loading ??= new GLTFLoader()
    .setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO))
    .loadAsync(METRO_MODEL)
    .then((gltf: GLTF) => {
      // three.js's loader writes a space in a name as "_".
      const body = gltf.scene.getObjectByName("Metro_body");
      const wheel = gltf.scene.getObjectByName("Metro_wheel");
      if (!body || !wheel) throw new Error("geo-metro.glb has no Metro body or Metro wheel");
      return { body, wheel };
    });
  return loading;
};

/** A copy of `part` sharing its shapes, with the paint swapped for `paint` and the glass for `glass`. */
export const dressed = (part: Object3D, paint: Material, glass: Material): Object3D => {
  const copy = part.clone();
  copy.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = [mesh.material].flat().map((m) => (m.name === PAINT ? paint : m.name === "Glass" ? glass : m)) as Material[];
    if ((mesh.material as Material[]).length === 1) mesh.material = (mesh.material as Material[])[0]!;
  });
  return copy;
};
