import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  SCHOOL_LOCATIONS,
  type BuildingModelType,
  type SchoolLocation,
} from '../data/schoolLocations';
import {
  createAuditoriumHall,
  createBuffaloStatuesGroup,
  createCeremonialPavilion,
  createCoveredSwimmingPool,
  createCurvedDomeHall,
  createCustomLocationPin,
  createDomeCanteen,
  createFieldFloodlight,
  createFlagpole,
  createInstancedTrees,
  createNeighborhoodHouse,
  createOldWoodenMusicBuilding,
  createPetanqueCourt,
  createSchoolBuilding,
  createSchoolPin,
  createSoccerGoal,
  createStreetLamp,
  createThaiArchGate,
  createThaiWoodenStiltHouse,
  createWaterPlantBuilding,
  createWoodenCanteen,
  createWoodenPlayground,
  tagLocation,
  type TreePlacement,
} from './builders';
import { createCampusSports } from './campusSports';
import { createCampusTraffic } from './campusTraffic';
import { createSceneMaterials } from './materials';
import { fitCampusOverview } from './overviewCamera';

export interface FloatingLabelProjection {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export interface SchoolSceneController {
  focusLocation: (locationId: string) => void;
  resetOverview: () => void;
  setTimeOfDay: (normalizedTime: number) => void;
  updateLocations: (locations: SchoolLocation[]) => void;
  getCameraView: () => {
    cameraPos: [number, number, number];
    lookAt: [number, number, number];
  };
  setGroundPickCallback: (cb: ((pos: [number, number, number]) => void) | null) => void;
  setPanInput: (dx: number, dz: number) => void;
  panStep: (dx: number, dz: number) => void;
  setLabelsUpdater: (cb: (projections: FloatingLabelProjection[], isOverview: boolean) => void) => void;
  setOnSelectLocation: (cb: (locationId: string | null) => void) => void;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface RoadJunctionExclusion {
  x: number;
  z: number;
  r: number;
}

interface RoadStripOptions {
  withDashedLine?: boolean;
  withEdgeLines?: boolean;
  withCurbs?: boolean;
  dashMat?: THREE.Material;
  edgeLineMat?: THREE.Material;
  curbMat?: THREE.Material;
  edgeLineWidth?: number;
  dashWidth?: number;
  dashLength?: number;
  dashStep?: number;
  exclusions?: RoadJunctionExclusion[];
}

function createRoadStrip(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  y: number,
  mat: THREE.Material,
  opts: RoadStripOptions,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.Group {
  const group = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const midX = (x1 + x2) / 2;
  const midZ = (z1 + z2) / 2;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const exclusions = opts.exclusions ?? [];

  const isExcluded = (lx: number, lz: number): boolean => {
    if (exclusions.length === 0) return false;
    const wx = midX + lx * cosA + lz * sinA;
    const wz = midZ - lx * sinA + lz * cosA;
    for (let i = 0; i < exclusions.length; i++) {
      const ex = exclusions[i];
      const ddx = wx - ex.x;
      const ddz = wz - ex.z;
      if (ddx * ddx + ddz * ddz < ex.r * ex.r) return true;
    }
    return false;
  };

  const buildKeptSpans = (lx: number): Array<[number, number]> => {
    if (exclusions.length === 0) return [[-length / 2, length / 2]];
    const segs = Math.max(8, Math.ceil(length / 0.4));
    const step = length / segs;
    const spans: Array<[number, number]> = [];
    let spanStart: number | null = null;
    for (let i = 0; i < segs; i++) {
      const zA = -length / 2 + i * step;
      const zB = zA + step;
      const zMid = (zA + zB) * 0.5;
      if (!isExcluded(lx, zMid)) {
        if (spanStart === null) spanStart = zA;
      } else if (spanStart !== null) {
        spans.push([spanStart, zA]);
        spanStart = null;
      }
    }
    if (spanStart !== null) spans.push([spanStart, length / 2]);
    return spans;
  };

  const roadGeo = new THREE.PlaneGeometry(width, length);
  disposables.geometries.push(roadGeo);
  const roadMesh = new THREE.Mesh(roadGeo, mat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  if (opts.withCurbs && opts.curbMat) {
    const curbW = 0.24;
    for (const side of [-1, 1]) {
      const lx = side * (width / 2 + curbW / 2 - 0.02);
      const spans = buildKeptSpans(lx);
      for (const [zA, zB] of spans) {
        const spanLen = zB - zA;
        if (spanLen < 0.25) continue;
        const curbGeo = new THREE.BoxGeometry(curbW, 0.09, spanLen);
        disposables.geometries.push(curbGeo);
        const curb = new THREE.Mesh(curbGeo, opts.curbMat);
        curb.position.set(lx, 0.04, (zA + zB) * 0.5);
        curb.receiveShadow = true;
        group.add(curb);
      }
    }
  }

  if (opts.withEdgeLines && opts.edgeLineMat) {
    const edgeW = opts.edgeLineWidth ?? 0.18;
    for (const side of [-1, 1]) {
      const lx = side * (width / 2 - 0.28);
      const spans = buildKeptSpans(lx);
      for (const [zA, zB] of spans) {
        const spanLen = zB - zA;
        if (spanLen < 0.25) continue;
        const edgeGeo = new THREE.PlaneGeometry(edgeW, spanLen);
        disposables.geometries.push(edgeGeo);
        const edge = new THREE.Mesh(edgeGeo, opts.edgeLineMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(lx, 0.008, (zA + zB) * 0.5);
        group.add(edge);
      }
    }
  }

  if (opts.withDashedLine && opts.dashMat) {
    const dashStep = opts.dashStep ?? 4.2;
    const dashLen = opts.dashLength ?? 2.3;
    const dashW = opts.dashWidth ?? 0.24;
    const dashCount = Math.max(2, Math.floor(length / dashStep));
    const dashGeo = new THREE.PlaneGeometry(dashW, dashLen);
    disposables.geometries.push(dashGeo);
    for (let i = 0; i < dashCount; i++) {
      const t = (i + 0.5) / dashCount - 0.5;
      const lz = t * length;
      if (isExcluded(0, lz)) continue;
      const dash = new THREE.Mesh(dashGeo, opts.dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.01, lz);
      group.add(dash);
    }
  }

  group.position.set(midX, y, midZ);
  group.rotation.y = angle;
  return group;
}

function createCrosswalk(
  x: number,
  y: number,
  z: number,
  rotY: number,
  roadWidth: number,
  mat: THREE.Material,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.Group {
  const group = new THREE.Group();
  const stripeGeo = new THREE.PlaneGeometry(roadWidth * 0.78, 0.42);
  disposables.geometries.push(stripeGeo);
  for (let i = -2; i <= 2; i++) {
    const stripe = new THREE.Mesh(stripeGeo, mat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.014, i * 0.78);
    group.add(stripe);
  }
  group.position.set(x, y, z);
  group.rotation.y = rotY;
  return group;
}

export function initSchoolScene(container: HTMLElement): SchoolSceneController {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x6ac6fa);
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2(0x6ac6fa, 0.0019);

  // Studio Environment Reflection (calibrated so matte colors don't wash out)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.36;
  pmremGenerator.dispose();

  const getResponsiveFov = (aspect: number) =>
    aspect < 1.15 ? THREE.MathUtils.clamp(44 + (1.15 - aspect) * 14, 44, 54) : 44;

  const initialAspect = width / height;
  const camera = new THREE.PerspectiveCamera(getResponsiveFov(initialAspect), initialAspect, 0.5, 550);
  camera.position.set(0, 120, 35);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.minDistance = 14;
  controls.maxDistance = 210;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.update();

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const palette = createSceneMaterials(maxAnisotropy);
  const disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } = {
    geometries: [],
    materials: [],
    textures: [],
  };

  // --- LIGHTING RIG (Balanced Key Sun + Ground-Contrast Hemisphere + Night PointLights) ---
  const hemiLight = new THREE.HemisphereLight(0xbbe4ff, 0x458044, 0.46);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e6, 1.45);
  sunLight.position.set(55, 75, 45);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 220;
  const sd = 72;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.018;
  sunLight.shadow.radius = 2;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xcfe4ff, 0.24);
  rimLight.position.set(-55, 35, -50);
  scene.add(rimLight);

  // Nighttime localized warm PointLights (radiant illumination across gates, plaza, dome, buildings, field & roads)
  const nightPoolLights: THREE.PointLight[] = [];
  const poolPositions: [number, number, number, number, number][] = [
    [-11, 6.0, 0, 36, 0xffca74],       // Dome hall interior glow
    [-3.2, 6.2, -14.5, 34, 0xffca74],  // Flag plaza & wooden playground
    [-36, 7.0, -6, 40, 0xffc66e],      // West classroom buildings
    [-40, 7.0, 20, 38, 0xffc66e],      // Auditorium & old/new canteens
    [-14, 6.0, 14, 34, 0xffcf82],      // Sports courts & petanque
    [-10, 6.5, 31, 38, 0xffc66e],      // South buildings ป.1/ป.2 & pool
    [22, 6.0, 36, 28, 0xffe0a6],       // Water plant & south gatehouse
    [47.2, 5.2, -21.0, 28, 0xffcf6e],  // Upper-East 3-Spire Thai Gate
    [40.5, 5.2, 30.8, 28, 0xffcf6e],   // Lower-East 3-Spire Thai Gate
    [6.5, 6.0, 4.0, 34, 0xffd27d],     // School Pin, Buffalo Plaza & Ceremonial Pavilion
    [-4, 6.8, -26, 38, 0xffc66e],      // North kindergarten & music building
    [20, 11.5, -4, 48, 0xfff0cc],      // Soccer field stadium wash north
    [33, 11.5, 8, 48, 0xfff0cc],       // Soccer field stadium wash south
    [54, 7.0, -6, 36, 0xffc66e],       // Eastern road & community houses north
    [50, 7.0, 20, 36, 0xffc66e],       // Eastern road & community houses south
  ];
  for (const [px, py, pz, dist, col] of poolPositions) {
    const pt = new THREE.PointLight(col, 0, dist, 1.25);
    pt.position.set(px, py, pz);
    scene.add(pt);
    nightPoolLights.push(pt);
  }

  // Visible Sun, Moon (with soft lunar halo) & Two-Tier Twinkling Starfield
  const sunSphereGeo = new THREE.SphereGeometry(3.8, 16, 16);
  const sunSphereMat = new THREE.MeshBasicMaterial({ color: 0xffdf6b });
  disposables.geometries.push(sunSphereGeo);
  disposables.materials.push(sunSphereMat);
  const sunDisc = new THREE.Mesh(sunSphereGeo, sunSphereMat);
  scene.add(sunDisc);

  const moonGeo = new THREE.SphereGeometry(2.9, 16, 16);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const moonHaloMat = new THREE.SpriteMaterial({
    map: palette.lightPoolTex,
    color: 0xbcd8ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.geometries.push(moonGeo);
  disposables.materials.push(moonMat, moonHaloMat);
  const moonDisc = new THREE.Mesh(moonGeo, moonMat);
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(24, 24, 1);
  scene.add(moonDisc, moonHalo);

  const createStarLayer = (count: number, size: number, color: number) => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 175 + Math.random() * 28;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 10;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.geometries.push(geo);
    disposables.materials.push(mat);
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);
    return mat;
  };
  const starMat = createStarLayer(360, 1.55, 0xffffff);
  const warmStarMat = createStarLayer(140, 2.35, 0xfef08a);

  // Cute Low-Poly Clouds floating gently in daytime
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const puffGeo = new THREE.DodecahedronGeometry(2.6, 0);
  disposables.materials.push(cloudMat);
  disposables.geometries.push(puffGeo);

  const cloudPositions: [number, number, number, number][] = [
    [-55, 38, -58, 1.3],
    [15, 42, -68, 1.5],
    [72, 36, -32, 1.2],
    [-75, 35, 18, 1.4],
    [58, 40, 56, 1.25],
  ];
  cloudPositions.forEach(([cx, cy, cz, cs]) => {
    const c = new THREE.Group();
    const p1 = new THREE.Mesh(puffGeo, cloudMat);
    const p2 = new THREE.Mesh(puffGeo, cloudMat);
    p2.position.set(2.4, -0.4, 0.3);
    p2.scale.setScalar(0.75);
    const p3 = new THREE.Mesh(puffGeo, cloudMat);
    p3.position.set(-2.2, -0.35, -0.2);
    p3.scale.setScalar(0.8);
    c.add(p1, p2, p3);
    c.position.set(cx, cy, cz);
    c.scale.setScalar(cs);
    cloudGroup.add(c);
  });
  scene.add(cloudGroup);

  // --- GROUND & TERRAIN ---
  const baseGroundGeo = new THREE.PlaneGeometry(460, 460);
  const baseGroundMat = new THREE.MeshStandardMaterial({
    color: 0x52b855,
    roughness: 0.94,
    metalness: 0.0,
  });
  disposables.geometries.push(baseGroundGeo);
  disposables.materials.push(baseGroundMat);
  const baseGround = new THREE.Mesh(baseGroundGeo, baseGroundMat);
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // Inner School Campus Warm Sandstone Yard Base (distinct from gray-slate paths & green grass)
  const yardGeo = new THREE.PlaneGeometry(102, 74);
  disposables.geometries.push(yardGeo);
  const yardMesh = new THREE.Mesh(yardGeo, palette.yardGroundMat);
  yardMesh.rotation.x = -Math.PI / 2;
  yardMesh.position.set(-5, 0.012, 2);
  yardMesh.receiveShadow = true;
  scene.add(yardMesh);

  // Distant Low-Poly Hills around horizon (no empty void!)
  const hillGeo = new THREE.ConeGeometry(28, 12, 7);
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x63c268,
    roughness: 0.92,
    flatShading: true,
  });
  disposables.geometries.push(hillGeo);
  disposables.materials.push(hillMat);
  const hillSpots: [number, number, number][] = [
    [-125, -110, 1.5],
    [-40, -135, 1.8],
    [70, -125, 1.6],
    [135, -60, 1.4],
    [130, 80, 1.7],
    [-130, 85, 1.5],
    [-20, 140, 1.6],
  ];
  hillSpots.forEach(([hx, hz, hs]) => {
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(hx, 5.5 * hs, hz);
    hill.scale.set(hs * 1.4, hs, hs);
    hill.rotation.y = hx * 0.1;
    scene.add(hill);
  });

