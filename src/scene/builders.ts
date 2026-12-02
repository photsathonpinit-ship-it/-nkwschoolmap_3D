import * as THREE from 'three';
import type { SceneMaterialPalette } from './materials';

export interface SchoolBuildingOptions {
  width: number;
  depth: number;
  floors?: 1 | 2 | 3;
  roofColor: number;
  roofType?: 'gable' | 'hip' | 'flat-vent';
  wallMat?: THREE.Material;
  hasCorridor?: boolean;
  corridorSide?: 'front' | 'back';
  isWooden?: boolean;
  hasMedicalCross?: boolean;
  locationId?: string;
}

/**
 * Helper to tag all child meshes with locationId for raycast clicking.
 */
export function tagLocation(group: THREE.Object3D, locationId?: string) {
  if (!locationId) return;
  group.userData.locationId = locationId;
  group.traverse((child) => {
    child.userData.locationId = locationId;
  });
}

/**
 * Composite 6-12 part Low-Poly Thai School Building
 */
export function createSchoolBuilding(
  opts: SchoolBuildingOptions,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const {
    width,
    depth,
    floors = 1,
    roofColor,
    roofType = 'hip',
    wallMat = palette.wallCreamMat,
    hasCorridor = true,
    corridorSide = 'front',
    isWooden = false,
    hasMedicalCross = false,
    locationId,
  } = opts;

  const group = new THREE.Group();
  const floorHeight = floors === 3 ? 6.4 : floors === 2 ? 4.4 : 2.7;
  const plinthH = 0.28;
  const trimMat = isWooden ? palette.woodDarkMat : palette.trimWhiteMat;
  const sillMat = isWooden ? palette.woodWallMat : palette.plinthMat;
  const skirtMat = isWooden ? palette.woodDarkMat : palette.plinthMat;

  // 1. Foundation Plinth (slightly wider than walls)
  const plinthGeo = new THREE.BoxGeometry(width + 0.5, plinthH, depth + 0.5);
  disposables.geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main Building Body
  const bodyW = width;
  const bodyD = hasCorridor ? depth * 0.78 : depth;
  const bodyZOffset = hasCorridor ? (corridorSide === 'front' ? -depth * 0.11 : depth * 0.11) : 0;

  const bodyGeo = new THREE.BoxGeometry(bodyW, floorHeight, bodyD);
  disposables.geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.set(0, plinthH + floorHeight / 2, bodyZOffset);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Decorative Base Skirt Trim (+ timber corner posts when wooden)
  const skirtGeo = new THREE.BoxGeometry(bodyW + 0.08, 0.25, bodyD + 0.08);
  disposables.geometries.push(skirtGeo);
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(0, plinthH + 0.125, bodyZOffset);
  skirt.receiveShadow = true;
  group.add(skirt);

  if (isWooden) {
    const cornerPostGeo = new THREE.BoxGeometry(0.18, floorHeight + 0.06, 0.18);
    disposables.geometries.push(cornerPostGeo);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(cornerPostGeo, palette.woodDarkMat);
        post.position.set(
          sx * (bodyW / 2 - 0.04),
          plinthH + floorHeight / 2,
          bodyZOffset + sz * (bodyD / 2 - 0.04)
        );
        post.castShadow = true;
        group.add(post);
      }
    }
  }

  // 4. Windows & Doors (front & back rows, 1, 2, or 3 floors with sills & mullions)
  const windowCount = Math.max(2, Math.floor(width / 2.6));
  const winW = 1.05;
  const winH = 0.92;
  const winGeo = new THREE.BoxGeometry(winW, winH, 0.12);
  const frameGeo = new THREE.BoxGeometry(winW + 0.2, winH + 0.2, 0.08);
  const sillGeo = new THREE.BoxGeometry(winW + 0.28, 0.09, 0.18);
  const mullionVGeo = new THREE.BoxGeometry(0.06, winH, 0.15);
  const mullionHGeo = new THREE.BoxGeometry(winW, 0.06, 0.15);
  disposables.geometries.push(winGeo, frameGeo, sillGeo, mullionVGeo, mullionHGeo);

  const floorLevels =
    floors === 3
      ? [plinthH + 1.35, plinthH + 3.25, plinthH + 5.15]
      : floors === 2
        ? [plinthH + 1.35, plinthH + 3.25]
        : [plinthH + 1.45];
  const frontZ = bodyZOffset + bodyD / 2;
  const backZ = bodyZOffset - bodyD / 2;

  for (const fy of floorLevels) {
    for (let i = 0; i < windowCount; i++) {
      const wx = -bodyW / 2 + ((i + 0.5) * bodyW) / windowCount;

      // Front window (or center door on ground floor)
      if (fy === floorLevels[0] && i === Math.floor(windowCount / 2)) {
        const doorFrameGeo = new THREE.BoxGeometry(1.26, 1.98, 0.1);
        const doorGeo = new THREE.BoxGeometry(1.06, 1.85, 0.14);
        disposables.geometries.push(doorFrameGeo, doorGeo);
        const doorFrame = new THREE.Mesh(doorFrameGeo, trimMat);
        doorFrame.position.set(wx, plinthH + 0.99, frontZ + 0.01);
        const door = new THREE.Mesh(doorGeo, palette.woodTrimMat);
        door.position.set(wx, plinthH + 0.92, frontZ + 0.03);
        group.add(doorFrame, door);
      } else {
        const frameF = new THREE.Mesh(frameGeo, trimMat);
        frameF.position.set(wx, fy, frontZ + 0.01);
        const winF = new THREE.Mesh(winGeo, palette.windowDayNightMat);
        winF.position.set(wx, fy, frontZ + 0.03);
        const sillF = new THREE.Mesh(sillGeo, sillMat);
        sillF.position.set(wx, fy - winH / 2 - 0.07, frontZ + 0.05);
        const mulVF = new THREE.Mesh(mullionVGeo, trimMat);
        mulVF.position.set(wx, fy, frontZ + 0.035);
        const mulHF = new THREE.Mesh(mullionHGeo, trimMat);
        mulHF.position.set(wx, fy + 0.12, frontZ + 0.035);
        group.add(frameF, winF, sillF, mulVF, mulHF);
      }

      // Back window
      const frameB = new THREE.Mesh(frameGeo, trimMat);
      frameB.position.set(wx, fy, backZ - 0.01);
      const winB = new THREE.Mesh(winGeo, palette.windowDayNightMat);
      winB.position.set(wx, fy, backZ - 0.03);
      const sillB = new THREE.Mesh(sillGeo, sillMat);
      sillB.position.set(wx, fy - winH / 2 - 0.07, backZ - 0.05);
      const mulVB = new THREE.Mesh(mullionVGeo, trimMat);
      mulVB.position.set(wx, fy, backZ - 0.035);
      group.add(frameB, winB, sillB, mulVB);
    }
  }

  // Horizontal story slab trim bands on 2F/3F bodies so each floor is clearly delineated
  if (floors >= 2) {
    const bandGeo = new THREE.BoxGeometry(bodyW + 0.14, 0.14, bodyD + 0.14);
    disposables.geometries.push(bandGeo);
    const bandOffsets = floors === 3 ? [2.25, 4.15] : [2.25];
    for (const bo of bandOffsets) {
      const band = new THREE.Mesh(bandGeo, skirtMat);
      band.position.set(0, plinthH + bo, bodyZOffset);
      group.add(band);
    }
  }

  // 5. Thai School Open Corridor / Balcony Pillars & Railings
  if (hasCorridor) {
    const colCount = Math.max(3, Math.floor(width / 3.4) + 1);
    const colZ = corridorSide === 'front' ? depth / 2 - 0.25 : -depth / 2 + 0.25;
    const colGeo = new THREE.BoxGeometry(0.24, floorHeight, 0.24);
    disposables.geometries.push(colGeo);

    for (let i = 0; i < colCount; i++) {
      const cx = -width / 2 + 0.35 + (i * (width - 0.7)) / (colCount - 1);
      const col = new THREE.Mesh(colGeo, trimMat);
      col.position.set(cx, plinthH + floorHeight / 2, colZ);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }

    // Ground corridor balustrade or multi-story balcony decks + railings + dark handrail top
    if (floors >= 2) {
      const deckGeo = new THREE.BoxGeometry(width + 0.1, 0.18, depth * 0.24);
      const railGeo = new THREE.BoxGeometry(width - 0.4, 0.62, 0.1);
      const capGeo = new THREE.BoxGeometry(width - 0.34, 0.08, 0.14);
      disposables.geometries.push(deckGeo, railGeo, capGeo);

      const upperDeckOffsets = floors === 3 ? [2.25, 4.15] : [2.25];
      for (const offset of upperDeckOffsets) {
        const deck = new THREE.Mesh(deckGeo, sillMat);
        deck.position.set(0, plinthH + offset, colZ * 0.72);
        deck.castShadow = true;
        deck.receiveShadow = true;

        const rail = new THREE.Mesh(railGeo, trimMat);
        rail.position.set(0, plinthH + offset + 0.38, colZ);
        rail.castShadow = true;

        const cap = new THREE.Mesh(capGeo, palette.woodTrimMat);
        cap.position.set(0, plinthH + offset + 0.71, colZ);
        group.add(deck, rail, cap);
      }
    } else {
      const lowRailGeo = new THREE.BoxGeometry(width - 0.6, 0.44, 0.1);
      const lowCapGeo = new THREE.BoxGeometry(width - 0.54, 0.07, 0.14);
      disposables.geometries.push(lowRailGeo, lowCapGeo);
      const lowRail = new THREE.Mesh(lowRailGeo, trimMat);
      lowRail.position.set(0, plinthH + 0.28, colZ);
      const lowCap = new THREE.Mesh(lowCapGeo, palette.woodTrimMat);
      lowCap.position.set(0, plinthH + 0.52, colZ);
      group.add(lowRail, lowCap);
    }
  }

  // 6. Roof Assembly (Hip / Gable / Flat-Vent) with matte-satin finish so ribs don't glare
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.58,
    metalness: 0.06,
    flatShading: true,
  });
  disposables.materials.push(roofMat);

  const roofBaseY = plinthH + floorHeight;
  const overhang = 0.7;
  const rw = width + overhang;
  const rd = depth + overhang;
  const roofH = Math.min(2.6, Math.max(1.3, Math.min(rw, rd) * 0.34));

  // Eave fascia board
  const eaveGeo = new THREE.BoxGeometry(rw + 0.1, 0.16, rd + 0.1);
  disposables.geometries.push(eaveGeo);
  const eave = new THREE.Mesh(eaveGeo, trimMat);
  eave.position.y = roofBaseY + 0.08;
  eave.castShadow = true;
  eave.receiveShadow = true;
  group.add(eave);

  if (hasMedicalCross) {
    const signBoardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.02,
    });
    const redCrossMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.04,
    });
    const signBackGeo = new THREE.BoxGeometry(1.42, 0.92, 0.12);
    const signFaceGeo = new THREE.BoxGeometry(1.22, 0.74, 0.14);
    const crossHGeo = new THREE.BoxGeometry(0.5, 0.16, 0.17);
    const crossVGeo = new THREE.BoxGeometry(0.16, 0.5, 0.17);
    disposables.materials.push(signBoardMat, redCrossMat);
    disposables.geometries.push(signBackGeo, signFaceGeo, crossHGeo, crossVGeo);

    const signZ = rd / 2 + 0.08;
    const signY = roofBaseY + 0.32;
    const signBack = new THREE.Mesh(signBackGeo, palette.woodDarkMat);
    signBack.position.set(0, signY, signZ);
    const signFace = new THREE.Mesh(signFaceGeo, signBoardMat);
    signFace.position.set(0, signY, signZ + 0.02);
    const crossH = new THREE.Mesh(crossHGeo, redCrossMat);
    crossH.position.set(0, signY, signZ + 0.03);
    const crossV = new THREE.Mesh(crossVGeo, redCrossMat);
    crossV.position.set(0, signY, signZ + 0.03);
    group.add(signBack, signFace, crossH, crossV);
  }

  if (roofType === 'flat-vent') {
    const capGeo = new THREE.BoxGeometry(rw, 0.45, rd);
    disposables.geometries.push(capGeo);
    const cap = new THREE.Mesh(capGeo, roofMat);
    cap.position.y = roofBaseY + 0.38;
    cap.castShadow = true;
    cap.receiveShadow = true;
    cap.userData.isRoof = true;
    group.add(cap);

    // Clerestory ridge vent
    const ventGeo = new THREE.BoxGeometry(rw * 0.75, 0.42, rd * 0.28);
    disposables.geometries.push(ventGeo);
    const vent = new THREE.Mesh(ventGeo, palette.trimWhiteMat);
    vent.position.y = roofBaseY + 0.75;
    vent.castShadow = true;
    group.add(vent);
  } else if (roofType === 'gable') {
    const shape = new THREE.Shape();
    shape.moveTo(-rd / 2, 0);
    shape.lineTo(0, roofH);
    shape.lineTo(rd / 2, 0);
    shape.closePath();

    const gableGeo = new THREE.ExtrudeGeometry(shape, {
      depth: rw,
      bevelEnabled: false,
    });
    // Rotate so extrusion runs along X axis
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-rw / 2, roofBaseY + 0.12, 0);
    gableGeo.computeVertexNormals();
    disposables.geometries.push(gableGeo);

    const gableMesh = new THREE.Mesh(gableGeo, roofMat);
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    gableMesh.userData.isRoof = true;
    group.add(gableMesh);

    // Ridge beam
    const ridgeGeo = new THREE.BoxGeometry(rw + 0.14, 0.16, 0.22);
    disposables.geometries.push(ridgeGeo);
    const ridge = new THREE.Mesh(ridgeGeo, trimMat);
    ridge.position.y = roofBaseY + roofH + 0.12;
    group.add(ridge);
  } else {
    // Hip roof built cleanly as a beveled/tapered prism via custom BufferGeometry
    const hw = rw / 2;
    const hd = rd / 2;
    const ridgeInset = Math.min(hw * 0.65, hd * 0.85);
    const rx = Math.max(0.2, hw - ridgeInset);
    const rz = Math.max(0.2, hd - ridgeInset);
    const isWide = rw >= rd;
    const topX = isWide ? rx : 0.15;
    const topZ = isWide ? 0.15 : rz;

    const vertices = new Float32Array([
      // Bottom rectangle: 0:(-hw,-hd), 1:(hw,-hd), 2:(hw,hd), 3:(-hw,hd)
      // Top ridge rectangle: 4:(-topX,-topZ), 5:(topX,-topZ), 6:(topX,topZ), 7:(-topX,topZ)
      // North slope (0, 1, 5, 4)
      -hw, 0, -hd,   hw, 0, -hd,   topX, roofH, -topZ,
      -hw, 0, -hd,   topX, roofH, -topZ,  -topX, roofH, -topZ,
      // South slope (2, 3, 7, 6)
      hw, 0, hd,   -hw, 0, hd,   -topX, roofH, topZ,
      hw, 0, hd,   -topX, roofH, topZ,   topX, roofH, topZ,
      // West slope (3, 0, 4, 7)
      -hw, 0, hd,   -hw, 0, -hd,   -topX, roofH, -topZ,
      -hw, 0, hd,   -topX, roofH, -topZ,   -topX, roofH, topZ,
      // East slope (1, 2, 6, 5)
      hw, 0, -hd,   hw, 0, hd,   topX, roofH, topZ,
      hw, 0, -hd,   topX, roofH, topZ,   topX, roofH, -topZ,
      // Top cap (4, 5, 6, 7)
      -topX, roofH, -topZ,  topX, roofH, -topZ,  topX, roofH, topZ,
      -topX, roofH, -topZ,  topX, roofH, topZ,   -topX, roofH, topZ,
    ]);

    const hipGeo = new THREE.BufferGeometry();
    hipGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    const hipUvs = new Float32Array((vertices.length / 3) * 2);
    for (let i = 0; i < vertices.length / 3; i++) {
      hipUvs[i * 2] = (vertices[i * 3] + hw) / Math.max(rw, 1);
      hipUvs[i * 2 + 1] = (vertices[i * 3 + 2] + hd) / Math.max(rd, 1);
    }
    hipGeo.setAttribute('uv', new THREE.BufferAttribute(hipUvs, 2));
    hipGeo.computeVertexNormals();
    hipGeo.translate(0, roofBaseY + 0.12, 0);
    disposables.geometries.push(hipGeo);

    const hipMesh = new THREE.Mesh(hipGeo, roofMat);
    hipMesh.castShadow = true;
    hipMesh.receiveShadow = true;
    hipMesh.userData.isRoof = true;
    group.add(hipMesh);

    const ridgeGeo = new THREE.BoxGeometry(topX * 2 + 0.16, 0.14, topZ * 2 + 0.16);
    disposables.geometries.push(ridgeGeo);
    const ridge = new THREE.Mesh(ridgeGeo, trimMat);
    ridge.position.y = roofBaseY + roofH + 0.14;
    group.add(ridge);
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * 2-Story Thai-Style Wooden Stilt House with Ground-Floor Storage Room (เรือนไทยไม้ 2 ชั้น ด้านล่างเป็นที่เก็บของ — สหกรณ์)
 */
export function createThaiWoodenStiltHouse(
  opts: { width: number; depth: number; roofColor: number; locationId?: string },
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const { width, depth, roofColor, locationId } = opts;
  const group = new THREE.Group();

  const plinthH = 0.22;
  const groundH = 2.34;
  const deckY = plinthH + groundH; // 2.56
  const deckThick = 0.18;
  const upperBaseY = deckY + deckThick; // 2.74
  const upperH = 2.28;
  const roofBaseY = upperBaseY + upperH; // 5.02

  // 1. Concrete Foundation Pad
  const plinthGeo = new THREE.BoxGeometry(width + 0.65, plinthH, depth + 0.65);
  disposables.geometries.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Ground-Floor Storage Room (ชั้นล่างเป็นที่เก็บของ — recessed inside perimeter wooden stilts)
  const storW = width * 0.62;
  const storD = depth * 0.78;
  const storX = -width * 0.14;
  const storEastX = storX + storW / 2;

  const storBodyGeo = new THREE.BoxGeometry(storW, groundH, storD);
  disposables.geometries.push(storBodyGeo);
  const storBody = new THREE.Mesh(storBodyGeo, palette.woodWallMat);
  storBody.position.set(storX, plinthH + groundH / 2, 0);
  storBody.castShadow = true;
  storBody.receiveShadow = true;
  group.add(storBody);

  // Storage timber base & top trim bands
  const storBandGeo = new THREE.BoxGeometry(storW + 0.1, 0.16, storD + 0.1);
  disposables.geometries.push(storBandGeo);
  for (const sy of [plinthH + 0.08, deckY - 0.08]) {
    const band = new THREE.Mesh(storBandGeo, palette.woodDarkMat);
    band.position.set(storX, sy, 0);
    group.add(band);
  }

  // Double Wooden Storage Doors with Z-braces on East (+X) front wall
  const storDoorFrameGeo = new THREE.BoxGeometry(0.1, 1.88, 1.56);
  const storDoorLeafGeo = new THREE.BoxGeometry(0.12, 1.74, 0.68);
  const storDoorBraceGeo = new THREE.BoxGeometry(0.14, 0.08, 0.62);
  const metalLatchGeo = new THREE.BoxGeometry(0.16, 0.18, 0.1);
  disposables.geometries.push(storDoorFrameGeo, storDoorLeafGeo, storDoorBraceGeo, metalLatchGeo);

  for (const dz of [-2.45, 2.15]) {
    const dFrame = new THREE.Mesh(storDoorFrameGeo, palette.woodDarkMat);
    dFrame.position.set(storEastX + 0.02, plinthH + 0.94, dz);
    group.add(dFrame);

    for (const leafSide of [-1, 1]) {
      const leaf = new THREE.Mesh(storDoorLeafGeo, palette.woodTrimMat);
      leaf.position.set(storEastX + 0.04, plinthH + 0.9, dz + leafSide * 0.36);
      const braceTop = new THREE.Mesh(storDoorBraceGeo, palette.woodDarkMat);
      braceTop.position.set(storEastX + 0.055, plinthH + 1.48, dz + leafSide * 0.36);
      const braceBot = new THREE.Mesh(storDoorBraceGeo, palette.woodDarkMat);
      braceBot.position.set(storEastX + 0.055, plinthH + 0.36, dz + leafSide * 0.36);
      const latch = new THREE.Mesh(metalLatchGeo, palette.metalPoleMat);
      latch.position.set(storEastX + 0.06, plinthH + 0.92, dz + leafSide * 0.06);
      group.add(leaf, braceTop, braceBot, latch);
    }
  }

  // Louvered Wooden Ventilation Panels high on the Storage Room walls
  const ventFrameGeo = new THREE.BoxGeometry(0.08, 0.44, 1.15);
  const ventSlatGeo = new THREE.BoxGeometry(0.11, 0.05, 1.0);
  disposables.geometries.push(ventFrameGeo, ventSlatGeo);
  for (const vz of [-4.15, -0.15, 4.15]) {
    const vFrame = new THREE.Mesh(ventFrameGeo, palette.woodDarkMat);
    vFrame.position.set(storEastX + 0.02, plinthH + 1.78, vz);
    group.add(vFrame);
    for (let sl = -1; sl <= 1; sl++) {
      const slat = new THREE.Mesh(ventSlatGeo, palette.woodTrimMat);
      slat.position.set(storEastX + 0.035, plinthH + 1.78 + sl * 0.11, vz);
      group.add(slat);
    }
  }

  // Wooden Storage Crates & Supply Shelf under the East Stilt Porch
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xc28a4e,
    map: palette.woodPlankTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const crateBigGeo = new THREE.BoxGeometry(0.68, 0.56, 0.68);
  const crateSmallGeo = new THREE.BoxGeometry(0.5, 0.44, 0.52);
  const shelfLegGeo = new THREE.BoxGeometry(0.08, 1.05, 0.08);
  const shelfPlankGeo = new THREE.BoxGeometry(0.56, 0.07, 1.45);
  disposables.materials.push(crateMat);
  disposables.geometries.push(crateBigGeo, crateSmallGeo, shelfLegGeo, shelfPlankGeo);

  const crateSpots: [number, number, number, boolean][] = [
    [storEastX + 0.52, plinthH + 0.28, -4.15, true],
    [storEastX + 0.56, plinthH + 0.28, -3.4, true],
    [storEastX + 0.54, plinthH + 0.78, -3.82, false],
    [storEastX + 0.52, plinthH + 0.22, -0.25, false],
  ];
  for (const [cx, cy, cz, isBig] of crateSpots) {
    const crate = new THREE.Mesh(isBig ? crateBigGeo : crateSmallGeo, crateMat);
    crate.position.set(cx, cy, cz);
    crate.rotation.y = (cz * 0.23) % 0.35;
    crate.castShadow = true;
    crate.receiveShadow = true;
    group.add(crate);
  }

  // Wooden Storage Rack beside south storage bay
  const rackX = storEastX + 0.46;
  const rackZ = 4.05;
  for (const lx of [-0.22, 0.22]) {
    for (const lz of [-0.65, 0.65]) {
      const leg = new THREE.Mesh(shelfLegGeo, palette.woodDarkMat);
      leg.position.set(rackX + lx, plinthH + 0.525, rackZ + lz);
      group.add(leg);
    }
  }
  for (const py of [plinthH + 0.42, plinthH + 0.96]) {
    const plank = new THREE.Mesh(shelfPlankGeo, palette.woodWallMat);
    plank.position.set(rackX, py, rackZ);
    plank.castShadow = true;
    group.add(plank);
  }

  // 3. Stout Thai Wooden Columns & Concrete Pier Footings (เสาไม้เรือนไทย)
  const bayZ = [
    -depth / 2 + 0.48,
    -depth * 0.28,
    -depth * 0.09,
    depth * 0.1,
    depth * 0.29,
    depth / 2 - 0.48,
  ];
  const footingGeo = new THREE.BoxGeometry(0.36, 0.16, 0.36);
  const stiltPostGeo = new THREE.CylinderGeometry(0.11, 0.14, groundH + 0.06, 8);
  const fullPostGeo = new THREE.CylinderGeometry(0.1, 0.135, groundH + deckThick + upperH, 8);
  disposables.geometries.push(footingGeo, stiltPostGeo, fullPostGeo);

  const westPostX = -width / 2 + 0.26;
  const midPostX = storEastX + 0.04;
  const eastVerandaX = width / 2 - 0.22;

  for (const bz of bayZ) {
    for (const bx of [westPostX, midPostX, eastVerandaX]) {
      const foot = new THREE.Mesh(footingGeo, palette.plinthMat);
      foot.position.set(bx, plinthH + 0.08, bz);
      group.add(foot);

      const isFullHeight = bx === eastVerandaX || bx === westPostX;
      const post = new THREE.Mesh(isFullHeight ? fullPostGeo : stiltPostGeo, palette.woodDarkMat);
      post.position.set(
        bx,
        plinthH + (isFullHeight ? (groundH + deckThick + upperH) / 2 : groundH / 2),
        bz
      );
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);
    }
  }

  // 4. Second-Floor Timber Deck, Floor Joists, Veranda Balustrade & Exterior Wooden Staircase
  const deckGeo = new THREE.BoxGeometry(width + 0.42, deckThick, depth + 0.34);
  const deckTrimGeo = new THREE.BoxGeometry(width + 0.5, 0.12, depth + 0.42);
  disposables.geometries.push(deckGeo, deckTrimGeo);

  const deck = new THREE.Mesh(deckGeo, palette.woodWallMat);
  deck.position.set(0, deckY + deckThick / 2, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  const deckTrim = new THREE.Mesh(deckTrimGeo, palette.woodDarkMat);
  deckTrim.position.set(0, deckY + 0.04, 0);
  group.add(deck, deckTrim);

  // Veranda Balustrade along East (+X) edge, leaving opening for stairs at z = +2.65
  const stairZ = 2.65;
  const stairGapHalf = 0.72;
  const railSpans: [number, number][] = [
    [-depth / 2 + 0.48, stairZ - stairGapHalf],
    [stairZ + stairGapHalf, depth / 2 - 0.48],
  ];
  const handrailCapGeo = new THREE.BoxGeometry(0.14, 0.08, 1.0);
  const balusterGeo = new THREE.BoxGeometry(0.06, 0.7, 0.06);
  const bottomRailGeo = new THREE.BoxGeometry(0.1, 0.07, 1.0);
  disposables.geometries.push(handrailCapGeo, balusterGeo, bottomRailGeo);

  for (const [zStart, zEnd] of railSpans) {
    const len = zEnd - zStart;
    const zCenter = (zStart + zEnd) / 2;
    const topCap = new THREE.Mesh(handrailCapGeo, palette.woodDarkMat);
    topCap.scale.z = len;
    topCap.position.set(eastVerandaX, upperBaseY + 0.78, zCenter);
    topCap.castShadow = true;

    const botRail = new THREE.Mesh(bottomRailGeo, palette.woodDarkMat);
    botRail.scale.z = len;
    botRail.position.set(eastVerandaX, upperBaseY + 0.14, zCenter);
    group.add(topCap, botRail);

    const balCount = Math.max(3, Math.floor(len / 0.38));
    for (let bi = 0; bi <= balCount; bi++) {
      const bz = THREE.MathUtils.lerp(zStart + 0.12, zEnd - 0.12, bi / balCount);
      const bal = new THREE.Mesh(balusterGeo, palette.woodLightMat);
      bal.position.set(eastVerandaX, upperBaseY + 0.44, bz);
      group.add(bal);
    }
  }

  // South & North end veranda railings
  const endRailLen = eastVerandaX - storEastX;
  const endRailGeo = new THREE.BoxGeometry(endRailLen, 0.08, 0.12);
  disposables.geometries.push(endRailGeo);
  for (const endZ of [-depth / 2 + 0.48, depth / 2 - 0.48]) {
    const endRail = new THREE.Mesh(endRailGeo, palette.woodDarkMat);
    endRail.position.set((eastVerandaX + storEastX) / 2, upperBaseY + 0.78, endZ);
    group.add(endRail);
    for (let bi = 1; bi <= 3; bi++) {
      const bx = THREE.MathUtils.lerp(storEastX, eastVerandaX, bi / 4);
      const bal = new THREE.Mesh(balusterGeo, palette.woodLightMat);
      bal.position.set(bx, upperBaseY + 0.44, endZ);
      group.add(bal);
    }
  }

  // Exterior Wooden Staircase on East front (descending from veranda down to ground courtyard)
  const stairSteps = 8;
  const stairRun = 1.85;
  const stairWidth = 1.24;
  const treadGeo = new THREE.BoxGeometry(0.32, 0.07, stairWidth);
  const stringerLen = Math.hypot(stairRun, upperBaseY - plinthH);
  const stairAngle = Math.atan2(upperBaseY - plinthH, stairRun);
  const stringerGeo = new THREE.BoxGeometry(stringerLen, 0.14, 0.09);
  const stairRailGeo = new THREE.BoxGeometry(stringerLen + 0.15, 0.07, 0.09);
  const newelGeo = new THREE.BoxGeometry(0.11, 0.92, 0.11);
  disposables.geometries.push(treadGeo, stringerGeo, stairRailGeo, newelGeo);

  for (let si = 0; si < stairSteps; si++) {
    const frac = (si + 0.5) / stairSteps;
    const sx = eastVerandaX + 0.16 + frac * stairRun;
    const sy = THREE.MathUtils.lerp(upperBaseY - 0.04, plinthH + 0.12, frac);
    const tread = new THREE.Mesh(treadGeo, palette.woodWallMat);
    tread.position.set(sx, sy, stairZ);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }
  const midStairX = eastVerandaX + 0.16 + stairRun / 2;
  const midStairY = (upperBaseY + plinthH) / 2;
  for (const side of [-1, 1]) {
    const sz = stairZ + side * (stairWidth / 2 + 0.03);
    const stringer = new THREE.Mesh(stringerGeo, palette.woodDarkMat);
    stringer.position.set(midStairX, midStairY - 0.06, sz);
    stringer.rotation.z = -stairAngle;
    stringer.castShadow = true;

    const handRail = new THREE.Mesh(stairRailGeo, palette.woodDarkMat);
    handRail.position.set(midStairX, midStairY + 0.72, sz);
    handRail.rotation.z = -stairAngle;

    const botNewel = new THREE.Mesh(newelGeo, palette.woodDarkMat);
    botNewel.position.set(eastVerandaX + 0.16 + stairRun, plinthH + 0.46, sz);
    group.add(stringer, handRail, botNewel);
  }

  // 5. Upper-Floor Thai Wooden House (ตัวเรือนชั้นบน ฝาปะกนไม้สัก & หน้าต่างบานเปิด)
  const upperW = width * 0.64;
  const upperD = depth * 0.84;
  const upperX = -width * 0.15;
  const upperEastX = upperX + upperW / 2;
  const upperWestX = upperX - upperW / 2;

  const upperBodyGeo = new THREE.BoxGeometry(upperW, upperH, upperD);
  disposables.geometries.push(upperBodyGeo);
  const upperBody = new THREE.Mesh(upperBodyGeo, palette.woodWallMat);
  upperBody.position.set(upperX, upperBaseY + upperH / 2, 0);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  group.add(upperBody);

  // Thai ฝาปะกน timber panel framing strips (horizontal rails + vertical stiles)
  const hRailGeo = new THREE.BoxGeometry(upperW + 0.08, 0.1, upperD + 0.08);
  const vStileGeo = new THREE.BoxGeometry(0.08, upperH, 0.08);
  disposables.geometries.push(hRailGeo, vStileGeo);
  for (const ry of [upperBaseY + 0.42, upperBaseY + upperH - 0.12]) {
    const rail = new THREE.Mesh(hRailGeo, palette.woodDarkMat);
    rail.position.set(upperX, ry, 0);
    group.add(rail);
  }
  for (const sz of [-upperD / 2, -upperD * 0.25, 0, upperD * 0.25, upperD / 2]) {
    for (const sx of [upperWestX, upperEastX]) {
      const stile = new THREE.Mesh(vStileGeo, palette.woodDarkMat);
      stile.position.set(sx, upperBaseY + upperH / 2, sz);
      group.add(stile);
    }
  }

  // Upper entrance door on East veranda wall
  const upDoorFrameGeo = new THREE.BoxGeometry(0.1, 1.85, 1.32);
  const upDoorGeo = new THREE.BoxGeometry(0.12, 1.72, 1.12);
  disposables.geometries.push(upDoorFrameGeo, upDoorGeo);
  const upDoorFrame = new THREE.Mesh(upDoorFrameGeo, palette.woodDarkMat);
  upDoorFrame.position.set(upperEastX + 0.02, upperBaseY + 0.92, 0.25);
  const upDoor = new THREE.Mesh(upDoorGeo, palette.woodTrimMat);
  upDoor.position.set(upperEastX + 0.04, upperBaseY + 0.88, 0.25);
  group.add(upDoorFrame, upDoor);

  // Thai Shuttered Wooden Windows (หน้าต่างไม้เรือนไทยบานเปิด) along East & West upper walls
  const uWinFrameGeo = new THREE.BoxGeometry(0.09, 1.18, 0.94);
  const uWinGlassGeo = new THREE.BoxGeometry(0.11, 0.98, 0.74);
  const shutterGeo = new THREE.BoxGeometry(0.07, 1.0, 0.34);
  disposables.geometries.push(uWinFrameGeo, uWinGlassGeo, shutterGeo);

  const winZList = [-4.1, -1.85, 2.2, 4.35];
  for (const wz of winZList) {
    // East veranda windows
    const wfE = new THREE.Mesh(uWinFrameGeo, palette.woodDarkMat);
    wfE.position.set(upperEastX + 0.02, upperBaseY + 1.25, wz);
    const wgE = new THREE.Mesh(uWinGlassGeo, palette.windowDayNightMat);
    wgE.position.set(upperEastX + 0.04, upperBaseY + 1.25, wz);
    group.add(wfE, wgE);
    for (const sSide of [-1, 1]) {
      const sh = new THREE.Mesh(shutterGeo, palette.woodDarkMat);
      sh.position.set(upperEastX + 0.07, upperBaseY + 1.25, wz + sSide * 0.56);
      group.add(sh);
    }

    // West rear windows
    const wfW = new THREE.Mesh(uWinFrameGeo, palette.woodDarkMat);
    wfW.position.set(upperWestX - 0.02, upperBaseY + 1.25, wz);
    const wgW = new THREE.Mesh(uWinGlassGeo, palette.windowDayNightMat);
    wgW.position.set(upperWestX - 0.04, upperBaseY + 1.25, wz);
    group.add(wfW, wgW);
  }

  // Diagonal Thai wooden eaves brackets (คันทวย / ไม้ค้ำยันชายคา) along East veranda
  const bracketGeo = new THREE.BoxGeometry(0.76, 0.09, 0.09);
  disposables.geometries.push(bracketGeo);
  for (const bz of bayZ) {
    const br = new THREE.Mesh(bracketGeo, palette.woodDarkMat);
    br.position.set(eastVerandaX + 0.24, roofBaseY - 0.26, bz);
    br.rotation.z = 0.62;
    group.add(br);
  }

  // 6. Steep Thai Gable Roof (หลังคาจั่วเรือนไทย) + East Porch Cross-Gable + ปั้นลม & กาแล
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.58,
    metalness: 0.06,
    flatShading: true,
  });
  disposables.materials.push(roofMat);

  const rw = width + 1.55;
  const rd = depth + 1.35;
  const roofH = 2.65;

  // Main N-S pitched roof planes (extruded along Z)
  const mainShape = new THREE.Shape();
  mainShape.moveTo(-rw / 2, 0);
  mainShape.lineTo(0, roofH);
  mainShape.lineTo(rw / 2, 0);
  mainShape.lineTo(rw / 2 - 0.22, 0);
  mainShape.lineTo(0, roofH - 0.22);
  mainShape.lineTo(-rw / 2 + 0.22, 0);
  mainShape.closePath();

  const mainRoofGeo = new THREE.ExtrudeGeometry(mainShape, {
    depth: rd,
    bevelEnabled: false,
  });
  mainRoofGeo.translate(0, roofBaseY - 0.04, -rd / 2);
  mainRoofGeo.computeVertexNormals();
  disposables.geometries.push(mainRoofGeo);

  const mainRoofMesh = new THREE.Mesh(mainRoofGeo, roofMat);
  mainRoofMesh.castShadow = true;
  mainRoofMesh.receiveShadow = true;
  mainRoofMesh.userData.isRoof = true;
  group.add(mainRoofMesh);

  // Wooden Gable Tympanum infill triangles at North & South ends (หน้าจั่วไม้)
  const gableTriShape = new THREE.Shape();
  gableTriShape.moveTo(-rw / 2 + 0.32, 0);
  gableTriShape.lineTo(0, roofH - 0.16);
  gableTriShape.lineTo(rw / 2 - 0.32, 0);
  gableTriShape.closePath();
  const gableTriGeo = new THREE.ExtrudeGeometry(gableTriShape, {
    depth: rd - 0.45,
    bevelEnabled: false,
  });
  gableTriGeo.translate(0, roofBaseY - 0.04, -(rd - 0.45) / 2);
  gableTriGeo.computeVertexNormals();
  disposables.geometries.push(gableTriGeo);
  const gableTriMesh = new THREE.Mesh(gableTriGeo, palette.woodLightMat);
  gableTriMesh.castShadow = true;
  group.add(gableTriMesh);

  // Main Ridge Beam (สันหลังคา)
  const mainRidgeGeo = new THREE.BoxGeometry(0.2, 0.2, rd + 0.25);
  disposables.geometries.push(mainRidgeGeo);
  const mainRidge = new THREE.Mesh(mainRidgeGeo, palette.woodDarkMat);
  mainRidge.position.set(0, roofBaseY + roofH - 0.02, 0);
  group.add(mainRidge);

  // ปั้นลม (Dark-wood bargeboards) & กาแล (Crossed Thai Roof Finials) at North & South gables
  const slopeLen = Math.hypot(rw / 2 + 0.14, roofH + 0.05);
  const slopeAngle = Math.atan2(roofH, rw / 2);
  const bargeGeo = new THREE.BoxGeometry(slopeLen, 0.18, 0.14);
  const kalaeGeo = new THREE.BoxGeometry(0.11, 0.88, 0.09);
  disposables.geometries.push(bargeGeo, kalaeGeo);

  for (const endSide of [-1, 1]) {
    const gz = endSide * (rd / 2 + 0.02);
    for (const sSide of [-1, 1]) {
      const barge = new THREE.Mesh(bargeGeo, palette.woodDarkMat);
      barge.position.set(sSide * (rw / 4), roofBaseY + roofH / 2 - 0.02, gz);
      barge.rotation.z = -sSide * slopeAngle;
      barge.castShadow = true;
      group.add(barge);

      // กาแล crossed wooden peak horns
      const kalae = new THREE.Mesh(kalaeGeo, palette.woodDarkMat);
      kalae.position.set(sSide * 0.12, roofBaseY + roofH + 0.18, gz);
      kalae.rotation.z = -sSide * 0.46;
      group.add(kalae);
    }
  }

  // East Porch Cross-Gable (มุขจั่วหน้าเรือนไทย) projecting over central veranda
  const porchW = 4.3;
  const porchD = 3.25;
  const porchH = 1.85;
  const porchZ = 0.25;
  const porchBaseY = roofBaseY - 0.12;
  const porchStartX = width * 0.24;
  const porchShape = new THREE.Shape();
  porchShape.moveTo(-porchW / 2, 0);
  porchShape.lineTo(0, porchH);
  porchShape.lineTo(porchW / 2, 0);
  porchShape.closePath();

  const porchRoofGeo = new THREE.ExtrudeGeometry(porchShape, {
    depth: porchD,
    bevelEnabled: false,
  });
  porchRoofGeo.rotateY(Math.PI / 2);
  porchRoofGeo.translate(porchStartX, porchBaseY, porchZ);
  porchRoofGeo.computeVertexNormals();
  disposables.geometries.push(porchRoofGeo);

  const porchRoofMesh = new THREE.Mesh(porchRoofGeo, roofMat);
  porchRoofMesh.castShadow = true;
  porchRoofMesh.receiveShadow = true;
  porchRoofMesh.userData.isRoof = true;
  group.add(porchRoofMesh);

  // Porch East gable bargeboards & small กาแล
  const pSlopeLen = Math.hypot(porchW / 2 + 0.1, porchH);
  const pSlopeAng = Math.atan2(porchH, porchW / 2);
  const pBargeGeo = new THREE.BoxGeometry(0.12, 0.14, pSlopeLen);
  const pKalaeGeo = new THREE.BoxGeometry(0.08, 0.62, 0.09);
  disposables.geometries.push(pBargeGeo, pKalaeGeo);

  const porchFrontX = porchStartX + porchD + 0.02;
  for (const sSide of [-1, 1]) {
    const pBarge = new THREE.Mesh(pBargeGeo, palette.woodDarkMat);
    pBarge.position.set(porchFrontX, porchBaseY + porchH / 2, porchZ + sSide * (porchW / 4));
    pBarge.rotation.x = sSide * pSlopeAng;
    group.add(pBarge);

    const pKalae = new THREE.Mesh(pKalaeGeo, palette.woodDarkMat);
    pKalae.position.set(porchFrontX, porchBaseY + porchH + 0.14, porchZ + sSide * 0.09);
    pKalae.rotation.x = sSide * 0.45;
    group.add(pKalae);
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * Grand Thai School Auditorium / Assembly Hall (อาคารหอประชุมทรงจั่วสูงพร้อมมุขทางเข้า)
 */
export function createAuditoriumHall(
  width: number,
  depth: number,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string,
  roofColor: number = 0xc8c3b4
): THREE.Group {
  const group = new THREE.Group();
  const plinthH = 0.42;
  const wallH = 4.55;
  const roofBaseY = plinthH + wallH;
  const roofH = 3.05;

  // 1. Elevated Concrete Plinth & Base Skirt
  const plinthGeo = new THREE.BoxGeometry(width + 0.85, plinthH, depth + 0.85);
  const skirtGeo = new THREE.BoxGeometry(width + 0.16, 0.34, depth + 0.16);
  disposables.geometries.push(plinthGeo, skirtGeo);

  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const skirt = new THREE.Mesh(skirtGeo, palette.plinthMat);
  skirt.position.y = plinthH + 0.17;
  skirt.receiveShadow = true;
  group.add(skirt);

  // 2. Tall Double-Height Auditorium Main Hall Body
  const bodyGeo = new THREE.BoxGeometry(width, wallH, depth);
  disposables.geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, palette.wallCreamMat);
  body.position.y = plinthH + wallH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // White top cornice band wrapping around the hall eaves
  const corniceGeo = new THREE.BoxGeometry(width + 0.24, 0.22, depth + 0.24);
  disposables.geometries.push(corniceGeo);
  const cornice = new THREE.Mesh(corniceGeo, palette.trimWhiteMat);
  cornice.position.y = roofBaseY - 0.08;
  cornice.castShadow = true;
  group.add(cornice);

  // 3. Structural Exterior Pilasters & Tall Auditorium Windows along both long walls
  const pilasterCount = 5;
  const pilasterGeo = new THREE.BoxGeometry(0.42, wallH, 0.34);
  const winW = 1.9;
  const winH = 2.45;
  const winFrameGeo = new THREE.BoxGeometry(winW + 0.22, winH + 0.22, 0.12);
  const winGlassGeo = new THREE.BoxGeometry(winW, winH, 0.16);
  const sillGeo = new THREE.BoxGeometry(winW + 0.32, 0.12, 0.22);
  disposables.geometries.push(pilasterGeo, winFrameGeo, winGlassGeo, sillGeo);

  for (let i = 0; i < pilasterCount; i++) {
    const px = -width / 2 + 0.3 + (i * (width - 0.6)) / (pilasterCount - 1);
    for (const side of [-1, 1]) {
      const pilaster = new THREE.Mesh(pilasterGeo, palette.trimWhiteMat);
      pilaster.position.set(px, plinthH + wallH / 2, side * (depth / 2 + 0.06));
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      group.add(pilaster);
    }

    if (i < pilasterCount - 1) {
      const nextX = -width / 2 + 0.3 + ((i + 1) * (width - 0.6)) / (pilasterCount - 1);
      const wx = (px + nextX) / 2;
      const wy = plinthH + wallH * 0.56;
      for (const side of [-1, 1]) {
        const wz = side * (depth / 2);
        const frame = new THREE.Mesh(winFrameGeo, palette.trimWhiteMat);
        frame.position.set(wx, wy, wz + side * 0.02);
        const glass = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
        glass.position.set(wx, wy, wz + side * 0.04);
        const sill = new THREE.Mesh(sillGeo, palette.trimWhiteMat);
        sill.position.set(wx, wy - winH / 2 - 0.1, wz + side * 0.06);
        group.add(frame, glass, sill);
      }
    }
  }

  // 4. Enclosed Triangular Gable Wall Ends + Decorative Ventilation Louvers & Round Gable Window
  const gableFillShape = new THREE.Shape();
  gableFillShape.moveTo(-depth / 2, 0);
  gableFillShape.lineTo(0, roofH);
  gableFillShape.lineTo(depth / 2, 0);
  gableFillShape.closePath();

  const gableFillGeo = new THREE.ExtrudeGeometry(gableFillShape, {
    depth: width,
    bevelEnabled: false,
  });
  gableFillGeo.rotateY(Math.PI / 2);
  gableFillGeo.translate(-width / 2, roofBaseY, 0);
  gableFillGeo.computeVertexNormals();
  disposables.geometries.push(gableFillGeo);

  const gableFill = new THREE.Mesh(gableFillGeo, palette.wallCreamMat);
  gableFill.castShadow = true;
  gableFill.receiveShadow = true;
  group.add(gableFill);

  // Decorative horizontal louvers & circular window on both +X (front) and -X (rear) gables
  const louverGeo = new THREE.BoxGeometry(0.14, 0.72, 2.4);
  const roundWinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.18, 16);
  roundWinGeo.rotateZ(Math.PI / 2);
  const roundFrameGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.14, 16);
  roundFrameGeo.rotateZ(Math.PI / 2);
  disposables.geometries.push(louverGeo, roundWinGeo, roundFrameGeo);

  for (const xSide of [-1, 1]) {
    const gx = xSide * (width / 2 + 0.03);
    const louver = new THREE.Mesh(louverGeo, palette.metalPoleMat);
    louver.position.set(gx, roofBaseY + roofH * 0.52, 0);
    const rFrame = new THREE.Mesh(roundFrameGeo, palette.trimWhiteMat);
    rFrame.position.set(gx, roofBaseY + roofH * 0.24, 0);
    const rGlass = new THREE.Mesh(roundWinGeo, palette.windowDayNightMat);
    rGlass.position.set(gx + xSide * 0.02, roofBaseY + roofH * 0.24, 0);
    group.add(louver, rFrame, rGlass);
  }

  // 5. Grand Pitched Ribbed Gable Roof (running along X axis)
  const rw = width + 1.15;
  const rd = depth + 1.35;
  const thickness = 0.26;

  const roofShellShape = new THREE.Shape();
  roofShellShape.moveTo(-rd / 2, 0);
  roofShellShape.lineTo(0, roofH + 0.22);
  roofShellShape.lineTo(rd / 2, 0);
  roofShellShape.lineTo(rd / 2, thickness);
  roofShellShape.lineTo(0, roofH + 0.22 + thickness);
  roofShellShape.lineTo(-rd / 2, thickness);
  roofShellShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShellShape, {
    depth: rw,
    bevelEnabled: false,
  });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-rw / 2, roofBaseY - 0.14, 0);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.56,
    metalness: 0.06,
    flatShading: true,
  });
  disposables.materials.push(roofMat);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData.isRoof = true;
  group.add(roofMesh);

  // White ridge cap + 3 auditorium roof ventilation cowls
  const ridgeGeo = new THREE.BoxGeometry(rw + 0.18, 0.2, 0.34);
  const ventBaseGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8);
  const ventCapGeo = new THREE.ConeGeometry(0.42, 0.28, 8);
  disposables.geometries.push(ridgeGeo, ventBaseGeo, ventCapGeo);

  const ridge = new THREE.Mesh(ridgeGeo, palette.trimWhiteMat);
  ridge.position.y = roofBaseY + roofH + 0.36;
  ridge.castShadow = true;
  group.add(ridge);

  for (const vx of [-width * 0.28, 0, width * 0.28]) {
    const vBase = new THREE.Mesh(ventBaseGeo, palette.metalPoleMat);
    vBase.position.set(vx, roofBaseY + roofH + 0.62, 0);
    const vCap = new THREE.Mesh(ventCapGeo, palette.trimWhiteMat);
    vCap.position.set(vx, roofBaseY + roofH + 0.94, 0);
    group.add(vBase, vCap);
  }

  // 6. Grand Front Entrance Portico & Stepped Stairs (facing +X toward circular garden)
  const porticoW = 2.35;
  const porticoD = 5.2;
  const porticoH = 3.25;
  const porticoDeckGeo = new THREE.BoxGeometry(porticoW, plinthH, porticoD);
  const step1Geo = new THREE.BoxGeometry(0.55, plinthH * 0.66, porticoD - 0.4);
  const step2Geo = new THREE.BoxGeometry(0.55, plinthH * 0.33, porticoD - 0.4);
  const portColGeo = new THREE.BoxGeometry(0.36, porticoH, 0.36);
  const portSignGeo = new THREE.BoxGeometry(0.18, 0.52, porticoD - 0.9);
  const portRoofShape = new THREE.Shape();
  portRoofShape.moveTo(-porticoD / 2 - 0.3, 0);
  portRoofShape.lineTo(0, 1.35);
  portRoofShape.lineTo(porticoD / 2 + 0.3, 0);
  portRoofShape.lineTo(porticoD / 2 + 0.3, 0.2);
  portRoofShape.lineTo(0, 1.55);
  portRoofShape.lineTo(-porticoD / 2 - 0.3, 0.2);
  portRoofShape.closePath();
  const portRoofGeo = new THREE.ExtrudeGeometry(portRoofShape, {
    depth: porticoW + 0.45,
    bevelEnabled: false,
  });
  portRoofGeo.rotateY(Math.PI / 2);
  portRoofGeo.translate(width / 2 - 0.1, plinthH + porticoH - 0.1, 0);
  portRoofGeo.computeVertexNormals();

  const portGableGeo = new THREE.ExtrudeGeometry(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-porticoD / 2, 0);
      s.lineTo(0, 1.35);
      s.lineTo(porticoD / 2, 0);
      s.closePath();
      return s;
    })(),
    { depth: porticoW, bevelEnabled: false }
  );
  portGableGeo.rotateY(Math.PI / 2);
  portGableGeo.translate(width / 2, plinthH + porticoH - 0.05, 0);

  disposables.geometries.push(
    porticoDeckGeo,
    step1Geo,
    step2Geo,
    portColGeo,
    portSignGeo,
    portRoofGeo,
    portGableGeo
  );

  const porticoDeck = new THREE.Mesh(porticoDeckGeo, palette.plinthMat);
  porticoDeck.position.set(width / 2 + porticoW / 2, plinthH / 2, 0);
  porticoDeck.receiveShadow = true;
  porticoDeck.castShadow = true;

  const step1 = new THREE.Mesh(step1Geo, palette.plinthMat);
  step1.position.set(width / 2 + porticoW + 0.27, (plinthH * 0.66) / 2, 0);
  const step2 = new THREE.Mesh(step2Geo, palette.plinthMat);
  step2.position.set(width / 2 + porticoW + 0.82, (plinthH * 0.33) / 2, 0);

  const colL = new THREE.Mesh(portColGeo, palette.trimWhiteMat);
  colL.position.set(width / 2 + porticoW - 0.28, plinthH + porticoH / 2, -porticoD / 2 + 0.32);
  colL.castShadow = true;
  const colR = new THREE.Mesh(portColGeo, palette.trimWhiteMat);
  colR.position.set(width / 2 + porticoW - 0.28, plinthH + porticoH / 2, porticoD / 2 - 0.32);
  colR.castShadow = true;

  const portGable = new THREE.Mesh(portGableGeo, palette.wallCreamMat);
  const portRoof = new THREE.Mesh(portRoofGeo, roofMat);
  portRoof.castShadow = true;
  portRoof.receiveShadow = true;
  portRoof.userData.isRoof = true;

  const portSign = new THREE.Mesh(portSignGeo, palette.trimWhiteMat);
  portSign.position.set(width / 2 + porticoW + 0.04, plinthH + porticoH + 0.42, 0);

  // Double Grand Auditorium Entrance Doors (Wood + Illuminated Transom Glass)
  const doorFrameGeo = new THREE.BoxGeometry(0.16, 2.75, 2.7);
  const doorLeafGeo = new THREE.BoxGeometry(0.18, 2.45, 1.15);
  const doorGlassGeo = new THREE.BoxGeometry(0.2, 1.1, 0.72);
  disposables.geometries.push(doorFrameGeo, doorLeafGeo, doorGlassGeo);

  const doorFrame = new THREE.Mesh(doorFrameGeo, palette.trimWhiteMat);
  doorFrame.position.set(width / 2 + 0.04, plinthH + 1.38, 0);
  const doorL = new THREE.Mesh(doorLeafGeo, palette.woodTrimMat);
  doorL.position.set(width / 2 + 0.06, plinthH + 1.24, -0.62);
  const doorR = new THREE.Mesh(doorLeafGeo, palette.woodTrimMat);
  doorR.position.set(width / 2 + 0.06, plinthH + 1.24, 0.62);
  const dGlassL = new THREE.Mesh(doorGlassGeo, palette.windowDayNightMat);
  dGlassL.position.set(width / 2 + 0.08, plinthH + 1.68, -0.62);
  const dGlassR = new THREE.Mesh(doorGlassGeo, palette.windowDayNightMat);
  dGlassR.position.set(width / 2 + 0.08, plinthH + 1.68, 0.62);

  group.add(
    porticoDeck,
    step1,
    step2,
    colL,
    colR,
    portGable,
    portRoof,
    portSign,
    doorFrame,
    doorL,
    doorR,
    dGlassL,
    dGlassR
  );

  // Flanking front facade windows next to the portico
  const frontSideWinFrameGeo = new THREE.BoxGeometry(0.14, 2.2, 1.55);
  const frontSideWinGlassGeo = new THREE.BoxGeometry(0.18, 1.98, 1.32);
  disposables.geometries.push(frontSideWinFrameGeo, frontSideWinGlassGeo);
  for (const fz of [-depth / 2 + 1.65, depth / 2 - 1.65]) {
    const fFrame = new THREE.Mesh(frontSideWinFrameGeo, palette.trimWhiteMat);
    fFrame.position.set(width / 2 + 0.02, plinthH + wallH * 0.54, fz);
    const fGlass = new THREE.Mesh(frontSideWinGlassGeo, palette.windowDayNightMat);
    fGlass.position.set(width / 2 + 0.04, plinthH + wallH * 0.54, fz);
    group.add(fFrame, fGlass);
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * Signature Center-Left Curved Barrel-Vault Dome Hall (อาคารโดมหลังคาโค้งสีครีมอ่อน)
 */
export function createCurvedDomeHall(
  width: number,
  depth: number,
  height: number,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string,
  roofColor: number = 0xedeae0
): THREE.Group {
  const group = new THREE.Group();

  // 1. Concrete Foundation Base
  const baseGeo = new THREE.BoxGeometry(width + 0.8, 0.3, depth + 0.8);
  disposables.geometries.push(baseGeo);
  const base = new THREE.Mesh(baseGeo, palette.plinthMat);
  base.position.y = 0.15;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  // 2. Painted Inner Activity Floor (vibrant emerald-turquoise multi-sport court with crisp lines)
  const courtMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: palette.domeCourtTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  disposables.materials.push(courtMat);
  const courtGeo = new THREE.BoxGeometry(width - 1.2, 0.06, depth - 1.4);
  disposables.geometries.push(courtGeo);
  const court = new THREE.Mesh(courtGeo, courtMat);
  court.position.y = 0.32;
  court.receiveShadow = true;
  group.add(court);

  // 3. Perimeter Support Columns (left & right rows)
  const eaveH = height * 0.56;
  const colCount = 5;
  const colGeo = new THREE.CylinderGeometry(0.18, 0.22, eaveH, 8);
  disposables.geometries.push(colGeo);

  for (let i = 0; i < colCount; i++) {
    const cz = -depth / 2 + 0.8 + (i * (depth - 1.6)) / (colCount - 1);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, palette.trimWhiteMat);
      col.position.set(side * (width / 2 - 0.35), 0.3 + eaveH / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
  }

  // 4. Curved Barrel-Vault Cream Roof (ExtrudeGeometry arch shell)
  const archSpan = width + 1.0;
  const archRise = height - eaveH;
  const thickness = 0.28;
  const segments = 16;

  const archShape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -archSpan / 2 + t * archSpan;
    const y = Math.sin(t * Math.PI) * archRise;
    if (i === 0) archShape.moveTo(x, y);
    else archShape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -archSpan / 2 + t * archSpan;
    const y = Math.sin(t * Math.PI) * archRise - thickness;
    archShape.lineTo(x, y);
  }
  archShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: depth + 0.8,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0.3 + eaveH, -(depth + 0.8) / 2);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const domeRoofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.54,
    metalness: 0.08,
  });
  disposables.materials.push(domeRoofMat);

  const roofMesh = new THREE.Mesh(roofGeo, domeRoofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData.isRoof = true;
  group.add(roofMesh);

  // 5. Structural Arch Truss Ribs & Glowing Ceiling Lamps inside Dome
  const ribGeo = new THREE.BoxGeometry(width - 0.7, 0.18, 0.18);
  const lampBarGeo = new THREE.BoxGeometry(width * 0.48, 0.12, 0.22);
  disposables.geometries.push(ribGeo, lampBarGeo);

  for (let i = 0; i < colCount; i++) {
    const cz = -depth / 2 + 0.8 + (i * (depth - 1.6)) / (colCount - 1);
    const tieBeam = new THREE.Mesh(ribGeo, palette.metalPoleMat);
    tieBeam.position.set(0, 0.3 + eaveH - 0.1, cz);
    group.add(tieBeam);

    if (i > 0 && i < colCount - 1) {
      const lamp = new THREE.Mesh(lampBarGeo, palette.domeInteriorLightMat);
      lamp.position.set(0, 0.3 + eaveH + archRise * 0.45, cz);
      group.add(lamp);
    }
  }

  // 6. Stage / Backboard Platform inside North end of Dome
  const stageGeo = new THREE.BoxGeometry(width * 0.65, 0.55, 2.2);
  disposables.geometries.push(stageGeo);
  const stage = new THREE.Mesh(stageGeo, palette.woodTrimMat);
  stage.position.set(0, 0.3 + 0.275, -depth / 2 + 1.6);
  stage.castShadow = true;
  stage.receiveShadow = true;
  group.add(stage);

  tagLocation(group, locationId);
  return group;
}

