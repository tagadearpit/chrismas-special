import * as THREE from 'three';
import { createGiftBox } from './christmasTree';
import { getPathPoint, groundHeightAt, mulberry32 } from './math';
import type { ProceduralTextures } from './textures';

export interface DecorationsResult {
  group: THREE.Group;
  update: (elapsed: number, delta: number, lightsEnabled: boolean) => void;
  dispose: () => void;
}

function createStarShape(outerR: number, innerR: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createSnowman(
  textures: ProceduralTextures,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const sm = new THREE.Group();
  sm.name = 'village_snowman';

  const csGeo = new THREE.CircleGeometry(1.15, 20);
  csGeo.rotateX(-Math.PI / 2);
  const csMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const cs = new THREE.Mesh(csGeo, csMat);
  cs.position.y = 0.04;
  sm.add(cs);

  const snowMat = new THREE.MeshStandardMaterial({
    color: '#edf4fc',
    roughness: 0.86,
    metalness: 0.04,
  });
  const coalMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.7 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: '#e66c1a', roughness: 0.65 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#b91f2a', roughness: 0.82 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#1d222c', roughness: 0.58 });
  const twigMat = new THREE.MeshStandardMaterial({ color: '#4d301d', roughness: 0.92 });
  disposables.push(csGeo, csMat, snowMat, coalMat, carrotMat, scarfMat, hatMat, twigMat);

  // Three stacked snowballs
  const s1Geo = new THREE.SphereGeometry(0.68, 18, 14);
  const s1 = new THREE.Mesh(s1Geo, snowMat);
  s1.position.y = 0.6;
  s1.scale.set(1, 0.92, 1);
  s1.castShadow = true;
  sm.add(s1);

  const s2Geo = new THREE.SphereGeometry(0.5, 16, 12);
  const s2 = new THREE.Mesh(s2Geo, snowMat);
  s2.position.y = 1.48;
  s2.castShadow = true;
  sm.add(s2);

  const s3Geo = new THREE.SphereGeometry(0.36, 16, 12);
  const s3 = new THREE.Mesh(s3Geo, snowMat);
  s3.position.y = 2.18;
  s3.castShadow = true;
  sm.add(s3);

  // Scarf wrap + trailing tail
  const scarfGeo = new THREE.TorusGeometry(0.36, 0.085, 8, 20);
  scarfGeo.rotateX(Math.PI / 2);
  const scarf = new THREE.Mesh(scarfGeo, scarfMat);
  scarf.position.y = 1.88;
  sm.add(scarf);

  const tailGeo = new THREE.BoxGeometry(0.16, 0.58, 0.06);
  const tail = new THREE.Mesh(tailGeo, scarfMat);
  tail.position.set(0.24, 1.56, 0.34);
  tail.rotation.set(-0.22, 0.25, 0.18);
  sm.add(tail);

  // Carrot nose
  const noseGeo = new THREE.ConeGeometry(0.065, 0.38, 10);
  noseGeo.rotateX(Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, carrotMat);
  nose.position.set(0, 2.18, 0.48);
  sm.add(nose);

  // Eyes & buttons
  const dotGeo = new THREE.SphereGeometry(0.048, 8, 6);
  [-0.12, 0.12].forEach((ex) => {
    const eye = new THREE.Mesh(dotGeo, coalMat);
    eye.position.set(ex, 2.28, 0.31);
    sm.add(eye);
  });
  [1.66, 1.45, 1.24].forEach((by, i) => {
    const btn = new THREE.Mesh(dotGeo, coalMat);
    btn.position.set(0, by, i === 0 ? 0.47 : i === 1 ? 0.49 : 0.42);
    sm.add(btn);
  });

  // Top hat + red ribbon band
  const brimGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16);
  const brim = new THREE.Mesh(brimGeo, hatMat);
  brim.position.y = 2.48;
  brim.rotation.z = -0.06;
  sm.add(brim);

  const crownGeo = new THREE.CylinderGeometry(0.29, 0.27, 0.46, 16);
  const crown = new THREE.Mesh(crownGeo, hatMat);
  crown.position.set(0.02, 2.72, 0);
  crown.rotation.z = -0.06;
  sm.add(crown);

  const bandGeo = new THREE.CylinderGeometry(0.285, 0.28, 0.09, 16);
  const band = new THREE.Mesh(bandGeo, scarfMat);
  band.position.set(0.01, 2.55, 0);
  band.rotation.z = -0.06;
  sm.add(band);

  // Twig arms
  const armGeo = new THREE.CylinderGeometry(0.028, 0.042, 0.92, 6);
  const armL = new THREE.Mesh(armGeo, twigMat);
  armL.position.set(-0.72, 1.62, 0.04);
  armL.rotation.z = 1.15;
  sm.add(armL);

  const armR = new THREE.Mesh(armGeo, twigMat);
  armR.position.set(0.72, 1.68, 0.04);
  armR.rotation.z = -0.95;
  sm.add(armR);

  disposables.push(
    s1Geo,
    s2Geo,
    s3Geo,
    scarfGeo,
    tailGeo,
    noseGeo,
    dotGeo,
    brimGeo,
    crownGeo,
    bandGeo,
    armGeo
  );
  return sm;
}

