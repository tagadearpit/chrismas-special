import test from 'node:test';
import assert from 'node:assert/strict';
import {
  distanceToFrontPath,
  getPathPoint,
  groundHeightAt,
  isInsidePlazaOrPath,
  mulberry32,
} from './math';
import {
  CINEMATIC_DURATION,
  CINEMATIC_SEGMENTS,
  evaluateCinematicAt,
  formatTimecode,
} from './timelineConfig';
import { getAmbientChimeStep, midiToFrequency } from './audio';

test('mulberry32 generates deterministic pseudo-random numbers in [0, 1)', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 10; i++) {
    const va = a();
    const vb = b();
    assert.equal(va, vb);
    assert.ok(va >= 0 && va < 1);
  }
});

test('groundHeightAt keeps central plaza flat and outer hills elevated', () => {
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(3, -3), 0);
  assert.equal(groundHeightAt(-5, 2), 0);

  const hillHeight = groundHeightAt(0, -52);
  assert.ok(hillHeight > 2, `Expected hill elevation > 2, got ${hillHeight}`);
});

test('front path connects outer gate smoothly to plaza rim', () => {
  const start = getPathPoint(0);
  const end = getPathPoint(1);
  assert.ok(start.z > 20, 'Path should start at foreground gate');
  assert.ok(end.z < 6, 'Path should terminate near central plaza rim');

  const mid = getPathPoint(0.5);
  assert.ok(distanceToFrontPath(mid.x, mid.z) < 0.35);
  assert.equal(isInsidePlazaOrPath(0, 0), true);
  assert.equal(isInsidePlazaOrPath(mid.x, mid.z), true);
  assert.equal(isInsidePlazaOrPath(20, -20), false);
});

test('cinematic timeline spans 25 seconds across all 5 requested scenes', () => {
  assert.equal(CINEMATIC_DURATION, 25);
  assert.equal(CINEMATIC_SEGMENTS.length, 5);
  assert.equal(CINEMATIC_SEGMENTS[0].start, 0);
  assert.equal(CINEMATIC_SEGMENTS[4].end, 25);

  const s1 = evaluateCinematicAt(1.0, false);
  assert.equal(s1.sceneIndex, 0);
  assert.equal(s1.titleOpacity, 0);
  assert.ok(s1.ambience < 0.7, 'Scene 1 should begin darker for atmospheric reveal');

  const s2Start = evaluateCinematicAt(4.2, false);
  const s2Mid = evaluateCinematicAt(6.5, false);
  const s2Star = evaluateCinematicAt(8.9, false);
  assert.equal(s2Mid.sceneIndex, 1);
  assert.ok(s2Mid.treeLightsReveal > s2Start.treeLightsReveal, 'Lights should illuminate progressively');
  assert.ok(s2Star.starReveal > 0.95, 'Golden star should be fully lit by end of Scene 2');

  const s3 = evaluateCinematicAt(13.0, false);
  assert.equal(s3.sceneIndex, 2);
  assert.equal(s3.treeLightsReveal, 1);

  const s4 = evaluateCinematicAt(19.5, false);
  assert.equal(s4.sceneIndex, 3);
  assert.equal(s4.titleOpacity, 0);

  const s5 = evaluateCinematicAt(23.8, false);
  assert.equal(s5.sceneIndex, 4);
  assert.ok(s5.titleOpacity > 0.95, 'MERRY CHRISTMAS title should fade in during Scene 5');
  assert.ok(s5.subtitleOpacity > 0.95, 'Subtitle should fade in during Scene 5');
});

test('9:16 Reel mode pulls camera back slightly to prevent horizontal cropping', () => {
  const wide = evaluateCinematicAt(22.0, false);
  const reel = evaluateCinematicAt(22.0, true);
  assert.ok(reel.cameraPos.z > wide.cameraPos.z);
});

test('formatTimecode renders zero-padded MM:SS', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(8.9), '00:08');
  assert.equal(formatTimecode(25), '00:25');
});

test('midiToFrequency converts concert A4 and octaves accurately', () => {
  assert.ok(Math.abs(midiToFrequency(69) - 440) < 0.001);
  assert.ok(Math.abs(midiToFrequency(81) - 880) < 0.001);
  assert.ok(Math.abs(midiToFrequency(57) - 220) < 0.001);
});

test('getAmbientChimeStep produces bounded musical chime notes and phrase pauses', () => {
  const s0 = getAmbientChimeStep(0);
  const s3 = getAmbientChimeStep(3);
  const s24 = getAmbientChimeStep(24);
  assert.ok(s0.frequency > 250 && s0.frequency < 1300);
  assert.ok(s3.delaySeconds > s0.delaySeconds, 'End of phrase should breathe longer');
  assert.equal(s0.midi, s24.midi, 'Motif sequence should loop seamlessly after 24 steps');
});
