import * as THREE from 'three';

type Resources = { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };
type CourtPoint = readonly [x: number, z: number];

const { lerp, smoothstep, euclideanModulo } = THREE.MathUtils;

function createSportsModels(resources: Resources) {
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, 10, 8);
  const groundShadow = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const soccerGeometry = new THREE.IcosahedronGeometry(1, 1);
  const soccerColors = [];
  for (let vertex = 0; vertex < soccerGeometry.attributes.position.count; vertex++) {
    // The centre triangle in each original face makes a distinct dark panel.
    const shade = Math.floor(vertex / 3) % 4 === 1 ? 0.048 : 0.98;
    soccerColors.push(shade, shade, shade);
  }
  soccerGeometry.setAttribute('color', new THREE.Float32BufferAttribute(soccerColors, 3));
  const weave = new THREE.TorusGeometry(0.98, 0.075, 4, 16);
  resources.geometries.push(cube, sphere, groundShadow, soccerGeometry, weave);

  const material = (color: number, metalness = 0) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: metalness ? 0.3 : 0.82, metalness });
    resources.materials.push(mat);
    return mat;
  };
  const shorts = material(0x172444);
  const hair = material(0x231b19);
  const socks = material(0xf6f5ef);
  const skinTones = [material(0xd69a65), material(0xa9643f), material(0xe6af79), material(0xbd8052)];
  const jerseys = [material(0x147de0), material(0xff6137), material(0xf1c84b), material(0xfcfbec)];
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x172211, transparent: true, opacity: 0.22, depthWrite: false });
  const soccerMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const rattan = material(0xffc851);
  const rattanWeave = material(0x996122);
  const bouleMaterial = material(0xc5d0d8, 0.65);
  resources.materials.push(shadowMaterial, soccerMaterial);

  function box(parent: THREE.Object3D, mat: THREE.Material, width: number, height: number, depth: number, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(cube, mat);
    mesh.scale.set(width, height, depth);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  }

  function student(parent: THREE.Object3D, name: string, shirtIndex: number, toneIndex: number) {
    const root = new THREE.Group();
    root.name = name;
    const shadow = new THREE.Mesh(groundShadow, shadowMaterial);
    shadow.position.y = 0.012;
    shadow.scale.set(0.43, 1, 0.29);
    const body = new THREE.Group();
    body.rotation.order = 'YXZ';
    root.add(shadow, body);
    parent.add(root);

    const shirt = jerseys[shirtIndex];
    const skin = skinTones[toneIndex % skinTones.length];
    box(body, shirt, 0.44, 0.48, 0.26, 0, 0.99, 0);
    box(body, shorts, 0.44, 0.17, 0.26, 0, 0.70, 0);
    box(body, socks, 0.12, 0.045, 0.012, 0.105, 1.06, 0.135);
    const head = new THREE.Mesh(sphere, skin);
    head.position.set(0, 1.41, 0.015);
    head.scale.set(0.17, 0.19, 0.155);
    const haircut = new THREE.Mesh(sphere, hair);
    haircut.position.set(0, 1.52, -0.012);
    haircut.scale.set(0.177, 0.098, 0.159);
    body.add(head, haircut);

    const legs: THREE.Group[] = [];
    const arms: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.125, 0.68, 0);
      box(leg, shorts, 0.185, 0.23, 0.24, 0, -0.105, 0);
      box(leg, skin, 0.13, 0.30, 0.15, 0, -0.34, 0);
      box(leg, socks, 0.145, 0.16, 0.175, 0, -0.51, 0);
      box(leg, shorts, 0.174, 0.12, 0.27, 0, -0.59, 0.075);
      const arm = new THREE.Group();
      arm.position.set(side * 0.26, 1.15, 0);
      arm.rotation.z = side * 0.12;
      box(arm, shirt, 0.135, 0.16, 0.18, 0, -0.065, 0);
      box(arm, skin, 0.105, 0.31, 0.12, 0, -0.265, 0);
      body.add(leg, arm);
      legs.push(leg);
      arms.push(arm);
    }

    return (time: number, x: number, y: number, z: number, heading: number, pace: number, kick = 0, jump = 0, throwSwing = 0) => {
      const walk = Math.sin(time * 8.5) * pace;
      root.position.set(x, y, z);
      body.rotation.set(kick * 0.11 + pace * 0.08, heading, 0);
      body.position.y = Math.abs(walk) * 0.065 + jump;
      legs[0].rotation.x = walk * 0.67 + kick * 0.20;
      legs[1].rotation.x = -walk * 0.67 - kick * 1.23;
      arms[0].rotation.x = -walk * 0.49 + kick * 0.38;
      arms[1].rotation.x = walk * 0.49 - kick * 0.38 + throwSwing;
    };
  }

  const football = new THREE.Mesh(soccerGeometry, soccerMaterial);
  football.name = 'Football';
  football.scale.setScalar(0.235);
  const sepakBall = new THREE.Group();
  sepakBall.name = 'Takraw ball';
  sepakBall.add(new THREE.Mesh(sphere, rattan));
  for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const ring = new THREE.Mesh(weave, rattanWeave);
    ring.rotation.set(Math.PI / 5, angle, 0);
    sepakBall.add(ring);
  }
  sepakBall.scale.setScalar(0.215);
  const boule = new THREE.Mesh(sphere, bouleMaterial);
  boule.name = 'Thrown pétanque boule';
  boule.scale.setScalar(0.17);
  return { student, football, sepakBall, boule };
}

