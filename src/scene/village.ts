import * as THREE from 'three';
import { createBoughTierGeometry } from './christmasTree';
import { getPathPoint, groundHeightAt, mulberry32 } from './math';
import type { ProceduralTextures } from './textures';

export interface VillageResult {
  group: THREE.Group;
  lampPositions: THREE.Vector3[];
  update: (elapsed: number, delta: number, lightsEnabled: boolean, villageWarmth: number) => void;
  dispose: () => void;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  origin: THREE.Vector3;
  age: number;
  maxAge: number;
  driftX: number;
  driftZ: number;
  phase: number;
}

const COTTAGE_STYLES = [
  { wall: '#8f2e2c', roof: '#36231d', trim: '#e8d8bd', door: '#2a4a38' },
  { wall: '#dcd2c0', roof: '#4d2b24', trim: '#523421', door: '#8e1f27' },
  { wall: '#2e4e44', roof: '#362b26', trim: '#e2d2b5', door: '#7c2321' },
  { wall: '#384c6b', roof: '#2d2930', trim: '#dce2ea', door: '#9e2729' },
  { wall: '#785038', roof: '#30221d', trim: '#e9dcc6', door: '#244b38' },
  { wall: '#b84f3d', roof: '#3b2620', trim: '#ebe1cf', door: '#27453e' },
  { wall: '#465d43', roof: '#38241f', trim: '#e4d6bb', door: '#8e2124' },
];