/**
 * Covered Swimming Pool with Blue Barrel-Vault Dome Roof (สระว่ายน้ำโดมสีน้ำเงิน)
 */
export function createCoveredSwimmingPool(
  width: number,
  depth: number,
  height: number,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures?: THREE.Texture[] },
  locationId?: string
): THREE.Group {
  const group = new THREE.Group();

  // 1. Concrete Pool Deck Base
  const deckGeo = new THREE.BoxGeometry(width + 0.8, 0.34, depth + 0.8);
  disposables.geometries.push(deckGeo);
  const deck = new THREE.Mesh(deckGeo, palette.plinthMat);
  deck.position.y = 0.17;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  // 2. White Tiled Coping Rim around Pool Basin
  const poolW = width - 1.8;
  const poolD = depth - 1.6;
  const rimGeo = new THREE.BoxGeometry(poolW + 0.45, 0.12, poolD + 0.45);
  disposables.geometries.push(rimGeo);
  const rim = new THREE.Mesh(rimGeo, palette.trimWhiteMat);
  rim.position.y = 0.38;
  rim.receiveShadow = true;
  group.add(rim);

  // 3. Procedural Turquoise Water & Swim Lanes Texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 512;
  waterCanvas.height = 256;
  const wctx = waterCanvas.getContext('2d')!;
  const grad = wctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#22B8E8');
  grad.addColorStop(0.5, '#38BDF8');
  grad.addColorStop(1, '#0EA5E9');
  wctx.fillStyle = grad;
  wctx.fillRect(0, 0, 512, 256);

  // Pool tile grid & lane lines
  wctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  wctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    wctx.beginPath();
    wctx.moveTo(x, 0);
    wctx.lineTo(x, 256);
    wctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.lineTo(512, y);
    wctx.stroke();
  }

  // Swim lane ropes (blue/white/yellow dashes)
  const lanes = 4;
  for (let l = 1; l < lanes; l++) {
    const ly = (l * 256) / lanes;
    wctx.fillStyle = '#E0F2FE';
    wctx.fillRect(16, ly - 3, 480, 6);
    for (let x = 20; x < 490; x += 28) {
      wctx.fillStyle = x % 56 === 20 ? '#F59E0B' : '#1D4ED8';
      wctx.fillRect(x, ly - 3, 12, 6);
    }
  }

  const waterTex = new THREE.CanvasTexture(waterCanvas);
  waterTex.colorSpace = THREE.SRGBColorSpace;
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  disposables.materials.push(waterMat);
  if (disposables.textures) disposables.textures.push(waterTex);

  const waterGeo = new THREE.BoxGeometry(poolW, 0.08, poolD);
  disposables.geometries.push(waterGeo);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.42;
  water.receiveShadow = true;
  group.add(water);

  // 4. Stainless Pool Ladder & Lifebuoy Accent on Deck
  const railGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8);
  const ringGeo = new THREE.TorusGeometry(0.24, 0.07, 8, 14);
  disposables.geometries.push(railGeo, ringGeo);
  const ladderL = new THREE.Mesh(railGeo, palette.metalPoleMat);
  ladderL.position.set(-poolW / 2 + 0.5, 0.65, poolD / 2 + 0.05);
  const ladderR = new THREE.Mesh(railGeo, palette.metalPoleMat);
  ladderR.position.set(-poolW / 2 + 0.9, 0.65, poolD / 2 + 0.05);
  const buoy = new THREE.Mesh(ringGeo, palette.pinRedMat);
  buoy.rotation.x = Math.PI / 2;
  buoy.position.set(poolW / 2 - 0.5, 0.43, poolD / 2 + 0.35);
  group.add(ladderL, ladderR, buoy);

  // 5. Open Perimeter Support Columns
  const eaveH = height * 0.54;
  const colCount = 4;
  const colGeo = new THREE.CylinderGeometry(0.14, 0.18, eaveH, 8);
  disposables.geometries.push(colGeo);

  for (let i = 0; i < colCount; i++) {
    const cx = -width / 2 + 0.45 + (i * (width - 0.9)) / (colCount - 1);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, palette.trimWhiteMat);
      col.position.set(cx, 0.34 + eaveH / 2, side * (depth / 2 - 0.3));
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
  }

  // 6. Curved Blue Barrel-Vault Dome Roof (running along X axis across pool)
  const archSpan = depth + 0.9;
  const archRise = height - eaveH;
  const thickness = 0.22;
  const segments = 16;

  const archShape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -archSpan / 2 + t * archSpan;
    const y = Math.sin(t * Math.PI) * archRise;
    if (i === 0) archShape.moveTo(x, y);
    else archShape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -archSpan / 2 + t * archSpan;
    const y = Math.sin(t * Math.PI) * archRise - thickness;
    archShape.lineTo(x, y);
  }
  archShape.closePath();

  const domeGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: width + 0.7,
    bevelEnabled: false,
  });
  domeGeo.rotateY(Math.PI / 2);
  domeGeo.translate(-(width + 0.7) / 2, 0.34 + eaveH, 0);
  domeGeo.computeVertexNormals();
  disposables.geometries.push(domeGeo);

  const blueDomeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    map: palette.roofRibTex,
    roughness: 0.5,
    metalness: 0.08,
  });
  disposables.materials.push(blueDomeMat);

  const domeMesh = new THREE.Mesh(domeGeo, blueDomeMat);
  domeMesh.castShadow = true;
  domeMesh.receiveShadow = true;
  domeMesh.userData.isRoof = true;
  group.add(domeMesh);

  // 7. Interior Tie Beams & Warm Ceiling Lights for Night Swim Glow
  const tieGeo = new THREE.BoxGeometry(0.14, 0.14, depth - 0.6);
  const lampGeo = new THREE.BoxGeometry(0.2, 0.1, depth * 0.45);
  disposables.geometries.push(tieGeo, lampGeo);

  for (let i = 0; i < colCount; i++) {
    const cx = -width / 2 + 0.45 + (i * (width - 0.9)) / (colCount - 1);
    const tie = new THREE.Mesh(tieGeo, palette.metalPoleMat);
    tie.position.set(cx, 0.34 + eaveH - 0.08, 0);
    group.add(tie);

    if (i > 0 && i < colCount - 1) {
      const lamp = new THREE.Mesh(lampGeo, palette.domeInteriorLightMat);
      lamp.position.set(cx, 0.34 + eaveH + archRise * 0.48, 0);
      group.add(lamp);
    }
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * Low-Poly Petanque Court (สนามเปตอง) with timber frame, gravel lanes, metallic boules & bench
 */
export function createPetanqueCourt(
  width: number,
  depth: number,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures?: THREE.Texture[] },
  locationId?: string
): THREE.Group {
  const group = new THREE.Group();

  // 1. Timber Outer Border Frame
  const frameGeo = new THREE.BoxGeometry(width + 0.5, 0.24, depth + 0.5);
  disposables.geometries.push(frameGeo);
  const frame = new THREE.Mesh(frameGeo, palette.woodTrimMat);
  frame.position.y = 0.12;
  frame.receiveShadow = true;
  frame.castShadow = true;
  group.add(frame);

  // 2. Procedural Crushed Gravel Texture with 2 Petanque Lanes & Throwing Circles
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#C5B392';
  ctx.fillRect(0, 0, 512, 256);

  // Fine gravel speckle
  for (let i = 0; i < 2400; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(90,78,60,0.16)';
    ctx.fillRect(gx, gy, 3, 3);
  }

  // White boundary lines & center lane divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 228);
  ctx.beginPath();
  ctx.moveTo(14, 128);
  ctx.lineTo(498, 128);
  ctx.stroke();

  // Throwing circles at left end of both lanes
  ctx.beginPath();
  ctx.arc(54, 71, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, 185, 16, 0, Math.PI * 2);
  ctx.stroke();

  const gravelTex = new THREE.CanvasTexture(canvas);
  gravelTex.colorSpace = THREE.SRGBColorSpace;
  const gravelMat = new THREE.MeshStandardMaterial({
    map: gravelTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  disposables.materials.push(gravelMat);
  if (disposables.textures) disposables.textures.push(gravelTex);

  const gravelGeo = new THREE.BoxGeometry(width, 0.06, depth);
  disposables.geometries.push(gravelGeo);
  const gravel = new THREE.Mesh(gravelGeo, gravelMat);
  gravel.position.y = 0.23;
  gravel.receiveShadow = true;
  group.add(gravel);

  // 3. Metallic Petanque Boules + Orange Target Jack (Cochonnet)
  const bouleGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const jackGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const bouleMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.18,
    metalness: 0.9,
  });
  const jackMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.4,
    metalness: 0.05,
  });
  disposables.geometries.push(bouleGeo, jackGeo);
  disposables.materials.push(bouleMat, jackMat);

  const jack1 = new THREE.Mesh(jackGeo, jackMat);
  jack1.position.set(1.8, 0.31, -depth * 0.24);
  const jack2 = new THREE.Mesh(jackGeo, jackMat);
  jack2.position.set(2.2, 0.31, depth * 0.24);
  group.add(jack1, jack2);

  const bouleCoords: [number, number][] = [
    [1.4, -depth * 0.2],
    [2.05, -depth * 0.29],
    [1.65, -depth * 0.32],
    [1.9, depth * 0.2],
    [2.45, depth * 0.26],
  ];
  bouleCoords.forEach(([bx, bz]) => {
    const b = new THREE.Mesh(bouleGeo, bouleMat);
    b.position.set(bx, 0.35, bz);
    b.castShadow = true;
    group.add(b);
  });

  // 4. Cute Wooden Bench & Score Post beside court
  const benchGeo = new THREE.BoxGeometry(2.6, 0.14, 0.55);
  const legGeo = new THREE.BoxGeometry(0.14, 0.38, 0.48);
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8);
  const boardGeo = new THREE.BoxGeometry(0.7, 0.45, 0.08);
  disposables.geometries.push(benchGeo, legGeo, postGeo, boardGeo);

  const bench = new THREE.Mesh(benchGeo, palette.woodTrimMat);
  bench.position.set(-1.4, 0.42, depth / 2 + 0.65);
  bench.castShadow = true;
  const legL = new THREE.Mesh(legGeo, palette.metalPoleMat);
  legL.position.set(-2.3, 0.2, depth / 2 + 0.65);
  const legR = new THREE.Mesh(legGeo, palette.metalPoleMat);
  legR.position.set(-0.5, 0.2, depth / 2 + 0.65);

  const scorePost = new THREE.Mesh(postGeo, palette.metalPoleMat);
  scorePost.position.set(2.6, 0.68, depth / 2 + 0.55);
  const scoreBoard = new THREE.Mesh(boardGeo, palette.trimWhiteMat);
  scoreBoard.position.set(2.6, 1.25, depth / 2 + 0.55);

  group.add(bench, legL, legR, scorePost, scoreBoard);

  tagLocation(group, locationId);
  return group;
}

