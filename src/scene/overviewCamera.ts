import * as THREE from 'three';

const northUp = new THREE.Vector3(0, 1, 0.29).normalize();
const westUp = new THREE.Vector3(0.29, 1, 0).normalize();
const worldUp = new THREE.Vector3(0, 1, 0);

export function fitCampusOverview(
  bounds: THREE.Box3,
  width: number,
  height: number,
  fov: number,
  position: THREE.Vector3,
  target: THREE.Vector3,
) {
  // Turn the campus's longer east/west side upright on portrait screens.
  const direction = width < height ? westUp : northUp;
  const right = new THREE.Vector3().crossVectors(worldUp, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const horizontalPadding = Math.min(width * 0.11, width < 640 ? 14 : 36);
  const shortLandscape = width >= height && height < 520;
  const verticalPadding = shortLandscape ? Math.min(height * 0.19, 68) : Math.min(height * 0.24, 126);
  const halfVertical = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
  const horizontalLimit = halfVertical * (width - 2 * horizontalPadding) / height;
  const verticalLimit = halfVertical * (1 - 2 * verticalPadding / height);

  bounds.getCenter(target);
  const relative = new THREE.Vector3();
  let distance = 14;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        relative.set(x, y, z).sub(target);
        const fit = relative.dot(direction) + Math.max(
          Math.abs(relative.dot(right)) / horizontalLimit,
          Math.abs(relative.dot(up)) / verticalLimit,
        );
        distance = Math.max(distance, fit);
      }
    }
  }

  position.copy(target).addScaledVector(direction, distance);
  return distance;
}
