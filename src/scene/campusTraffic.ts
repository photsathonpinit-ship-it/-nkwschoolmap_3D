import * as THREE from 'three';

type Resources = { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };
type RoadPoint = { x: number; z: number };

const laneOffset = 1.24;
const cornerRadius = 3.1;
const roadY = 0.025;
const cruiseSpeed = 8.1;
const crossingSpeed = 2.65;

function sampleRoadLoop(junctions: readonly RoadPoint[], crossings: readonly RoadPoint[]) {
  const corners = junctions.map(({ x, z }) => new THREE.Vector3(x, roadY, z));
  const forward = corners.map((corner, i) => corners[(i + 1) % corners.length].clone().sub(corner).normalize());
  // The map uses negative Z for north. This offset keeps traffic in the left lane.
  const left = forward.map(({ x, z }) => new THREE.Vector3(z, 0, -x));
  const turns = corners.map((corner, i) => {
    const prev = (i + corners.length - 1) % corners.length;
    const bisector = left[prev].clone().add(left[i]);
    const laneCorner = corner.clone().addScaledVector(bisector, laneOffset / (1 + left[prev].dot(left[i])));
    return new THREE.QuadraticBezierCurve3(
      laneCorner.clone().addScaledVector(forward[prev], -cornerRadius),
      laneCorner,
      laneCorner.clone().addScaledVector(forward[i], cornerRadius),
    );
  });

  const loop = new THREE.CurvePath<THREE.Vector3>();
  turns.forEach((turn, i) => {
    loop.add(turn);
    loop.add(new THREE.LineCurve3(turn.v2, turns[(i + 1) % turns.length].v0));
  });

  const speedAt = (point: THREE.Vector3) => {
    const distanceToNearest = (markers: readonly RoadPoint[]) => Math.min(
      ...markers.map(({ x, z }) => Math.hypot(point.x - x, point.z - z)),
    );
    const crossing = THREE.MathUtils.smoothstep(distanceToNearest(crossings), 2.8, 10.5);
    const corner = THREE.MathUtils.smoothstep(distanceToNearest(junctions), 3.0, 8.0);
    return Math.min(
      THREE.MathUtils.lerp(crossingSpeed, cruiseSpeed, crossing),
      THREE.MathUtils.lerp(4.25, cruiseSpeed, corner),
    );
  };

  // Convert distances along the lane into timestamps so all cars have the same speed profile
  // and retain a fixed time gap, even while the car in front is slowing down.
  const sampleCount = Math.ceil(loop.getLength() / 0.42);
  const samples = [];
  let distance = 0;
  let time = 0;
  for (let index = 0; index <= sampleCount; index++) {
    const position = loop.getPoint(index / sampleCount);
    const speed = speedAt(position);
    const previous = samples[index - 1];
    if (previous) {
      const step = position.distanceTo(previous.position);
      distance += step;
      time += step / ((speed + previous.speed) * 0.5);
    }
    samples.push({ position, time, distance, speed });
  }
  return samples;
}