/**
 * Cute Low-Poly Neighborhood House (for community across eastern road)
 */
export function createNeighborhoodHouse(
  roofColor: number,
  wallColor: number,
  scale: number,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string
): THREE.Group {
  const group = new THREE.Group();
  const w = 4.0 * scale;
  const d = 3.4 * scale;
  const h = 2.1 * scale;

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: 0.8,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.55,
    metalness: 0.05,
    flatShading: true,
  });
  disposables.materials.push(wallMat, roofMat);

  // Base plinth
  const baseGeo = new THREE.BoxGeometry(w + 0.3, 0.22, d + 0.3);
  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  disposables.geometries.push(baseGeo, bodyGeo);

  const base = new THREE.Mesh(baseGeo, palette.plinthMat);
  base.position.y = 0.11;
  base.receiveShadow = true;
  group.add(base);

  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.22 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Gable roof
  const rShape = new THREE.Shape();
  const rw = w + 0.6;
  const rd = d + 0.6;
  const rh = 1.45 * scale;
  rShape.moveTo(-rd / 2, 0);
  rShape.lineTo(0, rh);
  rShape.lineTo(rd / 2, 0);
  rShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(rShape, { depth: rw, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-rw / 2, 0.22 + h, 0);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  roof.userData.isRoof = true;
  group.add(roof);

  // Glowing front windows + wooden door
  const winGeo = new THREE.BoxGeometry(0.7 * scale, 0.65 * scale, 0.1);
  const doorGeo = new THREE.BoxGeometry(0.65 * scale, 1.2 * scale, 0.1);
  disposables.geometries.push(winGeo, doorGeo);

  const winL = new THREE.Mesh(winGeo, palette.houseWindowMat);
  winL.position.set(-w * 0.26, 0.22 + h * 0.55, d / 2 + 0.02);
  const winR = new THREE.Mesh(winGeo, palette.houseWindowMat);
  winR.position.set(w * 0.26, 0.22 + h * 0.55, d / 2 + 0.02);
  const door = new THREE.Mesh(doorGeo, palette.woodTrimMat);
  door.position.set(0, 0.22 + 0.6 * scale, d / 2 + 0.02);
  group.add(winL, winR, door);

  tagLocation(group, locationId);
  return group;
}

/**
 * Thai Flagpole with Waving Tricolor Flag
 */
export function createFlagpole(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string
): { group: THREE.Group; flagMesh: THREE.Mesh } {
  const group = new THREE.Group();

  // Stepped circular pedestal
  const step1Geo = new THREE.CylinderGeometry(1.15, 1.3, 0.25, 12);
  const step2Geo = new THREE.CylinderGeometry(0.75, 0.9, 0.25, 12);
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 7.6, 10);
  const finialGeo = new THREE.SphereGeometry(0.16, 10, 10);
  disposables.geometries.push(step1Geo, step2Geo, poleGeo, finialGeo);

  const step1 = new THREE.Mesh(step1Geo, palette.trimWhiteMat);
  step1.position.y = 0.125;
  step1.receiveShadow = true;
  step1.castShadow = true;

  const step2 = new THREE.Mesh(step2Geo, palette.plinthMat);
  step2.position.y = 0.375;
  step2.receiveShadow = true;
  step2.castShadow = true;

  const pole = new THREE.Mesh(poleGeo, palette.metalPoleMat);
  pole.position.y = 0.5 + 3.8;
  pole.castShadow = true;

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });
  disposables.materials.push(goldMat);
  const finial = new THREE.Mesh(finialGeo, goldMat);
  finial.position.y = 8.15;

  // Procedural Thai Flag CanvasTexture
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 96;
  const ctx = flagCanvas.getContext('2d')!;
  ctx.fillStyle = '#ED1C24';
  ctx.fillRect(0, 0, 128, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 16, 128, 16);
  ctx.fillStyle = '#241D4F';
  ctx.fillRect(0, 32, 128, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 64, 128, 16);
  ctx.fillStyle = '#ED1C24';
  ctx.fillRect(0, 80, 128, 16);

  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });
  disposables.materials.push(flagMat);

  const flagGeo = new THREE.PlaneGeometry(1.75, 1.15, 10, 4);
  flagGeo.translate(0.875, 0, 0);
  disposables.geometries.push(flagGeo);

  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.06, 7.35, 0);
  flagMesh.castShadow = true;

  group.add(step1, step2, pole, finial, flagMesh);
  tagLocation(group, locationId);
  return { group, flagMesh };
}

/**
 * Low-Poly Soccer Goal
 */
export function createSoccerGoal(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const group = new THREE.Group();
  const w = 4.2;
  const h = 1.45;
  const d = 1.1;

  const postGeo = new THREE.CylinderGeometry(0.07, 0.07, h, 8);
  const crossGeo = new THREE.CylinderGeometry(0.07, 0.07, w, 8);
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.9,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const netBackGeo = new THREE.PlaneGeometry(w, h);
  disposables.geometries.push(postGeo, crossGeo, netBackGeo);
  disposables.materials.push(netMat);

  const postL = new THREE.Mesh(postGeo, palette.trimWhiteMat);
  postL.position.set(-w / 2, h / 2, d / 2);
  postL.castShadow = true;

  const postR = new THREE.Mesh(postGeo, palette.trimWhiteMat);
  postR.position.set(w / 2, h / 2, d / 2);
  postR.castShadow = true;

  const crossbar = new THREE.Mesh(crossGeo, palette.trimWhiteMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, h, d / 2);
  crossbar.castShadow = true;

  const netBack = new THREE.Mesh(netBackGeo, netMat);
  netBack.position.set(0, h / 2, -d / 2);

  const netTopGeo = new THREE.PlaneGeometry(w, d);
  disposables.geometries.push(netTopGeo);
  const netTop = new THREE.Mesh(netTopGeo, netMat);
  netTop.rotation.x = Math.PI / 2;
  netTop.position.set(0, h, 0);

  group.add(postL, postR, crossbar, netBack, netTop);
  return group;
}

/**
 * Cute Low-Poly Streetlamp with Nighttime Glow Bulb & Radial Light Pool
 */
export function createStreetLamp(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.Group {
  const group = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(0.16, 0.24, 0.45, 8);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8);
  const armGeo = new THREE.BoxGeometry(0.65, 0.07, 0.07);
  const capGeo = new THREE.ConeGeometry(0.32, 0.22, 8);
  const bulbGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const poolGeo = new THREE.PlaneGeometry(8.6, 8.6);
  disposables.geometries.push(baseGeo, poleGeo, armGeo, capGeo, bulbGeo, poolGeo);

  const base = new THREE.Mesh(baseGeo, palette.metalPoleMat);
  base.position.y = 0.225;
  base.castShadow = true;

  const pole = new THREE.Mesh(poleGeo, palette.metalPoleMat);
  pole.position.y = 2.0;
  pole.castShadow = true;

  const arm = new THREE.Mesh(armGeo, palette.metalPoleMat);
  arm.position.set(0.28, 3.72, 0);

  const cap = new THREE.Mesh(capGeo, palette.metalPoleMat);
  cap.position.set(0.55, 3.66, 0);

  const bulb = new THREE.Mesh(bulbGeo, palette.lampBulbMat);
  bulb.position.set(0.55, 3.48, 0);

  const halo = new THREE.Sprite(palette.lampHaloMat);
  halo.position.set(0.55, 3.48, 0);
  halo.scale.set(2.9, 2.9, 1);

  const lightPool = new THREE.Mesh(poolGeo, palette.lightPoolMat);
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0.55, 0.045, 0);

  group.add(base, pole, arm, cap, bulb, halo, lightPool);
  return group;
}

/**
 * Stadium Soccer Field Floodlight Tower (เสาไฟสปอร์ตไลท์สนามฟุตบอลยามค่ำคืน)
 */
export function createFieldFloodlight(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.Group {
  const group = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.55, 8);
  const poleGeo = new THREE.CylinderGeometry(0.085, 0.14, 7.6, 8);
  const barGeo = new THREE.BoxGeometry(1.75, 0.11, 0.12);
  const housingGeo = new THREE.BoxGeometry(0.46, 0.34, 0.14);
  const panelGeo = new THREE.BoxGeometry(0.4, 0.28, 0.04);
  const poolGeo = new THREE.PlaneGeometry(12.5, 12.5);
  disposables.geometries.push(baseGeo, poleGeo, barGeo, housingGeo, panelGeo, poolGeo);

  const base = new THREE.Mesh(baseGeo, palette.plinthMat);
  base.position.y = 0.275;
  base.castShadow = true;

  const pole = new THREE.Mesh(poleGeo, palette.metalPoleMat);
  pole.position.y = 4.0;
  pole.castShadow = true;

  const head = new THREE.Group();
  head.position.set(0, 7.75, 0.08);
  head.rotation.x = 0.38; // Tilt panels down toward the soccer pitch

  const crossBar = new THREE.Mesh(barGeo, palette.metalPoleMat);
  head.add(crossBar);

  for (const lx of [-0.6, 0, 0.6]) {
    const housing = new THREE.Mesh(housingGeo, palette.metalPoleMat);
    housing.position.set(lx, 0.18, 0.04);
    const panel = new THREE.Mesh(panelGeo, palette.domeInteriorLightMat);
    panel.position.set(lx, 0.18, 0.1);
    head.add(housing, panel);
  }

  for (const hx of [-0.48, 0.48]) {
    const halo = new THREE.Sprite(palette.lampHaloMat);
    halo.position.set(hx, 0.18, 0.18);
    halo.scale.set(4.5, 4.5, 1);
    head.add(halo);
  }

  const lightPool = new THREE.Mesh(poolGeo, palette.lightPoolMat);
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.05, 3.2);

  group.add(base, pole, head, lightPool);
  return group;
}

/**
 * 3D School Landmark Pin (หมุดโรงเรียนอนุบาลหนองควาย)
 */
export function createSchoolPin(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId: string
): THREE.Group {
  const group = new THREE.Group();

  const pinMat = palette.pinRedMat.clone();
  disposables.materials.push(pinMat);

  // Lathe profile for classic teardrop pin
  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.45, 0.9),
    new THREE.Vector2(1.05, 1.95),
    new THREE.Vector2(1.12, 2.55),
    new THREE.Vector2(0.85, 3.15),
    new THREE.Vector2(0.35, 3.48),
    new THREE.Vector2(0.0, 3.55),
  ];
  const pinGeo = new THREE.LatheGeometry(points, 20);
  const centerDotGeo = new THREE.SphereGeometry(0.44, 14, 14);
  const ringGeo = new THREE.RingGeometry(0.65, 1.05, 24);
  disposables.geometries.push(pinGeo, centerDotGeo, ringGeo);

  const pinBody = new THREE.Group();
  pinBody.position.y = 1.6;

  const outerPin = new THREE.Mesh(pinGeo, pinMat);
  outerPin.castShadow = true;
  outerPin.userData.isRoof = true;

  const dotFront = new THREE.Mesh(centerDotGeo, palette.trimWhiteMat);
  dotFront.position.set(0, 2.45, 0.78);
  dotFront.scale.set(1, 1, 0.45);

  const dotBack = new THREE.Mesh(centerDotGeo, palette.trimWhiteMat);
  dotBack.position.set(0, 2.45, -0.78);
  dotBack.scale.set(1, 1, 0.45);

  pinBody.add(outerPin, dotFront, dotBack);

  const groundRing = new THREE.Mesh(ringGeo, pinMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  groundRing.userData.isRoof = true;

  group.add(pinBody, groundRing);
  group.userData.pinBody = pinBody;
  tagLocation(group, locationId);
  return group;
}

/**
 * Custom Admin-Created 3D Landmark Pin with custom accent color
 */
export function createCustomLocationPin(
  colorHex: string,
  palette: SceneMaterialPalette,
  locationId: string
): THREE.Group {
  const group = new THREE.Group();

  const pinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.35,
    metalness: 0.15,
  });

  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.72),
    new THREE.Vector2(0.84, 1.56),
    new THREE.Vector2(0.9, 2.04),
    new THREE.Vector2(0.68, 2.52),
    new THREE.Vector2(0.28, 2.78),
    new THREE.Vector2(0.0, 2.84),
  ];
  const pinGeo = new THREE.LatheGeometry(points, 18);
  const centerDotGeo = new THREE.SphereGeometry(0.34, 12, 12);
  const ringGeo = new THREE.RingGeometry(0.55, 0.88, 20);

  const pinBody = new THREE.Group();
  pinBody.position.y = 1.25;

  const outerPin = new THREE.Mesh(pinGeo, pinMat);
  outerPin.castShadow = true;

  const dotFront = new THREE.Mesh(centerDotGeo, palette.trimWhiteMat);
  dotFront.position.set(0, 1.96, 0.62);
  dotFront.scale.set(1, 1, 0.45);

  const dotBack = new THREE.Mesh(centerDotGeo, palette.trimWhiteMat);
  dotBack.position.set(0, 1.96, -0.62);
  dotBack.scale.set(1, 1, 0.45);

  pinBody.add(outerPin, dotFront, dotBack);

  const groundRing = new THREE.Mesh(ringGeo, pinMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;

  group.add(pinBody, groundRing);
  group.userData.pinBody = pinBody;
  group.userData.customPinGeos = [pinGeo, centerDotGeo, ringGeo];
  group.userData.customPinMat = pinMat;
  tagLocation(group, locationId);
  return group;
}

export interface TreePlacement {
  x: number;
  z: number;
  scale?: number;
  kind?: 'round' | 'cypress' | 'flower' | 'hukrajong';
}

/**
 * High-performance InstancedMesh Low-Poly Trees (with ±15% scale, multi-tier foliage & color tint variation)
 */
