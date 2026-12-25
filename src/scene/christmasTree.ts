import * as THREE from 'three';
import { mulberry32, clamp } from './math';
import type { ProceduralTextures } from './textures';

export interface ChristmasTreeResult {
  group: THREE.Group;
  starPointLight: THREE.PointLight;
  corePointLight: THREE.PointLight;
  update: (
    elapsed: number,
    delta: number,
    lightsEnabled: boolean,
    treeLightsReveal: number,
    starReveal: number
  ) => void;
  dispose: () => void;
}

/**
 * Generates a scalloped, drooping evergreen bough tier geometry so the tree
 * looks organic and lush rather than stacked smooth cones.
 */
export function createBoughTierGeometry(
  bottomRadius: number,
  topRadius: number,
  height: number,
  lobes: number,
  radialSegments: number
): THREE.BufferGeometry {
  const heightSegments = 5;
  const geo = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    height,
    radialSegments,
    heightSegments,
    false
  );
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;

    // 0 at top, 1 at bottom skirt
    const t = clamp(0.5 - y / height, 0, 1);
    const angle = Math.atan2(z, x);

    // Scalloped branch lobes curving outward and drooping at tips
    const lobeWave = Math.pow(0.5 + 0.5 * Math.cos(angle * lobes), 1.35);
    const subLobe = 0.06 * Math.sin(angle * lobes * 2.0 + 0.5);
    const scaleR = 1 + t * (lobeWave * 0.28 - 0.1 + subLobe);
    const droopY = -Math.pow(t, 1.8) * lobeWave * height * 0.24;

    pos.setXYZ(i, x * scaleR, y + droopY, z * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single composite wrapped gift box with contrasting overhanging lid,
 * crossed satin ribbons, and a sculpted double-loop bow on top.
 */
export function createGiftBox(
  w: number,
  h: number,
  d: number,
  boxColor: string,
  ribbonColor: string,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const gift = new THREE.Group();
  gift.name = 'wrapped_gift';

  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.62,
    metalness: 0.08,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.54,
    metalness: 0.12,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.26,
    metalness: 0.72,
  });
  disposables.push(boxMat, lidMat, ribbonMat);

  // Main box body
  const bodyGeo = new THREE.BoxGeometry(w, h * 0.84, d);
  const body = new THREE.Mesh(bodyGeo, boxMat);
  body.position.y = h * 0.42;
  body.castShadow = true;
  body.receiveShadow = true;
  gift.add(body);

  // Overhanging lid
  const lidGeo = new THREE.BoxGeometry(w * 1.07, h * 0.22, d * 1.07);
  const lid = new THREE.Mesh(lidGeo, lidMat);
  lid.position.y = h * 0.89;
  lid.castShadow = true;
  lid.receiveShadow = true;
  gift.add(lid);

  // Crossed ribbons
  const ribW = Math.min(w, d) * 0.17;
  const ribXGeo = new THREE.BoxGeometry(w * 1.09, h * 1.01, ribW);
  const ribX = new THREE.Mesh(ribXGeo, ribbonMat);
  ribX.position.y = h * 0.51;
  gift.add(ribX);

  const ribZGeo = new THREE.BoxGeometry(ribW, h * 1.01, d * 1.09);
  const ribZ = new THREE.Mesh(ribZGeo, ribbonMat);
  ribZ.position.y = h * 0.51;
  gift.add(ribZ);

  // Double-loop bow on top
  const loopGeo = new THREE.TorusGeometry(ribW * 0.92, ribW * 0.26, 8, 16);
  const bowL = new THREE.Mesh(loopGeo, ribbonMat);
  bowL.position.set(-ribW * 0.7, h + ribW * 0.55, 0);
  bowL.rotation.set(0.35, 0.4, 0.65);
  gift.add(bowL);

  const bowR = new THREE.Mesh(loopGeo, ribbonMat);
  bowR.position.set(ribW * 0.7, h + ribW * 0.55, 0);
  bowR.rotation.set(0.35, -0.4, -0.65);
  gift.add(bowR);

  const knotGeo = new THREE.SphereGeometry(ribW * 0.42, 10, 8);
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.position.set(0, h + ribW * 0.35, 0);
  gift.add(knot);

  disposables.push(bodyGeo, lidGeo, ribXGeo, ribZGeo, loopGeo, knotGeo);
  return gift;
}