function createCottage(
  styleIdx: number,
  scale: number,
  textures: ProceduralTextures,
  windowMat: THREE.MeshStandardMaterial,
  disposables: { dispose: () => void }[],
  smokeParticles: SmokeParticle[],
  worldOrigin: THREE.Vector3,
  worldYaw: number
): THREE.Group {
  const style = COTTAGE_STYLES[styleIdx % COTTAGE_STYLES.length];
  const cottage = new THREE.Group();
  cottage.name = `christmas_cottage_${styleIdx}`;

  // Contact shadow disc beneath cottage
  const csGeo = new THREE.CircleGeometry(3.4, 24);
  csGeo.rotateX(-Math.PI / 2);
  const csMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const cs = new THREE.Mesh(csGeo, csMat);
  cs.position.y = 0.04;
  cottage.add(cs);

  // Warm cozy light pool spilled onto the snow in front of the cottage porch & windows
  const spillGeo = new THREE.CircleGeometry(4.2, 24);
  spillGeo.rotateX(-Math.PI / 2);
  const spillMat = new THREE.MeshBasicMaterial({
    map: textures.sparkleGlow,
    color: '#ff9d3b',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spill = new THREE.Mesh(spillGeo, spillMat);
  spill.position.set(0, 0.055, 2.5);
  cottage.add(spill);
  disposables.push(spillGeo, spillMat);

  // Materials
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#636d7c',
    roughness: 0.92,
    metalness: 0.04,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: style.wall,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: style.trim,
    roughness: 0.72,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: style.roof,
    roughness: 0.88,
    metalness: 0.04,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#e6effa',
    bumpMap: textures.snowBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.04,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: style.door,
    roughness: 0.65,
    metalness: 0.08,
  });
  const wreathMat = new THREE.MeshStandardMaterial({
    color: '#175434',
    roughness: 0.8,
  });
  const bowMat = new THREE.MeshStandardMaterial({
    color: '#c9222d',
    roughness: 0.35,
    metalness: 0.35,
  });
  disposables.push(csGeo, csMat, stoneMat, wallMat, trimMat, roofMat, snowMat, doorMat, wreathMat, bowMat);

  const w = 3.8;
  const d = 3.2;
  const h = 2.55;

  // 1. Stone foundation plinth
  const plinthGeo = new THREE.BoxGeometry(w + 0.24, 0.42, d + 0.24);
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.position.y = 0.21;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  cottage.add(plinth);

  // 2. Main timber/stucco cabin body
  const bodyGeo = new THREE.BoxGeometry(w, h, d);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 0.42 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  cottage.add(body);

  // 3. Corner timber posts
  const postGeo = new THREE.BoxGeometry(0.18, h + 0.06, 0.18);
  const corners: [number, number][] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, trimMat);
    post.position.set(cx, 0.42 + h / 2, cz);
    cottage.add(post);
  }

  // 4. Steep Gable Roof (ExtrudeGeometry) + Overhanging Thick Snow Cap
  const roofH = 2.05;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-w / 2 - 0.55, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(w / 2 + 0.55, 0);
  roofShape.lineTo(w / 2 + 0.3, -0.22);
  roofShape.lineTo(0, roofH - 0.26);
  roofShape.lineTo(-w / 2 - 0.3, -0.22);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: d + 0.72,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -(d + 0.72) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.42 + h;
  roof.castShadow = true;
  roof.receiveShadow = true;
  cottage.add(roof);

  // Gable triangular wall fills so front/back eaves look completely solid
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-w / 2, 0);
  gableShape.lineTo(0, roofH - 0.16);
  gableShape.lineTo(w / 2, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: d - 0.04, bevelEnabled: false });
  gableGeo.translate(0, 0, -(d - 0.04) / 2);
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.position.y = 0.42 + h;
  cottage.add(gable);

  // Plush rounded snow blanket covering the roof
  const snowRoofShape = new THREE.Shape();
  snowRoofShape.moveTo(-w / 2 - 0.62, 0.02);
  snowRoofShape.quadraticCurveTo(-w / 4 - 0.1, roofH * 0.56 + 0.28, 0, roofH + 0.28);
  snowRoofShape.quadraticCurveTo(w / 4 + 0.1, roofH * 0.56 + 0.28, w / 2 + 0.62, 0.02);
  snowRoofShape.lineTo(w / 2 + 0.48, -0.14);
  snowRoofShape.lineTo(0, roofH - 0.06);
  snowRoofShape.lineTo(-w / 2 - 0.48, -0.14);
  snowRoofShape.closePath();

  const snowRoofGeo = new THREE.ExtrudeGeometry(snowRoofShape, {
    depth: d + 0.84,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  snowRoofGeo.translate(0, 0, -(d + 0.84) / 2);
  const snowRoof = new THREE.Mesh(snowRoofGeo, snowMat);
  snowRoof.position.y = 0.42 + h + 0.04;
  snowRoof.castShadow = true;
  snowRoof.receiveShadow = true;
  cottage.add(snowRoof);

  // 5b. Delicate Translucent Hanging Icicles along front & rear roof eaves
  const icicleGeo = new THREE.ConeGeometry(0.045, 0.34, 5);
  icicleGeo.rotateX(Math.PI);
  const icicleMat = new THREE.MeshStandardMaterial({
    color: '#d8eeff',
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.72,
  });
  for (const side of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      const ic = new THREE.Mesh(icicleGeo, icicleMat);
      const lenScale = 0.65 + ((k + 3) % 3) * 0.25;
      ic.scale.set(1, lenScale, 1);
      ic.position.set(side * (w / 2 + 0.44), 0.42 + h - 0.16 * lenScale, k * 0.72);
      cottage.add(ic);
    }
  }
  disposables.push(icicleGeo, icicleMat);

  // 5. Recessed Front Wooden Door + Frame + Porch Awning + Wreath
  const doorFrameGeo = new THREE.BoxGeometry(1.06, 1.66, 0.16);
  const doorFrame = new THREE.Mesh(doorFrameGeo, trimMat);
  doorFrame.position.set(0, 0.42 + 0.83, d / 2 + 0.02);
  cottage.add(doorFrame);

  const doorPanelGeo = new THREE.BoxGeometry(0.84, 1.5, 0.12);
  const doorPanel = new THREE.Mesh(doorPanelGeo, doorMat);
  doorPanel.position.set(0, 0.42 + 0.76, d / 2 + 0.06);
  cottage.add(doorPanel);

  // Tiny porch roof awning with snow
  const porchGeo = new THREE.BoxGeometry(1.48, 0.14, 0.72);
  const porch = new THREE.Mesh(porchGeo, roofMat);
  porch.position.set(0, 0.42 + 1.82, d / 2 + 0.34);
  porch.rotation.x = 0.28;
  cottage.add(porch);

  const porchSnowGeo = new THREE.BoxGeometry(1.52, 0.14, 0.76);
  const porchSnow = new THREE.Mesh(porchSnowGeo, snowMat);
  porchSnow.position.set(0, 0.42 + 1.92, d / 2 + 0.34);
  porchSnow.rotation.x = 0.28;
  cottage.add(porchSnow);

  // Festive Wreath on Door
  const wreathGeo = new THREE.TorusGeometry(0.2, 0.055, 8, 16);
  const wreath = new THREE.Mesh(wreathGeo, wreathMat);
  wreath.position.set(0, 0.42 + 1.15, d / 2 + 0.16);
  cottage.add(wreath);

  const wBowGeo = new THREE.BoxGeometry(0.16, 0.1, 0.06);
  const wBow = new THREE.Mesh(wBowGeo, bowMat);
  wBow.position.set(0, 0.42 + 0.94, d / 2 + 0.19);
  cottage.add(wBow);

  // 6. Warm Glowing Windows (Front pair, gable attic window, and side windows)
  const winPaneGeo = new THREE.PlaneGeometry(0.76, 0.82);
  const winTrimGeo = new THREE.BoxGeometry(0.92, 0.98, 0.12);
  const sillGeo = new THREE.BoxGeometry(0.98, 0.12, 0.24);

  const addWindow = (x: number, y: number, z: number, ry: number, s = 1) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(winTrimGeo, trimMat);
    const pane = new THREE.Mesh(winPaneGeo, windowMat);
    pane.position.z = 0.07;
    const sill = new THREE.Mesh(sillGeo, snowMat);
    sill.position.set(0, -0.51, 0.1);
    wg.add(frame, pane, sill);
    wg.position.set(x, y, z);
    wg.rotation.y = ry;
    wg.scale.setScalar(s);
    cottage.add(wg);
  };

  addWindow(-1.18, 0.42 + 1.32, d / 2 + 0.02, 0, 1);
  addWindow(1.18, 0.42 + 1.32, d / 2 + 0.02, 0, 1);
  addWindow(0, 0.42 + h + 0.78, d / 2 + 0.02, 0, 0.72); // attic gable window
  addWindow(-w / 2 - 0.02, 0.42 + 1.35, 0, -Math.PI / 2, 1.05);
  addWindow(w / 2 + 0.02, 0.42 + 1.35, 0, Math.PI / 2, 1.05);
  addWindow(0, 0.42 + 1.35, -d / 2 - 0.02, Math.PI, 1.05);

  // 7. Brick Chimney with snow cap
  const chimGeo = new THREE.BoxGeometry(0.68, 1.55, 0.68);
  const chim = new THREE.Mesh(chimGeo, stoneMat);
  chim.position.set(w * 0.3, 0.42 + h + roofH * 0.72, -d * 0.18);
  chim.castShadow = true;
  cottage.add(chim);

  const chimRimGeo = new THREE.BoxGeometry(0.84, 0.18, 0.84);
  const chimRim = new THREE.Mesh(chimRimGeo, snowMat);
  chimRim.position.set(w * 0.3, 0.42 + h + roofH * 0.72 + 0.82, -d * 0.18);
  cottage.add(chimRim);

  // Compute world position of chimney top for gently rising smoke puffs
  const chimLocal = new THREE.Vector3(
    w * 0.3 * scale,
    (0.42 + h + roofH * 0.72 + 0.96) * scale,
    -d * 0.18 * scale
  );
  chimLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), worldYaw).add(worldOrigin);

  const smokeMat = new THREE.SpriteMaterial({
    map: textures.smokePuff,
    color: '#d8e3f2',
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  disposables.push(smokeMat);

  const randS = mulberry32(styleIdx * 97 + 13);
  for (let s = 0; s < 3; s++) {
    const sp = new THREE.Sprite(smokeMat.clone());
    disposables.push(sp.material);
    smokeParticles.push({
      sprite: sp,
      origin: chimLocal.clone(),
      age: (s / 3) * 4.5,
      maxAge: 4.2 + randS() * 1.4,
      driftX: 0.3 + randS() * 0.35,
      driftZ: -0.15 + randS() * 0.3,
      phase: randS() * Math.PI * 2,
    });
  }

  cottage.scale.setScalar(scale);

  disposables.push(
    plinthGeo,
    bodyGeo,
    postGeo,
    roofGeo,
    gableGeo,
    snowRoofGeo,
    doorFrameGeo,
    doorPanelGeo,
    porchGeo,
    porchSnowGeo,
    wreathGeo,
    wBowGeo,
    winPaneGeo,
    winTrimGeo,
    sillGeo,
    chimGeo,
    chimRimGeo
  );

  return cottage;
}

function createStreetLamp(
  disposables: { dispose: () => void }[],
  bulbMat: THREE.MeshBasicMaterial,
  textures: ProceduralTextures
): THREE.Group {
  const lamp = new THREE.Group();
  lamp.name = 'victorian_street_lamp';

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1e2430',
    roughness: 0.42,
    metalness: 0.78,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#e6effa',
    roughness: 0.85,
  });
  disposables.push(ironMat, snowMat);

  // Fluted Victorian pole using LatheGeometry
  const polePts = [
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.22, 0.25),
    new THREE.Vector2(0.14, 0.42),
    new THREE.Vector2(0.11, 0.7),
    new THREE.Vector2(0.075, 0.9),
    new THREE.Vector2(0.065, 3.25),
    new THREE.Vector2(0.13, 3.38),
    new THREE.Vector2(0.15, 3.45),
  ];
  const poleGeo = new THREE.LatheGeometry(polePts, 10);
  const pole = new THREE.Mesh(poleGeo, ironMat);
  pole.castShadow = true;
  lamp.add(pole);

  // Glowing lantern glass core
  const glassGeo = new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6);
  const glass = new THREE.Mesh(glassGeo, bulbMat);
  glass.position.y = 3.68;
  lamp.add(glass);

  // Soft warm lantern halo sprite
  const haloMat = new THREE.SpriteMaterial({
    map: textures.sparkleGlow,
    color: '#ffbf5e',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.y = 3.68;
  halo.scale.set(2.9, 2.9, 1);
  lamp.add(halo);

  // Lantern pitched cap + snow puff
  const capGeo = new THREE.ConeGeometry(0.28, 0.22, 6);
  const cap = new THREE.Mesh(capGeo, ironMat);
  cap.position.y = 3.98;
  lamp.add(cap);

  const snowCapGeo = new THREE.SphereGeometry(0.18, 10, 6);
  const snowCap = new THREE.Mesh(snowCapGeo, snowMat);
  snowCap.scale.set(1.2, 0.45, 1.2);
  snowCap.position.y = 4.04;
  lamp.add(snowCap);

  // Warm pool of light on snow beneath lamp (additive soft disc)
  const poolGeo = new THREE.CircleGeometry(2.8, 20);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.sparkleGlow,
    color: '#ffaa44',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.position.y = 0.05;
  lamp.add(pool);

  disposables.push(poleGeo, glassGeo, haloMat, capGeo, snowCapGeo, poolGeo, poolMat);
  return lamp;
}

export function createVillage(textures: ProceduralTextures): VillageResult {
  const group = new THREE.Group();
  group.name = 'christmas_village';
  const disposables: { dispose: () => void }[] = [];
  const smokeParticles: SmokeParticle[] = [];
  const lampPositions: THREE.Vector3[] = [];

  // Shared emissive cottage window material
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#ffe8b5',
    map: textures.windowMap,
    emissive: '#ffaa38',
    emissiveMap: textures.windowMap,
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.05,
  });
  disposables.push(windowMat);

  // Shared glowing lamp bulb material
  const lampBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffda88').multiplyScalar(1.6),
    toneMapped: false,
  });
  disposables.push(lampBulbMat);

  // 1. Place 7 Storybook Cottages encircling the plaza (outside the 15.8m orbit radius so camera never clips a roof)
  const cottageAnglesDeg = [-138, -96, -54, 54, 96, 138, 180];
  const cottageRadii = [17.8, 16.8, 16.5, 16.5, 16.8, 17.8, 18.8];
  const cottageScales = [0.96, 1.06, 0.92, 0.95, 1.04, 0.98, 1.15];

  cottageAnglesDeg.forEach((deg, i) => {
    const rad = THREE.MathUtils.degToRad(deg);
    const r = cottageRadii[i];
    const x = Math.sin(rad) * r;
    const z = Math.cos(rad) * r;
    const y = groundHeightAt(x, z);
    // Face directly toward the central Christmas tree plaza
    const yaw = Math.atan2(-x, -z);
    const pos = new THREE.Vector3(x, y, z);

    const cottage = createCottage(
      i,
      cottageScales[i],
      textures,
      windowMat,
      disposables,
      smokeParticles,
      pos,
      yaw
    );
    cottage.position.copy(pos);
    cottage.rotation.y = yaw;
    group.add(cottage);
  });

  // Add rising chimney smoke sprites to village root
  for (const sp of smokeParticles) {
    group.add(sp.sprite);
  }

  // 2. Place 8 Victorian Street Lamps around plaza rim & along entrance pathway
  // Offset slightly wider so front sightlines to tree, gifts, and snowman stay crystal clear
  const lampCoords: { x: number; z: number }[] = [
    // 4 around central plaza (used for hanging catenary star swags too)
    { x: Math.sin(0.92) * 7.2, z: Math.cos(0.92) * 7.2 },
    { x: Math.sin(-0.92) * 7.2, z: Math.cos(-0.92) * 7.2 },
    { x: Math.sin(2.42) * 7.2, z: Math.cos(2.42) * 7.2 },
    { x: Math.sin(-2.42) * 7.2, z: Math.cos(-2.42) * 7.2 },
    // 4 lining the curved front entrance path
    (() => {
      const p = getPathPoint(0.16);
      return { x: p.x - 2.65, z: p.z };
    })(),
    (() => {
      const p = getPathPoint(0.16);
      return { x: p.x + 2.65, z: p.z };
    })(),
    (() => {
      const p = getPathPoint(0.58);
      return { x: p.x - 2.55, z: p.z };
    })(),
    (() => {
      const p = getPathPoint(0.58);
      return { x: p.x + 2.55, z: p.z };
    })(),
  ];

  lampCoords.forEach((lc) => {
    const y = groundHeightAt(lc.x, lc.z);
    const lamp = createStreetLamp(disposables, lampBulbMat, textures);
    lamp.position.set(lc.x, y, lc.z);
    group.add(lamp);
    lampPositions.push(new THREE.Vector3(lc.x, y + 3.42, lc.z));
  });

  // 3 warm accent point lights flanking the village for rich color-temperature contrast
  const warmLampLightA = new THREE.PointLight('#ffaa42', 20, 22, 1.45);
  warmLampLightA.position.set(-7.8, 4.2, 8.2);
  group.add(warmLampLightA);

  const warmLampLightB = new THREE.PointLight('#ffaa42', 20, 22, 1.45);
  warmLampLightB.position.set(7.8, 4.2, 8.2);
  group.add(warmLampLightB);

  const warmVillageBack = new THREE.PointLight('#ff9c3a', 24, 28, 1.45);
  warmVillageBack.position.set(0, 4.5, -13.5);
  group.add(warmVillageBack);

  // 3. Instanced Secondary Snowy Pine Trees using sculpted scalloped evergreen boughs
  const pineCount = 62;
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.25, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.94 });
  const cone1Geo = createBoughTierGeometry(1.72, 0.42, 2.75, 9, 27);
  const cone2Geo = createBoughTierGeometry(1.28, 0.3, 2.25, 8, 24);
  const cone3Geo = createBoughTierGeometry(0.84, 0.08, 1.85, 7, 21);
  const pineMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0.03 });
  const snowConeGeo = createBoughTierGeometry(0.92, 0.28, 0.56, 7, 21);
  const snowConeMat = new THREE.MeshStandardMaterial({
    color: '#d4e4f7',
    roughness: 0.9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const c1Inst = new THREE.InstancedMesh(cone1Geo, pineMat, pineCount);
  const c2Inst = new THREE.InstancedMesh(cone2Geo, pineMat, pineCount);
  const c3Inst = new THREE.InstancedMesh(cone3Geo, pineMat, pineCount);
  const scInst = new THREE.InstancedMesh(snowConeGeo, snowConeMat, pineCount);

  const randTree = mulberry32(606);
  const dummy = new THREE.Object3D();
  const greenShades = [
    new THREE.Color('#0f3b26'),
    new THREE.Color('#13472e'),
    new THREE.Color('#195538'),
    new THREE.Color('#0c301f'),
  ];

  let placed = 0;
  let attempts = 0;
  while (placed < pineCount && attempts < 400) {
    attempts++;
    const angle = randTree() * Math.PI * 2;
    const dist = placed < 18 ? 17.8 + randTree() * 6.5 : 23.0 + randTree() * 19.5;
    const x = Math.sin(angle) * dist;
    const z = Math.cos(angle) * dist;
    // Keep front camera viewing corridor clear so hero tree & path stay unobstructed
    if (z > 9.5 && Math.abs(x) < 6.8) continue;

    const y = groundHeightAt(x, z);
    const s = 0.78 + randTree() * 0.68;
    const ry = randTree() * Math.PI * 2;
    const tint = greenShades[Math.floor(randTree() * greenShades.length)];

    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(s);

    dummy.position.set(x, y + 0.55 * s, z);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(x, y + 2.15 * s, z);
    dummy.updateMatrix();
    c1Inst.setMatrixAt(placed, dummy.matrix);
    c1Inst.setColorAt(placed, tint);

    dummy.position.set(x, y + 3.55 * s, z);
    dummy.updateMatrix();
    c2Inst.setMatrixAt(placed, dummy.matrix);
    c2Inst.setColorAt(placed, tint);

    dummy.position.set(x, y + 4.82 * s, z);
    dummy.updateMatrix();
    c3Inst.setMatrixAt(placed, dummy.matrix);
    c3Inst.setColorAt(placed, tint);

    dummy.position.set(x, y + 5.25 * s, z);
    dummy.updateMatrix();
    scInst.setMatrixAt(placed, dummy.matrix);

    placed++;
  }

  trunksInst.count = placed;
  c1Inst.count = placed;
  c2Inst.count = placed;
  c3Inst.count = placed;
  scInst.count = placed;
  [trunksInst, c1Inst, c2Inst, c3Inst, scInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  });
  c1Inst.castShadow = true;
  c2Inst.castShadow = true;
  disposables.push(trunkGeo, trunkMat, cone1Geo, cone2Geo, cone3Geo, pineMat, snowConeGeo, snowConeMat);

  // 3b. Distant Misty Snowy Forest Silhouette Ring lining mountain foothills for depth parallax
  const farCount = 92;
  const farGeo = createBoughTierGeometry(1.45, 0.06, 6.2, 6, 18);
  const farMat = new THREE.MeshStandardMaterial({
    color: '#0e2230',
    roughness: 0.94,
    metalness: 0.02,
  });
  const farForest = new THREE.InstancedMesh(farGeo, farMat, farCount);
  const randFar = mulberry32(909);
  for (let i = 0; i < farCount; i++) {
    const angle = (i / farCount) * Math.PI * 2 + (randFar() - 0.5) * 0.12;
    const dist = 39 + randFar() * 14;
    const fx = Math.sin(angle) * dist;
    const fz = Math.cos(angle) * dist;
    const fy = groundHeightAt(fx, fz);
    const fs = 0.9 + randFar() * 0.75;
    dummy.position.set(fx, fy + 2.9 * fs, fz);
    dummy.rotation.set(0, randFar() * Math.PI * 2, 0);
    dummy.scale.set(fs * 0.9, fs, fs * 0.9);
    dummy.updateMatrix();
    farForest.setMatrixAt(i, dummy.matrix);
  }
  farForest.instanceMatrix.needsUpdate = true;
  farForest.computeBoundingSphere();
  group.add(farForest);
  disposables.push(farGeo, farMat);

  // 4. Snow-Covered Wooden Split-Rail Fences bordering the entrance walkway
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    color: '#5a3b26',
    roughness: 0.9,
  });
  const fenceSnowMat = new THREE.MeshStandardMaterial({
    color: '#e5effa',
    roughness: 0.86,
  });
  const fencePostGeo = new THREE.BoxGeometry(0.16, 1.0, 0.16);
  const railGeo = new THREE.BoxGeometry(0.1, 0.1, 2.25);
  const railSnowGeo = new THREE.BoxGeometry(0.12, 0.08, 2.22);
  disposables.push(fenceWoodMat, fenceSnowMat, fencePostGeo, railGeo, railSnowGeo);

  const addFenceRun = (side: -1 | 1) => {
    const tValues = [0.06, 0.28, 0.5, 0.72, 0.92];
    const pts = tValues.map((t) => {
      const p = getPathPoint(t);
      const x = p.x + side * 2.55;
      const z = p.z;
      return new THREE.Vector3(x, groundHeightAt(x, z), z);
    });

    pts.forEach((pt, idx) => {
      const post = new THREE.Mesh(fencePostGeo, fenceWoodMat);
      post.position.set(pt.x, pt.y + 0.45, pt.z);
      post.castShadow = true;
      group.add(post);

      const postSnow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), fenceSnowMat);
      postSnow.scale.set(1.1, 0.55, 1.1);
      postSnow.position.set(pt.x, pt.y + 0.97, pt.z);
      group.add(postSnow);
      disposables.push(postSnow.geometry);

      if (idx < pts.length - 1) {
        const next = pts[idx + 1];
        const mid = pt.clone().add(next).multiplyScalar(0.5);
        const len = pt.distanceTo(next);
        const yaw = Math.atan2(next.x - pt.x, next.z - pt.z);

        const railTop = new THREE.Mesh(railGeo, fenceWoodMat);
        railTop.scale.set(1, 1, len / 2.25);
        railTop.position.set(mid.x, mid.y + 0.68, mid.z);
        railTop.rotation.y = yaw;
        group.add(railTop);

        const railBot = new THREE.Mesh(railGeo, fenceWoodMat);
        railBot.scale.set(1, 1, len / 2.25);
        railBot.position.set(mid.x, mid.y + 0.34, mid.z);
        railBot.rotation.y = yaw;
        group.add(railBot);

        const snowTop = new THREE.Mesh(railSnowGeo, fenceSnowMat);
        snowTop.scale.set(1, 1, len / 2.25);
        snowTop.position.set(mid.x, mid.y + 0.76, mid.z);
        snowTop.rotation.y = yaw;
        group.add(snowTop);
      }
    });
  };
  addFenceRun(-1);
  addFenceRun(1);

  return {
    group,
    lampPositions,
    update: (elapsed: number, delta: number, lightsEnabled: boolean, villageWarmth: number) => {
      const warmMult = lightsEnabled ? villageWarmth : 0.08;
      windowMat.emissiveIntensity = 0.08 + warmMult * 1.65;
      lampBulbMat.color.set('#ffda88').multiplyScalar(0.15 + warmMult * 1.65);

      const lightIntensity = lightsEnabled ? villageWarmth : 0;
      warmLampLightA.intensity = lightIntensity * 14;
      warmLampLightB.intensity = lightIntensity * 14;
      warmVillageBack.intensity = lightIntensity * 16;

      // Animate rising cozy chimney smoke puffs deterministically from elapsed time
      for (const p of smokeParticles) {
        const life = ((elapsed + p.age) % p.maxAge) / p.maxAge;
        p.sprite.position.set(
          p.origin.x + p.driftX * life * 4.2 + Math.sin(elapsed * 0.9 + p.phase) * 0.42 * life,
          p.origin.y + life * 5.2,
          p.origin.z + p.driftZ * life * 3.5
        );
        const s = 0.68 + life * 2.8;
        p.sprite.scale.set(s, s, 1);
        const fadeIn = Math.min(1, life * 4.5);
        const fadeOut = 1 - Math.pow(life, 1.35);
        (p.sprite.material as THREE.SpriteMaterial).opacity = fadeIn * fadeOut * 0.36;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