export function createInstancedTrees(
  placements: TreePlacement[],
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const group = new THREE.Group();

  const roundTrees = placements.filter((p) => (p.kind ?? 'round') === 'round');
  const cypressTrees = placements.filter((p) => p.kind === 'cypress');
  const flowerTrees = placements.filter((p) => p.kind === 'flower');
  const hukrajongTrees = placements.filter((p) => p.kind === 'hukrajong');

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.92,
    metalness: 0.02,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x5c4734,
    roughness: 0.95,
    metalness: 0.0,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.01,
    flatShading: true,
  });
  const cypressMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.01,
    flatShading: true,
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: true,
  });
  disposables.materials.push(trunkMat, soilMat, canopyMat, cypressMat, flowerMat);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Broadleaf Round Low-Poly Trees (Soil base + Trunk + 3-tier shaded foliage crown)
  if (roundTrees.length > 0) {
    const soilGeo = new THREE.CylinderGeometry(0.45, 0.56, 0.14, 7);
    soilGeo.translate(0, 0.07, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.45, 6);
    trunkGeo.translate(0, 0.72, 0);
    const crownGeo0 = new THREE.IcosahedronGeometry(0.98, 0);
    crownGeo0.translate(-0.32, 1.85, -0.2);
    const crownGeo1 = new THREE.IcosahedronGeometry(1.18, 0);
    crownGeo1.translate(0, 2.32, 0);
    const crownGeo2 = new THREE.IcosahedronGeometry(0.84, 0);
    crownGeo2.translate(0.42, 2.84, 0.25);
    disposables.geometries.push(soilGeo, trunkGeo, crownGeo0, crownGeo1, crownGeo2);

    const soils = new THREE.InstancedMesh(soilGeo, soilMat, roundTrees.length);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, roundTrees.length);
    const crowns0 = new THREE.InstancedMesh(crownGeo0, canopyMat, roundTrees.length);
    const crowns1 = new THREE.InstancedMesh(crownGeo1, canopyMat, roundTrees.length);
    const crowns2 = new THREE.InstancedMesh(crownGeo2, canopyMat, roundTrees.length);
    soils.receiveShadow = true;
    trunks.castShadow = true;
    crowns0.castShadow = true;
    crowns0.receiveShadow = true;
    crowns1.castShadow = true;
    crowns1.receiveShadow = true;
    crowns2.castShadow = true;
    crowns2.receiveShadow = true;

    const greens = [0x1f9d4c, 0x16833e, 0x28ad56, 0x2e9c42, 0x1b7a38];
    roundTrees.forEach((p, idx) => {
      const s = (p.scale ?? 1) * (0.88 + Math.random() * 0.26);
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      soils.setMatrixAt(idx, dummy.matrix);
      trunks.setMatrixAt(idx, dummy.matrix);
      crowns0.setMatrixAt(idx, dummy.matrix);
      crowns1.setMatrixAt(idx, dummy.matrix);
      crowns2.setMatrixAt(idx, dummy.matrix);

      color.setHex(greens[idx % greens.length]);
      crowns1.setColorAt(idx, color);
      color.clone();
      const darkCol = color.clone().offsetHSL(-0.01, 0.04, -0.08);
      crowns0.setColorAt(idx, darkCol);
      const topCol = color.clone().offsetHSL(0.015, 0, 0.07);
      crowns2.setColorAt(idx, topCol);
    });

    soils.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    crowns0.instanceMatrix.needsUpdate = true;
    crowns1.instanceMatrix.needsUpdate = true;
    crowns2.instanceMatrix.needsUpdate = true;
    if (crowns0.instanceColor) crowns0.instanceColor.needsUpdate = true;
    if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
    if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
    soils.computeBoundingSphere();
    trunks.computeBoundingSphere();
    crowns0.computeBoundingSphere();
    crowns1.computeBoundingSphere();
    crowns2.computeBoundingSphere();

    group.add(soils, trunks, crowns0, crowns1, crowns2);
  }

  // 2. Neat Border Trees (bottom & right field borders like in the satellite map)
  if (cypressTrees.length > 0) {
    const soilGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.12, 7);
    soilGeo.translate(0, 0.06, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6);
    trunkGeo.translate(0, 0.45, 0);
    const coneGeo = new THREE.ConeGeometry(0.84, 2.3, 7);
    coneGeo.translate(0, 1.82, 0);
    disposables.geometries.push(soilGeo, trunkGeo, coneGeo);

    const soils = new THREE.InstancedMesh(soilGeo, soilMat, cypressTrees.length);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressTrees.length);
    const cones = new THREE.InstancedMesh(coneGeo, cypressMat, cypressTrees.length);
    soils.receiveShadow = true;
    trunks.castShadow = true;
    cones.castShadow = true;
    cones.receiveShadow = true;

    const borderGreens = [0x157a3c, 0x1c8c48, 0x116632, 0x229950];
    cypressTrees.forEach((p, idx) => {
      const s = (p.scale ?? 1) * (0.9 + Math.random() * 0.22);
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      soils.setMatrixAt(idx, dummy.matrix);
      trunks.setMatrixAt(idx, dummy.matrix);
      cones.setMatrixAt(idx, dummy.matrix);

      color.setHex(borderGreens[idx % borderGreens.length]);
      cones.setColorAt(idx, color);
    });

    soils.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    cones.instanceMatrix.needsUpdate = true;
    if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
    soils.computeBoundingSphere();
    trunks.computeBoundingSphere();
    cones.computeBoundingSphere();

    group.add(soils, trunks, cones);
  }

  // 3. Cheerful Flowering Accent Trees (vivid pink Chompoo Pantip / golden Ratchaphruek with green foliage base)
  if (flowerTrees.length > 0) {
    const soilGeo = new THREE.CylinderGeometry(0.4, 0.5, 0.12, 7);
    soilGeo.translate(0, 0.06, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.24, 1.3, 6);
    trunkGeo.translate(0, 0.65, 0);
    const leafBaseGeo = new THREE.IcosahedronGeometry(0.82, 0);
    leafBaseGeo.translate(-0.22, 1.72, 0.15);
    const crownGeo = new THREE.DodecahedronGeometry(1.05, 0);
    crownGeo.translate(0.1, 2.22, 0);
    disposables.geometries.push(soilGeo, trunkGeo, leafBaseGeo, crownGeo);

    const soils = new THREE.InstancedMesh(soilGeo, soilMat, flowerTrees.length);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, flowerTrees.length);
    const leafBases = new THREE.InstancedMesh(leafBaseGeo, canopyMat, flowerTrees.length);
    const crowns = new THREE.InstancedMesh(crownGeo, flowerMat, flowerTrees.length);
    soils.receiveShadow = true;
    trunks.castShadow = true;
    leafBases.castShadow = true;
    leafBases.receiveShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    const blossoms = [0xe84393, 0xeab308, 0xf43f5e, 0xf59e0b];
    const leafColor = new THREE.Color(0x1f8a44);
    flowerTrees.forEach((p, idx) => {
      const s = (p.scale ?? 1) * (0.9 + Math.random() * 0.2);
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      soils.setMatrixAt(idx, dummy.matrix);
      trunks.setMatrixAt(idx, dummy.matrix);
      leafBases.setMatrixAt(idx, dummy.matrix);
      crowns.setMatrixAt(idx, dummy.matrix);

      leafBases.setColorAt(idx, leafColor);
      color.setHex(blossoms[idx % blossoms.length]);
      crowns.setColorAt(idx, color);
    });

    soils.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    leafBases.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (leafBases.instanceColor) leafBases.instanceColor.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    soils.computeBoundingSphere();
    trunks.computeBoundingSphere();
    leafBases.computeBoundingSphere();
    crowns.computeBoundingSphere();

    group.add(soils, trunks, leafBases, crowns);
  }

  // 4. ต้นหูกระจง (Terminalia ivorensis — slender upright trunk, upward-angled V-whorl branches & airy feathery green sprays)
  if (hukrajongTrees.length > 0) {
    const soilGeo = new THREE.CylinderGeometry(0.38, 0.48, 0.12, 7);
    soilGeo.translate(0, 0.06, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.075, 0.15, 4.45, 7);
    trunkGeo.translate(0, 2.22, 0);
    const branchGeo = new THREE.CylinderGeometry(0.018, 0.044, 1.0, 5);
    const leafGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const hukBarkMat = new THREE.MeshStandardMaterial({
      color: 0x8e7255,
      roughness: 0.9,
      metalness: 0.01,
    });
    disposables.geometries.push(soilGeo, trunkGeo, branchGeo, leafGeo);
    disposables.materials.push(hukBarkMat);

    const soils = new THREE.InstancedMesh(soilGeo, soilMat, hukrajongTrees.length);
    const trunks = new THREE.InstancedMesh(trunkGeo, hukBarkMat, hukrajongTrees.length);
    soils.receiveShadow = true;
    trunks.castShadow = true;
    trunks.receiveShadow = true;

    // Precompute upward-flaring V-whorl branches & airy feathery leaf sprays across all trees
    const branchMatrices: THREE.Matrix4[] = [];
    const leafMatrices: THREE.Matrix4[] = [];
    const leafColorsList: THREE.Color[] = [];

    const tiers: { y0: number; y1: number; reach: number; count: number; offset: number }[] = [
      { y0: 1.65, y1: 2.82, reach: 1.55, count: 5, offset: 0.2 },
      { y0: 2.42, y1: 3.72, reach: 1.68, count: 5, offset: 0.82 },
      { y0: 3.2, y1: 4.42, reach: 1.32, count: 4, offset: 0.45 },
      { y0: 3.88, y1: 4.92, reach: 0.86, count: 4, offset: 1.05 },
    ];

    const greenPalette = [
      new THREE.Color(0x4ea83b),
      new THREE.Color(0x63ba46),
      new THREE.Color(0x3c9131),
      new THREE.Color(0x74c652),
      new THREE.Color(0x55af40),
    ];

    const upVec = new THREE.Vector3(0, 1, 0);
    const pStart = new THREE.Vector3();
    const pEnd = new THREE.Vector3();
    const bDir = new THREE.Vector3();
    const bMid = new THREE.Vector3();
    const bQuat = new THREE.Quaternion();
    const bScale = new THREE.Vector3();
    const treeMat = new THREE.Matrix4();
    const localMat = new THREE.Matrix4();
    const leafQuat = new THREE.Quaternion();
    const leafEuler = new THREE.Euler();
    const leafPos = new THREE.Vector3();
    const leafScale = new THREE.Vector3();

    const hash01 = (seed: number) => {
      const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    };

    hukrajongTrees.forEach((p, tIdx) => {
      const s = (p.scale ?? 1) * (0.94 + hash01(tIdx * 17 + 1) * 0.14);
      const treeRotY = (tIdx * 1.13) % (Math.PI * 2);

      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, treeRotY, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      treeMat.copy(dummy.matrix);

      soils.setMatrixAt(tIdx, treeMat);
      trunks.setMatrixAt(tIdx, treeMat);

      tiers.forEach((tier, tierIdx) => {
        for (let b = 0; b < tier.count; b++) {
          const seed = tIdx * 300 + tierIdx * 40 + b * 7;
          const a = (b * Math.PI * 2) / tier.count + tier.offset + (hash01(seed + 1) - 0.5) * 0.18;
          const reach = tier.reach * (0.9 + hash01(seed + 2) * 0.18);
          const tipY = tier.y1 + (hash01(seed + 3) - 0.5) * 0.18;

          pStart.set(0, tier.y0, 0);
          pEnd.set(Math.cos(a) * reach, tipY, Math.sin(a) * reach);
          bDir.subVectors(pEnd, pStart);
          const len = bDir.length();
          bMid.copy(pStart).addScaledVector(bDir, 0.5);
          bQuat.setFromUnitVectors(upVec, bDir.clone().normalize());
          bScale.set(1, len, 1);

          localMat.compose(bMid, bQuat, bScale);
          branchMatrices.push(new THREE.Matrix4().multiplyMatrices(treeMat, localMat));

          // Feathery bright-green leaf sprays fanned along the upper 55%..100% of each angled branch
          const sprayFracs = [0.56, 0.78, 0.98];
          sprayFracs.forEach((frac, fIdx) => {
            for (const side of [-1, 1]) {
              if (fIdx === 0 && side === -1) continue; // Keep inner base airy so branches stay visible
              const ls = seed + fIdx * 19 + (side > 0 ? 11 : 5);
              const sideSpread = (0.16 + fIdx * 0.08) * side;
              const perpX = -Math.sin(a) * sideSpread;
              const perpZ = Math.cos(a) * sideSpread;

              leafPos.set(
                pStart.x + bDir.x * frac + perpX + (hash01(ls + 1) - 0.5) * 0.12,
                pStart.y + bDir.y * frac + (hash01(ls + 2) - 0.35) * 0.14,
                pStart.z + bDir.z * frac + perpZ + (hash01(ls + 3) - 0.5) * 0.12
              );
              const lBase = 0.85 + hash01(ls + 4) * 0.45;
              leafScale.set(lBase * 1.35, lBase * 0.44, lBase * 0.92);
              leafEuler.set((hash01(ls + 5) - 0.5) * 0.35, a + side * 0.4, (hash01(ls + 6) - 0.5) * 0.35);
              leafQuat.setFromEuler(leafEuler);

              localMat.compose(leafPos, leafQuat, leafScale);
              leafMatrices.push(new THREE.Matrix4().multiplyMatrices(treeMat, localMat));
              leafColorsList.push(greenPalette[Math.floor(hash01(ls + 7) * greenPalette.length)]);
            }
          });
        }
      });

      // Top delicate feathery crown tip
      for (let c = 0; c < 3; c++) {
        const cs = tIdx * 500 + c * 23;
        const ca = (c * Math.PI * 2) / 3 + 0.3;
        leafPos.set(Math.cos(ca) * 0.24, 4.92 + c * 0.08, Math.sin(ca) * 0.24);
        leafScale.set(1.15, 0.42, 0.85);
        leafEuler.set(0.1, ca, -0.1);
        leafQuat.setFromEuler(leafEuler);
        localMat.compose(leafPos, leafQuat, leafScale);
        leafMatrices.push(new THREE.Matrix4().multiplyMatrices(treeMat, localMat));
        leafColorsList.push(greenPalette[Math.floor(hash01(cs) * greenPalette.length)]);
      }
    });

    const branches = new THREE.InstancedMesh(branchGeo, hukBarkMat, branchMatrices.length);
    const leaves = new THREE.InstancedMesh(leafGeo, canopyMat, leafMatrices.length);
    branches.castShadow = true;
    leaves.castShadow = true;
    leaves.receiveShadow = true;

    branchMatrices.forEach((m, i) => branches.setMatrixAt(i, m));
    leafMatrices.forEach((m, i) => {
      leaves.setMatrixAt(i, m);
      leaves.setColorAt(i, leafColorsList[i]);
    });

    [soils, trunks, branches, leaves].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    });
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;

    group.add(soils, trunks, branches, leaves);
  }

  return group;
}

function createTaperedHornGeometry(
  side: -1 | 1,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.16, 0.02, 0.0),
    new THREE.Vector3(side * 0.44, -0.02, -0.08),
    new THREE.Vector3(side * 0.62, 0.12, -0.34),
    new THREE.Vector3(side * 0.46, 0.34, -0.52),
    new THREE.Vector3(side * 0.24, 0.48, -0.44),
  ]);
  const tubularSegs = 12;
  const radialSegs = 7;
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 0.095, radialSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, center);
    const taper = Math.max(0.12, 1 - 0.88 * Math.pow(u, 1.15));
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      vert.fromBufferAttribute(pos, idx);
      vert.sub(center).multiplyScalar(taper).add(center);
      pos.setXYZ(idx, vert.x, vert.y, vert.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  disposables.geometries.push(geo);
  return geo;
}

function createSingleBuffaloStatue(
  scale: number,
  bodyMat: THREE.Material,
  hornMat: THREE.Material,
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[] }
): THREE.Group {
  const buffalo = new THREE.Group();

  // 1. Barrel Torso & Broad Shoulder Hump (โหนกควาย)
  const torsoGeo = new THREE.CapsuleGeometry(0.48, 0.92, 6, 10);
  torsoGeo.rotateX(Math.PI / 2);
  const humpGeo = new THREE.DodecahedronGeometry(0.46, 0);
  humpGeo.scale(0.92, 1.05, 1.05);
  const chestGeo = new THREE.DodecahedronGeometry(0.42, 0);
  disposables.geometries.push(torsoGeo, humpGeo, chestGeo);

  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.position.set(0, 0.92, 0);
  torso.scale.set(0.95, 1.04, 1.0);
  torso.castShadow = true;
  torso.receiveShadow = true;

  const hump = new THREE.Mesh(humpGeo, bodyMat);
  hump.position.set(0, 1.12, 0.32);
  hump.castShadow = true;
  hump.receiveShadow = true;

  const chest = new THREE.Mesh(chestGeo, bodyMat);
  chest.position.set(0, 0.88, 0.48);
  chest.castShadow = true;

  // 2. Four Grounded Legs & Hooves
  const legGeo = new THREE.CylinderGeometry(0.125, 0.095, 0.72, 7);
  const hoofGeo = new THREE.CylinderGeometry(0.102, 0.115, 0.12, 7);
  disposables.geometries.push(legGeo, hoofGeo);

  const legOffsets: [number, number][] = [
    [-0.28, 0.46],
    [0.28, 0.46],
    [-0.27, -0.46],
    [0.27, -0.46],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;

    const hoof = new THREE.Mesh(hoofGeo, hornMat);
    hoof.position.set(lx, 0.06, lz);
    hoof.castShadow = true;
    buffalo.add(leg, hoof);
  }

  // 3. Neck, Head, Blunt Snout, Ears & Eyes
  const neckGeo = new THREE.CylinderGeometry(0.26, 0.38, 0.62, 8);
  const headGeo = new THREE.BoxGeometry(0.46, 0.38, 0.54);
  const snoutGeo = new THREE.BoxGeometry(0.36, 0.26, 0.34);
  const earGeo = new THREE.BoxGeometry(0.24, 0.09, 0.14);
  const eyeGeo = new THREE.SphereGeometry(0.045, 6, 6);
  disposables.geometries.push(neckGeo, headGeo, snoutGeo, earGeo, eyeGeo);

  const neck = new THREE.Mesh(neckGeo, bodyMat);
  neck.position.set(0, 1.16, 0.68);
  neck.rotation.x = 0.58;
  neck.castShadow = true;

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0.96);
  headGroup.rotation.x = 0.24;

  const head = new THREE.Mesh(headGeo, bodyMat);
  head.castShadow = true;

  const snout = new THREE.Mesh(snoutGeo, hornMat);
  snout.position.set(0, -0.07, 0.32);
  snout.castShadow = true;

  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(-0.31, 0.05, -0.05);
  earL.rotation.z = -0.25;
  const earR = new THREE.Mesh(earGeo, bodyMat);
  earR.position.set(0.31, 0.05, -0.05);
  earR.rotation.z = 0.25;

  const eyeL = new THREE.Mesh(eyeGeo, palette.trimWhiteMat);
  eyeL.position.set(-0.22, 0.06, 0.12);
  const eyeR = new THREE.Mesh(eyeGeo, palette.trimWhiteMat);
  eyeR.position.set(0.22, 0.06, 0.12);

  // 4. Sweeping Crescent Water Buffalo Horns
  const hornLGeo = createTaperedHornGeometry(-1, disposables);
  const hornRGeo = createTaperedHornGeometry(1, disposables);
  const hornL = new THREE.Mesh(hornLGeo, hornMat);
  hornL.position.set(0, 0.14, -0.06);
  hornL.castShadow = true;
  const hornR = new THREE.Mesh(hornRGeo, hornMat);
  hornR.position.set(0, 0.14, -0.06);
  hornR.castShadow = true;

  headGroup.add(head, snout, earL, earR, eyeL, eyeR, hornL, hornR);

  // 5. Tail & Tuft
  const tailGeo = new THREE.CylinderGeometry(0.035, 0.025, 0.56, 6);
  const tuftGeo = new THREE.ConeGeometry(0.06, 0.16, 6);
  disposables.geometries.push(tailGeo, tuftGeo);
  const tail = new THREE.Mesh(tailGeo, bodyMat);
  tail.position.set(0, 0.78, -0.76);
  tail.rotation.x = -0.28;
  const tuft = new THREE.Mesh(tuftGeo, hornMat);
  tuft.position.set(0, 0.48, -0.84);
  tuft.rotation.x = Math.PI;

  buffalo.add(torso, hump, chest, neck, headGroup, tail, tuft);
  buffalo.scale.setScalar(scale);
  return buffalo;
}

/**
 * Landmark Sculpture: Trio of Low-Poly Thai Water Buffalo Statues (รูปปั้นควาย 3 ตัว)
 * on a stone-curbed garden plaza beside the swimming pool & soccer field.
 */
export function createBuffaloStatuesGroup(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const group = new THREE.Group();

  // Landscaped stone curb + manicured green garden island base
  const outerCurbGeo = new THREE.CylinderGeometry(3.85, 4.05, 0.2, 20);
  const lawnGeo = new THREE.CylinderGeometry(3.45, 3.55, 0.24, 20);
  const stonePadGeo = new THREE.CylinderGeometry(2.75, 2.85, 0.28, 16);
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x3da84a,
    roughness: 0.88,
    metalness: 0.0,
  });
  const buffaloBodyMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.48,
    metalness: 0.26,
    flatShading: true,
  });
  const calfBodyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.5,
    metalness: 0.22,
    flatShading: true,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.36,
    metalness: 0.32,
  });

  disposables.geometries.push(outerCurbGeo, lawnGeo, stonePadGeo);
  disposables.materials.push(lawnMat, buffaloBodyMat, calfBodyMat, hornMat);

  const outerCurb = new THREE.Mesh(outerCurbGeo, palette.trimWhiteMat);
  outerCurb.position.y = 0.1;
  outerCurb.scale.set(1.15, 1, 0.95);
  outerCurb.receiveShadow = true;
  outerCurb.castShadow = true;

  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.y = 0.12;
  lawn.scale.set(1.15, 1, 0.95);
  lawn.receiveShadow = true;

  const stonePad = new THREE.Mesh(stonePadGeo, palette.plinthMat);
  stonePad.position.y = 0.14;
  stonePad.scale.set(1.12, 1, 0.92);
  stonePad.receiveShadow = true;

  group.add(outerCurb, lawn, stonePad);

  // Small decorative golden-bronze garden bollards on the front edge of the island
  const bollardGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.46, 8);
  const bollardCapGeo = new THREE.SphereGeometry(0.11, 8, 8);
  disposables.geometries.push(bollardGeo, bollardCapGeo);
  for (const [bx, bz] of [
    [-2.5, 2.2],
    [2.5, 2.2],
  ]) {
    const post = new THREE.Mesh(bollardGeo, palette.metalPoleMat);
    post.position.set(bx, 0.42, bz);
    post.castShadow = true;
    const glow = new THREE.Mesh(bollardCapGeo, palette.lampBulbMat);
    glow.position.set(bx, 0.68, bz);
    group.add(post, glow);
  }

  // Trio of Thai Water Buffaloes (2 adults + 1 calf)
  const adultLeader = createSingleBuffaloStatue(1.22, buffaloBodyMat, hornMat, palette, disposables);
  adultLeader.position.set(-0.25, 0.28, -0.55);
  adultLeader.rotation.y = 0.28;

  const adultCompanion = createSingleBuffaloStatue(1.06, buffaloBodyMat, hornMat, palette, disposables);
  adultCompanion.position.set(-1.65, 0.28, 0.42);
  adultCompanion.rotation.y = 0.62;

  const calf = createSingleBuffaloStatue(0.76, calfBodyMat, hornMat, palette, disposables);
  calf.position.set(1.42, 0.28, 0.48);
  calf.rotation.y = -0.18;

  group.add(adultLeader, adultCompanion, calf);
  return group;
}

/**
 * Wooden Playground with 4-Way Slides & a Big Central ต้นหูกวาง (Indian Almond Tree)
 * Built from natural timber posts, slatted wooden deck, 4 angled wooden slides, climbing ladder & sand pit.
 */