function createCarModels(resources: Resources) {
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const wheelGeometry = new THREE.CylinderGeometry(0.31, 0.31, 0.23, 14).rotateZ(Math.PI / 2);
  const hubGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.012, 7).rotateZ(Math.PI / 2);
  const shadowGeometry = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  resources.geometries.push(boxGeometry, wheelGeometry, hubGeometry, shadowGeometry);

  const tires = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c4cc, roughness: 0.43, metalness: 0.48 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x273c52, roughness: 0.34, metalness: 0.25 });
  const headlights = new THREE.MeshStandardMaterial({ color: 0xffedba, emissive: 0xffdfa1, emissiveIntensity: 0.08 });
  const shadow = new THREE.MeshBasicMaterial({ color: 0x152038, transparent: true, opacity: 0.25, depthWrite: false });
  resources.materials.push(tires, metal, glass, headlights, shadow);

  function car(color: number, name: string) {
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.43, metalness: 0.12 });
    const taillights = new THREE.MeshStandardMaterial({ color: 0xf61d30, emissive: 0xff182b, emissiveIntensity: 0.16 });
    resources.materials.push(paint, taillights);
    const root = new THREE.Group();
    root.name = name;

    function box(width: number, height: number, length: number, x: number, y: number, z: number, mat: THREE.Material) {
      const part = new THREE.Mesh(boxGeometry, mat);
      part.scale.set(width, height, length);
      part.position.set(x, y, z);
      root.add(part);
    }

    const contact = new THREE.Mesh(shadowGeometry, shadow);
    contact.position.y = 0.009;
    contact.scale.set(0.91, 1, 1.8);
    root.add(contact);
    box(1.52, 0.46, 3.20, 0, 0.55, 0, paint);
    box(1.24, 0.46, 1.56, 0, 0.99, -0.18, glass);
    box(1.29, 0.11, 1.59, 0, 1.25, -0.18, paint);
    box(1.46, 0.12, 0.20, 0, 0.39, 1.54, tires);
    box(1.46, 0.12, 0.20, 0, 0.39, -1.54, tires);
    box(0.55, 0.14, 0.025, 0, 0.57, 1.61, tires);
    box(0.38, 0.13, 0.025, 0, 0.50, -1.61, metal);

    const axles = [];
    for (const side of [-1, 1]) {
      box(0.34, 0.14, 0.045, side * 0.51, 0.64, 1.61, headlights);
      box(0.28, 0.14, 0.045, side * 0.54, 0.64, -1.61, taillights);
      for (const axle of [-1, 1]) {
        const wheel = new THREE.Group();
        wheel.position.set(side * 0.67, 0.31, axle * 0.99);
        const hub = new THREE.Mesh(hubGeometry, metal);
        hub.position.x = side * 0.12;
        wheel.add(new THREE.Mesh(wheelGeometry, tires), hub);
        root.add(wheel);
        axles.push(wheel);
      }
    }
    return { root, axles, taillights };
  }

  return { car, headlights };
}

export function createCampusTraffic(scene: THREE.Scene, junctions: readonly RoadPoint[], crossings: readonly RoadPoint[], resources: Resources) {
  const samples = sampleRoadLoop(junctions, crossings);
  const duration = samples[samples.length - 1].time;
  const models = createCarModels(resources);
  const cars = [0xf05946, 0x328bce, 0xf6c34d].map((color, i) => models.car(color, `Perimeter car ${i + 1}`));
  const traffic = new THREE.Group();
  traffic.name = 'School perimeter traffic';
  traffic.add(...cars.map(({ root }) => root));
  scene.add(traffic);
  let night = 0;

  function update(elapsed: number) {
    cars.forEach(({ root, axles, taillights }, i) => {
      const time = (elapsed + duration * i / cars.length) % duration;
      let low = 0;
      let high = samples.length - 1;
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (samples[mid].time <= time) low = mid;
        else high = mid;
      }
      const from = samples[low];
      const to = samples[high];
      const fraction = (time - from.time) / (to.time - from.time);
      const headingFrom = samples[low === 0 ? samples.length - 2 : low - 1].position;
      const headingTo = samples[high === samples.length - 1 ? 1 : high + 1].position;
      root.position.lerpVectors(from.position, to.position, fraction);
      root.rotation.y = Math.atan2(headingTo.x - headingFrom.x, headingTo.z - headingFrom.z);
      const distance = THREE.MathUtils.lerp(from.distance, to.distance, fraction);
      const speed = THREE.MathUtils.lerp(from.speed, to.speed, fraction);
      const brakeGlow = (1 - THREE.MathUtils.smoothstep(speed, crossingSpeed, 4.8)) * 1.15;
      taillights.emissiveIntensity = 0.15 + night * 0.5 + brakeGlow;
      axles.forEach((wheel) => { wheel.rotation.x = -(distance / 0.31); });
    });
  }

  function setNightLighting(factor: number) {
    night = factor;
    models.headlights.emissiveIntensity = 0.08 + factor * 1.8;
  }

  return { update, setNightLighting };
}
