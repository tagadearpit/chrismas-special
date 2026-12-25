import * as THREE from 'three';
import { mulberry32 } from './math';

export interface ProceduralTextures {
  snowMap: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  sparkleGlow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  {
    isColor = false,
    repeat = 1,
    anisotropy = 4,
    clamp = false,
  }: { isColor?: boolean; repeat?: number; anisotropy?: number; clamp?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp && repeat !== 1) {
    tex.repeat.set(repeat, repeat);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  const created: THREE.Texture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Snow albedo, bump & sparkle roughness
  const [snowC, snowCtx] = makeCanvas(512);
  const [snowBC, snowBCtx] = makeCanvas(512);
  const [snowRC, snowRCtx] = makeCanvas(512);
  const randSnow = mulberry32(101);

  snowCtx.fillStyle = '#dfe8f5';
  snowCtx.fillRect(0, 0, 512, 512);
  snowBCtx.fillStyle = '#808080';
  snowBCtx.fillRect(0, 0, 512, 512);
  snowRCtx.fillStyle = '#d4d4d4';
  snowRCtx.fillRect(0, 0, 512, 512);

  // Soft snow drifts
  for (let i = 0; i < 160; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    const r = 18 + randSnow() * 55;
    const bright = randSnow() > 0.45;
    const g = snowCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, bright ? 'rgba(248, 252, 255, 0.22)' : 'rgba(182, 200, 226, 0.18)');
    g.addColorStop(1, 'rgba(220, 232, 246, 0)');
    snowCtx.fillStyle = g;
    snowCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const gb = snowBCtx.createRadialGradient(x, y, 0, x, y, r);
    gb.addColorStop(0, bright ? 'rgba(210, 210, 210, 0.28)' : 'rgba(70, 70, 70, 0.25)');
    gb.addColorStop(1, 'rgba(128, 128, 128, 0)');
    snowBCtx.fillStyle = gb;
    snowBCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine ice crystal sparkles (low roughness specks)
  for (let i = 0; i < 1400; i++) {
    const x = randSnow() * 512;
    const y = randSnow() * 512;
    const s = 1 + randSnow() * 1.8;
    snowRCtx.fillStyle = `rgba(35, 35, 35, ${0.4 + randSnow() * 0.55})`;
    snowRCtx.fillRect(x, y, s, s);
    snowCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    snowCtx.fillRect(x, y, s, s);
  }

  const snowMap = track(configureTexture(snowC, { isColor: true, repeat: 10, anisotropy }));
  const snowBump = track(configureTexture(snowBC, { repeat: 10, anisotropy }));
  const snowRoughness = track(configureTexture(snowRC, { repeat: 10, anisotropy }));

  // 2. Cobblestone pathway with frosted snow joints
  const [cobC, cobCtx] = makeCanvas(512);
  const [cobBC, cobBCtx] = makeCanvas(512);
  const randCob = mulberry32(202);

  // Snowy mortar base
  cobCtx.fillStyle = '#b9c7da';
  cobCtx.fillRect(0, 0, 512, 512);
  cobBCtx.fillStyle = '#383838';
  cobBCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const colW = 512 / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 5 + randCob() * 4;
      const y = r * rowH + 5 + randCob() * 4;
      const w = colW - 10 - randCob() * 6;
      const h = rowH - 10 - randCob() * 5;
      const shade = 92 + Math.floor(randCob() * 38);
      const blueTint = 12 + Math.floor(randCob() * 14);

      cobCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + blueTint})`;
      cobCtx.beginPath();
      cobCtx.roundRect(x, y, w, h, 8);
      cobCtx.fill();

      // Subtle frost dusting on top edge
      cobCtx.fillStyle = 'rgba(225, 236, 250, 0.25)';
      cobCtx.beginPath();
      cobCtx.roundRect(x + 2, y + 2, w - 4, h * 0.36, 5);
      cobCtx.fill();

      cobBCtx.fillStyle = `rgb(${155 + Math.floor(randCob() * 55)},${155 + Math.floor(randCob() * 55)},${155 + Math.floor(randCob() * 55)})`;
      cobBCtx.beginPath();
      cobBCtx.roundRect(x, y, w, h, 8);
      cobBCtx.fill();
    }
  }
  const cobbleMap = track(configureTexture(cobC, { isColor: true, repeat: 1, anisotropy }));
  const cobbleBump = track(configureTexture(cobBC, { repeat: 1, anisotropy }));

  // 3. Timber siding bump map
  const [woodC, woodCtx] = makeCanvas(256);
  const randWood = mulberry32(303);
  woodCtx.fillStyle = '#808080';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const shade = 110 + Math.floor(randWood() * 45);
    woodCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    woodCtx.fillRect(0, y + 2, 256, 28);
    woodCtx.fillStyle = '#303030';
    woodCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 12; g++) {
      const gy = y + 4 + randWood() * 24;
      woodCtx.fillStyle = `rgba(90,90,90,${0.12 + randWood() * 0.16})`;
      woodCtx.fillRect(0, gy, 256, 1.5);
    }
  }
  const woodBump = track(configureTexture(woodC, { repeat: 2, anisotropy }));

  // 4. Bark bump map
  const [barkC, barkCtx] = makeCanvas(256);
  const randBark = mulberry32(404);
  barkCtx.fillStyle = '#585858';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = randBark() * 256;
    const w = 2 + randBark() * 6;
    const v = 40 + Math.floor(randBark() * 140);
    barkCtx.fillStyle = `rgb(${v},${v},${v})`;
    barkCtx.fillRect(x, 0, w, 256);
  }
  const barkBump = track(configureTexture(barkC, { repeat: 2, anisotropy }));

  // 5. Warm glowing cottage window map (multi-pane frosted timber window)
  const [winC, winCtx] = makeCanvas(256);
  const winGrad = winCtx.createLinearGradient(0, 0, 0, 256);
  winGrad.addColorStop(0, '#ffe6a3');
  winGrad.addColorStop(0.55, '#ffb94d');
  winGrad.addColorStop(1, '#d97a22');
  winCtx.fillStyle = winGrad;
  winCtx.fillRect(0, 0, 256, 256);

  // Soft warm glow core in middle
  const glowR = winCtx.createRadialGradient(128, 128, 10, 128, 128, 130);
  glowR.addColorStop(0, 'rgba(255, 250, 224, 0.72)');
  glowR.addColorStop(1, 'rgba(255, 160, 40, 0)');
  winCtx.fillStyle = glowR;
  winCtx.fillRect(0, 0, 256, 256);

  // Subtle frost corners
  const frostCorners: [number, number][] = [
    [0, 0],
    [256, 0],
    [0, 256],
    [256, 256],
  ];
  for (const [cx, cy] of frostCorners) {
    const fg = winCtx.createRadialGradient(cx, cy, 4, cx, cy, 68);
    fg.addColorStop(0, 'rgba(235, 244, 255, 0.5)');
    fg.addColorStop(1, 'rgba(235, 244, 255, 0)');
    winCtx.fillStyle = fg;
    winCtx.fillRect(0, 0, 256, 256);
  }

  // Timber mullions (cross frame)
  winCtx.fillStyle = '#3b2416';
  winCtx.fillRect(0, 0, 256, 16);
  winCtx.fillRect(0, 240, 256, 16);
  winCtx.fillRect(0, 0, 16, 256);
  winCtx.fillRect(240, 0, 16, 256);
  winCtx.fillRect(120, 0, 16, 256);
  winCtx.fillRect(0, 120, 256, 16);

  const windowMap = track(configureTexture(winC, { isColor: true, clamp: true, anisotropy }));

  // 6. Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(128);
  const csG = csCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  csG.addColorStop(0, 'rgba(6, 12, 28, 0.62)');
  csG.addColorStop(0.55, 'rgba(8, 16, 36, 0.28)');
  csG.addColorStop(1, 'rgba(8, 16, 36, 0)');
  csCtx.fillStyle = csG;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTexture(csC, { clamp: true }));

  // 7. Soft snowflake particle sprite
  const [sfC, sfCtx] = makeCanvas(64);
  const sfG = sfCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  sfG.addColorStop(0, 'rgba(255, 255, 255, 1)');
  sfG.addColorStop(0.32, 'rgba(235, 246, 255, 0.85)');
  sfG.addColorStop(0.7, 'rgba(200, 224, 255, 0.22)');
  sfG.addColorStop(1, 'rgba(200, 224, 255, 0)');
  sfCtx.fillStyle = sfG;
  sfCtx.fillRect(0, 0, 64, 64);
  const snowflake = track(configureTexture(sfC, { isColor: true, clamp: true }));

  // 8. Golden sparkle / star halo glow
  const [spC, spCtx] = makeCanvas(128);
  const spG = spCtx.createRadialGradient(64, 64, 0, 64, 64, 62);
  spG.addColorStop(0, 'rgba(255, 252, 232, 1)');
  spG.addColorStop(0.18, 'rgba(255, 218, 118, 0.9)');
  spG.addColorStop(0.5, 'rgba(255, 168, 48, 0.3)');
  spG.addColorStop(1, 'rgba(255, 150, 24, 0)');
  spCtx.fillStyle = spG;
  spCtx.fillRect(0, 0, 128, 128);
  const sparkleGlow = track(configureTexture(spC, { isColor: true, clamp: true }));

  // 9. Chimney smoke puff
  const [smC, smCtx] = makeCanvas(64);
  const smG = smCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  smG.addColorStop(0, 'rgba(218, 228, 242, 0.55)');
  smG.addColorStop(0.55, 'rgba(182, 200, 224, 0.2)');
  smG.addColorStop(1, 'rgba(160, 180, 210, 0)');
  smCtx.fillStyle = smG;
  smCtx.fillRect(0, 0, 64, 64);
  const smokePuff = track(configureTexture(smC, { isColor: true, clamp: true }));

  return {
    snowMap,
    snowBump,
    snowRoughness,
    cobbleMap,
    cobbleBump,
    woodBump,
    barkBump,
    windowMap,
    contactShadow,
    snowflake,
    sparkleGlow,
    smokePuff,
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
    },
  };
}
