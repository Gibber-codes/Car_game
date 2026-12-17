import { Box3, Group, Mesh, Ray, Raycaster, Vector3, type BufferGeometry, type Material, type MeshPhysicalMaterial, type Object3D } from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Garage } from "./place";

// The repair shop's look (DSM-55): its model, loaded once the page is up, placed and turned as the map's
// Garage is. Its meshes are packed with Draco, whose decoder the game serves from public/draco/.
//
// The old Garage was drawn on its inside faces only, so a camera outside saw in. A model's walls are solid
// from both sides, so instead `cutAway` hides, each frame, whatever of the shop stands between the car and
// the Chase cam: a wall, the roof, a tyre rack by the back wall. From across the Stadium only the outside of
// the building is drawn, merged into a mesh for each material (`farView`): the model is hundreds of meshes, and
// a phone pays for each one it draws (the phone tests' burnout ran at half speed with them all, 2026-12-16).

/** Where the Draco decoder is served from (copied from three's own, `three/examples/jsm/libs/draco/gltf/`). */
const DRACO = "/draco/";

/** How much of what is behind it a pane of the shop's glass lets through, 0 to 1: as plain see-through glass, not the video's. */
const GLASS_OPACITY = 0.35;

/**
 * The building itself, by the names its parts have in the shop's Blender file: hidden only where the line passes
 * through it. Its walls and roof are bigger than the room, so near the line would be always. Everything else is
 * a prop (a rack, a cart, a lift).
 */
const BUILDING = /^(Wall_|Facade|Coping|Roof|Purlins|Ledgers|Truss|Columns|Window_|Office_(Wall|Roof|Upper)|Store_Wall|Compressor_|Mezzanine|Canopy|Sectional_Door|Air_Main|Light_LED_Wires|Electrical_Board|Decals|Floor)/;
/** What is seen of the shop from across the Stadium: its outside, its signs, and the lifts' columns through the doors. */
const OUTSIDE = /^(Wall_|Facade|Coping|Roof$|Window_|Canopy|Sign|Bay_Number|Lift_2Post_\d_Column|Sectional_Door_\w+_Section)/;
/** Whether a mesh's part is named so: the loader splits a part with several materials into a group of meshes, so its name may be on a parent. */
const named = (mesh: Object3D, names: RegExp) => {
  for (let at: Object3D | null = mesh; at; at = at.parent) if (names.test(at.name)) return true;
  return false;
};

/**
 * How near the camera must come to the shop's middle before the whole of it is drawn, metres; from further off,
 * its far view. Near enough to see in through the doors from the apron, never from the 8.
 */
export const INSIDE_SEEN = 30;
/**
 * How near the line from the car to the camera a prop may come before it is hidden, metres. A rack or a shelf is
 * full of gaps a line passes through, yet stands in the way of the view all the same.
 */
const NEAR_LINE = 0.8;

/**
 * The video's glass bends the light through it (`transmission`), for which three.js draws the whole scene a second
 * time each frame it is on screen: the windows alone cost the phone tests' burnout its speed (2026-12-16). Here it
 * is plain see-through glass instead.
 */
export const seeThrough = (material: Material) => {
  const glass = material as MeshPhysicalMaterial;
  if (!glass.transmission) return;
  glass.transmission = 0;
  glass.transparent = true;
  glass.opacity = GLASS_OPACITY;
  glass.depthWrite = false;
};

/**
 * These meshes as one group (named "garage far") with a mesh for each material they use, each mesh's place and
 * turn baked into its copy of the geometry: as they stand under `root`, whose own frame is the group's.
 */
export const farView = (meshes: readonly Mesh[], root: Object3D): Group => {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const by = new Map<string, { material: Material; geometries: BufferGeometry[] }>();
  for (const mesh of meshes) {
    const material = mesh.material as Material;
    const geometry = mesh.geometry.clone().applyMatrix4(back.clone().multiply(mesh.matrixWorld));
    // Geometries merge only with others of the same attributes, all indexed or none.
    const shape = Object.entries(geometry.attributes).map(([name, a]) => `${name}${a.itemSize}`).sort().join() + (geometry.index ? "i" : "");
    const key = `${material.uuid} ${shape}`;
    if (!by.has(key)) by.set(key, { material, geometries: [] });
    by.get(key)!.geometries.push(geometry);
  }
  const far = new Group();
  far.name = "garage far";
  for (const { material, geometries } of by.values()) {
    const merged = mergeGeometries(geometries);
    if (merged) far.add(new Mesh(merged, material));
  }
  return far;
};