export function createCampusSports(scene: THREE.Scene, petanqueCourt: THREE.Group, takrawNet: THREE.Group, resources: Resources) {
  const { student, football, sepakBall, boule } = createSportsModels(resources);
  const footballGame = new THREE.Group();
  footballGame.name = 'Football game';
  const pitches: CourtPoint[] = [[21, -7], [31, -6], [35, 2], [31, 11], [22, 8], [18.5, 1]];
  const footballPlayers = pitches.map((_, i) => student(footballGame, `Football student ${i + 1}`, i % 2, i));
  footballGame.add(football);
  scene.add(footballGame);

  const throwers = [-0.94, 0.94].map((_, i) => student(petanqueCourt, `Pétanque student ${i + 1}`, 3, i + 1));
  petanqueCourt.add(boule);

  // The net is centred along its local X axis, so each team stays on one side along Z.
  const rally: CourtPoint[] = [[-1.35, -2.0], [1.35, 2.0], [1.35, -2.0], [-1.35, 2.0]];
  const takrawPlayers = rally.map((_, i) => student(takrawNet, `Takraw student ${i + 1}`, i % 2 === 0 ? 2 : 3, i + 2));
  takrawNet.add(sepakBall);

  function animateFootball(time: number) {
    const passLength = 3.25;
    const kickAt = 0.64;
    const loop = pitches.length * passLength;
    const playTime = time % loop;
    const passer = Math.floor(playTime / passLength);
    const phase = playTime % passLength;
    const [fromX, fromZ] = pitches[passer];
    const [toX, toZ] = pitches[(passer + 1) % pitches.length];
    const travel = smoothstep(phase, kickAt, 2.88);
    const ballX = lerp(fromX, toX, travel);
    const ballZ = lerp(fromZ, toZ, travel);
    football.position.set(ballX, 0.265 + Math.sin(travel * Math.PI) * 0.14, ballZ);
    football.rotation.set(ballZ / 0.235, 0, -ballX / 0.235);

    footballPlayers.forEach((pose, i) => {
      const [x, z] = pitches[i];
      const [nextX, nextZ] = pitches[(i + 1) % pitches.length];
      const angle = Math.atan2(nextX - x, nextZ - z);
      const sinceKick = euclideanModulo(playTime - i * passLength - kickAt + loop / 2, loop) - loop / 2;
      const approach = 1 - smoothstep(Math.abs(sinceKick), 0.12, 2.45);
      const kick = 1 - smoothstep(Math.abs(sinceKick), 0, 0.24);
      const offset = lerp(1.8, 0.54, approach);
      const patrol = (1 - approach) * Math.sin(time * 1.15 + i * 1.7) * 0.86;
      const playerX = x - Math.sin(angle) * offset + Math.cos(angle) * patrol;
      const playerZ = z - Math.cos(angle) * offset - Math.sin(angle) * patrol;
      const faceBall = Math.atan2(ballX - playerX, ballZ - playerZ);
      const turn = euclideanModulo(angle - faceBall + Math.PI, Math.PI * 2) - Math.PI;
      const heading = faceBall + turn * smoothstep(approach, 0.58, 0.95);
      const pace = lerp(0.30, 0.83, Math.sin(approach * Math.PI)) * (1 - kick);
      pose(time + i * 0.18, playerX, 0.032, playerZ, heading, pace, kick);
    });
  }

  function animatePetanque(time: number) {
    const turnLength = 4.8;
    const turn = Math.floor(time / turnLength) % throwers.length;
    const phase = time % turnLength;
    const release = 1.12;
    const lanes = [-0.94, 0.94];
    throwers.forEach((pose, i) => {
      const isThrowing = turn === i;
      const step = isThrowing ? Math.sin(Math.PI * smoothstep(phase, 0, 1.0)) * 0.36 : 0;
      const swing = isThrowing && phase < 1.65 ? Math.sin(phase * 3.8) * 0.85 : 0;
      pose(time, -3.77 + step, 0.262, lanes[i], Math.PI / 2, step, 0, 0, swing);
    });

    const lane = lanes[turn];
    const air = THREE.MathUtils.clamp((phase - release) / 0.9, 0, 1);
    const roll = smoothstep(phase, release + 0.82, release + 1.85);
    boule.position.set(
      lerp(-3.51, 0.82, air) + roll * 1.12,
      lerp(0.98, 0.43, air) + Math.sin(air * Math.PI) * 1.14,
      lane - lerp(0.27, 0.11, air),
    );
  }

  function animateTakraw(time: number) {
    const exchange = 1.48;
    const playTime = time % (exchange * rally.length);
    const from = Math.floor(playTime / exchange);
    const phase = (playTime % exchange) / exchange;
    const [x, z] = rally[from];
    const [nextX, nextZ] = rally[(from + 1) % rally.length];
    sepakBall.position.set(lerp(x, nextX, phase), 0.99 + Math.sin(phase * Math.PI) * 1.60, lerp(z, nextZ, phase));
    sepakBall.rotation.set(time * 6, time * 3.1, 0.3);

    takrawPlayers.forEach((pose, i) => {
      const [contactX, contactZ] = rally[i];
      const [targetX, targetZ] = rally[(i + 1) % rally.length];
      const angle = Math.atan2(targetX - contactX, targetZ - contactZ);
      const loop = exchange * rally.length;
      const offset = euclideanModulo(playTime - i * exchange + loop / 2, loop) - loop / 2;
      const kick = 1 - smoothstep(Math.abs(offset), 0, 0.29);
      const shuffle = Math.sin(time * 2 + i) * (1 - kick) * 0.28;
      pose(time + i * 0.17, contactX - Math.sin(angle) * 0.52 + shuffle, 0.01,
        contactZ - Math.cos(angle) * 0.52, angle, (1 - kick) * 0.29, kick, kick * 0.34);
    });
  }

  return (time: number) => {
    animateFootball(time);
    animatePetanque(time);
    animateTakraw(time);
  };
}