function createHolidaySleigh(
  textures: ProceduralTextures,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const sleigh = new THREE.Group();
  sleigh.name = 'holiday_sleigh';

  const csGeo = new THREE.CircleGeometry(2.1, 24);
  csGeo.rotateX(-Math.PI / 2);
  const csMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const cs = new THREE.Mesh(csGeo, csMat);
  cs.position.y = 0.04;
  sleigh.add(cs);

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#8f1924',
    roughness: 0.44,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e0b752',
    roughness: 0.24,
    metalness: 0.9,
  });
  disposables.push(csGeo, csMat, woodMat, goldMat);

  // Curved steel/gold runners (TubeGeometry)
  const runnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.35, 0.08, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(1.15, 0.08, 0),
    new THREE.Vector3(1.62, 0.42, 0),
    new THREE.Vector3(1.48, 0.72, 0),
  ]);
  const runnerGeo = new THREE.TubeGeometry(runnerCurve, 28, 0.055, 8, false);
  [-0.62, 0.62].forEach((zOff) => {
    const runner = new THREE.Mesh(runnerGeo, goldMat);
    runner.position.z = zOff;
    runner.castShadow = true;
    sleigh.add(runner);
  });

  // Runner struts
  const strutGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.46, 6);
  [-0.82, 0.72].forEach((xOff) => {
    [-0.62, 0.62].forEach((zOff) => {
      const strut = new THREE.Mesh(strutGeo, goldMat);
      strut.position.set(xOff, 0.3, zOff);
      sleigh.add(strut);
    });
  });

  // Sleigh carriage body (ExtrudeGeometry side silhouette)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-1.15, 0.48);
  sideShape.lineTo(0.92, 0.48);
  sideShape.quadraticCurveTo(1.22, 0.56, 1.28, 1.05);
  sideShape.lineTo(0.9, 1.08);
  sideShape.quadraticCurveTo(0.4, 0.82, -0.35, 0.92);
  sideShape.quadraticCurveTo(-0.98, 1.02, -1.25, 1.48);
  sideShape.lineTo(-1.42, 1.42);
  sideShape.quadraticCurveTo(-1.3, 0.78, -1.15, 0.48);
  sideShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.62);
  const body = new THREE.Mesh(bodyGeo, woodMat);
  body.castShadow = true;
  body.receiveShadow = true;
  sleigh.add(body);

  // Gifts stacked inside the sleigh
  const g1 = createGiftBox(0.68, 0.56, 0.62, '#1f53a6', '#e6c05c', disposables);
  g1.position.set(-0.35, 0.78, -0.15);
  g1.rotation.y = 0.25;
  sleigh.add(g1);

  const g2 = createGiftBox(0.56, 0.48, 0.54, '#1b6940', '#dce6f2', disposables);
  g2.position.set(0.25, 0.78, 0.14);
  g2.rotation.y = -0.32;
  sleigh.add(g2);

  const g3 = createGiftBox(0.44, 0.4, 0.42, '#e2b54d', '#b81d2c', disposables);
  g3.position.set(-0.22, 1.32, -0.05);
  g3.rotation.y = 0.55;
  sleigh.add(g3);

  disposables.push(runnerGeo, strutGeo, bodyGeo);
  return sleigh;
}

