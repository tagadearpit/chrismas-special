import { clamp } from './math';

/**
 * Pure MIDI-to-frequency helper (A4 = 440 Hz) used for crystalline chime tuning.
 */
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Curated warm winter celesta / bell phrases (D major & relative B minor voicings)
 * evoking a cozy music-box Christmas night without harsh dissonance.
 */
export const CHRISTMAS_CHIME_NOTES: readonly number[] = [
  62, // D4
  66, // F#4
  69, // A4
  71, // B4
  73, // C#5
  74, // D5
  76, // E5
  78, // F#5
  81, // A5
  83, // B5
  86, // D6
];

export const CHRISTMAS_CHIME_MOTIFS: readonly (readonly number[])[] = [
  [5, 7, 8, 10], // D5 - F#5 - A5 - D6
  [8, 7, 5, 2], // A5 - F#5 - D5 - A4
  [3, 5, 7, 8], // B4 - D5 - F#5 - A5
  [6, 8, 9, 10], // E5 - A5 - B5 - D6
  [2, 5, 6, 7], // A4 - D5 - E5 - F#5
  [7, 5, 3, 2], // F#5 - D5 - B4 - A4
];

/**
 * Deterministic helper returning the next MIDI chime note and inter-note delay
 * (in seconds) for a gentle, musical ambient arpeggio pattern.
 */
export function getAmbientChimeStep(stepIndex: number): {
  midi: number;
  frequency: number;
  delaySeconds: number;
  velocity: number;
} {
  const safeStep = Math.max(0, Math.floor(stepIndex));
  const motifIndex = Math.floor(safeStep / 4) % CHRISTMAS_CHIME_MOTIFS.length;
  const notePos = safeStep % 4;
  const motif = CHRISTMAS_CHIME_MOTIFS[motifIndex];
  const scaleIdx = motif[notePos];
  const midi = CHRISTMAS_CHIME_NOTES[scaleIdx];

  // Pause slightly longer at the end of each 4-note phrase so chimes breathe naturally
  const phraseEndPause = notePos === 3 ? 2.15 : 0.78 + ((safeStep * 17) % 5) * 0.14;
  const velocity = notePos === 0 ? 0.85 : notePos === 3 ? 0.72 : 0.56;

  return {
    midi,
    frequency: midiToFrequency(midi),
    delaySeconds: phraseEndPause,
    velocity,
  };
}

export interface WonderlandAudioController {
  setMuted: (muted: boolean) => void;
  setWindLevel: (level: number) => void;
  isMuted: () => boolean;
  isSupported: () => boolean;
  dispose: () => void;
}

/**
 * Builds a seamless stereo pink-ish noise buffer for the soft winter wind bed.
 */
function createPinkNoiseBuffer(ctx: AudioContext, durationSeconds = 4): AudioBuffer {
  const sampleCount = Math.floor(ctx.sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(2, sampleCount, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let seed = 1337 + ch * 7919;

    const nextWhite = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    for (let i = 0; i < sampleCount; i++) {
      const white = nextWhite();
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.048;
      b6 = white * 0.115926;
    }

    // Crossfade start & end over 0.15s so the wind loop is completely seamless
    const fade = Math.min(Math.floor(ctx.sampleRate * 0.15), Math.floor(sampleCount / 4));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[i] = data[i] * t + data[sampleCount - fade + i] * (1 - t);
    }
  }

  return buffer;
}

/**
 * Pure Web Audio API procedural soundscape:
 * - Gentle stereo winter wind with slow sweeping bandpass filter & breathing swell
 * - Shimmering Christmas celesta / bell chimes with stereo feedback echo tail
 */