/**
 * Helper to estimate outer branch radius of the giant tree at height y.
 */
function treeRadiusAtY(y: number, minY: number, maxY: number): number {
  const t = clamp((y - minY) / (maxY - minY), 0, 1);
  return (1 - Math.pow(t, 0.92)) * 3.85 + 0.12;
}

export function createChristmasTree(textures: ProceduralTextures): ChristmasTreeResult {
  const group = new THREE.Group();
  group.name = 'giant_christmas_tree';
  const disposables: { dispose: () => void }[] = [];

  // Ground contact shadow beneath entire tree + gifts cluster
  const shadowGeo = new THREE.CircleGeometry(5.6, 40);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.048;
  group.add(shadow);
  disposables.push(shadowGeo, shadowMat);

  // 1. Ornate Stone & Crimson Velvet Pedestal Base
  const baseGeo = new THREE.CylinderGeometry(1.72, 2.02, 0.42, 12);
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#6b7585',
    roughness: 0.85,
    metalness: 0.08,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.21;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  const skirtGeo = new THREE.CylinderGeometry(1.52, 1.88, 0.28, 24);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#8e1622',
    roughness: 0.84,
    metalness: 0.06,
  });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = 0.48;
  skirt.receiveShadow = true;
  group.add(skirt);

  const trimGeo = new THREE.TorusGeometry(1.86, 0.075, 10, 36);
  trimGeo.rotateX(Math.PI / 2);
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#e0b857',
    roughness: 0.24,
    metalness: 0.88,
  });
  const trim = new THREE.Mesh(trimGeo, goldTrimMat);
  trim.position.y = 0.42;
  group.add(trim);
  disposables.push(baseGeo, baseMat, skirtGeo, skirtMat, trimGeo, goldTrimMat);

  // 2. Grooved Pine Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.56, 3.2, 14);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#472c1b',
    bumpMap: textures.barkBump,
    bumpScale: 0.08,
    roughness: 0.94,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.65;
  trunk.castShadow = true;
  group.add(trunk);
  disposables.push(trunkGeo, trunkMat);

  // 3. Natural Layered Norwegian Spruce Core + 190 Individual Fanned Drooping Branch Sprays
  const treeFoliageGroup = new THREE.Group();
  treeFoliageGroup.name = 'tree_foliage';
  const branchColors = ['#062416', '#09301d', '#0c3b24', '#082919', '#0e4229'];
  const tierCount = 9;
  const startY = 2.05;
  const tierStep = 0.98;

  for (let i = 0; i < tierCount; i++) {
    const t = i / (tierCount - 1);
    // Slightly narrower inner volume so projecting individual branch sprays define the outer silhouette
    const bottomR = THREE.MathUtils.lerp(3.55, 0.72, Math.pow(t, 0.92));
    const topR = bottomR * 0.28;
    const h = THREE.MathUtils.lerp(2.25, 1.45, t);
    const lobes = Math.max(7, 13 - Math.floor(i * 0.65));

    const boughGeo = createBoughTierGeometry(bottomR, topR, h, lobes, lobes * 3);
    const boughMat = new THREE.MeshStandardMaterial({
      color: branchColors[i % branchColors.length],
      roughness: 0.84,
      metalness: 0.03,
    });
    const tierMesh = new THREE.Mesh(boughGeo, boughMat);
    tierMesh.position.y = startY + i * tierStep;
    tierMesh.rotation.y = i * 0.68;
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    treeFoliageGroup.add(tierMesh);
    disposables.push(boughGeo, boughMat);
  }

  // Delicate feathered evergreen branch spray geometry (deeply serrated, tapered thin needle profile)
  const sprayShape = new THREE.Shape();
  sprayShape.moveTo(0, 0);
  sprayShape.lineTo(0.32, 0.14);
  sprayShape.lineTo(0.18, 0.34);
  sprayShape.lineTo(0.48, 0.48);
  sprayShape.lineTo(0.22, 0.72);
  sprayShape.lineTo(0.44, 0.88);
  sprayShape.lineTo(0.18, 1.14);
  sprayShape.lineTo(0.32, 1.28);
  sprayShape.lineTo(0.12, 1.54);
  sprayShape.lineTo(0.19, 1.66);
  sprayShape.lineTo(0, 2.02);
  sprayShape.lineTo(-0.19, 1.66);
  sprayShape.lineTo(-0.12, 1.54);
  sprayShape.lineTo(-0.32, 1.28);
  sprayShape.lineTo(-0.18, 1.14);
  sprayShape.lineTo(-0.44, 0.88);
  sprayShape.lineTo(-0.22, 0.72);
  sprayShape.lineTo(-0.48, 0.48);
  sprayShape.lineTo(-0.18, 0.34);
  sprayShape.lineTo(-0.32, 0.14);
  sprayShape.closePath();

  const sprayGeo = new THREE.ExtrudeGeometry(sprayShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  // Rotate so length extends along +Z, arched gracefully downward & feathered thin toward tip
  sprayGeo.rotateX(Math.PI / 2);
  const sPos = sprayGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const z = sPos.getZ(i);
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const zNorm = clamp(z / 2.02, 0, 1);
    const thicknessTaper = THREE.MathUtils.lerp(1.0, 0.25, zNorm);
    const spineArch = Math.sin(zNorm * Math.PI * 0.7) * 0.08 - z * z * 0.15;
    const edgeDroop = -Math.abs(x) * 0.24;
    sPos.setY(i, y * thicknessTaper + spineArch + edgeDroop);
  }
  sprayGeo.computeVertexNormals();

  const sprayMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.02,
  });
  const sprayCount = 260;
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  const sprayPalette = [
    new THREE.Color('#0b3b23'),
    new THREE.Color('#0e472a'),
    new THREE.Color('#135433'),
    new THREE.Color('#082e1b'),
  ];

  // Subtle tapered snow dusting crests perched directly along the arched spine of outer boughs
  const tuftGeo = new THREE.SphereGeometry(0.18, 9, 6);
  const tPos = tuftGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    // Taper forward and flatten underside so snow hugs the curved bough
    const stretchZ = z * 2.15;
    const widthTaper = 1.0 - Math.max(0, z / 0.18) * 0.35;
    const flatY = y < 0 ? y * 0.22 : y * 0.42;
    tPos.setXYZ(i, x * 1.15 * widthTaper, flatY - stretchZ * stretchZ * 0.18, stretchZ);
  }
  tuftGeo.computeVertexNormals();

  const tuftMat = new THREE.MeshStandardMaterial({
    color: '#c8ddf6',
    roughness: 0.92,
    metalness: 0.01,
  });
  const tuftCount = 110;
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);

  const randSpray = mulberry32(512);
  const spDummy = new THREE.Object3D();
  let tIdx = 0;

  for (let i = 0; i < sprayCount; i++) {
    const p = i / sprayCount;
    const y = THREE.MathUtils.lerp(1.18, 10.05, Math.pow(p, 0.88));
    const coreR = THREE.MathUtils.lerp(2.42, 0.22, Math.pow(p, 0.92));
    const angle = i * 2.39996 + (randSpray() - 0.5) * 0.42;
    const scaleL = THREE.MathUtils.lerp(1.22, 0.4, p) * (0.82 + randSpray() * 0.38);
    const scaleW = THREE.MathUtils.lerp(1.16, 0.45, p) * (0.82 + randSpray() * 0.34);
    const pitch = 0.22 + randSpray() * 0.22;
    const yaw = Math.PI / 2 - angle + (randSpray() - 0.5) * 0.26;
    const jitterY = (randSpray() - 0.5) * 0.2;

    const sx = Math.cos(angle) * coreR;
    const sy = y + jitterY;
    const sz = Math.sin(angle) * coreR;

    spDummy.position.set(sx, sy, sz);
    spDummy.rotation.set(pitch, yaw, (randSpray() - 0.5) * 0.16);
    spDummy.scale.set(scaleW, 1.0, scaleL);
    spDummy.updateMatrix();
    sprayInst.setMatrixAt(i, spDummy.matrix);
    sprayInst.setColorAt(i, sprayPalette[Math.floor(randSpray() * sprayPalette.length)]);

    // Place gentle snow crest hugging the upper-middle spine of selected sprays
    if (i % 2 === 0 && tIdx < tuftCount && randSpray() > 0.15) {
      const localZ = 1.18 * scaleL;
      const dx = Math.sin(yaw) * Math.cos(pitch) * localZ;
      const dz = Math.cos(yaw) * Math.cos(pitch) * localZ;
      const dy = -Math.sin(pitch) * localZ - (1.18 * 1.18 * 0.15) * scaleL + 0.045;
      spDummy.position.set(sx + dx, sy + dy, sz + dz);
      spDummy.rotation.set(pitch + 0.18, yaw, 0);
      spDummy.scale.set(scaleW * 0.72, 0.7 + randSpray() * 0.35, scaleL * 0.72);
      spDummy.updateMatrix();
      tuftInst.setMatrixAt(tIdx, spDummy.matrix);
      tIdx++;
    }
  }
  sprayInst.instanceMatrix.needsUpdate = true;
  if (sprayInst.instanceColor) sprayInst.instanceColor.needsUpdate = true;
  sprayInst.castShadow = true;
  sprayInst.receiveShadow = true;
  sprayInst.computeBoundingSphere();

  tuftInst.count = tIdx;
  tuftInst.instanceMatrix.needsUpdate = true;
  tuftInst.receiveShadow = true;
  tuftInst.computeBoundingSphere();

  treeFoliageGroup.add(sprayInst, tuftInst);
  group.add(treeFoliageGroup);
  disposables.push(sprayGeo, sprayMat, tuftGeo, tuftMat);

  // Rotating decorative layer (garland + shimmering ornaments subtly turning)
  const rotatingDecorGroup = new THREE.Group();
  rotatingDecorGroup.name = 'rotating_tree_decor';
  group.add(rotatingDecorGroup);

  // 4. Spiral Golden Garland Ribbon (TubeGeometry)
  const garlandPoints: THREE.Vector3[] = [];
  const garlandSteps = 120;
  const gMinY = 1.55;
  const gMaxY = 9.45;
  for (let i = 0; i <= garlandSteps; i++) {
    const p = i / garlandSteps;
    const y = THREE.MathUtils.lerp(gMinY, gMaxY, p);
    const r = treeRadiusAtY(y, 1.15, 10.6) + 0.08;
    const angle = p * Math.PI * 2 * 5.2;
    const drape = Math.sin(p * Math.PI * 26) * 0.14;
    garlandPoints.push(new THREE.Vector3(Math.cos(angle) * r, y + drape, Math.sin(angle) * r));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints);
  const garlandGeo = new THREE.TubeGeometry(garlandCurve, 180, 0.068, 6, false);
  const garlandMat = new THREE.MeshPhysicalMaterial({
    color: '#e5bc54',
    emissive: '#6e4d12',
    emissiveIntensity: 0.25,
    metalness: 0.94,
    roughness: 0.2,
    clearcoat: 0.7,
  });
  const garlandMesh = new THREE.Mesh(garlandGeo, garlandMat);
  rotatingDecorGroup.add(garlandMesh);
  disposables.push(garlandGeo, garlandMat);

  // 5. Mirror-Metallic Reflective Ornaments + Tiny Gold Hanging Caps (InstancedMesh)
  const ornCount = 172;
  const ornGeo = new THREE.SphereGeometry(0.18, 16, 14);
  const ornMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    metalness: 0.94,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.55,
  });
  const ornMesh = new THREE.InstancedMesh(ornGeo, ornMat, ornCount);
  const capGeo = new THREE.CylinderGeometry(0.055, 0.062, 0.08, 8);
  const capMat = new THREE.MeshStandardMaterial({
    color: '#f0ca6a',
    metalness: 0.94,
    roughness: 0.18,
  });
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, ornCount);

  const ornPalette = [
    new THREE.Color('#c81d2c'), // Ruby Crimson
    new THREE.Color('#e8be56'), // Champagne Gold
    new THREE.Color('#e2eaf5'), // Mirror Silver
    new THREE.Color('#1d56c4'), // Sapphire Blue
    new THREE.Color('#c86e46'), // Rose Copper
  ];
  const randOrn = mulberry32(420);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < ornCount; i++) {
    const p = i / ornCount;
    const y = THREE.MathUtils.lerp(1.45, 9.6, Math.pow(p, 0.85));
    const baseR = treeRadiusAtY(y, 1.15, 10.6);
    const angle = i * 2.39996 + (randOrn() - 0.5) * 0.35; // golden angle spacing
    const r = baseR + 0.06 + randOrn() * 0.22;
    const s = THREE.MathUtils.lerp(1.24, 0.62, p) * (0.86 + randOrn() * 0.34);
    const ox = Math.cos(angle) * r;
    const oy = y + (randOrn() - 0.5) * 0.15;
    const oz = Math.sin(angle) * r;

    dummy.position.set(ox, oy, oz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    ornMesh.setMatrixAt(i, dummy.matrix);
    ornMesh.setColorAt(i, ornPalette[i % ornPalette.length]);

    dummy.position.set(ox, oy + 0.185 * s, oz);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    capMesh.setMatrixAt(i, dummy.matrix);
  }
  ornMesh.instanceMatrix.needsUpdate = true;
  if (ornMesh.instanceColor) ornMesh.instanceColor.needsUpdate = true;
  ornMesh.computeBoundingSphere();
  capMesh.instanceMatrix.needsUpdate = true;
  capMesh.computeBoundingSphere();
  rotatingDecorGroup.add(ornMesh, capMesh);
  disposables.push(ornGeo, ornMat, capGeo, capMat);

  // 6. Hundreds of Colorful Glowing Fairy Lights (InstancedMesh + key optical halo sprites)
  const lightCount = 340;
  const bulbGeo = new THREE.SphereGeometry(0.095, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    toneMapped: false,
  });
  const bulbsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, lightCount);
  const bulbPalette = [
    new THREE.Color('#ffd36b'), // warm gold
    new THREE.Color('#ff5544'), // festive red
    new THREE.Color('#5ef09c'), // emerald glow
    new THREE.Color('#66b3ff'), // ice blue
    new THREE.Color('#ff9d3b'), // amber orange
  ];

  const bulbHeightNorm = new Float32Array(lightCount);
  const bulbPhase = new Float32Array(lightCount);
  const bulbBaseColor: THREE.Color[] = [];
  const heroHalos: { sprite: THREE.Sprite; normH: number; phase: number }[] = [];
  const randBulb = mulberry32(888);

  for (let i = 0; i < lightCount; i++) {
    const p = i / (lightCount - 1);
    const y = THREE.MathUtils.lerp(1.25, 10.1, p);
    const r = treeRadiusAtY(y, 1.15, 10.6) + 0.16;
    const angle = p * Math.PI * 2 * 10.5 + (randBulb() - 0.5) * 0.25;
    const s = 0.8 + randBulb() * 0.45;
    const bx = Math.cos(angle) * r;
    const bz = Math.sin(angle) * r;

    dummy.position.set(bx, y, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    bulbsMesh.setMatrixAt(i, dummy.matrix);

    const baseCol = bulbPalette[i % bulbPalette.length].clone();
    bulbBaseColor.push(baseCol);
    bulbHeightNorm[i] = p;
    bulbPhase[i] = randBulb() * Math.PI * 2;
    bulbsMesh.setColorAt(i, baseCol);

    // Every 7th bulb gets a soft additive glow halo so lights sparkle brilliantly in every renderer
    if (i % 7 === 0) {
      const hMat = new THREE.SpriteMaterial({
        map: textures.sparkleGlow,
        color: baseCol,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const hSp = new THREE.Sprite(hMat);
      hSp.position.set(bx, y, bz);
      hSp.scale.set(0.85, 0.85, 1);
      rotatingDecorGroup.add(hSp);
      heroHalos.push({ sprite: hSp, normH: p, phase: bulbPhase[i] });
      disposables.push(hMat);
    }
  }
  bulbsMesh.instanceMatrix.needsUpdate = true;
  if (bulbsMesh.instanceColor) bulbsMesh.instanceColor.needsUpdate = true;
  bulbsMesh.computeBoundingSphere();
  rotatingDecorGroup.add(bulbsMesh);
  disposables.push(bulbGeo, bulbMat);

  // 7. Ornate Glowing Golden Star Topper (Beveled 5-Point ExtrudeGeometry)
  const starGroup = new THREE.Group();
  starGroup.name = 'tree_golden_star';
  starGroup.position.y = 10.95;

  const starShape = new THREE.Shape();
  const points = 5;
  const outerR = 0.88;
  const innerR = 0.36;
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) starShape.moveTo(px, py);
    else starShape.lineTo(px, py);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({
    color: '#ffe07d',
    emissive: '#ffb830',
    emissiveIntensity: 1.8,
    metalness: 0.88,
    roughness: 0.14,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starGroup.add(starMesh);

  // Secondary cross-star for lush 3D volume from every orbit angle
  const starMesh2 = new THREE.Mesh(starGeo, starMat);
  starMesh2.rotation.y = Math.PI / 2;
  starMesh2.scale.setScalar(0.88);
  starGroup.add(starMesh2);

  // Slender golden halo ring framing the star
  const haloRingGeo = new THREE.TorusGeometry(1.12, 0.032, 8, 40);
  const haloRingMat = new THREE.MeshStandardMaterial({
    color: '#ffdb78',
    emissive: '#ffaa22',
    emissiveIntensity: 1.1,
    metalness: 0.9,
    roughness: 0.2,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  starGroup.add(haloRing);

  // Additive starlight glow sprite
  const starGlowMat = new THREE.SpriteMaterial({
    map: textures.sparkleGlow,
    color: '#ffd26b',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const starGlow = new THREE.Sprite(starGlowMat);
  starGlow.scale.set(4.8, 4.8, 1);
  starGroup.add(starGlow);

  // Finial stem connecting star cleanly to tree apex
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.14, 0.9, 10);
  const stem = new THREE.Mesh(stemGeo, goldTrimMat);
  stem.position.y = -0.82;
  starGroup.add(stem);

  group.add(starGroup);
  disposables.push(starGeo, starMat, haloRingGeo, haloRingMat, starGlowMat, stemGeo);

  // 8. Warm Tree Point Lights (2 lights inside budget for rich golden spill)
  const corePointLight = new THREE.PointLight('#ffaa38', 36, 24, 1.45);
  corePointLight.position.set(0, 4.4, 0);
  group.add(corePointLight);

  const starPointLight = new THREE.PointLight('#ffd470', 26, 26, 1.45);
  starPointLight.position.set(0, 11.2, 0);
  group.add(starPointLight);

  // 9. Ring of 16 Colorful Wrapped Gifts Underneath the Tree
  const giftsGroup = new THREE.Group();
  giftsGroup.name = 'tree_gifts';
  const giftSpecs = [
    { b: '#b81d2c', r: '#e6c05c' },
    { b: '#1d4ea3', r: '#dce6f2' },
    { b: '#18663e', r: '#d8353d' },
    { b: '#e0b44b', r: '#9f1d28' },
    { b: '#6f2e8f', r: '#e8c468' },
    { b: '#cfd9e8', r: '#b81d2c' },
  ];
  const randGift = mulberry32(314);
  for (let i = 0; i < 16; i++) {
    const ring = i < 10 ? 0 : 1;
    const angle = (i / (ring === 0 ? 10 : 6)) * Math.PI * 2 + ring * 0.45 + (randGift() - 0.5) * 0.25;
    const dist = ring === 0 ? 2.55 + randGift() * 0.72 : 3.55 + randGift() * 0.65;
    const w = 0.68 + randGift() * 0.55;
    const h = 0.48 + randGift() * 0.55;
    const d = 0.68 + randGift() * 0.5;
    const spec = giftSpecs[i % giftSpecs.length];
    const gift = createGiftBox(w, h, d, spec.b, spec.r, disposables);
    gift.position.set(Math.sin(angle) * dist, 0.035, Math.cos(angle) * dist);
    gift.rotation.y = randGift() * Math.PI * 2;
    giftsGroup.add(gift);
  }
  group.add(giftsGroup);

  const scratchColor = new THREE.Color();

  return {
    group,
    starPointLight,
    corePointLight,
    update: (
      elapsed: number,
      _delta: number,
      lightsEnabled: boolean,
      treeLightsReveal: number,
      starReveal: number
    ) => {
      // Deterministic continuous decorative rotation driven by timeline elapsed time
      rotatingDecorGroup.rotation.y = elapsed * 0.085;
      starGroup.rotation.y = elapsed * 0.48;
      haloRing.rotation.x = Math.sin(elapsed * 0.9) * 0.25;
      haloRing.rotation.z = elapsed * 0.35;

      const lightMult = lightsEnabled ? 1 : 0;

      // Coordinated fairy light illumination: bottom-to-top spiral chase -> serene golden shimmer wave
      for (let i = 0; i < lightCount; i++) {
        const threshold = bulbHeightNorm[i];
        const reveal = clamp((treeLightsReveal * 1.18 - threshold) / 0.18, 0, 1);
        const helixWave = 0.72 + 0.28 * Math.sin(elapsed * 2.4 - threshold * 11.0 + bulbPhase[i] * 0.35);
        const microTwinkle = 0.88 + 0.12 * Math.sin(elapsed * 4.5 + bulbPhase[i] * 3.0);
        const intensity = (0.04 + reveal * 1.75 * helixWave * microTwinkle) * lightMult;
        scratchColor.copy(bulbBaseColor[i]).multiplyScalar(intensity);
        bulbsMesh.setColorAt(i, scratchColor);
      }
      if (bulbsMesh.instanceColor) bulbsMesh.instanceColor.needsUpdate = true;

      for (const hh of heroHalos) {
        const reveal = clamp((treeLightsReveal * 1.18 - hh.normH) / 0.18, 0, 1);
        const wave = 0.65 + 0.35 * Math.sin(elapsed * 2.4 - hh.normH * 11.0 + hh.phase * 0.35);
        (hh.sprite.material as THREE.SpriteMaterial).opacity = reveal * wave * lightMult * 0.68;
      }

      // Update star radiance
      const starPulse = 0.92 + 0.08 * Math.sin(elapsed * 2.2);
      const starIntensity = starReveal * lightMult * starPulse;
      starMat.emissiveIntensity = 0.18 + starIntensity * 2.1;
      haloRingMat.emissiveIntensity = 0.1 + starIntensity * 1.25;
      starGlow.material.opacity = starIntensity * 0.86;
      const glowScale = 3.6 + starIntensity * 2.9;
      starGlow.scale.set(glowScale, glowScale, 1);

      corePointLight.intensity = lightMult * treeLightsReveal * 34;
      starPointLight.intensity = lightMult * starIntensity * 24;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
