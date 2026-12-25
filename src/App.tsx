/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { FinaleOverlay } from './components/FinaleOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { createWonderlandAudio, type WonderlandAudioController } from './scene/audio';
import { createWonderland } from './scene/createWonderland';
import { CINEMATIC_DURATION } from './scene/timelineConfig';
import type { SceneSnapshot, WonderlandController } from './scene/types';

const INITIAL_SNAPSHOT: SceneSnapshot = {
  time: 0,
  duration: CINEMATIC_DURATION,
  sceneIndex: 0,
  sceneTitle: 'Winter Reveal',
  isPlaying: true,
  isExploreMode: false,
  snowEnabled: true,
  lightsEnabled: true,
  reelMode: false,
  cleanMode: false,
  isRecording: false,
  recordFps: 30,
  titleOpacity: 0,
  subtitleOpacity: 0,
  ready: false,
  webglError: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<WonderlandController | null>(null);
  const audioRef = useRef<WonderlandAudioController | null>(null);

  const [snapshot, setSnapshot] = useState<SceneSnapshot>(INITIAL_SNAPSHOT);
  const [loadingProgress, setLoadingProgress] = useState(10);
  const [showLoader, setShowLoader] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cleanMode, setCleanMode] = useState(false);
  const [audioMuted, setAudioMuted] = useState(true);
  const [recordNotice, setRecordNotice] = useState<string | null>(null);

  // Initialize procedural Web Audio engine (unlocked on first unmute gesture)
  useEffect(() => {
    const audio = createWonderlandAudio();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Softly modulate wind bed intensity with the Snow toggle
  useEffect(() => {
    audioRef.current?.setWindLevel(snapshot.snowEnabled ? 1.0 : 0.42);
  }, [snapshot.snowEnabled]);

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = createWonderland({
      container,
      initialReelMode: false,
      onProgress: (pct) => setLoadingProgress(pct),
      onSnapshot: (snap) => {
        setSnapshot((prev) => ({
          ...snap,
          cleanMode: prev.cleanMode,
        }));
      },
    });
    controllerRef.current = controller;

    // Gracefully hide loading screen once scene compiles
    const hideTimer = window.setTimeout(() => {
      setShowLoader(false);
    }, 650);

    return () => {
      window.clearTimeout(hideTimer);
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Expose live state on document.body for inspection & accessibility checks
  useEffect(() => {
    document.body.dataset.state = snapshot.isPlaying ? 'playing' : 'paused';
    document.body.dataset.scene = String(snapshot.sceneIndex + 1);
    document.body.dataset.snow = snapshot.snowEnabled ? 'on' : 'off';
    document.body.dataset.lights = snapshot.lightsEnabled ? 'on' : 'off';
    document.body.dataset.reel = snapshot.reelMode ? 'on' : 'off';
    document.body.dataset.fps = String(snapshot.recordFps);
    document.body.dataset.recording = snapshot.isRecording ? 'on' : 'off';
    document.body.dataset.audio = audioMuted ? 'muted' : 'on';
    document.body.dataset.clean = cleanMode || snapshot.isRecording ? 'on' : 'off';
  }, [snapshot, cleanMode, audioMuted]);

  const handleToggleAudio = () => {
    const next = audioRef.current ? !audioRef.current.isMuted() : !audioMuted;
    audioRef.current?.setMuted(next);
    setAudioMuted(next);
  };

  // Keyboard shortcuts: H toggles clean recording mode, M toggles audio mute, Space toggles play/pause, R replays, Escape stops recording
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape' && snapshot.isRecording) {
        controllerRef.current?.stopRecording();
      } else if (e.key === 'h' || e.key === 'H') {
        setCleanMode((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleAudio();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (snapshot.isPlaying) controllerRef.current?.pause();
        else controllerRef.current?.play();
      } else if (e.key === 'r' || e.key === 'R') {
        controllerRef.current?.replay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot.isPlaying, snapshot.isRecording, audioMuted]);

  const handleToggleRecord = async () => {
    setRecordNotice(null);
    if (snapshot.isRecording) {
      controllerRef.current?.stopRecording();
      return;
    }
    const started = await controllerRef.current?.startRecording();
    if (!started) {
      setRecordNotice('Screen recording is unavailable in this browser. Try Clean Mode (H) with your device recorder.');
      window.setTimeout(() => setRecordNotice(null), 4500);
    }
  };

  if (snapshot.webglError) {
    return (
      <main className="flex h-screen w-screen flex-col items-center justify-center bg-[#060c1b] px-6 text-center text-slate-200">
        <h1
          className="text-2xl tracking-[0.14em] text-amber-100"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Christmas Wonderland
        </h1>
        <p className="mt-3 max-w-md text-sm text-slate-400">
          Real-time 3D rendering requires WebGL, which is currently unavailable ({snapshot.webglError}).
        </p>
      </main>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#040814]">
      {/* Isolated WebGL viewport: Full-bleed or centered 9:16 Instagram Reel studio frame */}
      <div className="flex h-full w-full items-center justify-center">
        <div
          ref={mountRef}
          className={
            snapshot.reelMode
              ? 'relative h-full max-h-[96vh] aspect-[9/16] max-w-full overflow-hidden rounded-xl border border-amber-200/20 shadow-2xl'
              : 'relative h-full w-full overflow-hidden'
          }
        />
      </div>

      {/* Subtle corner title mark (hidden in clean mode or active recording) */}
      {!cleanMode && !snapshot.isRecording && (
        <header className="pointer-events-none fixed left-5 top-4 z-20 flex flex-col gap-0.5">
          <h1
            className="text-base sm:text-lg font-medium tracking-[0.16em] text-amber-100/95"
            style={{
              fontFamily: 'var(--font-display)',
              textShadow: '0 2px 10px rgba(4, 8, 20, 0.85)',
            }}
          >
            Christmas Wonderland
          </h1>
          <p className="text-[11px] text-slate-300/80">
            {snapshot.reelMode
              ? `9:16 Portrait · 1080 × 1920 · ${snapshot.recordFps} FPS`
              : 'Drag anytime to orbit'}
          </p>
        </header>
      )}

      {/* Scene 5 animated finale typography */}
      <FinaleOverlay
        titleOpacity={snapshot.titleOpacity}
        subtitleOpacity={snapshot.subtitleOpacity}
        reelMode={snapshot.reelMode}
      />

      {/* Brief recording fallback notice */}
      {recordNotice && !cleanMode && !snapshot.isRecording && (
        <div
          role="status"
          className="fixed top-16 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-amber-200/25 bg-[#091224]/95 px-4 py-2 text-xs text-amber-100 shadow-lg max-w-[90vw] text-center"
        >
          {recordNotice}
        </div>
      )}

      {/* Bottom collapsible control dock (hidden in Clean Mode and active recording) */}
      {!cleanMode && !snapshot.isRecording && (
        <ControlDock
          snapshot={snapshot}
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          onPlayPause={() =>
            snapshot.isPlaying ? controllerRef.current?.pause() : controllerRef.current?.play()
          }
          onReplay={() => controllerRef.current?.replay()}
          onSeek={(t) => controllerRef.current?.seek(t)}
          onToggleSnow={() => controllerRef.current?.setSnowEnabled(!snapshot.snowEnabled)}
          onToggleLights={() => controllerRef.current?.setLightsEnabled(!snapshot.lightsEnabled)}
          audioMuted={audioMuted}
          onToggleAudio={handleToggleAudio}
          onToggleReel={() => controllerRef.current?.setReelMode(!snapshot.reelMode)}
          onToggleFps={() =>
            controllerRef.current?.setRecordFps(snapshot.recordFps === 30 ? 60 : 30)
          }
          onToggleRecord={handleToggleRecord}
          onEnterCleanMode={() => setCleanMode(true)}
        />
      )}

      {/* Discreet restore trigger when Clean Mode is active (also hidden during active recording) */}
      {cleanMode && !snapshot.isRecording && (
        <button
          type="button"
          onClick={() => setCleanMode(false)}
          aria-label="Show controls"
          className="fixed right-4 bottom-4 z-30 flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#080f22]/75 px-2.5 text-[11px] font-medium text-slate-300 opacity-35 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Show UI</span>
        </button>
      )}

      {/* Christmas loading screen */}
      <LoadingScreen visible={showLoader} progress={loadingProgress} />
    </main>
  );
}