export function createWoodenPlayground(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string
): THREE.Group {
  const group = new THREE.Group();

  // Playground-specific natural wood & sand & ต้นหูกวาง foliage materials
  const lightTeakMat = new THREE.MeshStandardMaterial({
    color: 0xc88a4b,
    roughness: 0.48,
    metalness: 0.02,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x74421d,
    roughness: 0.78,
    metalness: 0.02,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xe3ca9e,
    roughness: 0.96,
    metalness: 0.0,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x845832,
    roughness: 0.9,
    metalness: 0.01,
  });
  const tinyLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.01,
    flatShading: true,
  });
  disposables.materials.push(lightTeakMat, darkTimberMat, sandMat, barkMat, tinyLeafMat);

  // 1. Circular Timber-Bordered Sand Pit
  const rimGeo = new THREE.CylinderGeometry(3.28, 3.38, 0.22, 16);
  const sandGeo = new THREE.CylinderGeometry(3.06, 3.06, 0.24, 16);
  const rimPostGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.34, 7);
  disposables.geometries.push(rimGeo, sandGeo, rimPostGeo);

  const rim = new THREE.Mesh(rimGeo, darkTimberMat);
  rim.position.y = 0.11;
  rim.castShadow = true;
  rim.receiveShadow = true;

  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.y = 0.12;
  sand.receiveShadow = true;
  group.add(rim, sand);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const rp = new THREE.Mesh(rimPostGeo, palette.woodTrimMat);
    rp.position.set(Math.cos(a) * 3.18, 0.17, Math.sin(a) * 3.18);
    rp.castShadow = true;
    group.add(rp);
  }

  // 2. Central Big ต้นหูกวาง (Terminalia catappa with visible spreading pagoda branches & small scattered red-orange leaves)
  const rootFlareGeo = new THREE.CylinderGeometry(0.36, 0.6, 0.55, 8);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.38, 5.15, 8);
  const primaryBranchGeo = new THREE.CylinderGeometry(0.06, 0.11, 1.0, 6);
  const twigBranchGeo = new THREE.CylinderGeometry(0.024, 0.052, 1.0, 5);
  const smallLeafGeo = new THREE.DodecahedronGeometry(0.145, 0);
  disposables.geometries.push(
    rootFlareGeo,
    trunkGeo,
    primaryBranchGeo,
    twigBranchGeo,
    smallLeafGeo
  );

  const rootFlare = new THREE.Mesh(rootFlareGeo, barkMat);
  rootFlare.position.y = 0.42;
  rootFlare.castShadow = true;
  rootFlare.receiveShadow = true;

  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = 2.82;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(rootFlare, trunk);

  const leafColors = [
    new THREE.Color(0xc92b1a), // crimson red
    new THREE.Color(0xe34b19), // bright vermilion orange-red
    new THREE.Color(0xe87a1e), // warm amber-orange
    new THREE.Color(0x9c2618), // deep russet
    new THREE.Color(0xc92b1a), // crimson red
    new THREE.Color(0xe34b19), // vermilion
    new THREE.Color(0x7d7a28), // olive-bronze accent
  ];

  // Deterministic hash in [0, 1) so leaf scatter is organic and reproducible
  const hash01 = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };

  interface LeafPlacement {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number;
    ry: number;
    rz: number;
    color: THREE.Color;
  }
  const leafPlacements: LeafPlacement[] = [];

  const scatterSmallLeaves = (
    cx: number,
    cy: number,
    cz: number,
    count: number,
    spreadXZ: number,
    spreadY: number,
    seedBase: number,
    preferWarmTop: boolean
  ) => {
    for (let k = 0; k < count; k++) {
      const s = seedBase + k * 13.37;
      const ang = hash01(s + 1) * Math.PI * 2;
      const dist = (0.25 + 0.75 * Math.sqrt(hash01(s + 2))) * spreadXZ;
      const dy = (hash01(s + 3) - 0.42) * spreadY;
      const scaleBase = 0.72 + hash01(s + 4) * 0.65;
      const colorIdx = preferWarmTop
        ? Math.floor(hash01(s + 5) * 6) // mostly red / vermilion / amber-orange
        : Math.floor(hash01(s + 5) * leafColors.length);

      leafPlacements.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + dy,
        z: cz + Math.sin(ang) * dist,
        sx: scaleBase * (1.05 + hash01(s + 6) * 0.45),
        sy: scaleBase * (0.34 + hash01(s + 7) * 0.2),
        sz: scaleBase * (0.75 + hash01(s + 8) * 0.35),
        rx: (hash01(s + 9) - 0.5) * 0.65,
        ry: hash01(s + 10) * Math.PI * 2,
        rz: (hash01(s + 11) - 0.5) * 0.65,
        color: leafColors[colorIdx],
      });
    }
  };

  // Helper to place a branch segment from p0 to p1
  const addBranchSegment = (
    p0: [number, number, number],
    p1: [number, number, number],
    geo: THREE.BufferGeometry
  ) => {
    const start = new THREE.Vector3(p0[0], p0[1], p0[2]);
    const end = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    if (len < 0.01) return;
    const mesh = new THREE.Mesh(geo, barkMat);
    mesh.scale.set(1, len, 1);
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Whorled pagoda branch tiers with airy small scattered leaves along the twigs
  const branchTiers: {
    trunkY: number;
    tipY: number;
    count: number;
    reach: number;
    angleOffset: number;
    leavesPerTip: number;
    preferWarmTop: boolean;
  }[] = [
    { trunkY: 2.7, tipY: 3.45, count: 5, reach: 2.4, angleOffset: 0.25, leavesPerTip: 2, preferWarmTop: false },
    { trunkY: 3.6, tipY: 4.55, count: 6, reach: 2.7, angleOffset: 0.72, leavesPerTip: 4, preferWarmTop: true },
    { trunkY: 4.5, tipY: 5.38, count: 5, reach: 2.0, angleOffset: 0.15, leavesPerTip: 4, preferWarmTop: true },
  ];

  branchTiers.forEach((tier, tIdx) => {
    for (let i = 0; i < tier.count; i++) {
      const a = (i * Math.PI * 2) / tier.count + tier.angleOffset;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      const midR = tier.reach * 0.55;
      const midY = tier.trunkY + (tier.tipY - tier.trunkY) * 0.56;
      const tipX = cosA * tier.reach;
      const tipZ = sinA * tier.reach;

      addBranchSegment([0, tier.trunkY, 0], [cosA * midR, midY, sinA * midR], primaryBranchGeo);
      addBranchSegment([cosA * midR, midY, sinA * midR], [tipX, tier.tipY, tipZ], primaryBranchGeo);

      // Two forked Y-twigs spreading outward from the mid-fork
      for (const side of [-1, 1]) {
        const subA = a + side * 0.44;
        const subReach = tier.reach * 0.9;
        const subY = tier.tipY + (side > 0 ? 0.16 : -0.05);
        const sx = Math.cos(subA) * subReach;
        const sz = Math.sin(subA) * subReach;
        addBranchSegment([cosA * midR, midY, sinA * midR], [sx, subY, sz], twigBranchGeo);

        // Delicate secondary shoot off the twig tip
        const shootA = subA + side * 0.3;
        const shootR = subReach + 0.38;
        const shootX = Math.cos(shootA) * shootR;
        const shootZ = Math.sin(shootA) * shootR;
        const shootY = subY + 0.14;
        addBranchSegment([sx * 0.88, subY - 0.02, sz * 0.88], [shootX, shootY, shootZ], twigBranchGeo);

        scatterSmallLeaves(
          sx,
          subY + 0.08,
          sz,
          tier.leavesPerTip,
          0.46,
          0.22,
          tIdx * 100 + i * 20 + (side > 0 ? 7 : 3),
          tier.preferWarmTop
        );
      }

      // Small scattered leaves around the main branch tip (leaving inner limbs open & visible)
      scatterSmallLeaves(
        tipX,
        tier.tipY + 0.1,
        tipZ,
        tier.leavesPerTip + 1,
        0.52,
        0.24,
        tIdx * 200 + i * 31,
        tier.preferWarmTop
      );
    }
  });

  // Top crown shoots with airy scattered red-orange leaves
  for (let c = 0; c < 4; c++) {
    const ca = (c * Math.PI) / 2 + 0.4;
    const cx = Math.cos(ca) * 0.95;
    const cz = Math.sin(ca) * 0.95;
    addBranchSegment([0, 5.1, 0], [cx, 5.65, cz], twigBranchGeo);
    scatterSmallLeaves(cx * 0.85, 5.68, cz * 0.85, 4, 0.55, 0.25, 900 + c * 17, true);
  }
  scatterSmallLeaves(0, 5.82, 0, 5, 0.6, 0.24, 999, true);

  // Render all small scattered leaves in a single InstancedMesh draw call
  const instancedLeaves = new THREE.InstancedMesh(smallLeafGeo, tinyLeafMat, leafPlacements.length);
  instancedLeaves.castShadow = true;
  instancedLeaves.receiveShadow = true;
  const leafDummy = new THREE.Object3D();
  leafPlacements.forEach((lp, idx) => {
    leafDummy.position.set(lp.x, lp.y, lp.z);
    leafDummy.rotation.set(lp.rx, lp.ry, lp.rz);
    leafDummy.scale.set(lp.sx, lp.sy, lp.sz);
    leafDummy.updateMatrix();
    instancedLeaves.setMatrixAt(idx, leafDummy.matrix);
    instancedLeaves.setColorAt(idx, lp.color);
  });
  instancedLeaves.instanceMatrix.needsUpdate = true;
  if (instancedLeaves.instanceColor) instancedLeaves.instanceColor.needsUpdate = true;
  group.add(instancedLeaves);

  // 3. Elevated Octagonal Wooden Tree-Platform around the Trunk (y = 1.42)
  const deckY = 1.42;
  const deckGeo = new THREE.CylinderGeometry(1.38, 1.38, 0.14, 8);
  const deckTrimGeo = new THREE.CylinderGeometry(1.44, 1.44, 0.08, 8);
  const postGeo = new THREE.BoxGeometry(0.14, deckY + 0.65, 0.14);
  disposables.geometries.push(deckGeo, deckTrimGeo, postGeo);

  const deck = new THREE.Mesh(deckGeo, lightTeakMat);
  deck.position.y = deckY;
  deck.rotation.y = Math.PI / 8;
  deck.castShadow = true;
  deck.receiveShadow = true;

  const deckTrim = new THREE.Mesh(deckTrimGeo, darkTimberMat);
  deckTrim.position.y = deckY - 0.05;
  deckTrim.rotation.y = Math.PI / 8;
  group.add(deck, deckTrim);

  // 8 vertical timber support posts around the octagonal deck perimeter
  for (let i = 0; i < 8; i++) {
    const pa = (i * Math.PI) / 4 + Math.PI / 8;
    const post = new THREE.Mesh(postGeo, darkTimberMat);
    post.position.set(Math.cos(pa) * 1.24, (deckY + 0.65) / 2 + 0.12, Math.sin(pa) * 1.24);
    post.rotation.y = -pa;
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  // 4. Four Wooden Slides (สไลด์เดอร์ 4 ทาง) radiating out in X-formation
  const chuteLen = 1.98;
  const chuteW = 0.62;
  const chuteGeo = new THREE.BoxGeometry(chuteW, 0.08, chuteLen);
  const sideRailGeo = new THREE.BoxGeometry(0.08, 0.24, chuteLen);
  const landingGeo = new THREE.BoxGeometry(chuteW + 0.08, 0.1, 0.38);
  const entryBarGeo = new THREE.BoxGeometry(chuteW + 0.14, 0.08, 0.08);
  const chuteSupportGeo = new THREE.BoxGeometry(0.1, 0.42, 0.1);
  disposables.geometries.push(chuteGeo, sideRailGeo, landingGeo, entryBarGeo, chuteSupportGeo);

  const slideAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  const slopeAngle = 0.62; // ~35.5 deg smooth slide slope

  for (const sa of slideAngles) {
    const slideGroup = new THREE.Group();

    const chute = new THREE.Mesh(chuteGeo, lightTeakMat);
    chute.position.set(0, 0.84, 1.88);
    chute.rotation.x = slopeAngle;
    chute.castShadow = true;
    chute.receiveShadow = true;

    const railL = new THREE.Mesh(sideRailGeo, darkTimberMat);
    railL.position.set(-chuteW / 2 - 0.02, 0.94, 1.88);
    railL.rotation.x = slopeAngle;
    railL.castShadow = true;

    const railR = new THREE.Mesh(sideRailGeo, darkTimberMat);
    railR.position.set(chuteW / 2 + 0.02, 0.94, 1.88);
    railR.rotation.x = slopeAngle;
    railR.castShadow = true;

    const entryBar = new THREE.Mesh(entryBarGeo, palette.woodTrimMat);
    entryBar.position.set(0, deckY + 0.56, 1.18);

    const landing = new THREE.Mesh(landingGeo, darkTimberMat);
    landing.position.set(0, 0.26, 2.74);
    landing.receiveShadow = true;

    const support = new THREE.Mesh(chuteSupportGeo, darkTimberMat);
    support.position.set(0, 0.36, 2.35);

    slideGroup.add(chute, railL, railR, entryBar, landing, support);
    slideGroup.rotation.y = sa;
    group.add(slideGroup);
  }

  // 5. Wooden Safety Railings on 3 Orthogonal Sides + Wooden Climbing Ladder on Front-East Side
  const fenceTopGeo = new THREE.BoxGeometry(0.92, 0.08, 0.08);
  const fencePicketGeo = new THREE.BoxGeometry(0.07, 0.52, 0.07);
  disposables.geometries.push(fenceTopGeo, fencePicketGeo);

  const sideAngles = [Math.PI / 2, Math.PI, (3 * Math.PI) / 2]; // 3 fenced sides; 0 rad (+Z) gets ladder
  for (const fa of sideAngles) {
    const fenceGroup = new THREE.Group();
    const topBar = new THREE.Mesh(fenceTopGeo, darkTimberMat);
    topBar.position.set(0, deckY + 0.56, 1.22);
    fenceGroup.add(topBar);
    for (const px of [-0.28, 0, 0.28]) {
      const picket = new THREE.Mesh(fencePicketGeo, palette.woodTrimMat);
      picket.position.set(px, deckY + 0.3, 1.22);
      fenceGroup.add(picket);
    }
    fenceGroup.rotation.y = fa;
    group.add(fenceGroup);
  }

  // Sloped Wooden Climbing Ladder on +Z side (angle = 0)
  const ladderStringerGeo = new THREE.BoxGeometry(0.08, 1.48, 0.1);
  const rungGeo = new THREE.BoxGeometry(0.68, 0.06, 0.12);
  disposables.geometries.push(ladderStringerGeo, rungGeo);

  const ladderGroup = new THREE.Group();
  const ladderSlope = -0.52;
  for (const lx of [-0.32, 0.32]) {
    const stringer = new THREE.Mesh(ladderStringerGeo, darkTimberMat);
    stringer.position.set(lx, 0.82, 1.62);
    stringer.rotation.x = ladderSlope;
    stringer.castShadow = true;
    ladderGroup.add(stringer);
  }
  for (let r = 0; r < 5; r++) {
    const t = (r + 0.5) / 5;
    const rung = new THREE.Mesh(rungGeo, lightTeakMat);
    rung.position.set(0, 0.26 + t * 1.08, 1.94 - t * 0.66);
    rung.castShadow = true;
    ladderGroup.add(rung);
  }
  group.add(ladderGroup);

  // Cute wooden stepping-log stumps near the ladder entrance
  const stumpGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.3, 8);
  disposables.geometries.push(stumpGeo);
  for (const [sx, sz, sh] of [
    [-0.55, 2.52, 0.85],
    [0.15, 2.65, 1.05],
    [0.72, 2.48, 0.9],
  ]) {
    const stump = new THREE.Mesh(stumpGeo, palette.woodTrimMat);
    stump.scale.set(1, sh, 1);
    stump.position.set(sx, 0.22 + (0.15 * sh) / 2, sz);
    stump.castShadow = true;
    stump.receiveShadow = true;
    group.add(stump);
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * Thai School Sports-Day Ceremonial Pavilion / VIP Grandstand (ปะรำพิธีสำหรับประธานนั่งจัดแข่งกีฬา)
 */
export function createCeremonialPavilion(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string,
  roofColor: number = 0xdc2626
): THREE.Group {
  const group = new THREE.Group();

  const width = 7.6;
  const depth = 4.4;
  const baseH = 0.22;
  const stageH = 0.36;
  const deckY = baseH + stageH; // 0.58
  const colH = 3.15;
  const roofBaseY = deckY + colH; // 3.73

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.32,
    metalness: 0.5,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.72,
    metalness: 0.04,
  });
  const drapeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.68,
    metalness: 0.08,
  });
  const royalPanelMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.72,
    metalness: 0.02,
  });
  const shrubLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2f9e44,
    roughness: 0.8,
    metalness: 0.02,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.52,
    metalness: 0.06,
    flatShading: true,
  });
  disposables.materials.push(
    goldMat,
    velvetRedMat,
    drapeGoldMat,
    royalPanelMat,
    shrubLeafMat,
    roofMat
  );

  // 1. Two-Tier Ceremonial Platform Stage (แท่นยกพื้นปะรำพิธี)
  const lowerPadGeo = new THREE.BoxGeometry(width + 0.7, baseH, depth + 0.7);
  const stageDeckGeo = new THREE.BoxGeometry(width, stageH, depth);
  const deckTrimGeo = new THREE.BoxGeometry(width + 0.14, 0.09, depth + 0.14);
  disposables.geometries.push(lowerPadGeo, stageDeckGeo, deckTrimGeo);

  const lowerPad = new THREE.Mesh(lowerPadGeo, palette.plinthMat);
  lowerPad.position.y = baseH / 2;
  lowerPad.castShadow = true;
  lowerPad.receiveShadow = true;

  const stageDeck = new THREE.Mesh(stageDeckGeo, palette.trimWhiteMat);
  stageDeck.position.y = baseH + stageH / 2;
  stageDeck.castShadow = true;
  stageDeck.receiveShadow = true;

  const deckTrim = new THREE.Mesh(deckTrimGeo, goldMat);
  deckTrim.position.y = deckY - 0.03;
  group.add(lowerPad, stageDeck, deckTrim);

  // Center Red Carpet Stage Runner + Grand Front Steps (บันไดพรมแดง)
  const stageCarpetGeo = new THREE.BoxGeometry(2.5, 0.03, depth * 0.86);
  const stepGeo = new THREE.BoxGeometry(2.9, 0.14, 0.34);
  const stepCarpetGeo = new THREE.BoxGeometry(2.3, 0.025, 0.36);
  disposables.geometries.push(stageCarpetGeo, stepGeo, stepCarpetGeo);

  const stageCarpet = new THREE.Mesh(stageCarpetGeo, velvetRedMat);
  stageCarpet.position.set(0, deckY + 0.016, 0.15);
  stageCarpet.receiveShadow = true;
  group.add(stageCarpet);

  for (let s = 0; s < 4; s++) {
    const sy = 0.07 + s * 0.135;
    const sz = depth / 2 + 1.15 - s * 0.31;
    const step = new THREE.Mesh(stepGeo, palette.trimWhiteMat);
    step.position.set(0, sy, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    const carpet = new THREE.Mesh(stepCarpetGeo, velvetRedMat);
    carpet.position.set(0, sy + 0.072, sz);
    group.add(step, carpet);
  }

  // 2. White & Gold Ceremonial Columns (เสาปะรำพิธี)
  const colGeo = new THREE.CylinderGeometry(0.14, 0.16, colH, 10);
  const collarGeo = new THREE.CylinderGeometry(0.19, 0.21, 0.18, 10);
  disposables.geometries.push(colGeo, collarGeo);

  const colXList = [-width / 2 + 0.32, 0, width / 2 - 0.32];
  const colZList = [-depth / 2 + 0.32, depth / 2 - 0.32];
  for (const cz of colZList) {
    for (const cx of colXList) {
      // Skip center front column so the Chairman has an unobstructed view of the sports field!
      if (cz > 0 && cx === 0) continue;
      const col = new THREE.Mesh(colGeo, palette.trimWhiteMat);
      col.position.set(cx, deckY + colH / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;

      const botCollar = new THREE.Mesh(collarGeo, goldMat);
      botCollar.position.set(cx, deckY + 0.09, cz);
      const topCollar = new THREE.Mesh(collarGeo, goldMat);
      topCollar.position.set(cx, roofBaseY - 0.09, cz);
      group.add(col, botCollar, topCollar);
    }
  }

  // Side Guardrails along Left & Right Edges
  const sideRailGeo = new THREE.BoxGeometry(0.1, 0.72, depth - 0.8);
  const sideCapGeo = new THREE.BoxGeometry(0.14, 0.07, depth - 0.74);
  disposables.geometries.push(sideRailGeo, sideCapGeo);
  for (const sx of [-width / 2 + 0.32, width / 2 - 0.32]) {
    const sRail = new THREE.Mesh(sideRailGeo, palette.trimWhiteMat);
    sRail.position.set(sx, deckY + 0.36, 0);
    const sCap = new THREE.Mesh(sideCapGeo, goldMat);
    sCap.position.set(sx, deckY + 0.74, 0);
    group.add(sRail, sCap);
  }

  // 3. Rear Ceremonial Backdrop Wall + Gold School Emblem (ฉากหลังประธาน)
  const backZ = -depth / 2 + 0.28;
  const backWallGeo = new THREE.BoxGeometry(width - 0.55, colH - 0.25, 0.16);
  const backFrameGeo = new THREE.BoxGeometry(width - 0.35, 0.14, 0.22);
  const medallionRimGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16);
  medallionRimGeo.rotateX(Math.PI / 2);
  const medallionCoreGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.11, 16);
  medallionCoreGeo.rotateX(Math.PI / 2);
  disposables.geometries.push(backWallGeo, backFrameGeo, medallionRimGeo, medallionCoreGeo);

  const backWall = new THREE.Mesh(backWallGeo, royalPanelMat);
  backWall.position.set(0, deckY + (colH - 0.25) / 2, backZ);
  backWall.castShadow = true;
  backWall.receiveShadow = true;

  const backHeader = new THREE.Mesh(backFrameGeo, goldMat);
  backHeader.position.set(0, roofBaseY - 0.16, backZ);

  const medRim = new THREE.Mesh(medallionRimGeo, goldMat);
  medRim.position.set(0, deckY + 2.05, backZ + 0.09);
  const medCore = new THREE.Mesh(medallionCoreGeo, velvetRedMat);
  medCore.position.set(0, deckY + 2.05, backZ + 0.11);
  group.add(backWall, backHeader, medRim, medCore);

  // 4. Festive Pleated Cloth Valance / Drapery Skirts under Front & Side Eaves (ผ้าม่านระบายประดับ)
  const frontBeamGeo = new THREE.BoxGeometry(width + 0.3, 0.22, 0.24);
  const swagGeo = new THREE.CylinderGeometry(0.46, 0.38, 0.34, 8, 1, false, 0, Math.PI);
  disposables.geometries.push(frontBeamGeo, swagGeo);

  const frontBeam = new THREE.Mesh(frontBeamGeo, palette.trimWhiteMat);
  frontBeam.position.set(0, roofBaseY - 0.05, depth / 2 - 0.32);
  group.add(frontBeam);

  const swagCount = 9;
  for (let i = 0; i < swagCount; i++) {
    const sx = -width / 2 + 0.48 + (i * (width - 0.96)) / (swagCount - 1);
    const swag = new THREE.Mesh(swagGeo, i % 2 === 0 ? drapeGoldMat : velvetRedMat);
    swag.rotation.z = Math.PI;
    swag.scale.set(1.05, 0.95, 0.28);
    swag.position.set(sx, roofBaseY - 0.24, depth / 2 - 0.24);
    group.add(swag);
  }

  // 5. Presiding Chairman Armchair, VIP Trophy Table, Guest Chairs & Podium
  // Center Chairman High-Back Throne Armchair (เก้าอี้ประธาน)
  const chairGroup = new THREE.Group();
  const seatGeo = new THREE.BoxGeometry(0.86, 0.16, 0.78);
  const backRestGeo = new THREE.BoxGeometry(0.86, 1.05, 0.16);
  const crownGeo = new THREE.CylinderGeometry(0.28, 0.42, 0.24, 6);
  const armGeo = new THREE.BoxGeometry(0.12, 0.32, 0.74);
  const cLegGeo = new THREE.BoxGeometry(0.1, 0.44, 0.1);
  disposables.geometries.push(seatGeo, backRestGeo, crownGeo, armGeo, cLegGeo);

  const cSeat = new THREE.Mesh(seatGeo, velvetRedMat);
  cSeat.position.set(0, 0.48, 0);
  const cBack = new THREE.Mesh(backRestGeo, velvetRedMat);
  cBack.position.set(0, 1.0, -0.31);
  const cCrown = new THREE.Mesh(crownGeo, goldMat);
  cCrown.scale.set(1, 1, 0.36);
  cCrown.position.set(0, 1.62, -0.31);
  chairGroup.add(cSeat, cBack, cCrown);

  for (const ax of [-0.39, 0.39]) {
    const arm = new THREE.Mesh(armGeo, goldMat);
    arm.position.set(ax, 0.68, -0.02);
    chairGroup.add(arm);
    for (const az of [-0.3, 0.3]) {
      const leg = new THREE.Mesh(cLegGeo, goldMat);
      leg.position.set(ax * 0.9, 0.22, az);
      chairGroup.add(leg);
    }
  }
  chairGroup.position.set(0, deckY, -0.78);
  group.add(chairGroup);

  // VIP Coffee Table with White Cloth & Golden Sports Trophy / Flower Bowl in front of Chairman
  const tableTopGeo = new THREE.BoxGeometry(1.5, 0.08, 0.72);
  const tableClothGeo = new THREE.BoxGeometry(1.42, 0.48, 0.64);
  const trophyBaseGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.16, 8);
  const trophyCupGeo = new THREE.CylinderGeometry(0.2, 0.08, 0.28, 8);
  disposables.geometries.push(tableTopGeo, tableClothGeo, trophyBaseGeo, trophyCupGeo);

  const tableCloth = new THREE.Mesh(tableClothGeo, palette.trimWhiteMat);
  tableCloth.position.set(0, deckY + 0.24, 0.18);
  const tableTop = new THREE.Mesh(tableTopGeo, goldMat);
  tableTop.position.set(0, deckY + 0.52, 0.18);
  const trophyBase = new THREE.Mesh(trophyBaseGeo, goldMat);
  trophyBase.position.set(0, deckY + 0.64, 0.18);
  const trophyCup = new THREE.Mesh(trophyCupGeo, goldMat);
  trophyCup.position.set(0, deckY + 0.84, 0.18);
  group.add(tableCloth, tableTop, trophyBase, trophyCup);

  // 4 Flanking Guest / Committee Chairs (เก้าอี้แขกผู้มีเกียรติ)
  const gSeatGeo = new THREE.BoxGeometry(0.62, 0.12, 0.58);
  const gBackGeo = new THREE.BoxGeometry(0.62, 0.68, 0.12);
  const gLegGeo = new THREE.BoxGeometry(0.08, 0.4, 0.08);
  disposables.geometries.push(gSeatGeo, gBackGeo, gLegGeo);

  for (const gx of [-2.45, -1.35, 1.35, 2.45]) {
    const gSeat = new THREE.Mesh(gSeatGeo, royalPanelMat);
    gSeat.position.set(gx, deckY + 0.44, -0.68);
    const gBack = new THREE.Mesh(gBackGeo, velvetRedMat);
    gBack.position.set(gx, deckY + 0.78, -0.92);
    group.add(gSeat, gBack);
    for (const lx of [-0.24, 0.24]) {
      for (const lz of [-0.22, 0.22]) {
        const gLeg = new THREE.Mesh(gLegGeo, palette.woodDarkMat);
        gLeg.position.set(gx + lx, deckY + 0.2, -0.68 + lz);
        group.add(gLeg);
      }
    }
  }

  // Ceremonial Announcer Lectern / Podium at Front-Right of Stage (โพเดียมพิธีกร)
  const podiumBodyGeo = new THREE.BoxGeometry(0.64, 1.05, 0.52);
  const podiumSlopeGeo = new THREE.BoxGeometry(0.74, 0.09, 0.58);
  const micStemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6);
  disposables.geometries.push(podiumBodyGeo, podiumSlopeGeo, micStemGeo);

  const podiumBody = new THREE.Mesh(podiumBodyGeo, palette.woodDarkMat);
  podiumBody.position.set(2.55, deckY + 0.525, 1.15);
  podiumBody.castShadow = true;
  const podiumSlope = new THREE.Mesh(podiumSlopeGeo, goldMat);
  podiumSlope.position.set(2.55, deckY + 1.07, 1.15);
  podiumSlope.rotation.x = 0.22;
  const micStem = new THREE.Mesh(micStemGeo, palette.metalPoleMat);
  micStem.position.set(2.55, deckY + 1.24, 1.1);
  micStem.rotation.x = -0.3;
  group.add(podiumBody, podiumSlope, micStem);

  // 6. Potted Shrubs & Ceremonial Flagpoles flanking Front Stairs
  const potGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.38, 8);
  const bushGeo = new THREE.DodecahedronGeometry(0.36, 0);
  const miniPoleGeo = new THREE.CylinderGeometry(0.035, 0.045, 2.35, 6);
  const miniFlagGeo = new THREE.BoxGeometry(0.55, 0.34, 0.03);
  disposables.geometries.push(potGeo, bushGeo, miniPoleGeo, miniFlagGeo);

  for (const fx of [-1.75, 1.75]) {
    const pot = new THREE.Mesh(potGeo, palette.woodTrimMat);
    pot.position.set(fx, 0.19, depth / 2 + 0.65);
    pot.castShadow = true;
    const bush = new THREE.Mesh(bushGeo, shrubLeafMat);
    bush.position.set(fx, 0.58, depth / 2 + 0.65);
    bush.castShadow = true;

    const pole = new THREE.Mesh(miniPoleGeo, goldMat);
    pole.position.set(fx * 1.45, deckY + 1.15, depth / 2 - 0.12);
    const flag = new THREE.Mesh(miniFlagGeo, fx < 0 ? velvetRedMat : drapeGoldMat);
    flag.position.set(fx * 1.45 + (fx < 0 ? -0.28 : 0.28), deckY + 2.08, depth / 2 - 0.12);
    group.add(pot, bush, pole, flag);
  }

  // 7. Warm Ceiling Light Panel (Glows warmly at night!)
  const ceilLightGeo = new THREE.BoxGeometry(width - 1.2, 0.06, depth - 1.2);
  disposables.geometries.push(ceilLightGeo);
  const ceilLight = new THREE.Mesh(ceilLightGeo, palette.domeInteriorLightMat);
  ceilLight.position.set(0, roofBaseY - 0.05, 0);
  group.add(ceilLight);

  // 8. Two-Tier Thai Ceremonial Canopy Roof (หลังคาจั่วปะรำพิธีซ้อนชั้น + ยอดมุขสีทอง)
  const rw = width + 1.4;
  const rd = depth + 1.5;
  const roofH = 1.75;

  const mainRoofShape = new THREE.Shape();
  mainRoofShape.moveTo(-rd / 2, 0);
  mainRoofShape.lineTo(0, roofH);
  mainRoofShape.lineTo(rd / 2, 0);
  mainRoofShape.closePath();

  const mainRoofGeo = new THREE.ExtrudeGeometry(mainRoofShape, {
    depth: rw,
    bevelEnabled: false,
  });
  mainRoofGeo.rotateY(Math.PI / 2);
  mainRoofGeo.translate(-rw / 2, roofBaseY, 0);
  mainRoofGeo.computeVertexNormals();
  disposables.geometries.push(mainRoofGeo);

  const mainRoof = new THREE.Mesh(mainRoofGeo, roofMat);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  mainRoof.userData.isRoof = true;
  group.add(mainRoof);

  // Upper 2nd-tier Ceremonial Front Gable Crown projecting toward +Z (มุขจั่วหน้าปะรำพิธี)
  const crownW = 3.8;
  const crownD = 3.0;
  const crownH = 1.28;
  const crownShape = new THREE.Shape();
  crownShape.moveTo(-crownW / 2, 0);
  crownShape.lineTo(0, crownH);
  crownShape.lineTo(crownW / 2, 0);
  crownShape.closePath();

  const crownRoofGeo = new THREE.ExtrudeGeometry(crownShape, {
    depth: crownD,
    bevelEnabled: false,
  });
  crownRoofGeo.translate(0, roofBaseY + 0.55, 0.15);
  crownRoofGeo.computeVertexNormals();
  disposables.geometries.push(crownRoofGeo);

  const crownRoof = new THREE.Mesh(crownRoofGeo, roofMat);
  crownRoof.castShadow = true;
  crownRoof.receiveShadow = true;
  crownRoof.userData.isRoof = true;
  group.add(crownRoof);

  // Gold Ridge Beam, Front Gable Bargeboards & Spire Finial (สันหลังคา & ปั้นลมยอดมุขสีทอง)
  const ridgeBeamGeo = new THREE.BoxGeometry(rw + 0.24, 0.15, 0.22);
  const cSlopeLen = Math.hypot(crownW / 2 + 0.1, crownH);
  const cSlopeAng = Math.atan2(crownH, crownW / 2);
  const cBargeGeo = new THREE.BoxGeometry(cSlopeLen, 0.14, 0.14);
  const spireGeo = new THREE.ConeGeometry(0.11, 0.72, 6);
  disposables.geometries.push(ridgeBeamGeo, cBargeGeo, spireGeo);

  const ridgeBeam = new THREE.Mesh(ridgeBeamGeo, goldMat);
  ridgeBeam.position.set(0, roofBaseY + roofH + 0.04, 0);
  group.add(ridgeBeam);

  const frontGableZ = 0.15 + crownD + 0.02;
  for (const sSide of [-1, 1]) {
    const barge = new THREE.Mesh(cBargeGeo, goldMat);
    barge.position.set(sSide * (crownW / 4), roofBaseY + 0.55 + crownH / 2, frontGableZ);
    barge.rotation.z = -sSide * cSlopeAng;
    group.add(barge);
  }
  const spire = new THREE.Mesh(spireGeo, goldMat);
  spire.position.set(0, roofBaseY + 0.55 + crownH + 0.3, frontGableZ);
  group.add(spire);

  tagLocation(group, locationId);
  return group;
}