  const firstCampusObject = scene.children.length;

  // --- RIGHT SIDE: BIG TRAPEZOID GRASS FIELD ---
  // Note: Shape2D uses (x, -z) when rotated -PI/2 around X
  const fieldShape = new THREE.Shape();
  fieldShape.moveTo(10, 20.5);   // top-left  -> (x=10, z=-20.5)
  fieldShape.lineTo(49, 20.5);   // top-right -> (x=49, z=-20.5)
  fieldShape.lineTo(40, -25.0);  // bot-right -> (x=40, z=+25.0)
  fieldShape.lineTo(7, -25.0);   // bot-left  -> (x=7, z=+25.0)
  fieldShape.closePath();

  const fieldGeo = new THREE.ShapeGeometry(fieldShape);
  // Remap UVs cleanly into [0, 1] bounding box of the trapezoid
  const fPos = fieldGeo.attributes.position;
  const fUv = fieldGeo.attributes.uv;
  for (let i = 0; i < fPos.count; i++) {
    const px = fPos.getX(i);
    const py = fPos.getY(i);
    fUv.setXY(i, (px - 7) / 42, (py + 25) / 45.5);
  }
  fUv.needsUpdate = true;
  disposables.geometries.push(fieldGeo);

  const fieldMat = new THREE.MeshStandardMaterial({
    map: palette.soccerFieldTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  disposables.materials.push(fieldMat);

  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.rotation.x = -Math.PI / 2;
  fieldMesh.position.y = 0.025;
  fieldMesh.receiveShadow = true;
  tagLocation(fieldMesh, 'main-field');
  scene.add(fieldMesh);

  // Two Soccer Goals inside the field
  const goalNorth = createSoccerGoal(palette, disposables);
  goalNorth.position.set(27.5, 0.025, -13.5);
  tagLocation(goalNorth, 'main-field');
  scene.add(goalNorth);

  const goalSouth = createSoccerGoal(palette, disposables);
  goalSouth.position.set(26.5, 0.025, 17.5);
  goalSouth.rotation.y = Math.PI;
  tagLocation(goalSouth, 'main-field');
  scene.add(goalSouth);

  // --- CENTER-LEFT PLAZA, SPORTS COURTS & DOME HALL ---
  // Light Concrete Plaza north of dome hall
  const plazaGeo = new THREE.PlaneGeometry(15, 16);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: palette.plazaTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  disposables.geometries.push(plazaGeo);
  disposables.materials.push(plazaMat);
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(-2.5, 0.032, -14.5);
  plaza.receiveShadow = true;
  tagLocation(plaza, 'flag-plaza');
  scene.add(plaza);

  // Thai Flagpole in plaza
  const { group: flagpoleGroup, flagMesh } = createFlagpole(palette, disposables, 'flag-plaza');
  flagpoleGroup.position.set(2.5, 0.032, -15.5);
  scene.add(flagpoleGroup);

  // Wooden Playground with 4-way slides and big central ต้นหูกวาง tree
  const woodenPlayground = createWoodenPlayground(palette, disposables, 'flag-plaza');
  woodenPlayground.position.set(-3.2, 0.032, -14.5);
  woodenPlayground.rotation.y = Math.PI / 2;
  scene.add(woodenPlayground);

  // Checkered Gray Sports Courts south-southwest of dome hall
  const courtsGeo = new THREE.PlaneGeometry(14.5, 11.8);
  const courtsMat = new THREE.MeshStandardMaterial({
    map: palette.sportsCourtTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  disposables.geometries.push(courtsGeo);
  disposables.materials.push(courtsMat);
  const courts = new THREE.Mesh(courtsGeo, courtsMat);
  courts.rotation.x = -Math.PI / 2;
  courts.rotation.z = -0.18;
  courts.position.set(-14.2, 0.032, 13.6);
  courts.receiveShadow = true;
  tagLocation(courts, 'sports-courts');
  scene.add(courts);

  // Basketball Hoops with orange rims & Volleyball/Takraw court net
  const hoopGeo = new THREE.BoxGeometry(0.18, 2.4, 0.18);
  const boardGeo = new THREE.BoxGeometry(1.45, 0.92, 0.1);
  const rimGeo = new THREE.TorusGeometry(0.24, 0.04, 8, 14);
  const rimOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  const netPostGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.55, 8);
  const courtNetGeo = new THREE.PlaneGeometry(5.2, 0.65);
  const courtNetMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  disposables.geometries.push(hoopGeo, boardGeo, rimGeo, netPostGeo, courtNetGeo);
  disposables.materials.push(rimOrangeMat, courtNetMat);

  for (const hz of [8.4, 18.8]) {
    const hoopGroup = new THREE.Group();
    const pole = new THREE.Mesh(hoopGeo, palette.metalPoleMat);
    pole.position.y = 1.2;
    pole.castShadow = true;
    const board = new THREE.Mesh(boardGeo, palette.trimWhiteMat);
    board.position.set(0, 2.32, 0);
    const rim = new THREE.Mesh(rimGeo, rimOrangeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 2.1, hz < 14 ? 0.28 : -0.28);
    hoopGroup.add(pole, board, rim);
    hoopGroup.position.set(-14.2, 0.032, hz);
    hoopGroup.rotation.y = 0.18;
    tagLocation(hoopGroup, 'sports-courts');
    scene.add(hoopGroup);
  }

  // Volleyball / Takraw net across the right-hand court
  const vNetGroup = new THREE.Group();
  const postL = new THREE.Mesh(netPostGeo, palette.metalPoleMat);
  postL.position.set(-2.6, 0.78, 0);
  const postR = new THREE.Mesh(netPostGeo, palette.metalPoleMat);
  postR.position.set(2.6, 0.78, 0);
  const vNet = new THREE.Mesh(courtNetGeo, courtNetMat);
  vNet.position.set(0, 1.22, 0);
  vNetGroup.add(postL, postR, vNet);
  vNetGroup.position.set(-11.2, 0.032, 13.0);
  vNetGroup.rotation.y = 0.18;
  tagLocation(vNetGroup, 'sports-courts');
  scene.add(vNetGroup);

  // Main Curved Blue Dome Hall (Center-Left)
  const domeHall = createCurvedDomeHall(13, 17, 6.4, palette, disposables, 'dome-hall', 0x2563eb);
  domeHall.position.set(-11, 0, 0);
  domeHall.rotation.y = -0.2;
  scene.add(domeHall);

  // Small Arched Cream-Gold Pavilion (NW of plaza)
  const smallDome = createCurvedDomeHall(5.2, 6.8, 3.6, palette, disposables, 'flag-plaza', 0xe6cf94);
  smallDome.position.set(-13.5, 0, -14.5);
  smallDome.rotation.y = -0.2;
  scene.add(smallDome);

  // Cute 3D School Landmark Pin
  const schoolPin = createSchoolPin(palette, disposables, 'school-pin');
  schoolPin.position.set(8.5, 0, -2);
  scene.add(schoolPin);

  // Thai School Sports-Day Ceremonial Pavilion facing the soccer field (ปะรำพิธี)
  const ceremonialPavilion = createCeremonialPavilion(
    palette,
    disposables,
    'ceremonial-pavilion',
    0xdc2626
  );
  ceremonialPavilion.position.set(8.4, 0, 4.2);
  ceremonialPavilion.rotation.y = Math.PI / 2 - 0.06;
  scene.add(ceremonialPavilion);

  // --- ROADS & INTERNAL CAMPUS PATHS (Connected Road Network, Crisp Asphalt/Slate Contrast & Bright Lane Markings) ---
  const roadEdgeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
  });
  const roadCenterYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.48,
  });
  const pathCenterWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.55,
  });
  const asphaltCurbMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4d4,
    roughness: 0.82,
  });
  const pathCurbMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    roughness: 0.82,
  });
  disposables.materials.push(
    roadEdgeWhiteMat,
    roadCenterYellowMat,
    pathCenterWhiteMat,
    asphaltCurbMat,
    pathCurbMat
  );

  const perimeterJunctions = [
    { x: -52.5, z: -37.5 },
    { x: 54.76, z: -37.5 },
    { x: 44.56, z: 42.0 },
    { x: -59.29, z: 42.0 },
  ];
  const outerExclusions: RoadJunctionExclusion[] = [
    ...perimeterJunctions.map((junction) => ({ ...junction, r: 3.4 })),
    // East neighborhood branch road junction
    { x: 48.0, z: 36.5, r: 2.3 },
    // Campus driveway openings on outer curbs
    { x: -21.0, z: -34.9, r: 2.0 },
    { x: 8.6, z: 39.4, r: 2.1 },
    { x: 49.9, z: -21.0, r: 2.2 },
    { x: 43.25, z: 31.25, r: 2.2 },
  ];

  const internalExclusions: RoadJunctionExclusion[] = [
    { x: -21.0, z: -23.0, r: 2.1 },
    { x: -18.0, z: -23.0, r: 2.1 },
    { x: -26.2, z: -11.8, r: 2.1 },
    { x: -31.0, z: 27.5, r: 2.1 },
    { x: 11.0, z: 28.1, r: 2.1 },
    { x: 35.8, z: 28.5, r: 2.0 },
    { x: 39.2, z: 30.65, r: 2.0 },
  ];

  const asphaltOpts: RoadStripOptions = {
    withDashedLine: true,
    withEdgeLines: true,
    withCurbs: true,
    dashMat: roadCenterYellowMat,
    edgeLineMat: roadEdgeWhiteMat,
    curbMat: asphaltCurbMat,
    edgeLineWidth: 0.2,
    dashWidth: 0.26,
    dashLength: 2.3,
    dashStep: 4.2,
    exclusions: outerExclusions,
  };
  const pathOpts: RoadStripOptions = {
    withDashedLine: true,
    withEdgeLines: true,
    withCurbs: true,
    dashMat: pathCenterWhiteMat,
    edgeLineMat: roadEdgeWhiteMat,
    curbMat: pathCurbMat,
    edgeLineWidth: 0.11,
    dashWidth: 0.14,
    dashLength: 1.5,
    dashStep: 3.2,
    exclusions: internalExclusions,
  };

  // Perimeter Asphalt Roads
  scene.add(
    createRoadStrip(57, -55, 42, 62, 5.4, 0.022, palette.darkAsphaltMat, asphaltOpts, disposables), // East slanted road
    createRoadStrip(-75, -37.5, 85, -37.5, 5.2, 0.0225, palette.darkAsphaltMat, asphaltOpts, disposables), // North road
    createRoadStrip(-75, 42, 85, 42, 5.2, 0.0225, palette.darkAsphaltMat, asphaltOpts, disposables), // South road
    createRoadStrip(-51, -55, -61, 62, 5.0, 0.022, palette.darkAsphaltMat, asphaltOpts, disposables), // West slanted road
    createRoadStrip(47.8, 36.5, 85, 36.5, 4.4, 0.022, palette.darkAsphaltMat, asphaltOpts, disposables) // East neighborhood branch road
  );

  // Zebra Crosswalks at key school entrances & crossings
  const crossings = [
    { x: 8.6, z: 42, rotation: Math.PI / 2, width: 4.6 },
    { x: -21.0, z: -37.5, rotation: Math.PI / 2, width: 4.6 },
    { x: 49.5, z: 3.0, rotation: 0.13, width: 4.8 },
  ];
  scene.add(...crossings.map(({ x, z, rotation, width }) =>
    createCrosswalk(x, 0.025, z, rotation, width, roadEdgeWhiteMat, disposables),
  ));
  const traffic = createCampusTraffic(scene, perimeterJunctions, crossings, disposables);

  // Internal Campus Paved Roads (Connected Loop with Crisp Curbs & White Lane Markings)
  scene.add(
    // Upper road across top of field -> meets East slanted road at (50.0, -21.0)
    createRoadStrip(-18.0, -23.0, 50.0, -21.0, 3.3, 0.026, palette.campusPathMat, pathOpts, disposables),
    // Angled road connecting upper road down to west building corridor
    createRoadStrip(-18.0, -23.0, -26.2, -11.8, 3.1, 0.0265, palette.campusPathMat, pathOpts, disposables),
    // Connector up to north road edge (-34.95)
    createRoadStrip(-21.0, -23.0, -21.0, -34.95, 2.9, 0.0265, palette.campusPathMat, pathOpts, disposables),
    // North-South road through left buildings
    createRoadStrip(-26.0, -12.0, -31.0, 27.6, 3.1, 0.026, palette.campusPathMat, pathOpts, disposables),
    // Lower road along bottom of field
    createRoadStrip(-31.0, 27.5, 36.0, 28.5, 3.1, 0.0262, palette.campusPathMat, pathOpts, disposables),
    // Smooth angled turn from lower road through Lower-East Gate out to East slanted road edge (43.35, 31.25)
    createRoadStrip(35.8, 28.5, 39.4, 30.7, 3.2, 0.0265, palette.campusPathMat, pathOpts, disposables),
    createRoadStrip(39.1, 30.65, 43.35, 31.25, 3.4, 0.0267, palette.campusPathMat, pathOpts, disposables),
    // Connector from south gatehouse out to south road edge (39.45)
    createRoadStrip(11.0, 28.1, 8.6, 39.45, 3.2, 0.0265, palette.campusPathMat, pathOpts, disposables)
  );

  // Smooth circular bend patches at angled internal campus road turns
  const bendPatchGeo = new THREE.CircleGeometry(1.53, 18);
  disposables.geometries.push(bendPatchGeo);
  for (const [bx, bz] of [
    [-18.0, -23.0],
    [-26.2, -11.8],
    [-31.0, 27.5],
    [35.8, 28.5],
    [39.2, 30.65],
  ]) {
    const patch = new THREE.Mesh(bendPatchGeo, palette.campusPathMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(bx, 0.0258, bz);
    patch.receiveShadow = true;
    scene.add(patch);
  }

  // Grand 3-Spire Thai Wooden Entrance Arch Gates cleanly inside the two East road driveways
  const eastRoadOutwardRot = Math.PI / 2 - 0.1275;

  const eastUpperGateArch = createThaiArchGate(palette, disposables);
  eastUpperGateArch.position.set(47.2, 0, -21.0);
  eastUpperGateArch.rotation.y = eastRoadOutwardRot;
  scene.add(eastUpperGateArch);

  const eastLowerGateArch = createThaiArchGate(palette, disposables);
  eastLowerGateArch.position.set(40.5, 0, 30.82);
  eastLowerGateArch.rotation.y = eastRoadOutwardRot;
  scene.add(eastLowerGateArch);

  // --- LEFT / WEST BUILDING GROUP ---
  // Far-left 3-story periwinkle-blue roof building (อาคาร ป.6)
  const westBlueGray = createSchoolBuilding(
    {
      width: 6.8,
      depth: 25,
      floors: 3,
      roofColor: 0x4f78d8,
      roofType: 'hip',
      wallMat: palette.wallCreamMat,
      hasCorridor: true,
      corridorSide: 'front',
      locationId: 'west-bluegray',
    },
    palette,
    disposables
  );
  westBlueGray.position.set(-46, 0, -6);
  westBlueGray.rotation.y = -0.24;
  scene.add(westBlueGray);

  // Inner-left long warm coral-amber roof building (อาคาร ป.4)
  const westBrownGray = createSchoolBuilding(
    {
      width: 5.5,
      depth: 20,
      floors: 2,
      roofColor: 0xe07b42,
      roofType: 'hip',
      wallMat: palette.wallCreamMat,
      hasCorridor: true,
      locationId: 'west-browngray',
    },
    palette,
    disposables
  );
  westBrownGray.position.set(-35, 0, -10.5);
  westBrownGray.rotation.y = -0.24;
  scene.add(westBrownGray);

  // Inner-left 2-story Thai wooden stilt house with ground storage (สหกรณ์ ทรงเรือนไทยไม้ 2 ชั้น)
  const westLightBlue = createThaiWoodenStiltHouse(
    {
      width: 6.4,
      depth: 13.6,
      roofColor: 0xa24d30,
      locationId: 'west-lightblue',
    },
    palette,
    disposables
  );
  westLightBlue.position.set(-36.4, 0, 4);
  westLightBlue.rotation.y = -0.24;
  scene.add(westLightBlue);

  // Small bright coral roofed sala/shrine beside walkway
  const smallRedSala = createSchoolBuilding(
    {
      width: 3.4,
      depth: 3.6,
      floors: 1,
      roofColor: 0xf0564a,
      roofType: 'hip',
      wallMat: palette.wallCreamMat,
      hasCorridor: false,
      locationId: 'west-lightblue',
    },
    palette,
    disposables
  );
  smallRedSala.position.set(-27.5, 0, 8);
  smallRedSala.rotation.y = -0.2;
  scene.add(smallRedSala);

  // Lower-left Grand Auditorium / Assembly Hall (อาคารหอประชุม)
  const swLargeHall = createAuditoriumHall(
    15.2,
    12.2,
    palette,
    disposables,
    'southwest-hall',
    0xe26b4a
  );
  swLargeHall.position.set(-43.5, 0, 15.5);
  swLargeHall.rotation.y = -0.2;
  scene.add(swLargeHall);

  // Cute circular garden roundabout beside the large SW hall
  const gardenRingGeo = new THREE.CylinderGeometry(2.6, 2.8, 0.25, 16);
  const gardenGrassGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.3, 16);
  const gardenGrassMat = new THREE.MeshStandardMaterial({ color: 0x46c455, roughness: 0.88 });
  disposables.geometries.push(gardenRingGeo, gardenGrassGeo);
  disposables.materials.push(gardenGrassMat);
  const gardenRing = new THREE.Mesh(gardenRingGeo, palette.trimWhiteMat);
  gardenRing.position.set(-33.5, 0.125, 16.5);
  const gardenGrass = new THREE.Mesh(gardenGrassGeo, gardenGrassMat);
  gardenGrass.position.set(-33.5, 0.16, 16.5);
  scene.add(gardenRing, gardenGrass);

  // Bottom-left Wooden Old Canteen with open dining porch & long wooden tables/benches (โรงอาหารเก่า อาคารไม้)
  const swVerticalBldg = createWoodenCanteen(
    {
      width: 7.2,
      depth: 13.5,
      roofColor: 0x34b896,
      locationId: 'old-canteen',
    },
    palette,
    disposables
  );
  swVerticalBldg.position.set(-47.5, 0, 29.5);
  swVerticalBldg.rotation.y = -0.15;
  scene.add(swVerticalBldg);

  // --- TOP / NORTH BUILDING GROUP ---
  // Cheerful coral-tangerine kindergarten buildings + soft sky rear corridor
  const northLeft = createSchoolBuilding(
    {
      width: 18.5,
      depth: 5.8,
      floors: 2,
      roofColor: 0xf27059,
      roofType: 'hip',
      wallMat: palette.wallButterMat,
      hasCorridor: true,
      locationId: 'north-buildings',
    },
    palette,
    disposables
  );
  northLeft.position.set(-3, 0, -28.5);
  northLeft.rotation.y = -0.04;
  scene.add(northLeft);

  const northRight = createSchoolBuilding(
    {
      width: 16.0,
      depth: 5.4,
      floors: 2,
      roofColor: 0xf27059,
      roofType: 'hip',
      wallMat: palette.wallCreamMat,
      hasCorridor: true,
      locationId: 'north-buildings',
    },
    palette,
    disposables
  );
  northRight.position.set(16.5, 0, -27.8);
  northRight.rotation.y = -0.04;
  scene.add(northRight);

  const northRearWalk = createSchoolBuilding(
    {
      width: 17.0,
      depth: 1.8,
      floors: 1,
      roofColor: 0x93c5fd,
      roofType: 'flat-vent',
      wallMat: palette.wallMintMat,
      hasCorridor: false,
      locationId: 'north-buildings',
    },
    palette,
    disposables
  );
  northRearWalk.position.set(1.5, 0, -32.2);
  northRearWalk.rotation.y = -0.04;
  scene.add(northRearWalk);

  // Aged Wooden Music Building on the right side of the Infirmary (อาคารดนตรีหลังไม้เก่าๆ ข้างเรือนพยาบาล)
  const musicBuilding = createOldWoodenMusicBuilding(
    {
      width: 5.8,
      depth: 10.5,
      roofColor: 0x7c5338,
      locationId: 'music-building',
    },
    palette,
    disposables
  );
  musicBuilding.position.set(-25.5, 0, -23.5);
  musicBuilding.rotation.y = -0.35;
  scene.add(musicBuilding);

  // Top-left Wooden Infirmary Cluster with Pastel Sky-Blue Roofs (เรือนพยาบาล ไม้ + หลังคาสีฟ้าพาสเทล)

  const nwBlueSmall = createSchoolBuilding(
    {
      width: 5.5,
      depth: 4.0,
      floors: 1,
      roofColor: 0x93d5f7,
      roofType: 'hip',
      wallMat: palette.woodLightMat,
      hasCorridor: false,
      isWooden: true,
      hasMedicalCross: true,
      locationId: 'northwest-cluster',
    },
    palette,
    disposables
  );
  nwBlueSmall.position.set(-33, 0, -26.5);
  nwBlueSmall.rotation.y = -0.25;
  scene.add(nwBlueSmall);

  const nwLightSmall = createSchoolBuilding(
    {
      width: 8.8,
      depth: 3.6,
      floors: 1,
      roofColor: 0x93d5f7,
      roofType: 'gable',
      wallMat: palette.woodLightMat,
      hasCorridor: false,
      isWooden: true,
      locationId: 'northwest-cluster',
    },
    palette,
    disposables
  );
  nwLightSmall.position.set(-41, 0, -24.5);
  nwLightSmall.rotation.y = -0.25;
  scene.add(nwLightSmall);

  const nwDarkShed = createSchoolBuilding(
    {
      width: 7.4,
      depth: 2.8,
      floors: 1,
      roofColor: 0x93d5f7,
      roofType: 'gable',
      wallMat: palette.woodLightMat,
      hasCorridor: false,
      isWooden: true,
      locationId: 'northwest-cluster',
    },
    palette,
    disposables
  );
  nwDarkShed.position.set(-39, 0, -29.5);
  nwDarkShed.rotation.y = -0.25;
  scene.add(nwDarkShed);

  // --- BOTTOM / SOUTH BUILDING GROUP ---
  // Covered Swimming Pool with Blue Dome Roof near bottom-left edge of field
  const swimmingPool = createCoveredSwimmingPool(
    10.8,
    6.4,
    4.4,
    palette,
    disposables,
    'south-blue-pavilion'
  );
  swimmingPool.position.set(-2, 0, 22.5);
  scene.add(swimmingPool);

  // Long cool-white-roofed 3-story building near bottom-center (อาคาร ป.1)
  const southWhiteBldg = createSchoolBuilding(
    {
      width: 18.5,
      depth: 6.4,
      floors: 3,
      roofColor: 0xdce4ee,
      roofType: 'hip',
      wallMat: palette.wallPeachMat,
      hasCorridor: true,
      corridorSide: 'back',
      locationId: 'south-white-building',
    },
    palette,
    disposables
  );
  southWhiteBldg.position.set(-5, 0, 34.5);
  southWhiteBldg.rotation.y = -0.04;
  scene.add(southWhiteBldg);

  // New Canteen (โรงอาหารใหม่) as a Dome-Roofed Open Cafeteria with Long Dining Tables & Benches
  const southBlueGray = createDomeCanteen(
    {
      width: 11.2,
      depth: 8.4,
      height: 5.6,
      roofColor: 0x2bb0a6,
      locationId: 'new-canteen',
    },
    palette,
    disposables
  );
  southBlueGray.position.set(-37, 0, 33.5);
  southBlueGray.rotation.y = -0.04;
  scene.add(southBlueGray);

  // อาคาร ป.2 in warm sunny amber-gold terracotta
  const southBrownWing = createSchoolBuilding(
    {
      width: 13.8,
      depth: 5.8,
      floors: 1,
      roofColor: 0xe58a3c,
      roofType: 'hip',
      wallMat: palette.wallButterMat,
      hasCorridor: true,
      corridorSide: 'back',
      locationId: 'south-left-right',
    },
    palette,
    disposables
  );
  southBrownWing.position.set(-23.5, 0, 35);
  southBrownWing.rotation.y = -0.04;
  scene.add(southBrownWing);

  // Bottom-right Drinking Water Production Plant (โรงน้ำดื่ม ไว้ผลิตน้ำดื่ม) + cheerful coral guardhouse
  const waterPlant = createWaterPlantBuilding(
    {
      width: 13.5,
      depth: 4.8,
      roofColor: 0x0ea5e9,
      locationId: 'water-plant',
    },
    palette,
    disposables
  );
  waterPlant.position.set(24.5, 0, 37.0);
  scene.add(waterPlant);

  const southGatehouse = createSchoolBuilding(
    {
      width: 4.5,
      depth: 3.2,
      floors: 1,
      roofColor: 0xf87171,
      roofType: 'gable',
      wallMat: palette.wallMintMat,
      hasCorridor: false,
      locationId: 'south-left-right',
    },
    palette,
    disposables
  );
  southGatehouse.position.set(14.5, 0, 38);
  scene.add(southGatehouse);

  // Petanque Court (สนามเปตอง) aligned neatly straight between sports courts, pool, and lower walkway
  const petanqueCourt = createPetanqueCourt(9.6, 4.2, palette, disposables, 'petanque-court');
  petanqueCourt.position.set(-14.6, 0, 23.4);
  petanqueCourt.rotation.y = 0;
  scene.add(petanqueCourt);
  const animateSports = createCampusSports(scene, petanqueCourt, vNetGroup, disposables);

  // --- NEIGHBORHOOD HOUSES ACROSS EASTERN ROAD ---
  const houseSpecs: [number, number, number, number, number, number][] = [
    [60, -24, 0xe55d4a, 0xfffaf0, 0.95, 1.4],
    [59, -15, 0x3b82f6, 0xeef6ff, 1.05, 1.4],
    [57, -6, 0xf59e0b, 0xffefba, 0.92, 1.4],
    [56, 3, 0x10b981, 0xe0f8ee, 1.0, 1.4],
    [54.5, 11, 0xec4899, 0xfff5f8, 1.08, 1.45],
    [53, 19, 0x6366f1, 0xf3f4ff, 0.95, 1.45],
    [51.5, 27, 0x06b6d4, 0xe6fbff, 0.88, 1.45],
    [63, 16, 0xf97316, 0xfff7ed, 0.95, -0.2],
    [65, 25, 0x8b5cf6, 0xf5f3ff, 1.0, 1.4],
    [61, -33, 0xe11d48, 0xfff1f2, 0.92, 1.4],
    [52, -32, 0x0ea5e9, 0xf0f9ff, 1.0, 0.0],
  ];
  const eastCommunityHouses: THREE.Group[] = [];
  houseSpecs.forEach(([hx, hz, rCol, wCol, sc, rot]) => {
    const house = createNeighborhoodHouse(rCol, wCol, sc, palette, disposables, 'east-community');
    house.position.set(hx, 0, hz);
    house.rotation.y = rot;
    scene.add(house);
    eastCommunityHouses.push(house);
  });

  // --- INSTANCED LOW-POLY TREES MATCHING MAP VEGETATION ---
  const treePlacements: TreePlacement[] = [];

  // 1. Dense grove separating center-left buildings from the big field (cleared near pool for buffalo statues)
  const groveCoords: [number, number, number][] = [
    [2.5, -10.5, 1.25], [5.5, -12.5, 1.1], [3.5, -6.5, 1.15],
    [0.5, -3.0, 1.2], [4.5, -1.5, 1.3], [1.0, 2.0, 1.25],
    [4.0, 4.5, 1.15], [-1.0, 6.5, 1.3], [2.5, 8.5, 1.25],
    [-4.5, 14.5, 1.15],
  ];
  groveCoords.forEach(([x, z, scale]) => treePlacements.push({ x, z, scale, kind: 'round' }));

  // Trio of Thai Water Buffalo Statues (รูปปั้นควาย 3 ตัว) in the cleared plaza beside the swimming pool
  const buffaloStatues = createBuffaloStatuesGroup(palette, disposables);
  buffaloStatues.position.set(2.0, 0, 14.4);
  buffaloStatues.rotation.y = 0.42;
  scene.add(buffaloStatues);

  // 2. Right edge tree line along slanted eastern field border (kept clear of road curb & both East gates)
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    const z = THREE.MathUtils.lerp(-15.0, 24.5, t);
    const roadCenterX = 57 - (15 * (z + 55)) / 117;
    const x = roadCenterX - 4.8;
    treePlacements.push({ x, z, scale: 0.95, kind: i % 4 === 2 ? 'flower' : 'round' });
  }

  // 3. Rows of ต้นหูกระจง (Terminalia ivorensis) lined corner-to-corner behind BOTH soccer goals
  // North goal back row: 11 smaller trees spaced from NW corner (x=11.2) to NE corner (x=45.2)
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = THREE.MathUtils.lerp(11.2, 45.2, t);
    treePlacements.push({ x, z: -18.0, scale: 0.62, kind: 'hukrajong' });
  }
  // South goal back row: 9 smaller trees spaced from SW corner (x=8.2) to SE corner (x=39.2)
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = THREE.MathUtils.lerp(8.2, 39.2, t);
    treePlacements.push({ x, z: 23.0, scale: 0.62, kind: 'hukrajong' });
  }
  // Border shrubs beside pool & petanque court
  treePlacements.push(
    { x: -7.2, z: 25.4, scale: 0.78, kind: 'cypress' },
    { x: -4.4, z: 25.4, scale: 0.78, kind: 'cypress' },
    { x: -1.6, z: 25.4, scale: 0.78, kind: 'cypress' },
    { x: 1.4, z: 25.4, scale: 0.78, kind: 'cypress' }
  );

  // 4. Three big shady trees below the bottom-right field edge (leaving lower-east gate plaza clear)
  [
    [13.5, 31.5, 1.45],
    [22.0, 31.2, 1.4],
    [30.5, 31.5, 1.4],
  ].forEach(([x, z, scale]) => treePlacements.push({ x, z, scale, kind: 'round' }));

  // 5. Left perimeter dense shade trees behind the west buildings
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = THREE.MathUtils.lerp(-49, -56, t);
    const z = THREE.MathUtils.lerp(-28, 34, t);
    treePlacements.push({ x, z, scale: 1.25, kind: i % 5 === 1 ? 'flower' : 'round' });
  }

  // 6. Cheerful flowering accent trees around plaza, garden roundabout & campus corners
  [
    [-8.5, -18.5, 1.0],
    [-33.5, 16.5, 0.95],
    [-26.5, 2.5, 0.9],
    [31, -26, 1.1],
    [40, -28, 1.15],
    [-16, 29, 1.0],
  ].forEach(([x, z, scale]) => treePlacements.push({ x, z, scale, kind: 'flower' }));

  scene.add(createInstancedTrees(treePlacements, disposables));

  // --- STREETLAMPS ALONG ROADS & INTERNAL PATHWAYS ---
  const lampSpecs: [number, number, number][] = [
    // East slanted road
    [52.5, -25.2, -Math.PI * 0.85],
    [50.2, -10, -Math.PI * 0.85],
    [47.8, 4, -Math.PI * 0.85],
    [45.5, 18, -Math.PI * 0.85],
    [42.2, 36.2, -Math.PI * 0.85],
    // Upper internal road
    [40, -20.5, Math.PI],
    [24, -21.2, Math.PI],
    [8, -21.8, Math.PI],
    [-10, -22.5, Math.PI],
    // Plaza & Dome perimeter
    [-5.5, -9, 0],
    [-19, -5, Math.PI / 2],
    [-21, 9, Math.PI / 2],
    // Left building walkway
    [-27, -14, -Math.PI / 2],
    [-28, 2, -Math.PI / 2],
    [-30, 18, -Math.PI / 2],
    // Lower internal path & south road
    [-20, 27.5, 0],
    [-4, 27.5, 0],
    [14, 28, 0],
    [32, 28.5, 0],
    [-28, 40, Math.PI],
    [-4, 40, Math.PI],
    [20, 40, Math.PI],
    // North road
    [-17.2, -35.5, 0],
    [10, -35.5, 0],
  ];
  lampSpecs.forEach(([lx, lz, rot]) => {
    const lamp = createStreetLamp(palette, disposables);
    lamp.position.set(lx, 0.02, lz);
    lamp.rotation.y = rot;
    scene.add(lamp);
  });

  // Four Corner Soccer Field Stadium Floodlight Towers
  const fieldFloodCoords: [number, number][] = [
    [12.2, -16.8],
    [44.2, -16.8],
    [9.2, 21.8],
    [38.2, 21.8],
  ];
  fieldFloodCoords.forEach(([fx, fz]) => {
    const tower = createFieldFloodlight(palette, disposables);
    tower.position.set(fx, 0.02, fz);
    tower.rotation.y = Math.atan2(27 - fx, 2 - fz);
    scene.add(tower);
  });

  const campusBounds = new THREE.Box3().setFromObject(yardMesh);
  for (const object of scene.children.slice(firstCampusObject)) {
    campusBounds.expandByObject(object);
  }

  // --- DAY / NIGHT LIGHTING INTERPOLATION ---
  const daySky = new THREE.Color(0x6ac6fa);
  const morningSky = new THREE.Color(0xdbeeff);
  const sunsetSky = new THREE.Color(0xf5926b);
  const nightSky = new THREE.Color(0x1c3160);
  const tempSky = new THREE.Color();

  const daySunCol = new THREE.Color(0xfff7e6);
  const sunsetSunCol = new THREE.Color(0xff944d);
  const moonLightCol = new THREE.Color(0xc5dcff);

  const dayHemiSky = new THREE.Color(0xbbe4ff);
  const nightHemiSky = new THREE.Color(0x6790d6);
  const dayHemiGround = new THREE.Color(0x458044);
  const nightHemiGround = new THREE.Color(0x2f544a);

  let currentTimeNormalized = 0.28; // Default crisp morning/daytime
  let baseStarOpacity = 0;
  let baseWarmStarOpacity = 0;
  let isOverview = true;

  function applyTimeOfDay(t: number) {
    currentTimeNormalized = THREE.MathUtils.clamp(t, 0, 1);

    // Map t in [0, 1] -> 06:00 (0) .. 12:00 (0.33) .. 17:45 (0.65) .. 21:30+ (0.85..1.0)
    // Night factor: 0 in day, ramps up smoothly from 0.55 to 0.85
    const nightFactor = THREE.MathUtils.smoothstep(currentTimeNormalized, 0.55, 0.85);
    const sunsetPeak =
      Math.exp(-Math.pow((currentTimeNormalized - 0.64) / 0.11, 2));
    const morningPeak =
      Math.exp(-Math.pow((currentTimeNormalized - 0.04) / 0.12, 2));

    // Sky & Fog Color
    if (currentTimeNormalized < 0.35) {
      tempSky.lerpColors(morningSky, daySky, THREE.MathUtils.smoothstep(currentTimeNormalized, 0.0, 0.25));
    } else if (currentTimeNormalized < 0.65) {
      tempSky.lerpColors(daySky, sunsetSky, THREE.MathUtils.smoothstep(currentTimeNormalized, 0.45, 0.64));
    } else {
      tempSky.lerpColors(sunsetSky, nightSky, THREE.MathUtils.smoothstep(currentTimeNormalized, 0.64, 0.86));
    }

    skyColor.copy(tempSky);
    (scene.fog as THREE.FogExp2).color.copy(tempSky);
    (scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(0.0019, 0.0021, nightFactor) * (isOverview ? 0.4 : 1);

    // Sun Arc
    const sunAngle = THREE.MathUtils.lerp(0.24, Math.PI - 0.16, THREE.MathUtils.clamp(currentTimeNormalized / 0.76, 0, 1));
    const arcRadius = 125;
    sunDisc.position.set(
      Math.cos(sunAngle) * arcRadius,
      Math.sin(sunAngle) * 86 - (nightFactor * 40),
      -45
    );
    sunDisc.visible = !isOverview && sunDisc.position.y > -6;

    // Moon & Lunar Halo rise as sun sets
    const moonProgress = THREE.MathUtils.smoothstep(currentTimeNormalized, 0.62, 1.0);
    moonDisc.position.set(
      THREE.MathUtils.lerp(-85, 25, moonProgress),
      THREE.MathUtils.lerp(-10, 72, moonProgress),
      -55
    );
    moonHalo.position.copy(moonDisc.position);
    moonDisc.visible = !isOverview && nightFactor > 0.1;
    moonHalo.visible = !isOverview && nightFactor > 0.15;
    moonHaloMat.opacity = THREE.MathUtils.smoothstep(nightFactor, 0.2, 0.9) * 0.72;

    // Stars & Clouds
    baseStarOpacity = isOverview ? 0 : THREE.MathUtils.smoothstep(nightFactor, 0.32, 0.92) * 0.96;
    baseWarmStarOpacity = isOverview ? 0 : THREE.MathUtils.smoothstep(nightFactor, 0.4, 0.95) * 0.92;
    starMat.opacity = baseStarOpacity;
    warmStarMat.opacity = baseWarmStarOpacity;
    cloudMat.color.copy(tempSky).lerp(new THREE.Color(0xffffff), 0.74 - nightFactor * 0.32);
    cloudGroup.visible = !isOverview;

    // Directional Sun/Moon Light (bright radiant moonlit clarity at night)
    if (nightFactor < 0.75) {
      sunLight.position.copy(sunDisc.position).normalize().multiplyScalar(95);
      sunLight.position.y = Math.max(sunLight.position.y, 22);
      sunLight.color.copy(daySunCol).lerp(sunsetSunCol, Math.min(1, sunsetPeak + morningPeak * 0.55));
      const baseDaySun = 1.45 - morningPeak * 0.27;
      sunLight.intensity = THREE.MathUtils.lerp(baseDaySun, 0.72, nightFactor / 0.75);
    } else {
      sunLight.position.set(-40, 68, -35);
      sunLight.color.copy(moonLightCol);
      sunLight.intensity = 1.15;
    }

    // Balanced Radiant Fill & Exposure (vivid roofs, golden spires, roads & fields at night)
    hemiLight.color.lerpColors(dayHemiSky, nightHemiSky, nightFactor);
    hemiLight.groundColor.lerpColors(dayHemiGround, nightHemiGround, nightFactor);
    hemiLight.intensity = THREE.MathUtils.lerp(0.46, 0.78, nightFactor);
    rimLight.intensity = THREE.MathUtils.lerp(0.24, 0.54, nightFactor);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.36, 0.48, nightFactor);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(0.94, 1.22, nightFactor);

    // Building Windows, Streetlamps, Halos, Stadium Floodlights & PointLights
    const lampFactor = THREE.MathUtils.smoothstep(currentTimeNormalized, 0.52, 0.76);
    traffic.setNightLighting(lampFactor);
    palette.windowDayNightMat.emissiveIntensity = lampFactor * 3.1;
    palette.houseWindowMat.emissiveIntensity = lampFactor * 2.8;
    palette.lampBulbMat.emissiveIntensity = 0.1 + lampFactor * 4.4;
    palette.domeInteriorLightMat.emissiveIntensity = lampFactor * 3.6;
    palette.lightPoolMat.opacity = lampFactor * 0.96;
    palette.lampHaloMat.opacity = lampFactor * 0.85;

    for (const pt of nightPoolLights) {
      pt.intensity = lampFactor * 42.0;
    }
  }

  applyTimeOfDay(currentTimeNormalized);

  // --- DYNAMIC LOCATIONS, SWAPPABLE 3D BUILDING MODELS & ROOF COLOR SYNC ---
  let activeLocations: SchoolLocation[] = [...SCHOOL_LOCATIONS];
  const defaultAccentById = new Map<string, string>(
    SCHOOL_LOCATIONS.map((loc) => [loc.id, loc.accentColor])
  );

  // Built-in primary 3D building objects per locationId so Admin can swap or rotate models
  const defaultBuildingObjectsByLoc = new Map<string, THREE.Object3D[]>([
    ['school-pin', [schoolPin]],
    ['dome-hall', [domeHall]],
    ['west-bluegray', [westBlueGray]],
    ['west-browngray', [westBrownGray]],
    ['west-lightblue', [westLightBlue, smallRedSala]],
    ['southwest-hall', [swLargeHall]],
    ['old-canteen', [swVerticalBldg]],
    ['north-buildings', [northLeft, northRight, northRearWalk]],
    ['northwest-cluster', [nwBlueSmall, nwLightSmall, nwDarkShed]],
    ['music-building', [musicBuilding]],
    ['south-blue-pavilion', [swimmingPool]],
    ['south-white-building', [southWhiteBldg]],
    ['new-canteen', [southBlueGray]],
    ['south-left-right', [southBrownWing]],
    ['petanque-court', [petanqueCourt]],
    ['ceremonial-pavilion', [ceremonialPavilion]],
    ['water-plant', [waterPlant]],
    ['east-community', eastCommunityHouses],
  ]);

  const defaultRotationsByLoc = new Map<string, number>([
    ['school-pin', 0],
    ['dome-hall', -0.2],
    ['west-bluegray', -0.24],
    ['west-browngray', -0.24],
    ['west-lightblue', -0.24],
    ['southwest-hall', -0.2],
    ['old-canteen', -0.15],
    ['north-buildings', -0.04],
    ['northwest-cluster', -0.25],
    ['music-building', -0.35],
    ['south-blue-pavilion', 0],
    ['south-white-building', -0.04],
    ['new-canteen', -0.04],
    ['south-left-right', -0.04],
    ['petanque-court', 0],
    ['ceremonial-pavilion', Math.PI / 2 - 0.06],
    ['water-plant', 0],
    ['east-community', 1.4],
  ]);

  // Collect roof meshes per locationId so Admin color edits update built-in 3D roofs live
  const roofMeshesByLoc = new Map<string, THREE.Mesh[]>();
  const originalRoofColors = new WeakMap<THREE.Mesh, THREE.Color>();
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.userData.isRoof && typeof obj.userData.locationId === 'string') {
      const locId = obj.userData.locationId as string;
      const list = roofMeshesByLoc.get(locId) ?? [];
      list.push(obj);
      roofMeshesByLoc.set(locId, list);
      if (obj.material instanceof THREE.MeshStandardMaterial) {
        originalRoofColors.set(obj, obj.material.color.clone());
      }
    }
  });

  interface OverrideModelEntry {
    signature: string;
    group: THREE.Group;
    disposables: {
      geometries: THREE.BufferGeometry[];
      materials: THREE.Material[];
      textures: THREE.Texture[];
    };
  }

  const overrideModelsGroup = new THREE.Group();
  scene.add(overrideModelsGroup);
  const overrideModelsByLoc = new Map<string, OverrideModelEntry>();

  function disposeOverrideEntry(entry: OverrideModelEntry) {
    overrideModelsGroup.remove(entry.group);
    entry.disposables.geometries.forEach((g) => g.dispose());
    entry.disposables.materials.forEach((m) => m.dispose());
    entry.disposables.textures.forEach((t) => t.dispose());
    const geos = entry.group.userData.customPinGeos as THREE.BufferGeometry[] | undefined;
    const mat = entry.group.userData.customPinMat as THREE.Material | undefined;
    geos?.forEach((g) => g.dispose());
    mat?.dispose();
  }

  function clearOverrideModels() {
    for (const entry of overrideModelsByLoc.values()) {
      disposeOverrideEntry(entry);
    }
    overrideModelsByLoc.clear();
  }

  function createBuildingByModelType(
    modelType: Exclude<BuildingModelType, 'default'>,
    accentColor: string,
    locationId: string
  ): OverrideModelEntry {
    const modelDisposables: OverrideModelEntry['disposables'] = {
      geometries: [],
      materials: [],
      textures: [],
    };
    let roofHex = 0x7c849a;
    try {
      roofHex = new THREE.Color(accentColor).getHex();
    } catch {
      roofHex = 0x7c849a;
    }

    let group: THREE.Group;
    switch (modelType) {
      case 'classroom-1f':
        group = createSchoolBuilding(
          {
            width: 12.5,
            depth: 5.6,
            floors: 1,
            roofColor: roofHex,
            roofType: 'hip',
            wallMat: palette.wallButterMat,
            hasCorridor: true,
            corridorSide: 'front',
            locationId,
          },
          palette,
          modelDisposables
        );
        break;
      case 'classroom-2f':
        group = createSchoolBuilding(
          {
            width: 14.5,
            depth: 6.2,
            floors: 2,
            roofColor: roofHex,
            roofType: 'hip',
            wallMat: palette.wallCreamMat,
            hasCorridor: true,
            corridorSide: 'front',
            locationId,
          },
          palette,
          modelDisposables
        );
        break;
      case 'classroom-3f':
        group = createSchoolBuilding(
          {
            width: 16.0,
            depth: 6.4,
            floors: 3,
            roofColor: roofHex,
            roofType: 'hip',
            wallMat: palette.wallCreamMat,
            hasCorridor: true,
            corridorSide: 'front',
            locationId,
          },
          palette,
          modelDisposables
        );
        break;
      case 'auditorium':
        group = createAuditoriumHall(14.5, 11.4, palette, modelDisposables, locationId, roofHex);
        break;
      case 'dome':
        group = createCurvedDomeHall(12.2, 15.6, 6.0, palette, modelDisposables, locationId, roofHex);
        break;
      case 'pool':
        group = createCoveredSwimmingPool(10.8, 6.4, 4.4, palette, modelDisposables, locationId);
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.userData.isRoof && obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material.color.setHex(roofHex);
          }
        });
        break;
      case 'pavilion':
        group = createSchoolBuilding(
          {
            width: 6.8,
            depth: 5.2,
            floors: 1,
            roofColor: roofHex,
            roofType: 'gable',
            wallMat: palette.wallCreamMat,
            hasCorridor: true,
            corridorSide: 'front',
            locationId,
          },
          palette,
          modelDisposables
        );
        break;
      case 'petanque':
        group = createPetanqueCourt(9.6, 4.2, palette, modelDisposables, locationId);
        break;
      case 'pin':
      default:
        group = createCustomLocationPin(accentColor, palette, locationId);
        break;
    }

    return {
      signature: `${modelType}|${accentColor.toLowerCase()}`,
      group,
      disposables: modelDisposables,
    };
  }

  let labelAnchors: THREE.Vector3[] = activeLocations.map(
    (loc) => new THREE.Vector3(loc.position[0], loc.labelY, loc.position[2])
  );
  let projectionsBuffer: FloatingLabelProjection[] = activeLocations.map((loc) => ({
    id: loc.id,
    x: 0,
    y: 0,
    visible: true,
    distance: 0,
  }));

  function updateLocations(nextLocations: SchoolLocation[]) {
    activeLocations = nextLocations;
    labelAnchors = nextLocations.map(
      (loc) => new THREE.Vector3(loc.position[0], loc.labelY, loc.position[2])
    );
    projectionsBuffer = nextLocations.map((loc) => ({
      id: loc.id,
      x: 0,
      y: 0,
      visible: true,
      distance: 0,
    }));

    // Sync main school pin position if edited
    const mainPinLoc = nextLocations.find((l) => l.id === 'school-pin');
    if (mainPinLoc) {
      schoolPin.position.set(mainPinLoc.position[0], mainPinLoc.position[1], mainPinLoc.position[2]);
    }

    // Sync roof colors for built-in buildings
    for (const loc of nextLocations) {
      const roofs = roofMeshesByLoc.get(loc.id);
      if (!roofs) continue;
      const defAccent = defaultAccentById.get(loc.id);
      const normalizedAccent = /^#[0-9a-f]{6}$/i.test(loc.accentColor.trim())
        ? loc.accentColor.trim()
        : null;
      const useOriginal =
        Boolean(defAccent) &&
        normalizedAccent !== null &&
        normalizedAccent.toLowerCase() === defAccent!.toLowerCase();
      for (const mesh of roofs) {
        if (mesh.material instanceof THREE.MeshStandardMaterial) {
          if (useOriginal) {
            const orig = originalRoofColors.get(mesh);
            if (orig) mesh.material.color.copy(orig);
          } else if (normalizedAccent) {
            mesh.material.color.set(normalizedAccent);
          }
          mesh.material.needsUpdate = true;
        }
      }
    }

    // Sync swappable / custom 3D building models
    const seenOverrideIds = new Set<string>();
    for (const loc of nextLocations) {
      const hasOverrideModel =
        (loc.modelType !== undefined && loc.modelType !== 'default') || Boolean(loc.isCustom);
      const defObjs = defaultBuildingObjectsByLoc.get(loc.id);

      if (hasOverrideModel) {
        if (defObjs) {
          for (const obj of defObjs) obj.visible = false;
        }
        const effectiveModel: Exclude<BuildingModelType, 'default'> =
          loc.modelType && loc.modelType !== 'default' ? loc.modelType : 'pin';
        const sig = `${effectiveModel}|${loc.accentColor.toLowerCase()}`;

        let entry = overrideModelsByLoc.get(loc.id);
        if (!entry || entry.signature !== sig) {
          if (entry) {
            disposeOverrideEntry(entry);
          }
          entry = createBuildingByModelType(effectiveModel, loc.accentColor, loc.id);
          overrideModelsByLoc.set(loc.id, entry);
          overrideModelsGroup.add(entry.group);
        }

        entry.group.position.set(loc.position[0], loc.position[1], loc.position[2]);
        entry.group.rotation.y = loc.rotationY ?? defaultRotationsByLoc.get(loc.id) ?? 0;
        seenOverrideIds.add(loc.id);
      } else {
        if (defObjs) {
          for (const obj of defObjs) obj.visible = true;
          if (defObjs.length === 1) {
            defObjs[0].position.set(loc.position[0], loc.position[1], loc.position[2]);
            defObjs[0].rotation.y = loc.rotationY ?? defaultRotationsByLoc.get(loc.id) ?? 0;
          }
        }
        const existing = overrideModelsByLoc.get(loc.id);
        if (existing) {
          disposeOverrideEntry(existing);
          overrideModelsByLoc.delete(loc.id);
        }
      }
    }

    // Remove override models for deleted locations
    for (const [locId, entry] of overrideModelsByLoc.entries()) {
      if (!seenOverrideIds.has(locId)) {
        disposeOverrideEntry(entry);
        overrideModelsByLoc.delete(locId);
      }
    }

    if (isOverview) fitOverview(!isTransitioning);
  }

  // --- CAMERA FOCUS TRANSITIONS & INTERACTION ---
  let isTransitioning = false;
  const targetCamPos = new THREE.Vector3();
  const targetLookAt = new THREE.Vector3();
  const overviewBounds = new THREE.Box3();
  const overviewSize = new THREE.Vector3();

  function fitOverview(snap: boolean) {
    overviewBounds.copy(campusBounds);
    for (const anchor of labelAnchors) overviewBounds.expandByPoint(anchor);
    for (const objects of defaultBuildingObjectsByLoc.values()) {
      for (const object of objects) {
        if (object.visible) overviewBounds.expandByObject(object);
      }
    }
    overviewBounds.expandByObject(overrideModelsGroup);
    const distance = fitCampusOverview(
      overviewBounds,
      Math.max(container.clientWidth, 1),
      Math.max(container.clientHeight, 1),
      camera.fov,
      targetCamPos,
      targetLookAt,
    );
    controls.maxDistance = Math.max(210, distance * 1.12);
    camera.far = Math.max(550, controls.maxDistance + overviewBounds.getSize(overviewSize).length());
    camera.updateProjectionMatrix();
    if (snap) {
      camera.position.copy(targetCamPos);
      controls.target.copy(targetLookAt);
      controls.update();
    }
  }
  fitOverview(true);

  function setOverviewMode(next: boolean) {
    if (isOverview === next) return;
    isOverview = next;
    applyTimeOfDay(currentTimeNormalized);
  }

  // Cancel camera glide immediately when user interacts manually
  const onControlsStart = () => {
    isTransitioning = false;
  };
  controls.addEventListener('start', onControlsStart);

  function focusLocation(locationId: string) {
    const loc = activeLocations.find((l) => l.id === locationId);
    if (!loc) return;
    setOverviewMode(false);
    targetLookAt.set(...loc.lookAt);
    targetCamPos.set(...loc.cameraPos);
    if (camera.aspect < 0.95) {
      const pullScale = THREE.MathUtils.clamp(1.02 / Math.max(camera.aspect, 0.5), 1.0, 1.38);
      targetCamPos.sub(targetLookAt).multiplyScalar(pullScale).add(targetLookAt);
    }
    isTransitioning = true;
  }

  function resetOverview() {
    setOverviewMode(true);
    fitOverview(false);
    isTransitioning = true;
  }

  function getCameraView() {
    const r = (n: number) => Math.round(n * 10) / 10;
    return {
      cameraPos: [r(camera.position.x), r(camera.position.y), r(camera.position.z)] as [
        number,
        number,
        number,
      ],
      lookAt: [r(controls.target.x), r(controls.target.y), r(controls.target.z)] as [
        number,
        number,
        number,
      ],
    };
  }

  // --- RAYCAST CLICK ON 3D BUILDINGS & GROUND PICKING ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHitPoint = new THREE.Vector3();
  let pointerDownPos = { x: 0, y: 0 };
  let onSelectLocationCb: ((id: string | null) => void) | null = null;
  let groundPickCb: ((pos: [number, number, number]) => void) | null = null;

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 6) return; // Ignore orbit drags

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (groundPickCb) {
      if (raycaster.ray.intersectPlane(groundPlane, groundHitPoint)) {
        const r = (n: number) => Math.round(n * 10) / 10;
        const cb = groundPickCb;
        cb([r(groundHitPoint.x), 0, r(groundHitPoint.z)]);
      }
      return;
    }

    const hits = raycaster.intersectObjects(scene.children, true);
    for (const hit of hits) {
      let hidden = false;
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (!cur.visible) {
          hidden = true;
          break;
        }
        cur = cur.parent;
      }
      if (hidden) continue;

      const locId = hit.object.userData?.locationId as string | undefined;
      if (locId) {
        focusLocation(locId);
        onSelectLocationCb?.(locId);
        return;
      }
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // --- PRE-ALLOCATED MATH HELPERS (ZERO GC IN LOOP) ---
  const _proj = new THREE.Vector3();
  const _worldPos = new THREE.Vector3();
  const _panForward = new THREE.Vector3();
  const _panRight = new THREE.Vector3();
  const _panDelta = new THREE.Vector3();
  const _upAxis = new THREE.Vector3(0, 1, 0);
  const panInput = { x: 0, z: 0 };

  function applyCameraPan(rightAmount: number, forwardAmount: number) {
    if (rightAmount === 0 && forwardAmount === 0) return;
    isTransitioning = false;
    setOverviewMode(false);
    camera.getWorldDirection(_panForward);
    _panForward.y = 0;
    if (_panForward.lengthSq() < 1e-6) {
      _panForward.set(0, 0, -1);
    } else {
      _panForward.normalize();
    }
    _panRight.crossVectors(_panForward, _upAxis).normalize();

    _panDelta
      .set(0, 0, 0)
      .addScaledVector(_panRight, rightAmount)
      .addScaledVector(_panForward, forwardAmount);

    const appliedX = THREE.MathUtils.clamp(controls.target.x + _panDelta.x, -85, 85) - controls.target.x;
    const appliedZ = THREE.MathUtils.clamp(controls.target.z + _panDelta.z, -75, 75) - controls.target.z;
    controls.target.x += appliedX;
    controls.target.z += appliedZ;
    camera.position.x += appliedX;
    camera.position.z += appliedZ;
  }

  function setPanInput(dx: number, dz: number) {
    panInput.x = THREE.MathUtils.clamp(dx, -1, 1);
    panInput.z = THREE.MathUtils.clamp(dz, -1, 1);
    if (panInput.x !== 0 || panInput.z !== 0) {
      isTransitioning = false;
    }
  }

  function panStep(dx: number, dz: number) {
    const dist = camera.position.distanceTo(controls.target);
    const stepSize = THREE.MathUtils.clamp(dist * 0.09, 2.2, 7.5);
    applyCameraPan(dx * stepSize, dz * stepSize);
  }

  let labelsUpdaterCb: ((projections: FloatingLabelProjection[], overview: boolean) => void) | null = null;

  // --- RESIZE HANDLER (Container ResizeObserver + window resize for all devices) ---
  const onResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const nextAspect = w / h;
    camera.aspect = nextAspect;
    camera.fov = getResponsiveFov(nextAspect);
    camera.updateProjectionMatrix();
    if (isOverview) fitOverview(!isTransitioning);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  resizeObserver?.observe(container);

  // Pre-warm shaders (skip on software WebGL per skill)
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // --- ANIMATION LOOP (With Software WebGL pacing guard) ---
  let frameId = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  const flagAttr = flagMesh.geometry.attributes.position as THREE.BufferAttribute;
  const flagOrigZ = new Float32Array(flagAttr.count);
  for (let i = 0; i < flagAttr.count; i++) {
    flagOrigZ[i] = flagAttr.getZ(i);
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function tick() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    animateSports(elapsed);
    traffic.update(elapsed);

    // Gentle school pin & custom pins bobbing & slow spin
    const pinBody = schoolPin.userData.pinBody as THREE.Group | undefined;
    if (pinBody) {
      pinBody.position.y = 1.65 + Math.sin(elapsed * 2.4) * 0.28;
      pinBody.rotation.y = elapsed * 0.65;
    }
    for (let i = 0; i < overrideModelsGroup.children.length; i++) {
      const cPinBody = overrideModelsGroup.children[i].userData.pinBody as THREE.Group | undefined;
      if (cPinBody) {
        cPinBody.position.y = 1.25 + Math.sin(elapsed * 2.4 + i) * 0.22;
        cPinBody.rotation.y = elapsed * 0.65;
      }
    }

    // Gentle Thai flag flutter
    for (let i = 0; i < flagAttr.count; i++) {
      const fx = flagAttr.getX(i);
      const wave = Math.sin(elapsed * 4.5 - fx * 3.2) * 0.14 * (fx / 1.75);
      flagAttr.setZ(i, flagOrigZ[i] + wave);
    }
    flagAttr.needsUpdate = true;

    // Gentle cloud drift & soft starfield twinkle at night
    cloudGroup.children.forEach((cloud, idx) => {
      cloud.position.x += delta * (0.45 + idx * 0.08);
      if (cloud.position.x > 105) cloud.position.x = -105;
    });
    if (baseStarOpacity > 0.01) {
      starMat.opacity = baseStarOpacity * (0.88 + 0.12 * Math.sin(elapsed * 1.4));
      warmStarMat.opacity = baseWarmStarOpacity * (0.82 + 0.18 * Math.cos(elapsed * 1.9));
    }

    // Keyboard / D-pad directional camera panning
    if (panInput.x !== 0 || panInput.z !== 0) {
      const dist = camera.position.distanceTo(controls.target);
      const panSpeed = THREE.MathUtils.clamp(dist * 0.52, 18, 52);
      const len = Math.hypot(panInput.x, panInput.z) || 1;
      applyCameraPan((panInput.x / len) * panSpeed * delta, (panInput.z / len) * panSpeed * delta);
    }

    // Smooth exponentially damped camera glide
    if (isTransitioning) {
      const lambda = 4.8;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, lambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, lambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, lambda, delta);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.x, lambda, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.y, lambda, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.z, lambda, delta);

      if (
        camera.position.distanceTo(targetCamPos) < 0.2 &&
        controls.target.distanceTo(targetLookAt) < 0.15
      ) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetLookAt);
        isTransitioning = false;
      }
    }

    controls.update();
    if (isOverview && !isTransitioning && (
      camera.position.distanceToSquared(targetCamPos) > 0.04 ||
      controls.target.distanceToSquared(targetLookAt) > 0.04
    )) {
      setOverviewMode(false);
    }

    // Update 2D screen projections for floating Thai labels (zero allocations)
    if (labelsUpdaterCb) {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      for (let i = 0; i < activeLocations.length; i++) {
        const anchor = labelAnchors[i];
        _worldPos.copy(anchor);
        const dist = camera.position.distanceTo(_worldPos);
        _proj.copy(_worldPos).project(camera);

        const out = projectionsBuffer[i];
        out.visible = _proj.z >= -1 && _proj.z <= 1;
        out.x = ((_proj.x + 1) * 0.5) * cw;
        out.y = ((-_proj.y + 1) * 0.5) * ch;
        out.distance = dist;
      }
      labelsUpdaterCb(projectionsBuffer, isOverview);
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    focusLocation,
    resetOverview,
    setTimeOfDay: applyTimeOfDay,
    updateLocations,
    getCameraView,
    setGroundPickCallback: (cb) => {
      groundPickCb = cb;
    },
    setPanInput,
    panStep,
    setLabelsUpdater: (cb) => {
      labelsUpdaterCb = cb;
    },
    setOnSelectLocation: (cb) => {
      onSelectLocationCb = cb;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      clearOverrideModels();
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((t) => t.dispose());
      palette.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
