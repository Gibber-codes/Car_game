import { AmbientLight, CircleGeometry, Color, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { CarLook } from "./look";
import { makeCar, WHEEL_NAMES, type CarShape } from "./model";

/**
 * One of the game's own cars on a turntable, to look at: steer its fronts, roll all four, and turn the camera
 * round it; `change` puts another car on it. No renderer here, so it is tested without a page; the design
 * page draws it. With no look said it is the first car's.
 */
export const makeCarView = (first: CarShape, look?: CarLook) => {
  const scene = new Scene();
  scene.background = null;
  scene.add(new AmbientLight("#ffffff", 1.1));
  const sun = new DirectionalLight("#ffffff", 2.2);
  sun.position.set(4, 8, 3);
  scene.add(sun);

  const floor = new Mesh(new CircleGeometry(3.6, 48), new MeshStandardMaterial({ color: new Color("#5b5d63"), roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  let shape = first;
  let model = makeCar(shape, look);
  scene.add(model.car);

  const camera = new PerspectiveCamera(35, 4 / 3, 0.1, 100);
  const target = new Vector3(0, 0.6, 0);
  let azimuth = Math.PI * 0.8; // from the front left, three-quarters on
  let elevation = 0.35;
  const distance = 8;
  const place = () => {
    camera.position.set(
      target.x + distance * Math.cos(elevation) * Math.cos(azimuth),
      target.y + distance * Math.sin(elevation),
      target.z + distance * Math.cos(elevation) * Math.sin(azimuth),
    );
    camera.lookAt(target);
  };
  place();

  return {
    scene,
    camera,
    /** The car on the turntable now, and its wheels. */
    get car() {
      return model.car;
    },
    get wheels() {
      return model.wheels;
    },
    /** Puts another car on the turntable in place of this one, built round its own measurements with its own look; the camera stays where it is. */
    change(next: CarShape, nextLook?: CarLook) {
      scene.remove(model.car);
      shape = next;
      model = makeCar(shape, nextLook);
      scene.add(model.car);
    },
    /** Turns the fronts: -1 full right, +1 full left, as the Player's wheel, to this car's own full lock. */
    steer(amount: number) {
      const { wheels } = model;
      wheels.frontLeft.pivot.rotation.y = wheels.frontRight.pivot.rotation.y = (Math.max(-1, Math.min(1, amount)) * shape.steerLockDeg * Math.PI) / 180;
    },
    /** Rolls all four wheels for `dt` seconds as if at `speed` m/s, forward for +. */
    roll(speed: number, dt: number) {
      for (const name of WHEEL_NAMES) {
        const spinner = model.wheels[name].spinner;
        spinner.rotation.z = (spinner.rotation.z - (speed / shape.wheelRadius) * dt) % (2 * Math.PI);
      }
    },
    /** Turns the camera round the car by `around` radians and tilts it by `up`, between level and straight down. */
    orbit(around: number, up: number) {
      azimuth += around;
      elevation = Math.max(0.05, Math.min(Math.PI / 2 - 0.05, elevation + up));
      place();
    },
    resize(aspect: number) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
  };
};