/**
 * 2-Story Vintage Aged Wooden School Music Building with Open Loose-Soil Undercroft (อาคารดนตรี 2 ชั้น หลังไม้เก่าๆ ชั้นล่างเป็นใต้ถุนดินร่วน)
 */
export function createOldWoodenMusicBuilding(
  opts: { width: number; depth: number; roofColor?: number; locationId?: string },
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const { width, depth, roofColor = 0x7c5338, locationId } = opts;
  const group = new THREE.Group();

  const soilH = 0.07;
  const stiltH = 2.38;
  const deckY = soilH + stiltH; // 2.45
  const deckH = 0.16;
  const upperBaseY = deckY + deckH; // 2.61
  const wallH = 2.48;
  const roofBaseY = upperBaseY + wallH; // 5.09

  // Weathered aged timber tones
  const agedWallMat = new THREE.MeshStandardMaterial({
    color: 0x7b5436,
    map: palette.woodPlankTex,
    roughness: 0.88,
    metalness: 0.01,
  });
  const agedDeckMat = new THREE.MeshStandardMaterial({
    color: 0x674329,
    map: palette.woodPlankTex,
    roughness: 0.9,
    metalness: 0.01,
  });
  const agedDarkMat = new THREE.MeshStandardMaterial({
    color: 0x432917,
    map: palette.woodPlankTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const agedGableMat = new THREE.MeshStandardMaterial({
    color: 0x8d6342,
    map: palette.woodPlankTex,
    roughness: 0.86,
    metalness: 0.01,
  });
  const brassNoteMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.36,
    metalness: 0.45,
  });
  const signCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf7edd8,
    roughness: 0.78,
    metalness: 0.01,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.74,
    metalness: 0.04,
    flatShading: true,
  });
  disposables.materials.push(
    agedWallMat,
    agedDeckMat,
    agedDarkMat,
    agedGableMat,
    brassNoteMat,
    signCreamMat,
    roofMat
  );

  // 1. Loose Loamy Brown Soil Floor under the Open Stilts (พื้นดินร่วนใต้ถุน)
  const soilPadGeo = new THREE.BoxGeometry(width + 1.5, soilH, depth + 1.3);
  const clodGeo = new THREE.DodecahedronGeometry(0.45, 0);
  disposables.geometries.push(soilPadGeo, clodGeo);

  const soilPad = new THREE.Mesh(soilPadGeo, palette.loamSoilMat);
  soilPad.position.set(0.15, soilH / 2, 0);
  soilPad.receiveShadow = true;
  group.add(soilPad);

  // Soft natural loose-earth mounds & clods scattered lightly on the soil under/around the stilts
  const clodSpots: [number, number, number, number][] = [
    [-1.9, -3.1, 1.7, 0.2],
    [-0.5, -1.0, 1.9, 0.16],
    [1.1, 2.2, 1.5, 0.18],
    [-1.7, 3.3, 1.6, 0.22],
    [0.6, -3.9, 1.4, 0.17],
    [-2.8, 0.8, 1.5, 0.19],
  ];
  for (const [cx, cz, sx, sy] of clodSpots) {
    const clod = new THREE.Mesh(clodGeo, palette.loamSoilMat);
    clod.scale.set(sx, sy, sx * 0.82);
    clod.position.set(cx, soilH + 0.01, cz);
    clod.rotation.y = cx * 0.7 + cz;
    clod.receiveShadow = true;
    group.add(clod);
  }

  // 2. Open Ground-Floor Stilt Columns & Concrete Pier Footings (เสาไม้ใต้ถุน + ตอม่อ)
  const porchW = 1.35;
  const bodyW = width - porchW;
  const bodyD = depth * 0.9;
  const bodyX = -porchW / 2;
  const eastWallX = bodyX + bodyW / 2;
  const westWallX = bodyX - bodyW / 2;
  const porchEdgeX = width / 2 - 0.18;

  const stiltZList = [-bodyD / 2 + 0.22, -bodyD * 0.17, bodyD * 0.17, bodyD / 2 - 0.22];
  const stiltXList = [westWallX + 0.12, eastWallX - 0.08, porchEdgeX];

  const footingGeo = new THREE.BoxGeometry(0.38, 0.16, 0.38);
  const stiltPostGeo = new THREE.CylinderGeometry(0.11, 0.135, stiltH + 0.04, 8);
  const fullPostGeo = new THREE.CylinderGeometry(0.1, 0.13, stiltH + deckH + wallH, 8);
  const braceGeo = new THREE.BoxGeometry(0.62, 0.08, 0.08);
  disposables.geometries.push(footingGeo, stiltPostGeo, fullPostGeo, braceGeo);

  for (const sz of stiltZList) {
    for (const sx of stiltXList) {
      const foot = new THREE.Mesh(footingGeo, palette.plinthMat);
      foot.position.set(sx, soilH + 0.06, sz);
      foot.receiveShadow = true;
      group.add(foot);

      const isOuterPost = sx === porchEdgeX || sx === westWallX + 0.12;
      const post = new THREE.Mesh(isOuterPost ? fullPostGeo : stiltPostGeo, agedDarkMat);
      post.position.set(
        sx,
        soilH + (isOuterPost ? (stiltH + deckH + wallH) / 2 : stiltH / 2),
        sz
      );
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      // Diagonal wooden knee braces under the 2nd-floor timber joists
      if (sx === porchEdgeX) {
        const brace = new THREE.Mesh(braceGeo, agedDarkMat);
        brace.position.set(sx - 0.22, deckY - 0.22, sz);
        brace.rotation.z = -0.68;
        group.add(brace);
      }
    }
  }

  // Under-stilt rustic Thai wooden daybed bench (แคร่ไม้ใต้ถุน) & practice stools on the loose soil
  const kraeTopGeo = new THREE.BoxGeometry(1.35, 0.09, 2.2);
  const kraeLegGeo = new THREE.BoxGeometry(0.1, 0.42, 0.1);
  const stoolTopGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.07, 8);
  const stoolLegGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.36, 6);
  disposables.geometries.push(kraeTopGeo, kraeLegGeo, stoolTopGeo, stoolLegGeo);

  const kraeX = -0.95;
  const kraeZ = -2.25;
  const kraeTop = new THREE.Mesh(kraeTopGeo, agedGableMat);
  kraeTop.position.set(kraeX, soilH + 0.44, kraeZ);
  kraeTop.castShadow = true;
  kraeTop.receiveShadow = true;
  group.add(kraeTop);
  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.92, 0.92]) {
      const kLeg = new THREE.Mesh(kraeLegGeo, agedDarkMat);
      kLeg.position.set(kraeX + lx, soilH + 0.21, kraeZ + lz);
      group.add(kLeg);
    }
  }

  for (const [stX, stZ] of [
    [-0.95, 2.1],
    [-0.2, 2.75],
  ]) {
    const sTop = new THREE.Mesh(stoolTopGeo, agedGableMat);
    sTop.position.set(stX, soilH + 0.38, stZ);
    sTop.castShadow = true;
    const sLeg = new THREE.Mesh(stoolLegGeo, agedDarkMat);
    sLeg.position.set(stX, soilH + 0.18, stZ);
    group.add(sTop, sLeg);
  }

  // 3. Second-Floor Timber Joists, Plank Deck, Veranda Railings & Exterior Wooden Staircase
  const deckGeo = new THREE.BoxGeometry(width + 0.36, deckH, depth + 0.26);
  const joistTrimGeo = new THREE.BoxGeometry(width + 0.44, 0.14, depth + 0.34);
  disposables.geometries.push(deckGeo, joistTrimGeo);

  const deck = new THREE.Mesh(deckGeo, agedDeckMat);
  deck.position.y = deckY + deckH / 2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  const joistTrim = new THREE.Mesh(joistTrimGeo, agedDarkMat);
  joistTrim.position.y = deckY + 0.02;
  group.add(deck, joistTrim);

  // East (+X) 2nd-floor wooden veranda railings on north & south halves (leaving central stair gap)
  const railSpanLen = bodyD / 2 - 1.15;
  const railBarGeo = new THREE.BoxGeometry(0.08, 0.08, railSpanLen);
  const balGeo = new THREE.BoxGeometry(0.05, 0.68, 0.05);
  disposables.geometries.push(railBarGeo, balGeo);

  for (const sideZ of [-1, 1]) {
    const rzCenter = sideZ * (bodyD / 4 + 0.38);
    for (const ry of [upperBaseY + 0.72, upperBaseY + 0.2]) {
      const rBar = new THREE.Mesh(railBarGeo, agedDarkMat);
      rBar.position.set(porchEdgeX, ry, rzCenter);
      group.add(rBar);
    }
    for (let bi = -2; bi <= 2; bi++) {
      const bal = new THREE.Mesh(balGeo, agedGableMat);
      bal.position.set(porchEdgeX, upperBaseY + 0.38, rzCenter + bi * (railSpanLen / 5));
      group.add(bal);
    }
  }

  // Exterior Wooden Staircase descending from 2nd-floor veranda down to stone pad on loose soil
  const stairSteps = 8;
  const stairRun = 1.85;
  const stairWidth = 1.35;
  const treadGeo = new THREE.BoxGeometry(0.3, 0.07, stairWidth);
  const stringerLen = Math.hypot(stairRun, upperBaseY - soilH);
  const stairAngle = Math.atan2(upperBaseY - soilH, stairRun);
  const stringerGeo = new THREE.BoxGeometry(stringerLen, 0.14, 0.09);
  const stairRailGeo = new THREE.BoxGeometry(stringerLen + 0.12, 0.07, 0.08);
  const newelGeo = new THREE.BoxGeometry(0.11, 0.9, 0.11);
  const landingStoneGeo = new THREE.BoxGeometry(0.95, 0.08, 1.75);
  disposables.geometries.push(treadGeo, stringerGeo, stairRailGeo, newelGeo, landingStoneGeo);

  const landingStone = new THREE.Mesh(landingStoneGeo, palette.plinthMat);
  landingStone.position.set(porchEdgeX + 0.15 + stairRun + 0.25, soilH + 0.04, 0);
  landingStone.receiveShadow = true;
  group.add(landingStone);

  for (let si = 0; si < stairSteps; si++) {
    const frac = (si + 0.5) / stairSteps;
    const sx = porchEdgeX + 0.12 + frac * stairRun;
    const sy = THREE.MathUtils.lerp(upperBaseY - 0.04, soilH + 0.12, frac);
    const tread = new THREE.Mesh(treadGeo, agedDeckMat);
    tread.position.set(sx, sy, 0);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }
  const midStairX = porchEdgeX + 0.12 + stairRun / 2;
  const midStairY = (upperBaseY + soilH) / 2;
  for (const side of [-1, 1]) {
    const sz = side * (stairWidth / 2 + 0.03);
    const stringer = new THREE.Mesh(stringerGeo, agedDarkMat);
    stringer.position.set(midStairX, midStairY - 0.05, sz);
    stringer.rotation.z = -stairAngle;
    stringer.castShadow = true;

    const handRail = new THREE.Mesh(stairRailGeo, agedDarkMat);
    handRail.position.set(midStairX, midStairY + 0.72, sz);
    handRail.rotation.z = -stairAngle;

    const botNewel = new THREE.Mesh(newelGeo, agedDarkMat);
    botNewel.position.set(porchEdgeX + 0.12 + stairRun, soilH + 0.45, sz);
    group.add(stringer, handRail, botNewel);
  }

  // 4. Upper 2nd-Floor Aged Wooden Music Room Body, Batten Strips & Shuttered Windows
  const bodyGeo = new THREE.BoxGeometry(bodyW, wallH, bodyD);
  disposables.geometries.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, agedWallMat);
  body.position.set(bodyX, upperBaseY + wallH / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const skirtBandGeo = new THREE.BoxGeometry(bodyW + 0.08, 0.16, bodyD + 0.08);
  const postGeo = new THREE.BoxGeometry(0.14, wallH + 0.04, 0.14);
  disposables.geometries.push(skirtBandGeo, postGeo);

  for (const by of [upperBaseY + 0.08, roofBaseY - 0.08]) {
    const band = new THREE.Mesh(skirtBandGeo, agedDarkMat);
    band.position.set(bodyX, by, 0);
    group.add(band);
  }
  for (const sx of [westWallX, eastWallX]) {
    for (const sz of [-bodyD / 2, -bodyD * 0.18, bodyD * 0.18, bodyD / 2]) {
      const batten = new THREE.Mesh(postGeo, agedDarkMat);
      batten.position.set(sx, upperBaseY + wallH / 2, sz);
      group.add(batten);
    }
  }

  const doorFrameGeo = new THREE.BoxGeometry(0.1, 1.86, 1.32);
  const doorLeafGeo = new THREE.BoxGeometry(0.12, 1.72, 1.12);
  const winFrameGeo = new THREE.BoxGeometry(0.09, 1.08, 0.96);
  const winGlassGeo = new THREE.BoxGeometry(0.11, 0.9, 0.78);
  const shutterGeo = new THREE.BoxGeometry(0.07, 0.92, 0.3);
  disposables.geometries.push(doorFrameGeo, doorLeafGeo, winFrameGeo, winGlassGeo, shutterGeo);

  const doorFrame = new THREE.Mesh(doorFrameGeo, agedDarkMat);
  doorFrame.position.set(eastWallX + 0.02, upperBaseY + 0.93, 0);
  const doorLeaf = new THREE.Mesh(doorLeafGeo, agedGableMat);
  doorLeaf.position.set(eastWallX + 0.04, upperBaseY + 0.89, 0);
  group.add(doorFrame, doorLeaf);

  for (const wz of [-3.3, -1.7, 1.7, 3.3]) {
    // East 2nd-floor veranda windows
    const wfE = new THREE.Mesh(winFrameGeo, agedDarkMat);
    wfE.position.set(eastWallX + 0.02, upperBaseY + 1.36, wz);
    const wgE = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
    wgE.position.set(eastWallX + 0.04, upperBaseY + 1.36, wz);
    group.add(wfE, wgE);
    for (const sSide of [-1, 1]) {
      const sh = new THREE.Mesh(shutterGeo, agedDarkMat);
      sh.position.set(eastWallX + 0.07, upperBaseY + 1.36, wz + sSide * 0.55);
      group.add(sh);
    }

    // West 2nd-floor back windows
    const wfW = new THREE.Mesh(winFrameGeo, agedDarkMat);
    wfW.position.set(westWallX - 0.02, upperBaseY + 1.36, wz);
    const wgW = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
    wgW.position.set(westWallX - 0.04, upperBaseY + 1.36, wz);
    group.add(wfW, wgW);
  }

  // 5. 2nd-Floor Veranda Musical Props (Old Wooden Ranat/Xylophone Stand & Bench)
  const benchTopGeo = new THREE.BoxGeometry(0.42, 0.07, 1.5);
  const benchLegGeo = new THREE.BoxGeometry(0.32, 0.34, 0.08);
  const ranatBaseGeo = new THREE.BoxGeometry(0.38, 0.24, 1.25);
  const ranatBarsGeo = new THREE.BoxGeometry(0.32, 0.06, 1.15);
  disposables.geometries.push(benchTopGeo, benchLegGeo, ranatBaseGeo, ranatBarsGeo);

  const benchTop = new THREE.Mesh(benchTopGeo, agedGableMat);
  benchTop.position.set(eastWallX + 0.42, upperBaseY + 0.38, -2.5);
  benchTop.castShadow = true;
  group.add(benchTop);
  for (const lz of [-3.05, -1.95]) {
    const bLeg = new THREE.Mesh(benchLegGeo, agedDarkMat);
    bLeg.position.set(eastWallX + 0.42, upperBaseY + 0.17, lz);
    group.add(bLeg);
  }

  const ranatBase = new THREE.Mesh(ranatBaseGeo, agedDarkMat);
  ranatBase.position.set(eastWallX + 0.44, upperBaseY + 0.2, 2.55);
  ranatBase.castShadow = true;
  const ranatBars = new THREE.Mesh(ranatBarsGeo, brassNoteMat);
  ranatBars.position.set(eastWallX + 0.44, upperBaseY + 0.35, 2.55);
  group.add(ranatBase, ranatBars);

  // 6. Aged Steep Gable Roof with Wooden Gable Slats & Bargeboards
  const rw = width + 0.95;
  const rd = depth + 0.85;
  const roofH = 1.95;

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-rw / 2, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(rw / 2, 0);
  roofShape.lineTo(rw / 2 - 0.18, 0);
  roofShape.lineTo(0, roofH - 0.18);
  roofShape.lineTo(-rw / 2 + 0.18, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: rd,
    bevelEnabled: false,
  });
  roofGeo.translate(0, roofBaseY - 0.04, -rd / 2);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData.isRoof = true;
  group.add(roofMesh);

  // Slatted Wooden Gable Infill Triangles at North & South ends
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-rw / 2 + 0.24, 0);
  gableShape.lineTo(0, roofH - 0.14);
  gableShape.lineTo(rw / 2 - 0.24, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: rd - 0.35,
    bevelEnabled: false,
  });
  gableGeo.translate(0, roofBaseY - 0.04, -(rd - 0.35) / 2);
  gableGeo.computeVertexNormals();
  disposables.geometries.push(gableGeo);

  const gableFill = new THREE.Mesh(gableGeo, agedGableMat);
  gableFill.castShadow = true;
  group.add(gableFill);

  // Aged Ridge & Timber Bargeboards
  const ridgeGeo = new THREE.BoxGeometry(0.18, 0.16, rd + 0.16);
  const slopeLen = Math.hypot(rw / 2 + 0.08, roofH);
  const slopeAng = Math.atan2(roofH, rw / 2);
  const bargeGeo = new THREE.BoxGeometry(slopeLen, 0.14, 0.12);
  disposables.geometries.push(ridgeGeo, bargeGeo);

  const ridge = new THREE.Mesh(ridgeGeo, agedDarkMat);
  ridge.position.set(0, roofBaseY + roofH - 0.02, 0);
  group.add(ridge);

  for (const endZ of [-rd / 2, rd / 2]) {
    for (const sSide of [-1, 1]) {
      const barge = new THREE.Mesh(bargeGeo, agedDarkMat);
      barge.position.set(sSide * (rw / 4), roofBaseY + roofH / 2 - 0.02, endZ);
      barge.rotation.z = -sSide * slopeAng;
      group.add(barge);
    }
  }

  // 7. Vintage Wooden Music Note Signboards (ป้ายสัญลักษณ์โน้ตดนตรี ♪) on East Eave & South Gable
  const createNotePlaque = () => {
    const pGroup = new THREE.Group();
    const backGeo = new THREE.BoxGeometry(1.36, 0.86, 0.1);
    const faceGeo = new THREE.BoxGeometry(1.18, 0.68, 0.12);
    const headGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.15, 10);
    headGeo.rotateX(Math.PI / 2);
    const stemGeo = new THREE.BoxGeometry(0.065, 0.4, 0.15);
    const flagGeo = new THREE.BoxGeometry(0.24, 0.07, 0.15);
    disposables.geometries.push(backGeo, faceGeo, headGeo, stemGeo, flagGeo);

    const back = new THREE.Mesh(backGeo, agedDarkMat);
    const face = new THREE.Mesh(faceGeo, signCreamMat);
    face.position.z = 0.015;
    const head1 = new THREE.Mesh(headGeo, brassNoteMat);
    head1.position.set(-0.14, -0.11, 0.03);
    const stem1 = new THREE.Mesh(stemGeo, brassNoteMat);
    stem1.position.set(-0.04, 0.08, 0.03);
    const head2 = new THREE.Mesh(headGeo, brassNoteMat);
    head2.position.set(0.16, -0.07, 0.03);
    const stem2 = new THREE.Mesh(stemGeo, brassNoteMat);
    stem2.position.set(0.26, 0.12, 0.03);
    const beam = new THREE.Mesh(flagGeo, brassNoteMat);
    beam.scale.x = 1.45;
    beam.position.set(0.11, 0.27, 0.03);
    beam.rotation.z = 0.14;
    pGroup.add(back, face, head1, stem1, head2, stem2, beam);
    return pGroup;
  };

  const eastSign = createNotePlaque();
  eastSign.rotation.y = Math.PI / 2;
  eastSign.position.set(rw / 2 - 0.12, roofBaseY + 0.14, 0);
  group.add(eastSign);

  const southSign = createNotePlaque();
  southSign.position.set(0, roofBaseY + 0.62, rd / 2 + 0.04);
  group.add(southSign);

  tagLocation(group, locationId);
  return group;
}

/**
 * Dome-Roofed School Cafeteria with Long Dining Tables & Benches (โรงอาหารแบบโดม มีโต๊ะและม้านั่งยาว)
 */
