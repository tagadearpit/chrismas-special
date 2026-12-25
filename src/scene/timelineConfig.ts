/**
 * Pure configuration and evaluation helpers for the 25-second cinematic sequence.
 * Scenes match the user's brief:
 * - Scene 1 (0–4s): Dark peaceful winter reveal
 * - Scene 2 (4–9s): Approach tree; lights illuminate progressively, then golden star
 * - Scene 3 (9–17s): Smooth cinematic orbit around tree, gifts, and cottages
 * - Scene 4 (17–21s): Pull back wide to reveal the entire Christmas village
 * - Scene 5 (21–25s): Elegant animated finale text ("MERRY CHRISTMAS" / "Made with Three.js ❤️")
 */

import { clamp, smoothstep } from './math';

export const CINEMATIC_DURATION = 25;

export interface CinematicSegment {
  index: number;
  title: string;
  start: number;
  end: number;
}

export const CINEMATIC_SEGMENTS: readonly CinematicSegment[] = [
  { index: 0, title: 'Winter Reveal', start: 0, end: 4 },
  { index: 1, title: 'Tree Illumination', start: 4, end: 9 },
  { index: 2, title: 'Village Orbit', start: 9, end: 17 },
  { index: 3, title: 'Grand Pullback', start: 17, end: 21 },
  { index: 4, title: 'Merry Christmas', start: 21, end: 25 },
];

export interface CinematicFrameState {
  time: number;
  sceneIndex: number;
  sceneTitle: string;
  /** Overall village ambience multiplier (0.28 at dark start -> 1.0 full winter glow) */
  ambience: number;
  /** Bottom-to-top tree fairy light reveal (0 -> 1) */
  treeLightsReveal: number;
  /** Golden star topper illumination (0 -> 1) */
  starReveal: number;
  /** Cottage window & street lamp warm-up (0.25 -> 1) */
  villageWarmth: number;
  /** Main "MERRY CHRISTMAS" text opacity (0 -> 1) */
  titleOpacity: number;
  /** Subtitle "Made with Three.js ❤️" text opacity (0 -> 1) */
  subtitleOpacity: number;
  /** Camera position in world space */
  cameraPos: { x: number; y: number; z: number };
  /** Camera look-at target in world space */
  cameraTarget: { x: number; y: number; z: number };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

/**
 * Evaluates all cinematic visual intensities and camera targets at time `t` seconds.
 * When `reelMode` is true (9:16 portrait), camera distances adjust slightly so the
 * full tree, gifts, and flanking cottages stay beautifully centered with zero cropping.
 */
export function evaluateCinematicAt(rawTime: number, reelMode: boolean): CinematicFrameState {
  const time = clamp(rawTime, 0, CINEMATIC_DURATION);

  let segment = CINEMATIC_SEGMENTS[0];
  for (const s of CINEMATIC_SEGMENTS) {
    if (time >= s.start && (time < s.end || s.end === CINEMATIC_DURATION)) {
      segment = s;
      break;
    }
  }

  // Lighting choreography
  const ambience = lerp(0.32, 1.0, smoothstep(0.0, 4.2, time));
  const villageWarmth = lerp(0.28, 1.0, smoothstep(0.5, 4.5, time));
  // Tree fairy lights sweep upward during Scene 2 (4.0s -> 7.6s)
  const treeLightsReveal = smoothstep(3.8, 7.6, time);
  // Golden star ignites right after the tree lights finish climbing (7.2s -> 8.8s)
  const starReveal = smoothstep(7.2, 8.8, time);

  // Finale typography fades in smoothly in Scene 5 (21s -> 25s)
  const titleOpacity = smoothstep(21.0, 22.3, time);
  const subtitleOpacity = smoothstep(21.8, 23.2, time);

  // Slight portrait distance scale so vertical 9:16 framing holds the entire hero tree + village
  const distScale = reelMode ? 1.24 : 1.0;

  let cx = 0;
  let cy = 6;
  let cz = 22;
  let tx = 0;
  let ty = 4.6;
  let tz = 0;

  if (time < 4) {
    // Scene 1: Peaceful dark reveal gliding forward along the snowy entrance path
    const p = easeInOutCubic(time / 4);
    cx = lerp(-1.8, 0.9, p) * distScale;
    cy = lerp(2.6, 4.4, p);
    cz = lerp(28.5, 20.5, p) * distScale;
    tx = 0;
    ty = lerp(2.8, 4.8, p);
    tz = 0;
  } else if (time < 9) {
    // Scene 2: Approach the giant Christmas tree as lights climb upward & star ignites
    const p = easeInOutCubic((time - 4) / 5);
    cx = lerp(0.9, 5.2, p) * distScale;
    cy = lerp(4.4, 3.8, p);
    cz = lerp(20.5, 13.0, p) * distScale;
    tx = 0;
    ty = lerp(4.8, 6.4, easeOutQuart(p));
    tz = 0;
  } else if (time < 17) {
    // Scene 3: Smooth sweeping orbit showcasing ornaments, gifts, sleigh, snowman, cottages
    const p = (time - 9) / 8;
    const smoothP = lerp(p, easeInOutCubic(p), 0.25);
    const startAngle = Math.atan2(5.2, 13.0); // matches Scene 2 end angle (~0.38 rad)
    const angle = startAngle + smoothP * Math.PI * 1.48;
    const radius = lerp(14.0, 15.8, Math.sin(p * Math.PI)) * distScale;
    cx = Math.sin(angle) * radius;
    cz = Math.cos(angle) * radius;
    cy = 4.1 + Math.sin(p * Math.PI * 2) * 1.35 + p * 0.9;
    tx = 0;
    ty = lerp(5.1, 4.5, Math.sin(p * Math.PI));
    tz = 0;
  } else if (time < 21) {
    // Scene 4: Graceful pullback & subtle crane rise revealing entire Christmas village
    const p = easeInOutCubic((time - 17) / 4);
    const endOrbitAngle = Math.atan2(5.2, 13.0) + Math.PI * 1.48;
    const sx = Math.sin(endOrbitAngle) * 14.0 * distScale;
    const sz = Math.cos(endOrbitAngle) * 14.0 * distScale;
    const targetAngle = Math.PI * 2; // front-centered hero composition
    const interpAngle = lerp(endOrbitAngle, targetAngle, p);
    const interpRadius = lerp(Math.hypot(sx, sz), 25.5 * distScale, p);
    cx = Math.sin(interpAngle) * interpRadius;
    cz = Math.cos(interpAngle) * interpRadius;
    cy = lerp(5.0, reelMode ? 9.8 : 8.6, p);
    tx = 0;
    ty = lerp(5.0, 5.2, p);
    tz = 0;
  } else {
    // Scene 5: Serene gentle breathing wide hero composition behind the glowing title
    const p = (time - 21) / 4;
    cx = Math.sin(p * Math.PI * 0.6) * 1.4 * distScale;
    cz = (25.5 + p * 1.8) * distScale;
    cy = (reelMode ? 9.8 : 8.6) + Math.sin(p * Math.PI * 0.5) * 0.7;
    tx = 0;
    ty = reelMode ? 6.2 : 5.5;
    tz = 0;
  }

  return {
    time,
    sceneIndex: segment.index,
    sceneTitle: segment.title,
    ambience,
    treeLightsReveal,
    starReveal,
    villageWarmth,
    titleOpacity,
    subtitleOpacity,
    cameraPos: { x: cx, y: cy, z: cz },
    cameraTarget: { x: tx, y: ty, z: tz },
  };
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
