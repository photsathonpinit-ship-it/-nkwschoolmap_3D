import * as THREE from 'three';

export interface SceneMaterialPalette {
  windowDayNightMat: THREE.MeshStandardMaterial;
  houseWindowMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;
  domeInteriorLightMat: THREE.MeshStandardMaterial;
  lightPoolMat: THREE.MeshBasicMaterial;
  lampHaloMat: THREE.SpriteMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  trimWhiteMat: THREE.MeshStandardMaterial;
  woodTrimMat: THREE.MeshStandardMaterial;
  metalPoleMat: THREE.MeshStandardMaterial;
  darkAsphaltMat: THREE.MeshStandardMaterial;
  campusPathMat: THREE.MeshStandardMaterial;
  yardGroundMat: THREE.MeshStandardMaterial;
  wallCreamMat: THREE.MeshStandardMaterial;
  wallButterMat: THREE.MeshStandardMaterial;
  wallMintMat: THREE.MeshStandardMaterial;
  wallSkyMat: THREE.MeshStandardMaterial;
  wallPeachMat: THREE.MeshStandardMaterial;
  woodWallMat: THREE.MeshStandardMaterial;
  woodLightMat: THREE.MeshStandardMaterial;
  woodDarkMat: THREE.MeshStandardMaterial;
  loamSoilMat: THREE.MeshStandardMaterial;
  canteenFloorMat: THREE.MeshStandardMaterial;
  pinRedMat: THREE.MeshPhysicalMaterial;
  soccerFieldTex: THREE.CanvasTexture;
  plazaTex: THREE.CanvasTexture;
  sportsCourtTex: THREE.CanvasTexture;
  domeCourtTex: THREE.CanvasTexture;
  roofRibTex: THREE.CanvasTexture;
  woodPlankTex: THREE.CanvasTexture;
  loamSoilTex: THREE.CanvasTexture;
  canteenFloorTex: THREE.CanvasTexture;
  asphaltTex: THREE.CanvasTexture;
  campusPathTex: THREE.CanvasTexture;
  yardTex: THREE.CanvasTexture;
  lightPoolTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRoofRibTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 256);

  // Distinct corrugated metal / tile rib lines for crisp roof definition
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x + 4, 0, 3, 256);
  }

  // Horizontal roof sheet / tile overlap seams
  for (let y = 0; y < 256; y += 48) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodPlankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F5EDE3';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal wooden plank bands with subtle grain variation
  const plankH = 32;
  for (let row = 0; row < 256 / plankH; row++) {
    const y = row * plankH;
    const tone = row % 3 === 0 ? 'rgba(130, 78, 36, 0.12)' : row % 3 === 1 ? 'rgba(255, 250, 244, 0.14)' : 'rgba(92, 52, 20, 0.06)';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y, 256, plankH);

    // Fine horizontal wood grain streaks inside each plank
    for (let g = 0; g < 6; g++) {
      const gy = y + 4 + ((g * 4 + row * 3) % (plankH - 6));
      ctx.fillStyle = g % 2 === 0 ? 'rgba(84, 46, 18, 0.08)' : 'rgba(255, 248, 238, 0.10)';
      ctx.fillRect(0, gy, 256, 1.5);
    }

    // Crisp plank seam shadow + subtle upper bevel highlight
    ctx.fillStyle = 'rgba(42, 20, 6, 0.28)';
    ctx.fillRect(0, y, 256, 2.5);
    ctx.fillStyle = 'rgba(255, 250, 242, 0.18)';
    ctx.fillRect(0, y + 2.5, 256, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLoamSoilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich loose loamy earth base (ดินร่วน)
  ctx.fillStyle = '#62452E';
  ctx.fillRect(0, 0, 256, 256);

  // Soft soil patches
  for (let i = 0; i < 45; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 10 + (i % 16);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(64, 42, 24, 0.22)' : 'rgba(126, 92, 62, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine loose soil crumbs & organic earth granules
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const size = Math.random() > 0.72 ? 3 : 2;
    const pick = Math.random();
    ctx.fillStyle =
      pick < 0.38
        ? 'rgba(44, 28, 15, 0.34)'
        : pick < 0.75
          ? 'rgba(138, 102, 68, 0.26)'
          : 'rgba(164, 126, 86, 0.2)';
    ctx.fillRect(x, y, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCanteenTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Clean light cream-terrazzo canteen tile floor
  ctx.fillStyle = '#EFECE4';
  ctx.fillRect(0, 0, 256, 256);

  const step = 32;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const isAlt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = isAlt ? '#F5F2EA' : '#E3E9E6';
      ctx.fillRect(x, y, step, step);
    }
  }

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252C37';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(8,12,20,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCampusPathTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Crisp medium charcoal-slate campus roadway (distinct from dark outer highway & cream yard)
  ctx.fillStyle = '#536071';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(25,35,50,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
  ctx.lineWidth = 1.5;
  const stepY = 32;
  const stepX = 64;
  for (let y = 0; y < 256; y += stepY) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();

    const offset = (y / stepY) % 2 === 0 ? 0 : stepX / 2;
    for (let x = offset; x < 256; x += stepX) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + stepY);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createYardGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D7C9AD';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,235,0.09)' : 'rgba(120,100,70,0.08)';
    ctx.fillRect(x, y, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSoccerFieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich sunlit mowed turf stripes (calibrated so white pitch lines pop sharply)
  const stripes = 14;
  const stripeH = canvas.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#37A846' : '#2E943D';
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH + 1);
  }

  // Subtle turf grain
  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(180,240,120,0.08)' : 'rgba(10,60,20,0.08)';
    ctx.fillRect(x, y, 5, 5);
  }

  // Crisp bright white chalk soccer pitch markings inside the field
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 9;

  const left = 180;
  const right = 800;
  const top = 115;
  const bottom = 905;
  const w = right - left;
  const h = bottom - top;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;

  ctx.strokeRect(left, top, w, h);

  ctx.beginPath();
  ctx.moveTo(left, cy);
  ctx.lineTo(right, cy);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes & goal areas
  ctx.strokeRect(cx - 145, top, 290, 115);
  ctx.strokeRect(cx - 75, top, 150, 46);
  ctx.strokeRect(cx - 145, bottom - 115, 290, 115);
  ctx.strokeRect(cx - 75, bottom - 46, 150, 46);

  // Corner arcs
  const cr = 26;
  ctx.beginPath();
  ctx.arc(left, top, cr, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, top, cr, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left, bottom, cr, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, bottom, cr, Math.PI, Math.PI * 1.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlazaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DDD0B6';
  ctx.fillRect(0, 0, 512, 512);

  // Outer stone curb border
  ctx.strokeStyle = '#9D8E73';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 502);

  // Crisp stone tile joints
  ctx.strokeStyle = 'rgba(92, 78, 56, 0.34)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Ceremonial assembly ring around the flagpole (east side: x=2.5, z=-15.5 -> cx=427, cy=224)
  ctx.strokeStyle = 'rgba(194, 128, 48, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(427, 224, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(427, 224, 48, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSportsCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm terracotta-peach surround apron + dark border edge
  ctx.fillStyle = '#D58752';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#8F5936';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 504);

  const drawCourt = (x: number, y: number, w: number, h: number, color: string, keyColor: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);

    // Painted key zones at both ends
    ctx.fillStyle = keyColor;
    ctx.fillRect(x + w / 2 - 22, y + 10, 44, 34);
    ctx.fillRect(x + w / 2 - 22, y + h - 44, 44, 34);

    // Outer white boundary & mid-court line
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);

    ctx.beginPath();
    ctx.moveTo(x + 10, y + h / 2);
    ctx.lineTo(x + w - 10, y + h / 2);
    ctx.stroke();

    // Inner attack / volleyball lines
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 28, y + 36, w - 56, h - 72);

    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 24, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawCourt(24, 24, 218, 224, '#1B82B8', '#D95B43');
  drawCourt(270, 24, 218, 224, '#166D9E', '#E07A3C');
  drawCourt(24, 266, 218, 222, '#166D9E', '#E07A3C');
  drawCourt(270, 266, 218, 222, '#1B82B8', '#D95B43');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDomeCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Crisp indoor teal-emerald multipurpose court floor inside dome
  ctx.fillStyle = '#198E80';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle court apron border
  ctx.fillStyle = '#14756A';
  ctx.fillRect(0, 0, 512, 32);
  ctx.fillRect(0, 480, 512, 32);
  ctx.fillRect(0, 0, 32, 512);
  ctx.fillRect(480, 0, 32, 512);

  // Crisp white & amber court lines
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 44, 428, 424);

  ctx.beginPath();
  ctx.moveTo(42, 256);
  ctx.lineTo(470, 256);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 4;
  ctx.strokeRect(160, 44, 192, 82);
  ctx.strokeRect(160, 386, 192, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 240, 185, 0.9)');
  grad.addColorStop(0.28, 'rgba(255, 214, 120, 0.56)');
  grad.addColorStop(0.62, 'rgba(255, 188, 78, 0.18)');
  grad.addColorStop(1, 'rgba(255, 175, 70, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSceneMaterials(maxAnisotropy: number): SceneMaterialPalette {
  const soccerFieldTex = createSoccerFieldTexture(maxAnisotropy);
  const plazaTex = createPlazaTexture(maxAnisotropy);
  const sportsCourtTex = createSportsCourtTexture(maxAnisotropy);
  const domeCourtTex = createDomeCourtTexture(maxAnisotropy);
  const roofRibTex = createRoofRibTexture(maxAnisotropy);
  const woodPlankTex = createWoodPlankTexture(maxAnisotropy);
  const loamSoilTex = createLoamSoilTexture(maxAnisotropy);
  const canteenFloorTex = createCanteenTileTexture(maxAnisotropy);
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  const campusPathTex = createCampusPathTexture(maxAnisotropy);
  const yardTex = createYardGroundTexture(maxAnisotropy);
  const lightPoolTex = createLightPoolTexture();

  // Deeper navy-slate glass so windows read clearly against pastel walls in bright daylight
  const windowDayNightMat = new THREE.MeshStandardMaterial({
    color: 0x1e4e79,
    roughness: 0.22,
    metalness: 0.24,
    emissive: new THREE.Color(0xffcf70),
    emissiveIntensity: 0,
  });

  const houseWindowMat = new THREE.MeshStandardMaterial({
    color: 0x265c8a,
    roughness: 0.24,
    metalness: 0.2,
    emissive: new THREE.Color(0xffb85c),
    emissiveIntensity: 0,
  });

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    roughness: 0.25,
    metalness: 0.1,
    emissive: new THREE.Color(0xffcc66),
    emissiveIntensity: 0.1,
  });

  const domeInteriorLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e8,
    roughness: 0.3,
    metalness: 0.1,
    emissive: new THREE.Color(0xffe19c),
    emissiveIntensity: 0,
  });

  const lightPoolMat = new THREE.MeshBasicMaterial({
    map: lightPoolTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const lampHaloMat = new THREE.SpriteMaterial({
    map: lightPoolTex,
    color: 0xffe29a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b5,
    roughness: 0.85,
    metalness: 0.04,
  });

  const trimWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
    metalness: 0.03,
  });

  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: 0x8a5126,
    roughness: 0.72,
    metalness: 0.04,
  });

  const metalPoleMat = new THREE.MeshStandardMaterial({
    color: 0x3b4657,
    roughness: 0.38,
    metalness: 0.72,
  });

  const darkAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughness: 0.9,
    metalness: 0.02,
  });

  const campusPathMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: campusPathTex,
    roughness: 0.88,
    metalness: 0.02,
  });

  const yardGroundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: yardTex,
    roughness: 0.94,
    metalness: 0.0,
  });

  // Calibrated pastel wall tones (distinct from trimWhiteMat so window frames/pillars pop)
  const wallCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf3e8d2,
    roughness: 0.8,
    metalness: 0.01,
  });

  const wallButterMat = new THREE.MeshStandardMaterial({
    color: 0xf7db86,
    roughness: 0.8,
    metalness: 0.01,
  });

  const wallMintMat = new THREE.MeshStandardMaterial({
    color: 0xbbe6d3,
    roughness: 0.8,
    metalness: 0.01,
  });

  const wallSkyMat = new THREE.MeshStandardMaterial({
    color: 0xb9daf8,
    roughness: 0.8,
    metalness: 0.01,
  });

  const wallPeachMat = new THREE.MeshStandardMaterial({
    color: 0xf9c39b,
    roughness: 0.8,
    metalness: 0.01,
  });

  // Rich procedural timber materials for wooden Thai buildings (สหกรณ์ & เรือนพยาบาล)
  const woodWallMat = new THREE.MeshStandardMaterial({
    color: 0xb8753d,
    map: woodPlankTex,
    roughness: 0.78,
    metalness: 0.02,
  });

  const woodLightMat = new THREE.MeshStandardMaterial({
    color: 0xca8e56,
    map: woodPlankTex,
    roughness: 0.76,
    metalness: 0.02,
  });

  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3419,
    map: woodPlankTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  const loamSoilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: loamSoilTex,
    roughness: 0.96,
    metalness: 0.0,
  });

  const canteenFloorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: canteenFloorTex,
    roughness: 0.72,
    metalness: 0.02,
  });

  const pinRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.28,
    metalness: 0.06,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  });

  const allMaterials = [
    windowDayNightMat,
    houseWindowMat,
    lampBulbMat,
    domeInteriorLightMat,
    lightPoolMat,
    lampHaloMat,
    plinthMat,
    trimWhiteMat,
    woodTrimMat,
    metalPoleMat,
    darkAsphaltMat,
    campusPathMat,
    yardGroundMat,
    wallCreamMat,
    wallButterMat,
    wallMintMat,
    wallSkyMat,
    wallPeachMat,
    woodWallMat,
    woodLightMat,
    woodDarkMat,
    loamSoilMat,
    canteenFloorMat,
    pinRedMat,
  ];

  const allTextures = [
    soccerFieldTex,
    plazaTex,
    sportsCourtTex,
    domeCourtTex,
    roofRibTex,
    woodPlankTex,
    loamSoilTex,
    canteenFloorTex,
    asphaltTex,
    campusPathTex,
    yardTex,
    lightPoolTex,
  ];

  return {
    windowDayNightMat,
    houseWindowMat,
    lampBulbMat,
    domeInteriorLightMat,
    lightPoolMat,
    lampHaloMat,
    plinthMat,
    trimWhiteMat,
    woodTrimMat,
    metalPoleMat,
    darkAsphaltMat,
    campusPathMat,
    yardGroundMat,
    wallCreamMat,
    wallButterMat,
    wallMintMat,
    wallSkyMat,
    wallPeachMat,
    woodWallMat,
    woodLightMat,
    woodDarkMat,
    loamSoilMat,
    canteenFloorMat,
    pinRedMat,
    soccerFieldTex,
    plazaTex,
    sportsCourtTex,
    domeCourtTex,
    roofRibTex,
    woodPlankTex,
    loamSoilTex,
    canteenFloorTex,
    asphaltTex,
    campusPathTex,
    yardTex,
    lightPoolTex,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