export function createDomeCanteen(
  opts: { width: number; depth: number; height?: number; roofColor?: number; locationId?: string },
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures?: THREE.Texture[] }
): THREE.Group {
  const { width, depth, height = 5.6, roofColor = 0x2bb0a6, locationId } = opts;
  const group = new THREE.Group();

  const plinthH = 0.28;
  const tileH = 0.06;
  const deckY = plinthH + tileH; // 0.34
  const eaveH = 2.95;
  const eaveY = deckY + eaveH; // 3.29
  const archRise = Math.max(1.8, height - eaveH);

  // Calibrated cafeteria materials
  const tableTopMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf84,
    map: palette.woodPlankTex,
    roughness: 0.48,
    metalness: 0.02,
  });
  const benchSeatMat = new THREE.MeshStandardMaterial({
    color: 0xe3b15e,
    map: palette.woodPlankTex,
    roughness: 0.56,
    metalness: 0.02,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.26,
    metalness: 0.72,
  });
  const counterWallMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.76,
    metalness: 0.02,
  });
  const stallAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.52,
    metalness: 0.04,
  });
  const stallEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.52,
    metalness: 0.04,
  });
  const trayBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.36,
    metalness: 0.05,
  });
  const trayCoralMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.36,
    metalness: 0.05,
  });
  const domeRoofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.52,
    metalness: 0.08,
  });
  disposables.materials.push(
    tableTopMat,
    benchSeatMat,
    stainlessMat,
    counterWallMat,
    stallAmberMat,
    stallEmeraldMat,
    trayBlueMat,
    trayCoralMat,
    domeRoofMat
  );

  // 1. Concrete Foundation Plinth, Tiled Dining Floor & Entry Steps
  const plinthGeo = new THREE.BoxGeometry(width + 0.7, plinthH, depth + 0.7);
  const floorGeo = new THREE.BoxGeometry(width + 0.14, tileH, depth + 0.14);
  const stepGeo = new THREE.BoxGeometry(2.8, plinthH * 0.55, 0.58);
  disposables.geometries.push(plinthGeo, floorGeo, stepGeo);

  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const floor = new THREE.Mesh(floorGeo, palette.canteenFloorMat);
  floor.position.y = plinthH + tileH / 2;
  floor.receiveShadow = true;
  group.add(plinth, floor);

  for (const zSide of [-1, 1]) {
    const step = new THREE.Mesh(stepGeo, palette.plinthMat);
    step.position.set(0.9, (plinthH * 0.55) / 2, zSide * (depth / 2 + 0.54));
    step.receiveShadow = true;
    group.add(step);
  }

  // 2. Open Perimeter Columns, Base Piers & Low Waist Curbs (leaving wide open dining hall)
  const colCount = 4;
  const colGeo = new THREE.CylinderGeometry(0.15, 0.18, eaveH, 8);
  const colBaseGeo = new THREE.BoxGeometry(0.42, 0.24, 0.42);
  const eaveBeamGeo = new THREE.BoxGeometry(width + 0.45, 0.2, 0.24);
  disposables.geometries.push(colGeo, colBaseGeo, eaveBeamGeo);

  for (const zSide of [-1, 1]) {
    const cz = zSide * (depth / 2 - 0.28);
    for (let i = 0; i < colCount; i++) {
      const cx = -width / 2 + 0.4 + (i * (width - 0.8)) / (colCount - 1);
      const col = new THREE.Mesh(colGeo, palette.trimWhiteMat);
      col.position.set(cx, deckY + eaveH / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;

      const cBase = new THREE.Mesh(colBaseGeo, palette.plinthMat);
      cBase.position.set(cx, deckY + 0.12, cz);
      group.add(col, cBase);
    }

    const eaveBeam = new THREE.Mesh(eaveBeamGeo, palette.trimWhiteMat);
    eaveBeam.position.set(0, eaveY - 0.08, cz);
    eaveBeam.castShadow = true;
    group.add(eaveBeam);
  }

  // Low knee walls along outer flanking bays (center left open for entry)
  const kneeWallW = 3.2;
  const kneeWallGeo = new THREE.BoxGeometry(kneeWallW, 0.52, 0.16);
  const kneeCapGeo = new THREE.BoxGeometry(kneeWallW + 0.06, 0.07, 0.22);
  disposables.geometries.push(kneeWallGeo, kneeCapGeo);

  for (const zSide of [-1, 1]) {
    const kz = zSide * (depth / 2 - 0.28);
    for (const kx of [-width / 2 + 0.4 + kneeWallW / 2, width / 2 - 0.4 - kneeWallW / 2]) {
      const kw = new THREE.Mesh(kneeWallGeo, palette.wallCreamMat);
      kw.position.set(kx, deckY + 0.26, kz);
      kw.castShadow = true;
      kw.receiveShadow = true;
      const kc = new THREE.Mesh(kneeCapGeo, palette.plinthMat);
      kc.position.set(kx, deckY + 0.54, kz);
      group.add(kw, kc);
    }
  }

  // 3. Curved Barrel-Vault Dome Roof + White Arch Rim Trims + Interior Steel Trusses & Lights
  const archSpan = depth + 1.05;
  const thickness = 0.24;
  const segments = 18;

  const archShape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ax = -archSpan / 2 + t * archSpan;
    const ay = Math.sin(t * Math.PI) * archRise;
    if (i === 0) archShape.moveTo(ax, ay);
    else archShape.lineTo(ax, ay);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const ax = -archSpan / 2 + t * archSpan;
    const ay = Math.sin(t * Math.PI) * archRise - thickness;
    archShape.lineTo(ax, ay);
  }
  archShape.closePath();

  const domeGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: width + 0.9,
    bevelEnabled: false,
  });
  domeGeo.rotateY(Math.PI / 2);
  domeGeo.translate(-(width + 0.9) / 2, eaveY, 0);
  domeGeo.computeVertexNormals();
  disposables.geometries.push(domeGeo);

  const domeMesh = new THREE.Mesh(domeGeo, domeRoofMat);
  domeMesh.castShadow = true;
  domeMesh.receiveShadow = true;
  domeMesh.userData.isRoof = true;
  group.add(domeMesh);

  // White structural arch rib trims at West, interior bays & East ends
  const archRibShape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const ax = -archSpan / 2 + 0.14 + t * (archSpan - 0.28);
    const ay = Math.sin(t * Math.PI) * (archRise - 0.12);
    if (i === 0) archRibShape.moveTo(ax, ay);
    else archRibShape.lineTo(ax, ay);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const ax = -archSpan / 2 + 0.14 + t * (archSpan - 0.28);
    const ay = Math.sin(t * Math.PI) * (archRise - 0.12) - 0.16;
    archRibShape.lineTo(ax, ay);
  }
  archRibShape.closePath();

  const archRibGeo = new THREE.ExtrudeGeometry(archRibShape, {
    depth: 0.14,
    bevelEnabled: false,
  });
  archRibGeo.rotateY(Math.PI / 2);
  archRibGeo.translate(-0.07, eaveY, 0);
  archRibGeo.computeVertexNormals();

  const tieBeamGeo = new THREE.BoxGeometry(0.14, 0.14, depth - 0.56);
  const lampBarGeo = new THREE.BoxGeometry(2.1, 0.09, 0.22);
  const lampCordGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6);
  disposables.geometries.push(archRibGeo, tieBeamGeo, lampBarGeo, lampCordGeo);

  for (let i = 0; i < colCount; i++) {
    const cx = -width / 2 + 0.4 + (i * (width - 0.8)) / (colCount - 1);
    const archRib = new THREE.Mesh(archRibGeo, palette.trimWhiteMat);
    archRib.position.x = cx;
    group.add(archRib);

    const tie = new THREE.Mesh(tieBeamGeo, palette.metalPoleMat);
    tie.position.set(cx, eaveY - 0.06, 0);
    group.add(tie);
  }

  for (const lx of [-1.25, 2.55]) {
    for (const lz of [-1.25, 1.25]) {
      const lamp = new THREE.Mesh(lampBarGeo, palette.domeInteriorLightMat);
      lamp.position.set(lx, eaveY + archRise * 0.52, lz);
      const cord = new THREE.Mesh(lampCordGeo, palette.metalPoleMat);
      cord.position.set(lx, eaveY + archRise * 0.52 + 0.68, lz);
      group.add(lamp, cord);
    }
  }

  // Canteen Plate-and-Spoon Emblem Signboard on South (+Z) & North (-Z) Eave Beams
  const signBackGeo = new THREE.BoxGeometry(1.65, 0.66, 0.1);
  const plateGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
  plateGeo.rotateX(Math.PI / 2);
  const utensilGeo = new THREE.BoxGeometry(0.055, 0.36, 0.13);
  disposables.geometries.push(signBackGeo, plateGeo, utensilGeo);

  for (const zSide of [-1, 1]) {
    const sz = zSide * (depth / 2 - 0.16);
    const sy = eaveY - 0.04;
    const sBack = new THREE.Mesh(signBackGeo, stallAmberMat);
    sBack.position.set(0.9, sy, sz);
    const plate = new THREE.Mesh(plateGeo, palette.trimWhiteMat);
    plate.position.set(0.9, sy, sz + zSide * 0.03);
    const fork = new THREE.Mesh(utensilGeo, stainlessMat);
    fork.position.set(0.56, sy, sz + zSide * 0.03);
    const spoon = new THREE.Mesh(utensilGeo, stainlessMat);
    spoon.position.set(1.24, sy, sz + zSide * 0.03);
    group.add(sBack, plate, fork, spoon);
  }

  // 4. West-End Food Serving Counter & Kitchen Stalls (โซนตักอาหาร)
  const kitchenBackWallGeo = new THREE.BoxGeometry(0.2, 2.05, depth - 1.5);
  const counterBaseGeo = new THREE.BoxGeometry(0.88, 0.86, depth - 1.8);
  const counterTopGeo = new THREE.BoxGeometry(1.02, 0.08, depth - 1.7);
  const stallCanopyGeo = new THREE.BoxGeometry(0.85, 0.24, 2.85);
  const warmerPanGeo = new THREE.BoxGeometry(0.46, 0.09, 0.62);
  disposables.geometries.push(
    kitchenBackWallGeo,
    counterBaseGeo,
    counterTopGeo,
    stallCanopyGeo,
    warmerPanGeo
  );

  const kitchenBack = new THREE.Mesh(kitchenBackWallGeo, palette.wallCreamMat);
  kitchenBack.position.set(-width / 2 + 0.32, deckY + 1.025, 0);
  kitchenBack.castShadow = true;
  kitchenBack.receiveShadow = true;

  const counterBase = new THREE.Mesh(counterBaseGeo, counterWallMat);
  counterBase.position.set(-width / 2 + 1.55, deckY + 0.43, 0);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterTop = new THREE.Mesh(counterTopGeo, stainlessMat);
  counterTop.position.set(-width / 2 + 1.55, deckY + 0.9, 0);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;

  const stall1 = new THREE.Mesh(stallCanopyGeo, stallAmberMat);
  stall1.position.set(-width / 2 + 1.48, deckY + 2.15, -1.65);
  const stall2 = new THREE.Mesh(stallCanopyGeo, stallEmeraldMat);
  stall2.position.set(-width / 2 + 1.48, deckY + 2.15, 1.65);

  group.add(kitchenBack, counterBase, counterTop, stall1, stall2);

  for (const wz of [-2.2, -1.0, 0.2, 1.4, 2.4]) {
    const pan = new THREE.Mesh(warmerPanGeo, stainlessMat);
    pan.position.set(-width / 2 + 1.55, deckY + 0.98, wz);
    group.add(pan);
  }

  // Handwashing Sink & Water Dispenser on East Edge
  const sinkCabinetGeo = new THREE.BoxGeometry(0.55, 0.78, 1.5);
  const sinkBasinGeo = new THREE.BoxGeometry(0.42, 0.08, 0.56);
  const tapGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6);
  disposables.geometries.push(sinkCabinetGeo, sinkBasinGeo, tapGeo);

  const sinkCab = new THREE.Mesh(sinkCabinetGeo, palette.trimWhiteMat);
  sinkCab.position.set(width / 2 - 0.55, deckY + 0.39, -1.9);
  sinkCab.castShadow = true;
  group.add(sinkCab);
  for (const sz of [-2.28, -1.52]) {
    const basin = new THREE.Mesh(sinkBasinGeo, stainlessMat);
    basin.position.set(width / 2 - 0.55, deckY + 0.81, sz);
    const tap = new THREE.Mesh(tapGeo, stainlessMat);
    tap.position.set(width / 2 - 0.38, deckY + 0.92, sz);
    group.add(basin, tap);
  }

  // 5. Long Canteen Dining Tables & Flanking Long Benches (โต๊ะและม้านั่งยาวสำหรับนั่งทานข้าว: 2 แถว x 3 ชุด = 6 ชุดใหญ่)
  const tableLen = 2.8;
  const tableW = 0.78;
  const benchW = 0.32;
  const tableTopGeo = new THREE.BoxGeometry(tableLen, 0.08, tableW);
  const benchSeatGeo = new THREE.BoxGeometry(tableLen, 0.07, benchW);
  const tableLegGeo = new THREE.BoxGeometry(0.07, 0.7, 0.07);
  const benchLegGeo = new THREE.BoxGeometry(0.07, 0.42, 0.07);
  const crossTieGeo = new THREE.BoxGeometry(0.06, 0.06, 1.32);
  const longRailGeo = new THREE.BoxGeometry(tableLen - 0.36, 0.06, 0.06);
  const trayGeo = new THREE.BoxGeometry(0.36, 0.03, 0.26);
  const cupGeo = new THREE.CylinderGeometry(0.045, 0.038, 0.09, 8);
  disposables.geometries.push(
    tableTopGeo,
    benchSeatGeo,
    tableLegGeo,
    benchLegGeo,
    crossTieGeo,
    longRailGeo,
    trayGeo,
    cupGeo
  );

  const colCentersX = [-1.2, 2.55];
  const rowCentersZ = [-2.25, 0, 2.25];

  rowCentersZ.forEach((rz, rowIdx) => {
    colCentersX.forEach((cx, colIdx) => {
      const setGroup = new THREE.Group();

      // Long Table Top
      const tTop = new THREE.Mesh(tableTopGeo, tableTopMat);
      tTop.position.set(0, 0.72, 0);
      tTop.castShadow = true;
      tTop.receiveShadow = true;
      setGroup.add(tTop);

      // Two Long Benches flanking the table (front & back)
      for (const bSide of [-1, 1]) {
        const bSeat = new THREE.Mesh(benchSeatGeo, benchSeatMat);
        bSeat.position.set(0, 0.43, bSide * 0.62);
        bSeat.castShadow = true;
        bSeat.receiveShadow = true;
        setGroup.add(bSeat);
      }

      // Steel Support Frames & Crossbars at both ends of the table+bench unit
      for (const lx of [-tableLen / 2 + 0.26, tableLen / 2 - 0.26]) {
        for (const tz of [-tableW / 2 + 0.08, tableW / 2 - 0.08]) {
          const tLeg = new THREE.Mesh(tableLegGeo, palette.metalPoleMat);
          tLeg.position.set(lx, 0.35, tz);
          tLeg.castShadow = true;
          setGroup.add(tLeg);
        }
        for (const bz of [-0.62, 0.62]) {
          const bLeg = new THREE.Mesh(benchLegGeo, palette.metalPoleMat);
          bLeg.position.set(lx, 0.21, bz);
          bLeg.castShadow = true;
          setGroup.add(bLeg);
        }
        const tie = new THREE.Mesh(crossTieGeo, palette.metalPoleMat);
        tie.position.set(lx, 0.14, 0);
        setGroup.add(tie);
      }

      const underRail = new THREE.Mesh(longRailGeo, palette.metalPoleMat);
      underRail.position.set(0, 0.65, 0);
      setGroup.add(underRail);

      // Cute lunch trays & water cups on tables
      const trayOffsets = [-0.85, 0.1, 0.92];
      trayOffsets.forEach((tx, tIdx) => {
        if ((rowIdx + colIdx + tIdx) % 2 === 0) {
          const tray = new THREE.Mesh(trayGeo, (rowIdx + tIdx) % 2 === 0 ? trayBlueMat : trayCoralMat);
          tray.position.set(tx, 0.775, tIdx === 1 ? -0.16 : 0.16);
          const cup = new THREE.Mesh(cupGeo, stainlessMat);
          cup.position.set(tx + 0.24, 0.805, tIdx === 1 ? -0.18 : 0.18);
          setGroup.add(tray, cup);
        }
      });

      setGroup.position.set(cx, deckY, rz);
      group.add(setGroup);
    });
  });

  tagLocation(group, locationId);
  return group;
}

/**
 * Traditional Wooden School Canteen with Open Timber Dining Porch & Long Tables/Benches (โรงอาหารเก่า อาคารไม้)
 */
export function createWoodenCanteen(
  opts: { width: number; depth: number; roofColor?: number; locationId?: string },
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const { width, depth, roofColor = 0x34b896, locationId } = opts;
  const group = new THREE.Group();

  const plinthH = 0.26;
  const wallH = 2.85;
  const roofBaseY = plinthH + wallH;
  const roofH = 1.95;

  const trayAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.4,
    metalness: 0.04,
  });
  const trayMintMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.4,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.58,
    metalness: 0.06,
    flatShading: true,
  });
  disposables.materials.push(trayAmberMat, trayMintMat, roofMat);

  // 1. Concrete Base Plinth & Raised Wooden Porch Floor
  const plinthGeo = new THREE.BoxGeometry(width + 0.55, plinthH, depth + 0.55);
  const deckGeo = new THREE.BoxGeometry(width + 0.16, 0.08, depth + 0.16);
  disposables.geometries.push(plinthGeo, deckGeo);

  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const deck = new THREE.Mesh(deckGeo, palette.woodLightMat);
  deck.position.y = plinthH + 0.04;
  deck.receiveShadow = true;
  group.add(plinth, deck);

  const floorY = plinthH + 0.08; // 0.34

  // 2. West Enclosed Timber Kitchen / Counter Hall + East Open Wooden Dining Porch
  const bodyW = width * 0.58;
  const bodyD = depth - 0.5;
  const bodyX = -width / 2 + bodyW / 2 + 0.15;
  const eastWallX = bodyX + bodyW / 2;
  const westWallX = bodyX - bodyW / 2;
  const porchEdgeX = width / 2 - 0.2;

  const bodyGeo = new THREE.BoxGeometry(bodyW, wallH, bodyD);
  const skirtGeo = new THREE.BoxGeometry(bodyW + 0.1, 0.2, bodyD + 0.1);
  const topBandGeo = new THREE.BoxGeometry(bodyW + 0.1, 0.14, bodyD + 0.1);
  disposables.geometries.push(bodyGeo, skirtGeo, topBandGeo);

  const body = new THREE.Mesh(bodyGeo, palette.woodWallMat);
  body.position.set(bodyX, floorY + wallH / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;

  const skirt = new THREE.Mesh(skirtGeo, palette.woodDarkMat);
  skirt.position.set(bodyX, floorY + 0.1, 0);

  const topBand = new THREE.Mesh(topBandGeo, palette.woodDarkMat);
  topBand.position.set(bodyX, roofBaseY - 0.04, 0);
  group.add(body, skirt, topBand);

  // Dark Timber Corner & Bay Posts on both the wooden hall and the open East dining porch
  const postGeo = new THREE.BoxGeometry(0.18, wallH + 0.06, 0.18);
  const footingGeo = new THREE.BoxGeometry(0.32, 0.12, 0.32);
  const braceGeo = new THREE.BoxGeometry(0.62, 0.08, 0.08);
  const eaveBeamGeo = new THREE.BoxGeometry(0.16, 0.18, depth + 0.2);
  disposables.geometries.push(postGeo, footingGeo, braceGeo, eaveBeamGeo);

  const postZList = [-bodyD / 2, -bodyD * 0.25, 0, bodyD * 0.25, bodyD / 2];
  for (const pz of postZList) {
    for (const px of [westWallX, eastWallX, porchEdgeX]) {
      const post = new THREE.Mesh(postGeo, palette.woodDarkMat);
      post.position.set(px, floorY + wallH / 2, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      if (px === porchEdgeX) {
        const foot = new THREE.Mesh(footingGeo, palette.plinthMat);
        foot.position.set(px, floorY + 0.05, pz);
        const brace = new THREE.Mesh(braceGeo, palette.woodDarkMat);
        brace.position.set(px - 0.22, roofBaseY - 0.22, pz);
        brace.rotation.z = -0.65;
        group.add(foot, brace);
      }
    }
  }

  const porchBeam = new THREE.Mesh(eaveBeamGeo, palette.woodDarkMat);
  porchBeam.position.set(porchEdgeX, roofBaseY - 0.06, 0);
  porchBeam.castShadow = true;
  group.add(porchBeam);

  // Shuttered Wooden Windows on West Wall + Food Serving Counter Hatches on East Wall
  const winFrameGeo = new THREE.BoxGeometry(0.09, 1.05, 1.15);
  const winGlassGeo = new THREE.BoxGeometry(0.11, 0.88, 0.95);
  const shutterGeo = new THREE.BoxGeometry(0.07, 0.9, 0.34);
  const hatchFrameGeo = new THREE.BoxGeometry(0.1, 1.12, 2.25);
  const hatchOpenGeo = new THREE.BoxGeometry(0.12, 0.94, 2.05);
  const ledgeGeo = new THREE.BoxGeometry(0.46, 0.09, 2.35);
  const awningShutterGeo = new THREE.BoxGeometry(0.75, 0.07, 2.15);
  disposables.geometries.push(
    winFrameGeo,
    winGlassGeo,
    shutterGeo,
    hatchFrameGeo,
    hatchOpenGeo,
    ledgeGeo,
    awningShutterGeo
  );

  for (const wz of [-4.2, -1.4, 1.4, 4.2]) {
    const wfW = new THREE.Mesh(winFrameGeo, palette.woodDarkMat);
    wfW.position.set(westWallX - 0.02, floorY + 1.48, wz);
    const wgW = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
    wgW.position.set(westWallX - 0.04, floorY + 1.48, wz);
    group.add(wfW, wgW);
    for (const sSide of [-1, 1]) {
      const sh = new THREE.Mesh(shutterGeo, palette.woodDarkMat);
      sh.position.set(westWallX - 0.06, floorY + 1.48, wz + sSide * 0.66);
      group.add(sh);
    }
  }

  // East wall wooden food serving windows (หน้าต่างช่องขายอาหาร) + center wooden door
  const doorFrameGeo = new THREE.BoxGeometry(0.1, 1.92, 1.32);
  const doorGeo = new THREE.BoxGeometry(0.12, 1.8, 1.12);
  disposables.geometries.push(doorFrameGeo, doorGeo);
  const doorFrame = new THREE.Mesh(doorFrameGeo, palette.woodDarkMat);
  doorFrame.position.set(eastWallX + 0.02, floorY + 0.96, 0);
  const door = new THREE.Mesh(doorGeo, palette.woodTrimMat);
  door.position.set(eastWallX + 0.04, floorY + 0.9, 0);
  group.add(doorFrame, door);

  for (const hz of [-3.35, 3.35]) {
    const hFrame = new THREE.Mesh(hatchFrameGeo, palette.woodDarkMat);
    hFrame.position.set(eastWallX + 0.02, floorY + 1.42, hz);
    const hOpen = new THREE.Mesh(hatchOpenGeo, palette.windowDayNightMat);
    hOpen.position.set(eastWallX + 0.04, floorY + 1.42, hz);
    const ledge = new THREE.Mesh(ledgeGeo, palette.woodLightMat);
    ledge.position.set(eastWallX + 0.22, floorY + 0.88, hz);
    ledge.castShadow = true;
    const awning = new THREE.Mesh(awningShutterGeo, palette.woodDarkMat);
    awning.position.set(eastWallX + 0.38, floorY + 2.02, hz);
    awning.rotation.z = -0.38;
    awning.castShadow = true;
    group.add(hFrame, hOpen, ledge, awning);
  }

  // Warm Hanging Lanterns along the East Wooden Porch Ceiling
  const lampGeo = new THREE.BoxGeometry(0.42, 0.12, 0.42);
  disposables.geometries.push(lampGeo);
  for (const lz of [-3.35, 0, 3.35]) {
    const lamp = new THREE.Mesh(lampGeo, palette.domeInteriorLightMat);
    lamp.position.set((eastWallX + porchEdgeX) / 2, roofBaseY - 0.14, lz);
    group.add(lamp);
  }

  // 3. Long Wooden Dining Tables & Flanking Long Wooden Benches under the East Wooden Porch
  const tableLenZ = 2.35;
  const tableW = 0.72;
  const benchW = 0.28;
  const tTopGeo = new THREE.BoxGeometry(tableW, 0.08, tableLenZ);
  const bSeatGeo = new THREE.BoxGeometry(benchW, 0.07, tableLenZ);
  const tLegGeo = new THREE.BoxGeometry(0.56, 0.68, 0.08);
  const bLegGeo = new THREE.BoxGeometry(0.22, 0.4, 0.08);
  const trayGeo = new THREE.BoxGeometry(0.26, 0.03, 0.34);
  disposables.geometries.push(tTopGeo, bSeatGeo, tLegGeo, bLegGeo, trayGeo);

  const tableCenterX = (eastWallX + porchEdgeX) / 2 + 0.14;
  for (const tz of [-4.45, -1.5, 1.5, 4.45]) {
    const tTop = new THREE.Mesh(tTopGeo, palette.woodLightMat);
    tTop.position.set(tableCenterX, floorY + 0.7, tz);
    tTop.castShadow = true;
    tTop.receiveShadow = true;
    group.add(tTop);

    for (const bSide of [-1, 1]) {
      const bSeat = new THREE.Mesh(bSeatGeo, palette.woodWallMat);
      bSeat.position.set(tableCenterX + bSide * 0.56, floorY + 0.42, tz);
      bSeat.castShadow = true;
      bSeat.receiveShadow = true;
      group.add(bSeat);
    }

    for (const lz of [-tableLenZ / 2 + 0.28, tableLenZ / 2 - 0.28]) {
      const tLeg = new THREE.Mesh(tLegGeo, palette.woodDarkMat);
      tLeg.position.set(tableCenterX, floorY + 0.34, tz + lz);
      tLeg.castShadow = true;
      group.add(tLeg);

      for (const bSide of [-1, 1]) {
        const bLeg = new THREE.Mesh(bLegGeo, palette.woodDarkMat);
        bLeg.position.set(tableCenterX + bSide * 0.56, floorY + 0.2, tz + lz);
        group.add(bLeg);
      }
    }

    const tray = new THREE.Mesh(trayGeo, tz < 0 ? trayAmberMat : trayMintMat);
    tray.position.set(tableCenterX - 0.08, floorY + 0.755, tz + (tz < 0 ? 0.35 : -0.35));
    group.add(tray);
  }

  // 4. Gable Roof with Wooden Gable Tympanum & Dark Timber Bargeboards
  const rw = width + 0.95;
  const rd = depth + 0.85;

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-rw / 2, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(rw / 2, 0);
  roofShape.lineTo(rw / 2 - 0.18, 0);
  roofShape.lineTo(0, roofH - 0.18);
  roofShape.lineTo(-rw / 2 + 0.18, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: rd,
    bevelEnabled: false,
  });
  roofGeo.translate(0, roofBaseY - 0.04, -rd / 2);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData.isRoof = true;
  group.add(roofMesh);

  // Wooden Gable Wall Infill Triangles at North & South ends
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-rw / 2 + 0.24, 0);
  gableShape.lineTo(0, roofH - 0.14);
  gableShape.lineTo(rw / 2 - 0.24, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: rd - 0.38,
    bevelEnabled: false,
  });
  gableGeo.translate(0, roofBaseY - 0.04, -(rd - 0.38) / 2);
  gableGeo.computeVertexNormals();
  disposables.geometries.push(gableGeo);

  const gableFill = new THREE.Mesh(gableGeo, palette.woodLightMat);
  gableFill.castShadow = true;
  group.add(gableFill);

  const ridgeGeo = new THREE.BoxGeometry(0.18, 0.16, rd + 0.16);
  const slopeLen = Math.hypot(rw / 2 + 0.08, roofH);
  const slopeAng = Math.atan2(roofH, rw / 2);
  const bargeGeo = new THREE.BoxGeometry(slopeLen, 0.14, 0.12);
  disposables.geometries.push(ridgeGeo, bargeGeo);

  const ridge = new THREE.Mesh(ridgeGeo, palette.woodDarkMat);
  ridge.position.set(0, roofBaseY + roofH - 0.02, 0);
  group.add(ridge);

  for (const endZ of [-rd / 2, rd / 2]) {
    for (const sSide of [-1, 1]) {
      const barge = new THREE.Mesh(bargeGeo, palette.woodDarkMat);
      barge.position.set(sSide * (rw / 4), roofBaseY + roofH / 2 - 0.02, endZ);
      barge.rotation.z = -sSide * slopeAng;
      group.add(barge);
    }
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * School Drinking Water Production Plant (โรงน้ำดื่ม ไว้ผลิตน้ำดื่ม: อาคารผลิตน้ำ RO, ถังเก็บน้ำสแตนเลส/สีฟ้า, ท่อกรอง และชั้นวางถังน้ำดื่ม)
 */
export function createWaterPlantBuilding(
  opts: { width: number; depth: number; roofColor?: number; locationId?: string },
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const { width, depth, roofColor = 0x0ea5e9, locationId } = opts;
  const group = new THREE.Group();

  const plinthH = 0.26;
  const wallH = 2.95;
  const roofBaseY = plinthH + wallH;
  const roofH = 1.45;

  // Clean sanitary & water-production materials
  const cleanWallMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    roughness: 0.72,
    metalness: 0.02,
  });
  const tileApronMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.45,
    metalness: 0.04,
  });
  const waterPipeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.34,
    metalness: 0.14,
  });
  const peTankBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    roughness: 0.38,
    metalness: 0.06,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.82,
  });
  const jugBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: palette.roofRibTex,
    roughness: 0.5,
    metalness: 0.08,
    flatShading: true,
  });
  disposables.materials.push(
    cleanWallMat,
    tileApronMat,
    waterPipeMat,
    peTankBlueMat,
    stainlessMat,
    jugBlueMat,
    roofMat
  );

  // 1. Concrete Base Plinth & Sanitary Apron Deck
  const plinthGeo = new THREE.BoxGeometry(width + 0.5, plinthH, depth + 0.5);
  const stepGeo = new THREE.BoxGeometry(2.2, plinthH * 0.55, 0.48);
  disposables.geometries.push(plinthGeo, stepGeo);

  const plinth = new THREE.Mesh(plinthGeo, palette.plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const frontStep = new THREE.Mesh(stepGeo, palette.plinthMat);
  frontStep.position.set(-2.1, (plinthH * 0.55) / 2, depth / 2 + 0.42);
  frontStep.receiveShadow = true;
  group.add(plinth, frontStep);

  // 2. Enclosed RO Water Production & Bottling House (West/Center 62% of footprint)
  const roomW = width * 0.62;
  const roomD = depth - 0.55;
  const roomX = -width / 2 + roomW / 2 + 0.12;
  const frontZ = roomD / 2;
  const backZ = -roomD / 2;

  const roomGeo = new THREE.BoxGeometry(roomW, wallH, roomD);
  const dadoGeo = new THREE.BoxGeometry(roomW + 0.08, 0.72, roomD + 0.08);
  const corniceGeo = new THREE.BoxGeometry(roomW + 0.14, 0.16, roomD + 0.14);
  const pilasterGeo = new THREE.BoxGeometry(0.24, wallH + 0.04, 0.24);
  disposables.geometries.push(roomGeo, dadoGeo, corniceGeo, pilasterGeo);

  const roomBody = new THREE.Mesh(roomGeo, cleanWallMat);
  roomBody.position.set(roomX, plinthH + wallH / 2, 0);
  roomBody.castShadow = true;
  roomBody.receiveShadow = true;

  const dado = new THREE.Mesh(dadoGeo, tileApronMat);
  dado.position.set(roomX, plinthH + 0.36, 0);

  const cornice = new THREE.Mesh(corniceGeo, palette.trimWhiteMat);
  cornice.position.set(roomX, roofBaseY - 0.06, 0);
  group.add(roomBody, dado, cornice);

  for (const px of [roomX - roomW / 2, roomX, roomX + roomW / 2]) {
    for (const pz of [backZ, frontZ]) {
      const pil = new THREE.Mesh(pilasterGeo, palette.trimWhiteMat);
      pil.position.set(px, plinthH + wallH / 2, pz);
      pil.castShadow = true;
      group.add(pil);
    }
  }

  // Sanitary Glass Entrance Door + Viewing Windows into the Bottling Room
  const doorFrameGeo = new THREE.BoxGeometry(1.56, 2.08, 0.12);
  const doorGlassGeo = new THREE.BoxGeometry(1.32, 1.88, 0.15);
  const doorCanopyGeo = new THREE.BoxGeometry(1.95, 0.12, 0.72);
  const winFrameGeo = new THREE.BoxGeometry(1.42, 1.12, 0.1);
  const winGlassGeo = new THREE.BoxGeometry(1.22, 0.92, 0.14);
  disposables.geometries.push(doorFrameGeo, doorGlassGeo, doorCanopyGeo, winFrameGeo, winGlassGeo);

  const doorX = roomX;
  const doorFrame = new THREE.Mesh(doorFrameGeo, waterPipeMat);
  doorFrame.position.set(doorX, plinthH + 1.04, frontZ + 0.02);
  const doorGlass = new THREE.Mesh(doorGlassGeo, palette.windowDayNightMat);
  doorGlass.position.set(doorX, plinthH + 1.02, frontZ + 0.04);
  const doorCanopy = new THREE.Mesh(doorCanopyGeo, tileApronMat);
  doorCanopy.position.set(doorX, plinthH + 2.24, frontZ + 0.32);
  doorCanopy.castShadow = true;
  group.add(doorFrame, doorGlass, doorCanopy);

  for (const wx of [roomX - roomW * 0.31, roomX + roomW * 0.31]) {
    const wfF = new THREE.Mesh(winFrameGeo, waterPipeMat);
    wfF.position.set(wx, plinthH + 1.56, frontZ + 0.02);
    const wgF = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
    wgF.position.set(wx, plinthH + 1.56, frontZ + 0.04);
    const wfB = new THREE.Mesh(winFrameGeo, waterPipeMat);
    wfB.position.set(wx, plinthH + 1.56, backZ - 0.02);
    const wgB = new THREE.Mesh(winGlassGeo, palette.windowDayNightMat);
    wgB.position.set(wx, plinthH + 1.56, backZ - 0.04);
    group.add(wfF, wgF, wfB, wgB);
  }

  // Front Drinking Water Refill / Dispenser Alcove beside the entrance
  const dispBodyGeo = new THREE.BoxGeometry(0.95, 1.25, 0.42);
  const dispPanelGeo = new THREE.BoxGeometry(0.74, 0.64, 0.45);
  disposables.geometries.push(dispBodyGeo, dispPanelGeo);
  const dispBody = new THREE.Mesh(dispBodyGeo, palette.trimWhiteMat);
  dispBody.position.set(roomX - roomW * 0.31, plinthH + 0.625, frontZ + 0.22);
  const dispPanel = new THREE.Mesh(dispPanelGeo, waterPipeMat);
  dispPanel.position.set(roomX - roomW * 0.31, plinthH + 0.72, frontZ + 0.23);
  group.add(dispBody, dispPanel);

  // 3. Enclosed Room Pitched Roof + Water-Drop Emblem Signboard (ป้ายโรงน้ำดื่มรูปหยดน้ำ)
  const rw = roomW + 0.72;
  const rd = roomD + 0.72;
  const rShape = new THREE.Shape();
  rShape.moveTo(-rd / 2, 0);
  rShape.lineTo(0, roofH);
  rShape.lineTo(rd / 2, 0);
  rShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(rShape, {
    depth: rw,
    bevelEnabled: false,
  });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(roomX - rw / 2, roofBaseY - 0.04, 0);
  roofGeo.computeVertexNormals();
  disposables.geometries.push(roofGeo);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData.isRoof = true;
  group.add(roofMesh);

  const ridgeGeo = new THREE.BoxGeometry(rw + 0.14, 0.14, 0.2);
  const ventBaseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.36, 8);
  const ventCapGeo = new THREE.ConeGeometry(0.36, 0.24, 8);
  disposables.geometries.push(ridgeGeo, ventBaseGeo, ventCapGeo);

  const ridge = new THREE.Mesh(ridgeGeo, palette.trimWhiteMat);
  ridge.position.set(roomX, roofBaseY + roofH, 0);
  group.add(ridge);

  for (const vx of [roomX - 2.0, roomX + 2.0]) {
    const vb = new THREE.Mesh(ventBaseGeo, stainlessMat);
    vb.position.set(vx, roofBaseY + roofH + 0.18, 0);
    const vc = new THREE.Mesh(ventCapGeo, stainlessMat);
    vc.position.set(vx, roofBaseY + roofH + 0.44, 0);
    group.add(vb, vc);
  }

  // Water-Drop Signboard on Front Eave facing South road
  const signBackGeo = new THREE.BoxGeometry(1.75, 0.84, 0.1);
  const signRimGeo = new THREE.BoxGeometry(1.9, 0.98, 0.08);
  const dropSphereGeo = new THREE.SphereGeometry(0.22, 10, 10);
  const dropConeGeo = new THREE.ConeGeometry(0.21, 0.34, 10);
  disposables.geometries.push(signBackGeo, signRimGeo, dropSphereGeo, dropConeGeo);

  const signY = roofBaseY + 0.18;
  const signZ = rd / 2 + 0.04;
  const signRim = new THREE.Mesh(signRimGeo, waterPipeMat);
  signRim.position.set(roomX, signY, signZ - 0.01);
  const signBack = new THREE.Mesh(signBackGeo, palette.trimWhiteMat);
  signBack.position.set(roomX, signY, signZ + 0.02);
  const dropSphere = new THREE.Mesh(dropSphereGeo, tileApronMat);
  dropSphere.scale.z = 0.45;
  dropSphere.position.set(roomX, signY - 0.1, signZ + 0.08);
  const dropCone = new THREE.Mesh(dropConeGeo, tileApronMat);
  dropCone.scale.z = 0.45;
  dropCone.position.set(roomX, signY + 0.12, signZ + 0.08);
  group.add(signRim, signBack, dropSphere, dropCone);

  // 4. East Open-Air Water Storage Tank Pad, Stainless & Blue Tanks, RO Filter Bank & Gallon Jug Rack
  const bayStartX = roomX + roomW / 2 + 0.25;
  const bayEndX = width / 2 - 0.2;
  const bayW = bayEndX - bayStartX;
  const bayCenterX = (bayStartX + bayEndX) / 2;

  const tankPadGeo = new THREE.BoxGeometry(bayW + 0.25, 0.14, roomD);
  const tankPostGeo = new THREE.CylinderGeometry(0.08, 0.09, wallH - 0.1, 8);
  const tankCanopyGeo = new THREE.BoxGeometry(bayW + 0.5, 0.14, roomD + 0.45);
  disposables.geometries.push(tankPadGeo, tankPostGeo, tankCanopyGeo);

  const tankPad = new THREE.Mesh(tankPadGeo, palette.trimWhiteMat);
  tankPad.position.set(bayCenterX, plinthH + 0.07, 0);
  tankPad.receiveShadow = true;
  group.add(tankPad);

  for (const px of [bayEndX - 0.15]) {
    for (const pz of [backZ + 0.2, frontZ - 0.2]) {
      const tp = new THREE.Mesh(tankPostGeo, stainlessMat);
      tp.position.set(px, plinthH + (wallH - 0.1) / 2, pz);
      tp.castShadow = true;
      group.add(tp);
    }
  }
  const tankCanopy = new THREE.Mesh(tankCanopyGeo, roofMat);
  tankCanopy.position.set(bayCenterX + 0.08, roofBaseY - 0.08, 0);
  tankCanopy.castShadow = true;
  tankCanopy.userData.isRoof = true;
  group.add(tankCanopy);

  // Two Tall Drinking Water Storage Tanks (Stainless Steel RO Tank + Food-Grade Blue Raw Water Tank)
  const tankStandGeo = new THREE.BoxGeometry(1.18, 0.36, 1.18);
  const tankBodyGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.85, 14);
  const tankCapGeo = new THREE.CylinderGeometry(0.28, 0.56, 0.24, 14);
  const tankBandGeo = new THREE.TorusGeometry(0.57, 0.035, 6, 14);
  tankBandGeo.rotateX(Math.PI / 2);
  disposables.geometries.push(tankStandGeo, tankBodyGeo, tankCapGeo, tankBandGeo);

  const tankSpecs: [number, number, THREE.Material][] = [
    [bayStartX + 1.1, -0.78, stainlessMat],
    [bayStartX + 2.85, -0.78, peTankBlueMat],
  ];
  for (const [tx, tz, tMat] of tankSpecs) {
    const stand = new THREE.Mesh(tankStandGeo, palette.metalPoleMat);
    stand.position.set(tx, plinthH + 0.32, tz);
    stand.castShadow = true;

    const tBody = new THREE.Mesh(tankBodyGeo, tMat);
    tBody.position.set(tx, plinthH + 0.5 + 0.925, tz);
    tBody.castShadow = true;
    tBody.receiveShadow = true;

    const tCap = new THREE.Mesh(tankCapGeo, tMat);
    tCap.position.set(tx, plinthH + 0.5 + 1.85 + 0.12, tz);

    group.add(stand, tBody, tCap);

    for (const by of [0.95, 1.55, 2.05]) {
      const band = new THREE.Mesh(tankBandGeo, palette.trimWhiteMat);
      band.position.set(tx, plinthH + by, tz);
      group.add(band);
    }
  }

  // Overhead & Vertical Blue Supply Pipes linking the Water Tanks into the Filtration Room
  const pipeHGeo = new THREE.CylinderGeometry(0.055, 0.055, 3.6, 8);
  pipeHGeo.rotateZ(Math.PI / 2);
  const pipeVGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.55, 8);
  disposables.geometries.push(pipeHGeo, pipeVGeo);

  const mainPipeH = new THREE.Mesh(pipeHGeo, waterPipeMat);
  mainPipeH.position.set(bayStartX + 1.45, plinthH + 2.28, -0.78);
  group.add(mainPipeH);
  for (const px of [bayStartX + 1.1, bayStartX + 2.85]) {
    const vp = new THREE.Mesh(pipeVGeo, waterPipeMat);
    vp.position.set(px, plinthH + 1.55, -0.25);
    group.add(vp);
  }

  // 3 Vertical Chrome RO Membrane Filter Cylinders along Front-Center of Tank Pad
  const filterSkidGeo = new THREE.BoxGeometry(1.6, 0.24, 0.65);
  const filterColGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.28, 10);
  disposables.geometries.push(filterSkidGeo, filterColGeo);

  const skidX = bayStartX + 1.05;
  const skidZ = 0.95;
  const skid = new THREE.Mesh(filterSkidGeo, palette.metalPoleMat);
  skid.position.set(skidX, plinthH + 0.26, skidZ);
  group.add(skid);
  for (const fx of [-0.48, 0, 0.48]) {
    const fCol = new THREE.Mesh(filterColGeo, stainlessMat);
    fCol.position.set(skidX + fx, plinthH + 0.38 + 0.64, skidZ);
    fCol.castShadow = true;
    group.add(fCol);
  }

  // Stacked 20L Blue Drinking Water Gallon Jugs on Steel Delivery Rack (ชั้นวางถังน้ำดื่มสีฟ้า)
  const rackFrameGeo = new THREE.BoxGeometry(1.45, 0.08, 0.78);
  const rackPostGeo = new THREE.BoxGeometry(0.06, 1.05, 0.06);
  const jugBodyGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.38, 10);
  const jugNeckGeo = new THREE.CylinderGeometry(0.06, 0.14, 0.1, 8);
  disposables.geometries.push(rackFrameGeo, rackPostGeo, jugBodyGeo, jugNeckGeo);

  const jugRackX = bayStartX + 3.05;
  const jugRackZ = 0.95;
  for (const rx of [-0.66, 0.66]) {
    for (const rz of [-0.33, 0.33]) {
      const rPost = new THREE.Mesh(rackPostGeo, palette.metalPoleMat);
      rPost.position.set(jugRackX + rx, plinthH + 0.66, jugRackZ + rz);
      group.add(rPost);
    }
  }
  for (const shelfY of [plinthH + 0.24, plinthH + 0.82]) {
    const shelf = new THREE.Mesh(rackFrameGeo, palette.metalPoleMat);
    shelf.position.set(jugRackX, shelfY, jugRackZ);
    group.add(shelf);
    for (const jx of [-0.44, 0, 0.44]) {
      const jBody = new THREE.Mesh(jugBodyGeo, jugBlueMat);
      jBody.position.set(jugRackX + jx, shelfY + 0.23, jugRackZ);
      jBody.castShadow = true;
      const jNeck = new THREE.Mesh(jugNeckGeo, palette.trimWhiteMat);
      jNeck.position.set(jugRackX + jx, shelfY + 0.46, jugRackZ);
      group.add(jBody, jNeck);
    }
  }

  tagLocation(group, locationId);
  return group;
}