export function createWonderlandAudio(): WonderlandAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let windGain: GainNode | null = null;
  let chimeBus: GainNode | null = null;
  let windSource: AudioBufferSourceNode | null = null;
  let filterLfo: OscillatorNode | null = null;
  let swellLfo: OscillatorNode | null = null;
  let chimeTimer = 0;
  let stepIndex = 0;
  let muted = true;
  let windLevel = 1;
  let disposed = false;

  const isSupported = () => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  };

  const ensureInitialized = (): AudioContext | null => {
    if (disposed || !isSupported()) return null;
    if (ctx) return ctx;

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctx();

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    // 1. Soft winter wind bed
    windGain = ctx.createGain();
    windGain.gain.value = 0.24 * windLevel;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.05;

    const windLowpass = ctx.createBiquadFilter();
    windLowpass.type = 'lowpass';
    windLowpass.frequency.value = 920;

    windSource = ctx.createBufferSource();
    windSource.buffer = createPinkNoiseBuffer(ctx, 4.5);
    windSource.loop = true;

    // Gentle filter sweep mimicking gusts over alpine snow
    filterLfo = ctx.createOscillator();
    filterLfo.type = 'sine';
    filterLfo.frequency.value = 0.09;
    const filterLfoDepth = ctx.createGain();
    filterLfoDepth.gain.value = 145;
    filterLfo.connect(filterLfoDepth);
    filterLfoDepth.connect(windFilter.frequency);

    // Subtle volume breathing swell
    swellLfo = ctx.createOscillator();
    swellLfo.type = 'sine';
    swellLfo.frequency.value = 0.065;
    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.08;
    swellLfo.connect(swellGain);
    swellGain.connect(windGain.gain);

    windSource.connect(windFilter);
    windFilter.connect(windLowpass);
    windLowpass.connect(windGain);
    windGain.connect(masterGain);

    windSource.start();
    filterLfo.start();
    swellLfo.start();

    // 2. Shimmering chime bus with airy echo/reverb feedback tail
    chimeBus = ctx.createGain();
    chimeBus.gain.value = 0.5;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.72;
    chimeBus.connect(dryGain);
    dryGain.connect(masterGain);

    const delayL = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.36;
    const delayR = ctx.createDelay(1.2);
    delayR.delayTime.value = 0.54;

    const feedbackFilter = ctx.createBiquadFilter();
    feedbackFilter.type = 'lowpass';
    feedbackFilter.frequency.value = 2400;

    const feedbackGain = ctx.createGain();
    feedbackGain.gain.value = 0.42;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.44;

    chimeBus.connect(delayL);
    delayL.connect(feedbackFilter);
    feedbackFilter.connect(delayR);
    delayR.connect(feedbackGain);
    feedbackGain.connect(delayL);

    delayL.connect(wetGain);
    delayR.connect(wetGain);
    wetGain.connect(masterGain);

    return ctx;
  };

  const triggerBellChime = (audioCtx: AudioContext, freq: number, velocity: number) => {
    if (!chimeBus || disposed) return;
    const now = audioCtx.currentTime;
    const peak = 0.14 * velocity;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    // Fundamental pure tone (warm music box body)
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Octave shimmer harmonic
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const gain2 = audioCtx.createGain();
    gain2.gain.setValueAtTime(0.16, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    // Crystalline bell overtone
    const osc3 = audioCtx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2.756, now);
    const gain3 = audioCtx.createGain();
    gain3.gain.setValueAtTime(0.055, now);
    gain3.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);

    osc1.connect(env);
    osc2.connect(gain2);
    gain2.connect(env);
    osc3.connect(gain3);
    gain3.connect(env);
    env.connect(chimeBus);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + 3.5);
    osc2.stop(now + 1.6);
    osc3.stop(now + 0.95);
  };

  const scheduleNextChime = () => {
    if (disposed || muted || chimeTimer) return;
    const step = getAmbientChimeStep(stepIndex++);
    if (ctx && ctx.state === 'running') {
      triggerBellChime(ctx, step.frequency, step.velocity);
    }
    chimeTimer = window.setTimeout(() => {
      chimeTimer = 0;
      scheduleNextChime();
    }, step.delaySeconds * 1000);
  };

  const clearChimeTimer = () => {
    if (chimeTimer) {
      window.clearTimeout(chimeTimer);
      chimeTimer = 0;
    }
  };

  return {
    setMuted: (nextMuted: boolean) => {
      muted = nextMuted;
      if (!muted) {
        const audioCtx = ensureInitialized();
        if (!audioCtx) return;
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().then(() => {
            if (!muted && !disposed) {
              scheduleNextChime();
            }
          });
        }
        if (masterGain) {
          const now = audioCtx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setTargetAtTime(0.75, now, 0.25);
        }
        scheduleNextChime();
      } else {
        clearChimeTimer();
        if (ctx && masterGain) {
          const now = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
        }
      }
    },
    setWindLevel: (level: number) => {
      windLevel = clamp(level, 0.2, 1.2);
      if (ctx && windGain) {
        windGain.gain.setTargetAtTime(0.24 * windLevel, ctx.currentTime, 0.4);
      }
    },
    isMuted: () => muted,
    isSupported,
    dispose: () => {
      disposed = true;
      muted = true;
      clearChimeTimer();
      try {
        windSource?.stop();
        filterLfo?.stop();
        swellLfo?.stop();
      } catch {
        // Ignore nodes already stopped
      }
      if (ctx) {
        void ctx.close();
        ctx = null;
      }
      masterGain = null;
      windGain = null;
      chimeBus = null;
      windSource = null;
      filterLfo = null;
      swellLfo = null;
    },
  };
}
