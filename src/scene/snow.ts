import * as THREE from 'three';
import { mulberry32 } from './math';
import type { ProceduralTextures } from './textures';

export interface SnowSystemResult {
  group: THREE.Group;
  update: (elapsed: number, delta: number, enabled: boolean) => void;
  dispose: () => void;
}

interface SnowLayer {
  points: THREE.Points;
  basePositions: Float32Array;
  speeds: Float32Array;
  drifts: Float32Array;
  windBias: number;
  phases: Float32Array;
  spreadX: number;
  spreadZ: number;
  height: number;
  material: THREE.PointsMaterial;
}

/**
 * Deterministic 3-layer falling snow system.
 * Positions are evaluated directly as a pure function of `elapsed` time so
 * every replay and Instagram Reel recording renders identically.
 */
export function createSnowSystem(textures: ProceduralTextures): SnowSystemResult {
  const group = new THREE.Group();
  group.name = 'falling_snow_system';
  const disposables: { dispose: () => void }[] = [];
  const layers: SnowLayer[] = [];

  const configs = [
    // Layer 1: Distant fine misty snowfall
    {
      count: 1500,
      size: 0.2,
      speedMin: 0.85,
      speedMax: 1.4,
      opacity: 0.56,
      spread: 62,
      height: 32,
      windBias: 0.35,
      seed: 11,
    },
    // Layer 2: Midground classic tumbling snowflakes
    {
      count: 1050,
      size: 0.34,
      speedMin: 1.45,
      speedMax: 2.25,
      opacity: 0.8,
      spread: 46,
      height: 28,
      windBias: 0.65,
      seed: 22,
    },
    // Layer 3: Foreground larger soft bokeh flakes
    {
      count: 420,
      size: 0.54,
      speedMin: 1.95,
      speedMax: 3.05,
      opacity: 0.72,
      spread: 34,
      height: 24,
      windBias: 0.95,
      seed: 33,
    },
  ];

  for (const cfg of configs) {
    const rand = mulberry32(cfg.seed);
    const basePositions = new Float32Array(cfg.count * 3);
    const positions = new Float32Array(cfg.count * 3);
    const speeds = new Float32Array(cfg.count);
    const drifts = new Float32Array(cfg.count);
    const phases = new Float32Array(cfg.count);

    for (let i = 0; i < cfg.count; i++) {
      const bx = (rand() - 0.5) * cfg.spread;
      const by = rand() * cfg.height;
      const bz = (rand() - 0.5) * cfg.spread;
      basePositions[i * 3] = bx;
      basePositions[i * 3 + 1] = by;
      basePositions[i * 3 + 2] = bz;
      positions[i * 3] = bx;
      positions[i * 3 + 1] = by;
      positions[i * 3 + 2] = bz;
      speeds[i] = cfg.speedMin + rand() * (cfg.speedMax - cfg.speedMin);
      drifts[i] = 0.28 + rand() * 0.72;
      phases[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: '#edf5ff',
      map: textures.snowflake,
      size: cfg.size,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.NormalBlending,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    group.add(points);
    disposables.push(geo, mat);

    layers.push({
      points,
      basePositions,
      speeds,
      drifts,
      windBias: cfg.windBias,
      phases,
      spreadX: cfg.spread,
      spreadZ: cfg.spread,
      height: cfg.height,
      material: mat,
    });
  }

  return {
    group,
    update: (elapsed: number, _delta: number, enabled: boolean) => {
      group.visible = enabled;
      if (!enabled) return;

      // Subtle cinematic gusting winter breeze envelope
      const gust = Math.sin(elapsed * 0.28) * 0.9 + Math.sin(elapsed * 0.67 + 1.2) * 0.35;

      for (const layer of layers) {
        const attr = layer.points.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const base = layer.basePositions;
        const count = layer.speeds.length;
        const halfX = layer.spreadX * 0.5;
        const halfZ = layer.spreadZ * 0.5;
        const h = layer.height;
        const sX = layer.spreadX;
        const sZ = layer.spreadZ;

        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          const phase = layer.phases[i];
          const drift = layer.drifts[i];

          // Deterministic modular vertical wrapping
          let y = (base[idx + 1] - elapsed * layer.speeds[i]) % h;
          if (y < 0) y += h;

          // Deterministic gentle wind drift + organic sinusoidal flutter
          const windX = (elapsed * layer.windBias * 0.55 + gust * layer.windBias) +
            Math.sin(elapsed * 0.58 + phase) * drift;
          const windZ = elapsed * layer.windBias * 0.2 +
            Math.cos(elapsed * 0.44 + phase * 1.3) * drift * 0.65;

          let x = ((base[idx] + windX + halfX) % sX);
          if (x < 0) x += sX;
          x -= halfX;

          let z = ((base[idx + 2] + windZ + halfZ) % sZ);
          if (z < 0) z += sZ;
          z -= halfZ;

          arr[idx] = x;
          arr[idx + 1] = y;
          arr[idx + 2] = z;
        }
        attr.needsUpdate = true;
      }
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
