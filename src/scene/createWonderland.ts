import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { createChristmasTree } from './christmasTree';
import { createDecorations } from './decorations';
import { setupPostProcessing } from './effects';
import { setupLightingAndEnvironment } from './lighting';
import { createSnowSystem } from './snow';
import { createTerrainAndSky } from './terrain';
import { createProceduralTextures } from './textures';
import { createVillage } from './village';
import { CINEMATIC_DURATION, evaluateCinematicAt } from './timelineConfig';
import type { SceneSnapshot, WonderlandController } from './types';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface CreateWonderlandOptions {
  container: HTMLElement;
  initialReelMode?: boolean;
  onSnapshot: (snap: SceneSnapshot) => void;
  onProgress?: (pct: number) => void;
}

export function createWonderland(options: CreateWonderlandOptions): WonderlandController {
  const { container, onSnapshot, onProgress } = options;
  const isSoftwareGl = detectSoftwareGl();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'WebGL is unavailable in this browser.';
    onSnapshot({
      time: 0,
      duration: CINEMATIC_DURATION,
      sceneIndex: 0,
      sceneTitle: 'Winter Reveal',
      isPlaying: false,
      isExploreMode: false,
      snowEnabled: true,
      lightsEnabled: true,
      reelMode: Boolean(options.initialReelMode),
      cleanMode: false,
      isRecording: false,
      recordFps: 30,
      titleOpacity: 0,
      subtitleOpacity: 0,
      ready: true,
      webglError: message,
    });
    return {
      play: () => {},
      pause: () => {},
      replay: () => {},
      seek: () => {},
      setSnowEnabled: () => {},
      setLightsEnabled: () => {},
      setReelMode: () => {},
      setRecordFps: () => {},
      setExploreMode: () => {},
      startRecording: async () => false,
      stopRecording: () => {},
      resetCamera: () => {},
      dispose: () => {},
    };
  }

  onProgress?.(18);

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'wonderland-canvas');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 220);

  // OrbitControls for interactive exploration when cinematic mode is paused or user drags
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minPolarAngle = 0.14;
  controls.minDistance = 6;
  controls.maxDistance = 42;
  controls.target.set(0, 4.8, 0);

  // Build lighting, environment, procedural textures, and 3D assets
  const lighting = setupLightingAndEnvironment(scene, renderer, isSoftwareGl);
  onProgress?.(36);

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures = createProceduralTextures(maxAnisotropy);
  onProgress?.(54);

  const terrain = createTerrainAndSky(textures);
  scene.add(terrain.group);

  const tree = createChristmasTree(textures);
  scene.add(tree.group);
  onProgress?.(72);

  const village = createVillage(textures);
  scene.add(village.group);

  const decorations = createDecorations(textures, village.lampPositions);
  scene.add(decorations.group);

  const snow = createSnowSystem(textures);
  scene.add(snow.group);
  onProgress?.(88);

  const post = setupPostProcessing(renderer, scene, camera, width, height, isSoftwareGl);

  // Pre-warm shaders on GPU once so Scene 1 starts butter-smooth
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  onProgress?.(100);

  // Mutable animation & interaction state
  let snowEnabled = true;
  let lightsEnabled = true;
  let reelMode = Boolean(options.initialReelMode);
  let isExploreMode = false;
  let isPlaying = true;
  let isRecording = false;
  let recordFps: 30 | 60 = 30;
  let disposed = false;

  // GSAP drives the 25-second cinematic timeline smoothly
  const playhead = { time: 0 };
  const cinematicTween = gsap.to(playhead, {
    time: CINEMATIC_DURATION,
    duration: CINEMATIC_DURATION,
    ease: 'none',
    repeat: -1,
    paused: false,
  });

  // Scratch vectors to avoid GC inside the render loop
  const _desiredPos = new THREE.Vector3();
  const _desiredTarget = new THREE.Vector3();

  // Initialize camera directly at t=0 so frame 1 has perfect composition
  const startState = evaluateCinematicAt(0, reelMode || camera.aspect < 0.75);
  camera.position.set(startState.cameraPos.x, startState.cameraPos.y, startState.cameraPos.z);
  controls.target.set(
    startState.cameraTarget.x,
    startState.cameraTarget.y,
    startState.cameraTarget.z
  );
  controls.update();

  // When the user starts dragging manually, gracefully hand camera control to OrbitControls
  const onControlsStart = () => {
    if (!isExploreMode) {
      isExploreMode = true;
      isPlaying = false;
      cinematicTween.pause();
      emitSnapshot(true);
    }
  };
  controls.addEventListener('start', onControlsStart);

  // WebGL context loss safety
  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelScheduled();
  };
  const onContextRestored = () => {
    if (!disposed) {
      scheduleNextFrame();
    }
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  // Responsive resizing (locked while exporting exact 1080x1920 portrait Reel)
  const syncViewportSize = () => {
    if (disposed || isRecording) return;
    const nw = Math.max(1, container.clientWidth || window.innerWidth);
    const nh = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = nw / nh;
    // Slightly widen vertical FOV on narrow portrait viewports so hero tree + village stay framed
    camera.fov = nw / nh < 0.72 ? 54 : 46;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.objectFit = '';
    renderer.setSize(nw, nh);
    post.resize(nw, nh);
  };

  const resizeObserver = new ResizeObserver(syncViewportSize);
  resizeObserver.observe(container);

  // Throttled snapshot publisher (<= 10 Hz unless forced)
  let lastSnapshotMs = 0;
  const emitSnapshot = (force = false) => {
    const now = performance.now();
    if (!force && now - lastSnapshotMs < 110) return;
    lastSnapshotMs = now;
    const frame = evaluateCinematicAt(playhead.time, reelMode || camera.aspect < 0.75);
    onSnapshot({
      time: frame.time,
      duration: CINEMATIC_DURATION,
      sceneIndex: frame.sceneIndex,
      sceneTitle: frame.sceneTitle,
      isPlaying,
      isExploreMode,
      snowEnabled,
      lightsEnabled,
      reelMode,
      cleanMode: false,
      isRecording,
      recordFps,
      titleOpacity: isExploreMode ? 0 : frame.titleOpacity,
      subtitleOpacity: isExploreMode ? 0 : frame.subtitleOpacity,
      ready: true,
      webglError: null,
    });
  };

  // Dedicated 1080x1920 9:16 portrait recording pipeline with burned-in finale typography
  const RECORD_WIDTH = 1080;
  const RECORD_HEIGHT = 1920;
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let recordAutoStopTimer = 0;
  let compositeCanvas: HTMLCanvasElement | null = null;
  let compositeCtx: CanvasRenderingContext2D | null = null;

  const drawCompositeFrame = (titleOpacity: number, subtitleOpacity: number) => {
    if (!compositeCanvas || !compositeCtx) return;
    compositeCtx.drawImage(renderer.domElement, 0, 0, RECORD_WIDTH, RECORD_HEIGHT);

    if (titleOpacity > 0.01 || subtitleOpacity > 0.01) {
      const cy = RECORD_HEIGHT * 0.44;
      compositeCtx.save();

      // Subtle radial contrast scrim matching FinaleOverlay
      const grad = compositeCtx.createRadialGradient(
        RECORD_WIDTH * 0.5,
        cy,
        40,
        RECORD_WIDTH * 0.5,
        cy,
        460
      );
      const scrimAlpha = Math.max(titleOpacity, subtitleOpacity) * 0.52;
      grad.addColorStop(0, `rgba(4, 8, 22, ${scrimAlpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(4, 8, 22, 0)');
      compositeCtx.fillStyle = grad;
      compositeCtx.fillRect(0, cy - 420, RECORD_WIDTH, 840);

      compositeCtx.textAlign = 'center';
      compositeCtx.textBaseline = 'middle';

      if (titleOpacity > 0.01) {
        compositeCtx.globalAlpha = Math.min(1, titleOpacity);
        compositeCtx.font = '600 84px "Cinzel", Georgia, serif';
        compositeCtx.shadowColor = 'rgba(255, 200, 96, 0.75)';
        compositeCtx.shadowBlur = 28;
        compositeCtx.fillStyle = '#fff3d1';
        compositeCtx.fillText('MERRY', RECORD_WIDTH * 0.5, cy - 52);
        compositeCtx.fillText('CHRISTMAS', RECORD_WIDTH * 0.5, cy + 46);
      }

      if (subtitleOpacity > 0.01) {
        compositeCtx.globalAlpha = Math.min(1, subtitleOpacity);
        compositeCtx.shadowColor = 'rgba(4, 8, 20, 0.9)';
        compositeCtx.shadowBlur = 14;
        compositeCtx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
        compositeCtx.fillStyle = '#fde6b0';
        compositeCtx.fillText('Made with Three.js ❤️', RECORD_WIDTH * 0.5, cy + 148);
      }

      compositeCtx.restore();
    }
  };

  const restoreAfterRecording = () => {
    compositeCanvas = null;
    compositeCtx = null;
    isRecording = false;
    syncViewportSize();
    emitSnapshot(true);
  };

  const stopRecording = () => {
    if (recordAutoStopTimer) {
      window.clearTimeout(recordAutoStopTimer);
      recordAutoStopTimer = 0;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    } else if (isRecording) {
      restoreAfterRecording();
    }
  };

  const startRecording = async (): Promise<boolean> => {
    try {
      if (typeof MediaRecorder === 'undefined') {
        return false;
      }

      // Prepare 1080x1920 2D composite canvas so exported video includes finale typography
      compositeCanvas = document.createElement('canvas');
      compositeCanvas.width = RECORD_WIDTH;
      compositeCanvas.height = RECORD_HEIGHT;
      compositeCtx = compositeCanvas.getContext('2d');

      const streamSource =
        compositeCanvas && typeof compositeCanvas.captureStream === 'function'
          ? compositeCanvas
          : renderer.domElement;

      if (typeof streamSource.captureStream !== 'function') {
        compositeCanvas = null;
        compositeCtx = null;
        return false;
      }

      const fps = recordFps;
      const stream = streamSource.captureStream(fps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const bitrate = fps === 60 ? 14_000_000 : 10_000_000;
      recordedChunks = [];
      mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate })
        : new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };
      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `christmas-wonderland-1080x1920-${fps}fps.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        stream.getTracks().forEach((tr) => tr.stop());
        restoreAfterRecording();
      };

      // Lock 9:16 1080x1920 export buffer and reset deterministically to t = 0
      reelMode = true;
      isRecording = true;
      isExploreMode = false;
      isPlaying = true;
      renderer.setPixelRatio(1);
      renderer.setSize(RECORD_WIDTH, RECORD_HEIGHT, false);
      renderer.domElement.style.objectFit = 'contain';
      camera.aspect = RECORD_WIDTH / RECORD_HEIGHT;
      camera.fov = 54;
      camera.updateProjectionMatrix();
      post.resize(RECORD_WIDTH, RECORD_HEIGHT);

      playhead.time = 0;
      cinematicTween.progress(0).play();
      const s = evaluateCinematicAt(0, true);
      camera.position.set(s.cameraPos.x, s.cameraPos.y, s.cameraPos.z);
      controls.target.set(s.cameraTarget.x, s.cameraTarget.y, s.cameraTarget.z);
      controls.update();
      drawCompositeFrame(0, 0);

      mediaRecorder.start(250);
      emitSnapshot(true);

      recordAutoStopTimer = window.setTimeout(() => {
        stopRecording();
      }, CINEMATIC_DURATION * 1000 + 250);
      return true;
    } catch {
      restoreAfterRecording();
      return false;
    }
  };

  // Animation loop with software-WebGL pacing via fenceSync + afterDraw
  let rafId = 0;
  let timeoutId = 0;
  let lastFrameMs = performance.now();
  let elapsed = 0;

  const cancelScheduled = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (timeoutId) {
      window.clearTimeout(timeoutId);
      timeoutId = 0;
    }
  };

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timeoutId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        timeoutId = window.setTimeout(cb, 80);
      }
    };
    timeoutId = window.setTimeout(poll, 6);
  };

  const scheduleNextFrame = () => {
    if (disposed) return;
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      rafId = requestAnimationFrame(tick);
    }
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const delta = Math.min(0.08, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    elapsed += delta;

    const usePortraitFraming = reelMode || camera.aspect < 0.75;
    const frame = evaluateCinematicAt(playhead.time, usePortraitFraming);
    // Deterministic clock: tied directly to the 25s timeline during cinematic playback & recording
    const animTime = isExploreMode ? elapsed : playhead.time;

    // Update lighting, sky, tree illumination, village warmth, snow, and decorations
    const ambience = isExploreMode ? 1.0 : frame.ambience;
    const treeReveal = isExploreMode ? 1.0 : frame.treeLightsReveal;
    const starReveal = isExploreMode ? 1.0 : frame.starReveal;
    const villageWarmth = isExploreMode ? 1.0 : frame.villageWarmth;

    lighting.update(ambience);
    terrain.update(animTime, ambience);
    tree.update(animTime, delta, lightsEnabled, treeReveal, starReveal);
    village.update(animTime, delta, lightsEnabled, villageWarmth);
    decorations.update(animTime, delta, lightsEnabled);
    snow.update(animTime, delta, snowEnabled);
    post.setBloomEnabled(lightsEnabled);

    // Smooth camera choreography when cinematic mode is active
    if (!isExploreMode) {
      _desiredPos.set(frame.cameraPos.x, frame.cameraPos.y, frame.cameraPos.z);
      _desiredTarget.set(frame.cameraTarget.x, frame.cameraTarget.y, frame.cameraTarget.z);
      const dampAlpha = isSoftwareGl || isRecording ? 1 : 1 - Math.exp(-6.5 * delta);
      camera.position.lerp(_desiredPos, dampAlpha);
      controls.target.lerp(_desiredTarget, dampAlpha);
    }

    controls.update();
    post.setFocusDistance(camera.position.distanceTo(controls.target));
    post.render();
    if (isRecording) {
      drawCompositeFrame(frame.titleOpacity, frame.subtitleOpacity);
    }
    emitSnapshot(false);
    scheduleNextFrame();
  };

  // Trigger initial render and publish initial ready state
  emitSnapshot(true);
  tick();

  return {
    play: () => {
      isExploreMode = false;
      isPlaying = true;
      cinematicTween.play();
      emitSnapshot(true);
    },
    pause: () => {
      isPlaying = false;
      isExploreMode = true;
      cinematicTween.pause();
      emitSnapshot(true);
    },
    replay: () => {
      isExploreMode = false;
      isPlaying = true;
      cinematicTween.progress(0).play();
      const s = evaluateCinematicAt(0, reelMode || camera.aspect < 0.75);
      camera.position.set(s.cameraPos.x, s.cameraPos.y, s.cameraPos.z);
      controls.target.set(s.cameraTarget.x, s.cameraTarget.y, s.cameraTarget.z);
      emitSnapshot(true);
    },
    seek: (seconds: number) => {
      const clamped = Math.max(0, Math.min(CINEMATIC_DURATION, seconds));
      isExploreMode = false;
      cinematicTween.time(clamped);
      playhead.time = clamped;
      const s = evaluateCinematicAt(clamped, reelMode || camera.aspect < 0.75);
      camera.position.set(s.cameraPos.x, s.cameraPos.y, s.cameraPos.z);
      controls.target.set(s.cameraTarget.x, s.cameraTarget.y, s.cameraTarget.z);
      emitSnapshot(true);
    },
    setSnowEnabled: (enabled: boolean) => {
      snowEnabled = enabled;
      emitSnapshot(true);
    },
    setLightsEnabled: (enabled: boolean) => {
      lightsEnabled = enabled;
      emitSnapshot(true);
    },
    setReelMode: (enabled: boolean) => {
      reelMode = enabled;
      // Camera framing smoothly shifts on next tick; force resize sync on next microtask
      window.setTimeout(syncViewportSize, 20);
      emitSnapshot(true);
    },
    setRecordFps: (fps: 30 | 60) => {
      if (isRecording) return;
      recordFps = fps;
      emitSnapshot(true);
    },
    setExploreMode: (enabled: boolean) => {
      isExploreMode = enabled;
      if (enabled) {
        isPlaying = false;
        cinematicTween.pause();
      } else {
        isPlaying = true;
        cinematicTween.play();
      }
      emitSnapshot(true);
    },
    startRecording,
    stopRecording,
    resetCamera: () => {
      const s = evaluateCinematicAt(playhead.time, reelMode || camera.aspect < 0.75);
      camera.position.set(s.cameraPos.x, s.cameraPos.y, s.cameraPos.z);
      controls.target.set(s.cameraTarget.x, s.cameraTarget.y, s.cameraTarget.z);
      controls.update();
    },
    dispose: () => {
      disposed = true;
      stopRecording();
      cancelScheduled();
      cinematicTween.kill();
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      terrain.dispose();
      tree.dispose();
      village.dispose();
      decorations.dispose();
      snow.dispose();
      lighting.dispose();
      textures.dispose();
      post.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