/**
 * Grand 3-Spire Thai Wooden Arch Entrance Gate (ซุ้มประตูไม้ทรงโขง-ปราสาท 3 ยอด ตามภาพตัวอย่าง)
 */
export function createThaiArchGate(
  palette: SceneMaterialPalette,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
  locationId?: string
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.68,
  });
  const warmWoodArchMat = new THREE.MeshStandardMaterial({
    color: 0xc58b52,
    map: palette.woodPlankTex,
    roughness: 0.72,
    metalness: 0.02,
  });
  const woodTierMat = new THREE.MeshStandardMaterial({
    color: 0x9c6231,
    map: palette.woodPlankTex,
    roughness: 0.68,
    metalness: 0.03,
  });
  const guardianClothMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.72,
    metalness: 0.02,
  });
  disposables.materials.push(goldMat, warmWoodArchMat, woodTierMat, guardianClothMat);

  const halfOuterW = 2.65;
  const innerHalfW = 1.8;
  const springY = 2.65;
  const beamTopY = 5.15;
  const gateDepth = 1.16;

  // 1. Stepped Base Plinths under Left & Right Gate Piers
  const plinthGeo = new THREE.BoxGeometry(1.16, 0.24, gateDepth + 0.36);
  const subPlinthGeo = new THREE.BoxGeometry(1.0, 0.22, gateDepth + 0.2);
  disposables.geometries.push(plinthGeo, subPlinthGeo);

  for (const sx of [-1, 1]) {
    const px = sx * ((halfOuterW + innerHalfW) / 2);
    const base1 = new THREE.Mesh(plinthGeo, palette.plinthMat);
    base1.position.set(px, 0.12, 0);
    base1.castShadow = true;
    base1.receiveShadow = true;

    const base2 = new THREE.Mesh(subPlinthGeo, palette.woodDarkMat);
    base2.position.set(px, 0.35, 0);
    base2.castShadow = true;
    group.add(base1, base2);
  }

  // 2. Main Wooden Semicircular Archway Frame (ExtrudeGeometry with arched passage opening)
  const archFrameShape = new THREE.Shape();
  archFrameShape.moveTo(-halfOuterW, 0.24);
  archFrameShape.lineTo(-halfOuterW, beamTopY);
  archFrameShape.lineTo(halfOuterW, beamTopY);
  archFrameShape.lineTo(halfOuterW, 0.24);
  archFrameShape.lineTo(innerHalfW, 0.24);
  archFrameShape.lineTo(innerHalfW, springY);
  archFrameShape.absarc(0, springY, innerHalfW, 0, Math.PI, false);
  archFrameShape.lineTo(-innerHalfW, 0.24);
  archFrameShape.closePath();

  const archFrameGeo = new THREE.ExtrudeGeometry(archFrameShape, {
    depth: gateDepth,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: 2,
    curveSegments: 20,
  });
  archFrameGeo.translate(0, 0, -gateDepth / 2);
  archFrameGeo.computeVertexNormals();
  disposables.geometries.push(archFrameGeo);

  const archFrame = new THREE.Mesh(archFrameGeo, warmWoodArchMat);
  archFrame.castShadow = true;
  archFrame.receiveShadow = true;
  group.add(archFrame);

  // Dark Timber Outer Corner Pilasters & Inner Jambs
  const outerPilasterGeo = new THREE.BoxGeometry(0.18, beamTopY - 0.2, 0.16);
  const innerJambGeo = new THREE.BoxGeometry(0.12, springY - 0.2, gateDepth + 0.04);
  disposables.geometries.push(outerPilasterGeo, innerJambGeo);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pil = new THREE.Mesh(outerPilasterGeo, palette.woodDarkMat);
      pil.position.set(sx * (halfOuterW - 0.04), (beamTopY + 0.2) / 2, sz * (gateDepth / 2 + 0.02));
      group.add(pil);
    }
    const jamb = new THREE.Mesh(innerJambGeo, palette.woodDarkMat);
    jamb.position.set(sx * (innerHalfW + 0.03), (springY + 0.2) / 2, 0);
    group.add(jamb);
  }

  // 3. Gold Semicircular Arch Molding Ring, Pier Impost Bands & Stepped Cornice Trim
  const archTrimShape = new THREE.Shape();
  archTrimShape.absarc(0, springY, innerHalfW + 0.22, 0, Math.PI, false);
  archTrimShape.lineTo(-innerHalfW - 0.02, springY);
  archTrimShape.absarc(0, springY, innerHalfW + 0.02, Math.PI, 0, true);
  archTrimShape.closePath();

  const archTrimGeo = new THREE.ExtrudeGeometry(archTrimShape, {
    depth: gateDepth + 0.12,
    bevelEnabled: false,
    curveSegments: 20,
  });
  archTrimGeo.translate(0, 0, -(gateDepth + 0.12) / 2);
  archTrimGeo.computeVertexNormals();

  const impostGeo = new THREE.BoxGeometry(halfOuterW - innerHalfW + 0.14, 0.14, gateDepth + 0.14);
  const corniceSideGeo = new THREE.BoxGeometry(1.65, 0.18, gateDepth + 0.18);
  const corniceMidGeo = new THREE.BoxGeometry(2.35, 0.2, gateDepth + 0.22);
  const crestBaseGeo = new THREE.BoxGeometry(1.55, 0.26, gateDepth + 0.06);
  const crestArchGeo = new THREE.CylinderGeometry(0.48, 0.54, gateDepth + 0.12, 8, 1, false, 0, Math.PI);
  crestArchGeo.rotateX(Math.PI / 2);
  crestArchGeo.rotateY(Math.PI / 2);
  disposables.geometries.push(
    archTrimGeo,
    impostGeo,
    corniceSideGeo,
    corniceMidGeo,
    crestBaseGeo,
    crestArchGeo
  );

  const archTrim = new THREE.Mesh(archTrimGeo, goldMat);
  group.add(archTrim);

  for (const sx of [-1, 1]) {
    const px = sx * ((halfOuterW + innerHalfW) / 2);
    const impost = new THREE.Mesh(impostGeo, goldMat);
    impost.position.set(px, springY, 0);
    const corSide = new THREE.Mesh(corniceSideGeo, goldMat);
    corSide.position.set(sx * (halfOuterW - 0.78), beamTopY - 0.04, 0);
    group.add(impost, corSide);
  }

  const corniceMid = new THREE.Mesh(corniceMidGeo, goldMat);
  corniceMid.position.set(0, beamTopY + 0.12, 0);
  const crestBase = new THREE.Mesh(crestBaseGeo, warmWoodArchMat);
  crestBase.position.set(0, beamTopY + 0.32, 0);
  const crestOrnament = new THREE.Mesh(crestArchGeo, goldMat);
  crestOrnament.rotation.z = Math.PI / 2;
  crestOrnament.position.set(0, beamTopY + 0.44, 0);
  group.add(corniceMid, crestBase, crestOrnament);

  // 4. Open Wooden Double Gate Leaves swung inward at the Piers (บานประตูไม้เปิดอ้า)
  const leafW = 1.48;
  const leafH = 2.28;
  const leafPanelGeo = new THREE.BoxGeometry(leafW, leafH, 0.09);
  const leafRailGeo = new THREE.BoxGeometry(leafW + 0.04, 0.12, 0.12);
  const leafStileGeo = new THREE.BoxGeometry(0.12, leafH + 0.04, 0.12);
  const hingeStrapGeo = new THREE.BoxGeometry(0.36, 0.09, 0.14);
  disposables.geometries.push(leafPanelGeo, leafRailGeo, leafStileGeo, hingeStrapGeo);

  for (const sx of [-1, 1]) {
    const hingeGroup = new THREE.Group();
    const leafPanel = new THREE.Mesh(leafPanelGeo, palette.woodWallMat);
    leafPanel.position.set(-sx * (leafW / 2), leafH / 2 + 0.12, 0);
    leafPanel.castShadow = true;
    leafPanel.receiveShadow = true;
    hingeGroup.add(leafPanel);

    for (const ry of [0.22, leafH * 0.5 + 0.12, leafH + 0.04]) {
      const rail = new THREE.Mesh(leafRailGeo, palette.woodDarkMat);
      rail.position.set(-sx * (leafW / 2), ry, 0);
      hingeGroup.add(rail);
    }
    for (const lx of [0.06, leafW - 0.06]) {
      const stile = new THREE.Mesh(leafStileGeo, palette.woodDarkMat);
      stile.position.set(-sx * lx, leafH / 2 + 0.12, 0);
      hingeGroup.add(stile);
    }
    for (const hy of [0.55, 1.85]) {
      const strap = new THREE.Mesh(hingeStrapGeo, goldMat);
      strap.position.set(-sx * 0.22, hy, 0);
      hingeGroup.add(strap);
    }

    hingeGroup.position.set(sx * (innerHalfW - 0.04), 0.12, 0);
    // Swing inward (~76 degrees) so the road passage stays completely clear
    hingeGroup.rotation.y = sx * 1.32;
    group.add(hingeGroup);
  }

  // Guardian Lion / Lantern Pedestals flanking the Front Base (รูปปั้น/โคมไฟประดับฐานซุ้มประตู)
  const guardPedGeo = new THREE.BoxGeometry(0.58, 0.56, 0.58);
  const guardBodyGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.55, 8);
  const guardHeadGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const lanternGlobeGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const gateFloorGlowGeo = new THREE.PlaneGeometry(5.6, 5.6);
  disposables.geometries.push(
    guardPedGeo,
    guardBodyGeo,
    guardHeadGeo,
    lanternGlobeGeo,
    gateFloorGlowGeo
  );

  for (const sx of [-1, 1]) {
    const gx = sx * (innerHalfW + 0.42);
    const gz = gateDepth / 2 + 0.26;
    const ped = new THREE.Mesh(guardPedGeo, palette.woodDarkMat);
    ped.position.set(gx, 0.28, gz);
    const gBody = new THREE.Mesh(guardBodyGeo, guardianClothMat);
    gBody.position.set(gx, 0.82, gz);
    const gHead = new THREE.Mesh(guardHeadGeo, goldMat);
    gHead.position.set(gx, 1.18, gz);
    const lanternGlobe = new THREE.Mesh(lanternGlobeGeo, palette.lampBulbMat);
    lanternGlobe.position.set(gx, 1.44, gz);
    const lanternHalo = new THREE.Sprite(palette.lampHaloMat);
    lanternHalo.position.set(gx, 1.44, gz);
    lanternHalo.scale.set(2.4, 2.4, 1);
    group.add(ped, gBody, gHead, lanternGlobe, lanternHalo);
  }

  const gateFloorGlow = new THREE.Mesh(gateFloorGlowGeo, palette.lightPoolMat);
  gateFloorGlow.rotation.x = -Math.PI / 2;
  gateFloorGlow.position.set(0, 0.048, 0.2);
  group.add(gateFloorGlow);

  // 5. Three Tiered Thai Prasat Spires atop the Gate (ยอดมณฑป 3 ยอด: ยอดกลางสูง + 2 ยอดข้าง)
  const buildSpireTower = (scale: number, isCenter: boolean) => {
    const tower = new THREE.Group();
    const baseW = 0.96 * scale;
    const pavilionH = 0.72 * scale;
    const postGeo = new THREE.BoxGeometry(0.11 * scale, pavilionH, 0.11 * scale);
    const pedGeo = new THREE.BoxGeometry(baseW + 0.22 * scale, 0.26 * scale, baseW + 0.22 * scale);
    const capGeo = new THREE.BoxGeometry(baseW + 0.14 * scale, 0.14 * scale, baseW + 0.14 * scale);
    disposables.geometries.push(postGeo, pedGeo, capGeo);

    let y = 0;
    if (isCenter) {
      const ped = new THREE.Mesh(pedGeo, warmWoodArchMat);
      ped.position.y = 0.13 * scale;
      const pedTrim = new THREE.Mesh(capGeo, goldMat);
      pedTrim.position.y = 0.26 * scale;
      tower.add(ped, pedTrim);
      y = 0.3 * scale;
    }

    // Open-sided wooden-and-gold turret pavilion
    for (const px of [-1, 1]) {
      for (const pz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, warmWoodArchMat);
        post.position.set(px * (baseW * 0.42), y + pavilionH / 2, pz * (baseW * 0.42));
        post.castShadow = true;
        tower.add(post);
      }
    }
    const pavCap = new THREE.Mesh(capGeo, goldMat);
    pavCap.position.y = y + pavilionH;
    tower.add(pavCap);
    y += pavilionH + 0.05 * scale;

    // 3 Stepped Prasat Roof Tiers (ไม้ + ขอบทอง)
    const tierHeights = [0.42 * scale, 0.36 * scale, 0.32 * scale];
    const tierRadii = [0.76 * scale, 0.56 * scale, 0.38 * scale];
    tierHeights.forEach((th, idx) => {
      const rBot = tierRadii[idx];
      const rTop = rBot * 0.56;
      const tierGeo = new THREE.CylinderGeometry(rTop, rBot, th, 4);
      tierGeo.rotateY(Math.PI / 4);
      const collarGeo = new THREE.CylinderGeometry(rBot * 1.04, rBot * 1.08, 0.08 * scale, 4);
      collarGeo.rotateY(Math.PI / 4);
      disposables.geometries.push(tierGeo, collarGeo);

      const tierMesh = new THREE.Mesh(tierGeo, idx === 0 ? woodTierMat : goldMat);
      tierMesh.position.y = y + th / 2;
      tierMesh.castShadow = true;

      const collar = new THREE.Mesh(collarGeo, goldMat);
      collar.position.y = y + 0.03 * scale;
      tower.add(tierMesh, collar);
      y += th * 0.86;
    });

    // Slender Gold Spire Finial (ยอดฉัตรปลายแหลม)
    const spireConeGeo = new THREE.ConeGeometry(0.16 * scale, 0.82 * scale, 6);
    const spireNeedleGeo = new THREE.CylinderGeometry(0.015 * scale, 0.035 * scale, 0.55 * scale, 6);
    disposables.geometries.push(spireConeGeo, spireNeedleGeo);

    const sCone = new THREE.Mesh(spireConeGeo, goldMat);
    sCone.position.y = y + 0.38 * scale;
    const sNeedle = new THREE.Mesh(spireNeedleGeo, goldMat);
    sNeedle.position.y = y + 0.96 * scale;
    tower.add(sCone, sNeedle);

    return tower;
  };

  const centerSpire = buildSpireTower(1.12, true);
  centerSpire.position.set(0, beamTopY + 0.22, 0);
  group.add(centerSpire);

  const centerSpireHalo = new THREE.Sprite(palette.lampHaloMat);
  centerSpireHalo.position.set(0, beamTopY + 1.1, 0.15);
  centerSpireHalo.scale.set(3.6, 2.8, 1);
  group.add(centerSpireHalo);

  for (const sx of [-1, 1]) {
    const sideSpire = buildSpireTower(0.86, false);
    sideSpire.position.set(sx * 1.88, beamTopY + 0.05, 0);
    group.add(sideSpire);
  }

  tagLocation(group, locationId);
  return group;
}