/**
 * The shop, drawn (a group named "garage"), standing where the map's Garage says and facing the way it does.
 * Empty until its model has loaded, and outside a page (the tests) it stays empty. Its child "garage model"
 * holds the model, turned so the shop's front (its -y in Blender, +z once exported) is the Garage's front, and
 * beside the model its far view.
 */
export const makeShop = (garage: Garage): Group => {
  const group = new Group();
  group.name = "garage";
  group.position.set(garage.x, 0, -garage.y);
  group.rotation.y = garage.yaw;
  const model = new Group();
  model.name = "garage model";
  model.rotation.y = Math.PI / 2;
  group.add(model);
  group.userData.occluders = [] as Mesh[];
  if (garage.model && typeof window !== "undefined") {
    const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO));
    loader.load(
      garage.model,
      (gltf) => {
        const outside: Mesh[] = [];
        gltf.scene.traverse((o) => {
          if (!(o as Mesh).isMesh) return;
          const mesh = o as Mesh;
          group.userData.occluders.push(mesh);
          for (const material of [mesh.material].flat()) seeThrough(material);
          if (named(mesh, OUTSIDE)) outside.push(mesh);
        });
        const far = farView(outside, gltf.scene);
        model.add(gltf.scene, far);
        group.userData.far = far;
      },
      undefined,
      // The walls are solid whether or not the look is read: say so rather than leave a blank with no reason.
      (error) => console.warn("The repair shop's look was not read:", error),
    );
  }
  return group;
};

const ray = new Raycaster();
const line = new Ray();
const way = new Vector3();
const near = new Box3();
const middle = new Vector3();

/** One part of the shop: its mesh, its box on the map, whether it is of the building, and whether it lies flat on the floor. */
interface Part {
  mesh: Mesh;
  box: Box3;
  building: boolean;
  flat: boolean;
}

/** The shop's parts, worked out once it stands in the scene: the shop does not move. */
const partsOf = (garage: Object3D, occluders: Mesh[]): Part[] => {
  if (garage.userData.parts?.length !== occluders.length) {
    garage.updateWorldMatrix(true, true);
    garage.userData.parts = occluders.map((mesh): Part => {
      const box = new Box3().setFromObject(mesh);
      // Flat things on the floor (its slab, the bay numbers) are never in the way.
      return { mesh, box, building: named(mesh, BUILDING), flat: box.max.y - box.min.y < 0.3 && box.max.y < 0.5 };
    });
  }
  return garage.userData.parts;
};

/**
 * What of the shop drawn as `garage` is drawn this frame, the camera at `to` looking at `from`. From further than
 * INSIDE_SEEN, its far view alone. Nearer, every part but those that stand between the two: the building where
 * the line passes through it, a prop where the line comes within NEAR_LINE of its box. With `from` and `to` the
 * same (on foot, the camera is the Player's eyes) nothing is in the way.
 */
export const cutAway = (garage: Object3D | undefined, from: Vector3, to: Vector3) => {
  const occluders: Mesh[] | undefined = garage?.userData.occluders;
  if (!garage || !occluders?.length) return;
  const parts = partsOf(garage, occluders);
  const close = to.distanceTo(garage.getWorldPosition(middle)) < INSIDE_SEEN;
  const far: Object3D | undefined = garage.userData.far;
  if (far) far.visible = !close;
  for (const part of parts) part.mesh.visible = close;
  way.subVectors(to, from);
  const length = way.length();
  if (!close || length < 1e-6) return;
  way.divideScalar(length);
  line.set(from, way);
  const big: Mesh[] = [];
  for (const { mesh, box, building, flat } of parts) {
    if (flat) continue;
    if (building) {
      big.push(mesh);
      continue;
    }
    near.copy(box).expandByScalar(NEAR_LINE);
    const at = line.intersectBox(near, way.clone());
    // Not what stands beside the car itself (the lift it is on), only what is out along the line towards the camera.
    if (at && !near.containsPoint(from) && at.distanceTo(from) <= length) mesh.visible = false;
  }
  ray.set(from, way);
  ray.far = length;
  for (const hit of ray.intersectObjects(big, false)) hit.object.visible = false;
};