export function createDecorations(
  textures: ProceduralTextures,
  lampPositions: THREE.Vector3[]
): DecorationsResult {
  const group = new THREE.Group();
  group.name = 'wonderland_decorations';
  const disposables: { dispose: () => void }[] = [];

  // 1. Floating Magical Golden Sparkle Particles spiraling around tree & plaza
  const sparkCount = 150;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkBaseAngles = new Float32Array(sparkCount);
  const sparkRadii = new Float32Array(sparkCount);
  const sparkHeights = new Float32Array(sparkCount);
  const sparkSpeeds = new Float32Array(sparkCount);
  const randSpark = mulberry32(777);

  for (let i = 0; i < sparkCount; i++) {
    const angle = randSpark() * Math.PI * 2;
    const radius = 2.6 + randSpark() * 14.5;
    const height = 0.6 + randSpark() * 12.2;
    sparkBaseAngles[i] = angle;
    sparkRadii[i] = radius;
    sparkHeights[i] = height;
    sparkSpeeds[i] = 0.12 + randSpark() * 0.25;
    sparkPositions[i * 3] = Math.cos(angle) * radius;
    sparkPositions[i * 3 + 1] = height;
    sparkPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: textures.sparkleGlow,
    color: '#ffd97d',
    size: 0.42,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const sparkles = new THREE.Points(sparkGeo, sparkMat);
  sparkles.frustumCulled = false;
  group.add(sparkles);
  disposables.push(sparkGeo, sparkMat);

  // 2. Overhead Catenary String Lights & Hanging Decorative Golden Stars between plaza lamps
  const hangingStars: { mesh: THREE.Object3D; phase: number }[] = [];
  const wireMat = new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.8 });
  const festoonBulbGeo = new THREE.SphereGeometry(0.068, 6, 6);
  const festoonBulbMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffd373').multiplyScalar(1.65),
    toneMapped: false,
  });
  const smallStarGeo = new THREE.ExtrudeGeometry(createStarShape(0.28, 0.12), {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  smallStarGeo.center();
  const smallStarMat = new THREE.MeshStandardMaterial({
    color: '#ffdf78',
    emissive: '#ffaa22',
    emissiveIntensity: 1.4,
    metalness: 0.88,
    roughness: 0.18,
  });
  disposables.push(wireMat, festoonBulbGeo, festoonBulbMat, smallStarGeo, smallStarMat);

  if (lampPositions.length >= 4) {
    // Pairs: (0 -> 2) left-right arcs behind/beside plaza without blocking central front view
    const pairs: [number, number][] = [
      [0, 2],
      [1, 3],
      [2, 3],
    ];
    for (const [aIdx, bIdx] of pairs) {
      const a = lampPositions[aIdx];
      const b = lampPositions[bIdx];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= 1.05; // graceful catenary sag
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const cableGeo = new THREE.TubeGeometry(curve, 24, 0.022, 5, false);
      const cable = new THREE.Mesh(cableGeo, wireMat);
      group.add(cable);
      disposables.push(cableGeo);

      const bulbsOnArc = 12;
      for (let i = 1; i < bulbsOnArc; i++) {
        const t = i / bulbsOnArc;
        const pt = curve.getPoint(t);
        const bulb = new THREE.Mesh(festoonBulbGeo, festoonBulbMat);
        bulb.position.copy(pt).y -= 0.08;
        group.add(bulb);

        // Hang delicate beveled golden stars at intervals
        if (i === 4 || i === 8) {
          const st = new THREE.Mesh(smallStarGeo, smallStarMat);
          st.position.copy(pt).y -= 0.42;
          group.add(st);
          hangingStars.push({ mesh: st, phase: aIdx * 2 + i });
        }
      }
    }
  }

  // 3. Charming Snowman near the right entrance to the plaza
  const pathMid = getPathPoint(0.76);
  const snowmanX = pathMid.x + 3.2;
  const snowmanZ = pathMid.z + 1.0;
  const snowman = createSnowman(textures, disposables);
  snowman.position.set(snowmanX, groundHeightAt(snowmanX, snowmanZ), snowmanZ);
  snowman.rotation.y = -0.58;
  group.add(snowman);

  // 4. Holiday Wooden Sleigh loaded with presents on the left side of the plaza
  const sleighX = -4.6;
  const sleighZ = 4.6;
  const sleigh = createHolidaySleigh(textures, disposables);
  sleigh.position.set(sleighX, groundHeightAt(sleighX, sleighZ), sleighZ);
  sleigh.rotation.y = 0.72;
  group.add(sleigh);

  // 5. Additional Scattered Gift Clusters near pathway entrance
  const extraGifts: { x: number; z: number; b: string; r: string; s: number; ry: number }[] = [
    { x: -3.4, z: 6.2, b: '#b81d2c', r: '#e8c468', s: 0.9, ry: 0.4 },
    { x: -2.85, z: 6.65, b: '#1c52a3', r: '#dce6f2', s: 0.7, ry: 1.1 },
    { x: 3.1, z: 6.4, b: '#1a6840', r: '#e6be58', s: 0.85, ry: -0.5 },
    { x: 3.6, z: 6.05, b: '#d8ab43', r: '#a31c28', s: 0.65, ry: 0.8 },
  ];
  for (const eg of extraGifts) {
    const g = createGiftBox(0.72 * eg.s, 0.56 * eg.s, 0.68 * eg.s, eg.b, eg.r, disposables);
    g.position.set(eg.x, groundHeightAt(eg.x, eg.z) + 0.02, eg.z);
    g.rotation.y = eg.ry;
    group.add(g);
  }

  // 6. Foreground Entrance Gate Pillars with Pine Wreaths & Red Velvet Bows for opening cinematic depth
  const gatePillarMat = new THREE.MeshStandardMaterial({ color: '#4d3320', roughness: 0.88 });
  const gateSnowMat = new THREE.MeshStandardMaterial({ color: '#dde9f8', roughness: 0.88 });
  const gateWreathMat = new THREE.MeshStandardMaterial({ color: '#144d2f', roughness: 0.8 });
  const gateBowMat = new THREE.MeshStandardMaterial({ color: '#c41e2a', roughness: 0.38, metalness: 0.3 });
  const gatePostGeo = new THREE.BoxGeometry(0.46, 2.25, 0.46);
  const gateCapGeo = new THREE.BoxGeometry(0.58, 0.16, 0.58);
  const gateSnowGeo = new THREE.SphereGeometry(0.32, 10, 8);
  gateSnowGeo.scale(1.15, 0.42, 1.15);
  const gateWreathGeo = new THREE.TorusGeometry(0.3, 0.085, 8, 18);
  const gateBowGeo = new THREE.BoxGeometry(0.22, 0.14, 0.08);
  disposables.push(
    gatePillarMat,
    gateSnowMat,
    gateWreathMat,
    gateBowMat,
    gatePostGeo,
    gateCapGeo,
    gateSnowGeo,
    gateWreathGeo,
    gateBowGeo
  );

  const gatePt = getPathPoint(0.05);
  ([-1, 1] as const).forEach((side) => {
    const gx = gatePt.x + side * 2.95;
    const gz = gatePt.z;
    const gy = groundHeightAt(gx, gz);
    const pillar = new THREE.Group();
    pillar.position.set(gx, gy, gz);

    const post = new THREE.Mesh(gatePostGeo, gatePillarMat);
    post.position.y = 1.12;
    post.castShadow = true;
    pillar.add(post);

    const cap = new THREE.Mesh(gateCapGeo, gatePillarMat);
    cap.position.y = 2.28;
    pillar.add(cap);

    const snowTop = new THREE.Mesh(gateSnowGeo, gateSnowMat);
    snowTop.position.y = 2.42;
    pillar.add(snowTop);

    const wr = new THREE.Mesh(gateWreathGeo, gateWreathMat);
    wr.position.set(0, 1.48, 0.28);
    pillar.add(wr);

    const bw = new THREE.Mesh(gateBowGeo, gateBowMat);
    bw.position.set(0, 1.18, 0.34);
    pillar.add(bw);

    group.add(pillar);
  });

  return {
    group,
    update: (elapsed: number, _delta: number, lightsEnabled: boolean) => {
      // Gently orbit & bob magical golden sparkles
      const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < sparkCount; i++) {
        const a = sparkBaseAngles[i] + elapsed * sparkSpeeds[i];
        const r = sparkRadii[i] + Math.sin(elapsed * 0.5 + sparkBaseAngles[i]) * 0.45;
        const y = sparkHeights[i] + Math.sin(elapsed * 1.1 + i * 0.7) * 0.55;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
      posAttr.needsUpdate = true;

      sparkMat.opacity = lightsEnabled ? 0.68 + 0.18 * Math.sin(elapsed * 1.8) : 0.18;
      festoonBulbMat.color.set('#ffd373').multiplyScalar(lightsEnabled ? 1.65 : 0.15);
      smallStarMat.emissiveIntensity = lightsEnabled ? 1.35 + 0.3 * Math.sin(elapsed * 2.2) : 0.12;

      for (const hs of hangingStars) {
        hs.mesh.rotation.y = elapsed * 0.65 + hs.phase;
        hs.mesh.rotation.z = Math.sin(elapsed * 1.4 + hs.phase) * 0.12;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
