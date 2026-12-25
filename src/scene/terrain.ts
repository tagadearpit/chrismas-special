import * as THREE from 'three';
import { getPathPoint, groundHeightAt, mulberry32 } from './math';
import type { ProceduralTextures } from './textures';

export interface TerrainResult {
  group: THREE.Group;
  starMaterial: THREE.ShaderMaterial;
  skyMaterial: THREE.ShaderMaterial;
  update: (elapsed: number, ambience: number) => void;
  dispose: () => void;
}

export function createTerrainAndSky(textures: ProceduralTextures): TerrainResult {
  const group = new THREE.Group();
  group.name = 'terrain_and_sky';
  const disposables: { dispose: () => void }[] = [];

  // 1. Night sky dome with deep midnight blue gradient & subtle northern aurora whisper
  const skyGeo = new THREE.SphereGeometry(130, 32, 24);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uAmbience: { value: 1 },
      uZenithColor: { value: new THREE.Color('#030714') },
      uMidColor: { value: new THREE.Color('#08142e') },
      uHorizonColor: { value: new THREE.Color('#13254b') },
      uAuroraA: { value: new THREE.Color('#1d7874') },
      uAuroraB: { value: new THREE.Color('#274f8e') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uAmbience;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uAuroraA;
      uniform vec3 uAuroraB;

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenithColor, smoothstep(0.24, 0.85, h));

        // Soft ambient northern sky glow harmonizing with the foreground aurora curtains
        float wave1 = sin(dir.x * 4.5 + uTime * 0.14 + dir.z * 2.0) * 0.06;
        float wave2 = cos(dir.x * 7.2 - uTime * 0.09) * 0.03;
        float band = exp(-pow((h - 0.38 - wave1 - wave2) * 5.2, 2.0));
        float auroraFade = smoothstep(-0.05, -0.75, dir.z) * (0.55 + 0.45 * sin(dir.x * 2.8 + uTime * 0.18));
        vec3 auroraCol = mix(uAuroraB, uAuroraA, 0.5 + 0.5 * sin(dir.x * 5.5 - uTime * 0.16));
        col += auroraCol * band * auroraFade * 0.32 * (0.55 + 0.45 * uAmbience);

        // Soft ambient glow near horizon matching winter haze
        float glow = pow(1.0 - h, 6.0) * 0.14;
        col += vec3(0.22, 0.32, 0.52) * glow;

        gl_FragColor = vec4(col * (0.52 + 0.48 * uAmbience), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMaterial);
  skyDome.name = 'sky_dome';
  group.add(skyDome);
  disposables.push(skyGeo, skyMaterial);

  // 2. Twinkling night starfield
  const starCount = 900;
  const starPositions = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const randStars = mulberry32(77);

  for (let i = 0; i < starCount; i++) {
    const theta = randStars() * Math.PI * 2;
    const phi = Math.acos(0.12 + randStars() * 0.88); // keep above horizon
    const r = 108 + randStars() * 14;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    starSizes[i] = 1.2 + Math.pow(randStars(), 2.2) * 3.8;
    starPhases[i] = randStars() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + mod(aPhase, 1.5)) + aPhase * 3.0);
        gl_PointSize = aSize * uPixelRatio * (1.0 + 0.25 * vTwinkle);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float alpha = pow(1.0 - d * 2.0, 2.0) * vTwinkle;
        vec3 col = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.96, 0.84), vTwinkle);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMaterial);
  stars.name = 'starfield';
  group.add(stars);
  disposables.push(starGeo, starMaterial);

  // 3. Glowing Winter Moon placed cleanly in upper-right sky away from top-left title
  const moonGroup = new THREE.Group();
  moonGroup.position.set(22, 34, -76);
  const moonGeo = new THREE.SphereGeometry(3.4, 24, 24);
  const moonMat = new THREE.MeshBasicMaterial({
    color: '#fff5dc',
    fog: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonGroup.add(moonMesh);

  const moonHaloMat = new THREE.SpriteMaterial({
    map: textures.sparkleGlow,
    color: '#9ec0ff',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(26, 26, 1);
  moonGroup.add(moonHalo);
  group.add(moonGroup);
  disposables.push(moonGeo, moonMat, moonHaloMat);

  // 3b. Majestic Shimmering Aurora Borealis (3 layered custom GLSL ribbon curtains)
  const auroraGroup = new THREE.Group();
  auroraGroup.name = 'aurora_borealis';
  const auroraMaterials: THREE.ShaderMaterial[] = [];

  const createAuroraCurtain = (opts: {
    radius: number;
    baseY: number;
    height: number;
    arcSpan: number;
    angleOffset: number;
    waveFreq: number;
    waveAmp: number;
    speed: number;
    intensity: number;
    seed: number;
    bottomColor: string;
    midColor: string;
    topColor: string;
  }) => {
    const segU = 96;
    const segV = 10;
    const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5; // 0..1 across sky
      const v = pos.getY(i) + 0.5; // 0..1 bottom..top
      const angle = Math.PI + opts.angleOffset + (u - 0.5) * opts.arcSpan;
      const sCurve =
        Math.sin(u * Math.PI * opts.waveFreq + opts.seed) * opts.waveAmp +
        Math.cos(u * Math.PI * (opts.waveFreq * 1.9) - opts.seed * 0.7) * (opts.waveAmp * 0.42);
      const r = opts.radius + sCurve;
      // Gently arc lower edges slightly higher toward outer ends so curtains drape gracefully
      const archLift = Math.sin(u * Math.PI) * 3.5;
      const leanOut = v * 9.5; // slight natural magnetic tilt outward with altitude
      const px = Math.sin(angle) * (r + leanOut);
      const pz = Math.cos(angle) * (r + leanOut);
      const py = opts.baseY + archLift + v * opts.height;
      pos.setXYZ(i, px, py, pz);
    }
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uAmbience: { value: 1 },
        uSpeed: { value: opts.speed },
        uSeed: { value: opts.seed },
        uIntensity: { value: opts.intensity },
        uColorBottom: { value: new THREE.Color(opts.bottomColor) },
        uColorMid: { value: new THREE.Color(opts.midColor) },
        uColorTop: { value: new THREE.Color(opts.topColor) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vWave;
        uniform float uTime;
        uniform float uSpeed;
        uniform float uSeed;

        void main() {
          vUv = uv;
          vec3 p = position;
          // Organic slow billowing ripple moving across the curtain
          float t = uTime * uSpeed;
          float ripple = sin(uv.x * 16.0 + t * 1.2 + uSeed) * 1.65
                       + cos(uv.x * 27.0 - t * 0.85 + uSeed * 1.7) * 0.85;
          float sway = (0.3 + uv.y * 0.7);
          p.z += ripple * sway;
          p.x += sin(uv.x * 9.0 - t * 0.65 + uSeed) * 1.2 * sway;
          p.y += sin(uv.x * 12.0 + t * 0.55 + uSeed) * 0.8 * uv.y;
          vWave = 0.5 + 0.5 * sin(uv.x * 14.0 + t * 0.9 + uSeed);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vWave;
        uniform float uTime;
        uniform float uAmbience;
        uniform float uSpeed;
        uniform float uSeed;
        uniform float uIntensity;
        uniform vec3 uColorBottom;
        uniform vec3 uColorMid;
        uniform vec3 uColorTop;

        float hash11(float p) {
          p = fract(p * 0.1031);
          p *= p + 33.33;
          p *= p + p;
          return fract(p);
        }

        float noise1D(float x) {
          float i = floor(x);
          float f = fract(x);
          float u = f * f * (3.0 - 2.0 * f);
          return mix(hash11(i), hash11(i + 1.0), u);
        }

        void main() {
          float t = uTime * uSpeed;
          // Fine vertical magnetic ray striations drifting along the curtain
          float n1 = noise1D(vUv.x * 46.0 + t * 0.55 + uSeed * 3.1);
          float n2 = noise1D(vUv.x * 112.0 - t * 0.82 + uSeed * 5.7);
          float n3 = noise1D(vUv.x * 22.0 + t * 0.25 + uSeed * 1.3);
          float rays = pow(mix(n1, n2, 0.42), 1.35) * (0.45 + 0.55 * n3);

          // Shimmering vertical curtain fold brightness
          float foldBright = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(vUv.x * 21.0 - t * 0.72 + uSeed), 1.6);

          // Crisp glowing lower skirt fading softly upward into wispy high-altitude rays
          float bottomEdge = smoothstep(0.0, 0.16 + n3 * 0.08, vUv.y);
          float topFade = pow(1.0 - vUv.y, 1.45);
          float verticalProfile = bottomEdge * topFade;

          // Brighter concentrated edge along the bottom curtain lip
          float lowerGlow = exp(-pow((vUv.y - 0.19) * 8.5, 2.0)) * 0.9;

          // Soft fade on both left/right ends so ribbons melt seamlessly into midnight sky
          float horizFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);

          // Altitude color gradient: luminous emerald -> arctic cyan -> soft violet crown
          vec3 col = mix(uColorBottom, uColorMid, smoothstep(0.08, 0.46, vUv.y));
          col = mix(col, uColorTop, smoothstep(0.45, 0.92, vUv.y));
          // Slight subtle pulse toward cyan-mint in bright folds
          col += uColorMid * vWave * 0.14;

          float alpha = (verticalProfile * (0.35 + rays * 1.15) + lowerGlow * (0.28 + rays * 0.45))
                      * foldBright
                      * horizFade
                      * uIntensity
                      * (0.58 + 0.42 * uAmbience);

          gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    auroraGroup.add(mesh);
    auroraMaterials.push(mat);
    disposables.push(geo, mat);
  };

  // Primary sweeping emerald-cyan curtain arching behind the Christmas star
  createAuroraCurtain({
    radius: 86,
    baseY: 16.5,
    height: 36,
    arcSpan: 2.35,
    angleOffset: -0.08,
    waveFreq: 2.2,
    waveAmp: 8.5,
    speed: 0.42,
    intensity: 0.72,
    seed: 1.2,
    bottomColor: '#3ef2a8',
    midColor: '#1dc9d4',
    topColor: '#6f42d6',
  });

  // Secondary high shimmering teal-violet drape slightly offset & deeper
  createAuroraCurtain({
    radius: 98,
    baseY: 22.0,
    height: 38,
    arcSpan: 2.75,
    angleOffset: 0.28,
    waveFreq: 2.8,
    waveAmp: 10.5,
    speed: 0.34,
    intensity: 0.56,
    seed: 4.7,
    bottomColor: '#2de6c5',
    midColor: '#4895ef',
    topColor: '#9b4de0',
  });

  // Third delicate side ribbon wrapping softly for orbit shots
  createAuroraCurtain({
    radius: 92,
    baseY: 19.0,
    height: 30,
    arcSpan: 2.05,
    angleOffset: -1.15,
    waveFreq: 2.0,
    waveAmp: 6.5,
    speed: 0.38,
    intensity: 0.48,
    seed: 8.4,
    bottomColor: '#4cf59b',
    midColor: '#22c1b8',
    topColor: '#7b48cf',
  });

  group.add(auroraGroup);

  // 4. Undulating Snow Ground Terrain (cool velvety moonlit blue-white snow)
  const terrainGeo = new THREE.PlaneGeometry(180, 180, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: '#9ab6da',
    map: textures.snowMap,
    bumpMap: textures.snowBump,
    bumpScale: 0.08,
    roughnessMap: textures.snowRoughness,
    roughness: 0.9,
    metalness: 0.03,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.name = 'snow_terrain';
  terrain.receiveShadow = true;
  group.add(terrain);
  disposables.push(terrainGeo, terrainMat);

  // 5. Central Cobblestone Circular Plaza + low snow-dusted stone curb
  const plazaRadius = 6.2;
  const plazaGeo = new THREE.CircleGeometry(plazaRadius, 48);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.06,
    roughness: 0.82,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plazaTexRepeat = textures.cobbleMap.clone();
  plazaTexRepeat.needsUpdate = true;
  plazaTexRepeat.repeat.set(4, 4);
  plazaMat.map = plazaTexRepeat;
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = 0.035;
  plaza.receiveShadow = true;
  group.add(plaza);
  disposables.push(plazaGeo, plazaMat, plazaTexRepeat);

  // Curb ring stones around plaza (leaving opening for front entrance path)
  const stoneGeo = new THREE.BoxGeometry(0.68, 0.24, 0.36);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#737f92',
    roughness: 0.9,
    metalness: 0.05,
  });
  const curbCount = 36;
  const curbPositions: { x: number; z: number; angle: number }[] = [];
  for (let i = 0; i < curbCount; i++) {
    const angle = (i / curbCount) * Math.PI * 2;
    // Leave clean opening around +Z path entrance
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    if (cosA > 0.89 && Math.abs(sinA) < 0.34) continue;
    curbPositions.push({
      x: sinA * (plazaRadius + 0.08),
      z: cosA * (plazaRadius + 0.08),
      angle,
    });
  }
  const curbMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, curbPositions.length);
  const dummy = new THREE.Object3D();
  curbPositions.forEach((p, idx) => {
    dummy.position.set(p.x, groundHeightAt(p.x, p.z) + 0.08, p.z);
    dummy.rotation.set(0, p.angle, 0);
    dummy.scale.set(1, 0.9 + (idx % 3) * 0.12, 1);
    dummy.updateMatrix();
    curbMesh.setMatrixAt(idx, dummy.matrix);
  });
  curbMesh.instanceMatrix.needsUpdate = true;
  curbMesh.receiveShadow = true;
  curbMesh.computeBoundingSphere();
  group.add(curbMesh);
  disposables.push(stoneGeo, stoneMat);

  // 6. Curved Flagstone Entrance Pathway leading to the central Christmas tree
  const pathStoneGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.11, 7);
  const pathStoneMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const pathItems: { x: number; y: number; z: number; sx: number; sz: number; ry: number }[] = [];
  const randPath = mulberry32(55);
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const p = getPathPoint(t);
    // Double staggered flagstones for charming village walkway width
    const sideOffset = (i % 2 === 0 ? -0.42 : 0.42) + (randPath() - 0.5) * 0.22;
    const x1 = p.x + sideOffset;
    const z1 = p.z + (randPath() - 0.5) * 0.18;
    pathItems.push({
      x: x1,
      y: groundHeightAt(x1, z1) + 0.03,
      z: z1,
      sx: 1.05 + randPath() * 0.42,
      sz: 0.85 + randPath() * 0.35,
      ry: randPath() * Math.PI,
    });
    const x2 = p.x - sideOffset * 0.95;
    const z2 = p.z + (randPath() - 0.5) * 0.22;
    pathItems.push({
      x: x2,
      y: groundHeightAt(x2, z2) + 0.03,
      z: z2,
      sx: 0.95 + randPath() * 0.38,
      sz: 0.8 + randPath() * 0.32,
      ry: randPath() * Math.PI,
    });
  }

  const pathMesh = new THREE.InstancedMesh(pathStoneGeo, pathStoneMat, pathItems.length);
  pathItems.forEach((item, idx) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.ry, 0);
    dummy.scale.set(item.sx, 1, item.sz);
    dummy.updateMatrix();
    pathMesh.setMatrixAt(idx, dummy.matrix);
  });
  pathMesh.instanceMatrix.needsUpdate = true;
  pathMesh.receiveShadow = true;
  pathMesh.computeBoundingSphere();
  group.add(pathMesh);
  disposables.push(pathStoneGeo, pathStoneMat);

  // 7. Continuous Sculpted Alpine Mountain Ridge Ring (natural valley opening behind the tree star)
  const ridgeSegs = 128;
  const ridgeRings = 6;
  const ridgePositions = new Float32Array((ridgeSegs + 1) * (ridgeRings + 1) * 3);
  const ridgeColors = new Float32Array((ridgeSegs + 1) * (ridgeRings + 1) * 3);
  const ridgeIndices: number[] = [];

  const rockColor = new THREE.Color('#13213d');
  const snowRidgeColor = new THREE.Color('#839ec4');
  const tmpColor = new THREE.Color();

  for (let r = 0; r <= ridgeRings; r++) {
    const v = r / ridgeRings; // 0 = base foot, 1 = crest line
    for (let s = 0; s <= ridgeSegs; s++) {
      const u = s / ridgeSegs;
      const angle = u * Math.PI * 2;

      // Multi-octave organic alpine silhouette with a serene saddle right behind the hero star (-Z)
      const backSaddle = Math.exp(-Math.pow(Math.sin((angle - Math.PI) * 0.5) * 4.5, 2));
      const crestH =
        (9.5 +
          Math.sin(angle * 3.0 + 0.5) * 4.5 +
          Math.cos(angle * 5.0 - 1.2) * 3.6 +
          Math.sin(angle * 9.0 + 2.1) * 2.1 +
          Math.cos(angle * 15.0 + 0.7) * 1.1) *
        (1.0 - backSaddle * 0.52);

      // Push crest slightly outward so slopes lean gracefully
      const radius = 56 + v * 12 + Math.sin(angle * 6.0) * 3.5;
      const px = Math.sin(angle) * radius;
      const pz = Math.cos(angle) * radius;
      const py = -1.5 + Math.pow(v, 1.15) * Math.max(4, crestH);

      const idx = (r * (ridgeSegs + 1) + s) * 3;
      ridgePositions[idx] = px;
      ridgePositions[idx + 1] = py;
      ridgePositions[idx + 2] = pz;

      // Blend deep indigo rock on lower slopes into cool moonlit snow near peaks
      const snowBlend = Math.min(1, Math.max(0, (v - 0.42) / 0.5 + Math.sin(angle * 11.0) * 0.14));
      tmpColor.copy(rockColor).lerp(snowRidgeColor, snowBlend * snowBlend);
      ridgeColors[idx] = tmpColor.r;
      ridgeColors[idx + 1] = tmpColor.g;
      ridgeColors[idx + 2] = tmpColor.b;
    }
  }

  for (let r = 0; r < ridgeRings; r++) {
    for (let s = 0; s < ridgeSegs; s++) {
      const a = r * (ridgeSegs + 1) + s;
      const b = a + 1;
      const c = (r + 1) * (ridgeSegs + 1) + s;
      const d = c + 1;
      ridgeIndices.push(a, c, b, b, c, d);
    }
  }

  const ridgeGeo = new THREE.BufferGeometry();
  ridgeGeo.setAttribute('position', new THREE.BufferAttribute(ridgePositions, 3));
  ridgeGeo.setAttribute('color', new THREE.BufferAttribute(ridgeColors, 3));
  ridgeGeo.setIndex(ridgeIndices);
  ridgeGeo.computeVertexNormals();

  const ridgeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });
  const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridgeMesh.name = 'alpine_mountain_ridge';
  group.add(ridgeMesh);
  disposables.push(ridgeGeo, ridgeMat);

  return {
    group,
    starMaterial,
    skyMaterial,
    update: (elapsed: number, ambience: number) => {
      skyMaterial.uniforms.uTime.value = elapsed;
      skyMaterial.uniforms.uAmbience.value = ambience;
      starMaterial.uniforms.uTime.value = elapsed;
      for (const mat of auroraMaterials) {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uAmbience.value = ambience;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
