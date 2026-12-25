/**
 * Deterministic math utilities for terrain elevation, pathway curves, and seeded placement.
 * Pure module with zero DOM/WebGL imports so it can be unit tested directly.
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes ground height at any world (x, z) coordinate.
 * - Flat cleared plaza around the central Christmas tree (r <= 7.8m)
 * - Smooth gently undulating village meadows (7.8m < r <= 28m)
 * - Rising rolling winter hills and perimeter ridge ring (r > 28m)
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Smooth flat plaza mask for tree, gifts, and pathway center
  const plazaBlend = smoothstep(7.2, 13.5, r);

  // Gentle organic meadow waves
  const meadow =
    Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.10 - 0.2) * 0.42 +
    Math.sin(x * 0.23 - z * 0.17) * 0.16;

  // Distant winter hills surrounding the village like a cozy alpine valley
  const hillMask = smoothstep(24, 58, r);
  const angle = Math.atan2(z, x);
  const ridgeWave =
    0.5 +
    0.5 * Math.sin(angle * 3.0 + 0.8) * 0.65 +
    0.5 * Math.cos(angle * 5.0 - 1.1) * 0.35;

  // Keep front camera corridor slightly lower for clean sightlines
  const frontCorridor = 1 - smoothstep(0.0, 1.0, Math.max(0, Math.cos(angle - Math.PI * 0.5)) * 0.75);
  const hills = hillMask * hillMask * (5.5 + ridgeWave * 6.5) * (0.45 + 0.55 * frontCorridor);

  // Subtle depression along the foreground pathway for natural snowbanks
  const pathDist = distanceToFrontPath(x, z);
  const pathFlatten = smoothstep(1.4, 3.6, pathDist);

  return meadow * plazaBlend * pathFlatten + hills;
}

/**
 * Evaluates a point along the gentle S-curved front entrance pathway.
 * t=0 is the outer foreground gate (z = 21), t=1 is the plaza rim (z = 5.4).
 */
export function getPathPoint(t: number): { x: number; z: number } {
  const clamped = clamp(t, 0, 1);
  const z = 21.0 + (5.2 - 21.0) * clamped;
  const x = Math.sin(clamped * Math.PI * 1.35) * 1.8 * (1 - clamped * 0.55);
  return { x, z };
}

/**
 * Approximate shortest horizontal distance from (x, z) to the entrance pathway.
 */
export function distanceToFrontPath(x: number, z: number): number {
  if (z < 4.5 || z > 22.5) return 999;
  let minD = 999;
  const samples = 18;
  for (let i = 0; i <= samples; i++) {
    const p = getPathPoint(i / samples);
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Deterministic snowbank curb height along the pathway edges.
 */
export function isInsidePlazaOrPath(x: number, z: number): boolean {
  if (Math.hypot(x, z) < 7.8) return true;
  if (distanceToFrontPath(x, z) < 2.2) return true;
  return false;
}
