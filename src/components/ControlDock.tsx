import {
  ChevronDown,
  ChevronUp,
  EyeOff,
  Lightbulb,
  LightbulbOff,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Snowflake,
  Square,
  Video,
  Volume2,
  VolumeX,
  Monitor,
} from 'lucide-react';
import { formatTimecode } from '../scene/timelineConfig';
import type { SceneSnapshot } from '../scene/types';

interface ControlDockProps {
  snapshot: SceneSnapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onPlayPause: () => void;
  onReplay: () => void;
  onSeek: (time: number) => void;
  onToggleSnow: () => void;
  onToggleLights: () => void;
  audioMuted: boolean;
  onToggleAudio: () => void;
  onToggleReel: () => void;
  onToggleFps: () => void;
  onToggleRecord: () => void;
  onEnterCleanMode: () => void;
}

export function ControlDock({
  snapshot,
  collapsed,
  onToggleCollapse,
  onPlayPause,
  onReplay,
  onSeek,
  onToggleSnow,
  onToggleLights,
  audioMuted,
  onToggleAudio,
  onToggleReel,
  onToggleFps,
  onToggleRecord,
  onEnterCleanMode,
}: ControlDockProps) {
  return (
    <div
      className={`fixed left-1/2 bottom-4 z-30 -translate-x-1/2 transition-transform duration-300 ease-out ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
      style={{ width: 'min(920px, 96vw)' }}
    >
      {/* Subtle collapse/expand tab attached to top center */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand controls' : 'Collapse controls'}
          className="flex h-7 items-center gap-1.5 rounded-t-lg border border-b-0 border-amber-200/15 bg-[#080f22]/90 px-3.5 text-[11px] font-medium tracking-wide text-slate-300 hover:text-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide bar</span>
            </>
          )}
        </button>
      </div>

      {/* Main unified horizontal dock (solid rgba surface, no backdrop-filter over WebGL) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-amber-200/15 bg-[#080f22]/92 px-3.5 py-2.5 shadow-2xl">
        {/* Timeline row */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-medium text-amber-200/90 whitespace-nowrap shrink-0 min-w-[104px] truncate">
            {snapshot.isExploreMode ? 'Free Orbit' : snapshot.sceneTitle}
          </span>
          <input
            type="range"
            min={0}
            max={snapshot.duration}
            step={0.05}
            value={snapshot.time}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            aria-label="Cinematic timeline scrubber"
            className="wonderland-scrubber flex-1 h-4"
          />
          <span className="text-[11px] text-slate-300 tabular-nums whitespace-nowrap shrink-0 font-mono">
            {formatTimecode(snapshot.time)} / {formatTimecode(snapshot.duration)}
          </span>
        </div>

        {/* Action controls row */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPlayPause}
              aria-label={snapshot.isPlaying ? 'Pause cinematic' : 'Play cinematic'}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-300 px-3 text-xs font-semibold text-[#0b1326] hover:bg-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              {snapshot.isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" fill="currentColor" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" fill="currentColor" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onReplay}
              aria-label="Replay cinematic"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#101c38] px-2.5 text-xs font-medium text-slate-200 hover:bg-[#16254a] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSnow}
              aria-pressed={snapshot.snowEnabled}
              aria-label={snapshot.snowEnabled ? 'Disable snow' : 'Enable snow'}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                snapshot.snowEnabled
                  ? 'border-sky-300/40 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25'
                  : 'border-white/10 bg-[#101c38] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              <span>Snow</span>
            </button>

            <button
              type="button"
              onClick={onToggleLights}
              aria-pressed={snapshot.lightsEnabled}
              aria-label={snapshot.lightsEnabled ? 'Disable lights' : 'Enable lights'}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                snapshot.lightsEnabled
                  ? 'border-amber-300/45 bg-amber-300/15 text-amber-100 hover:bg-amber-300/25'
                  : 'border-white/10 bg-[#101c38] text-slate-400 hover:text-slate-200'
              }`}
            >
              {snapshot.lightsEnabled ? (
                <Lightbulb className="h-3.5 w-3.5" />
              ) : (
                <LightbulbOff className="h-3.5 w-3.5" />
              )}
              <span>Lights</span>
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={!audioMuted}
              aria-label={audioMuted ? 'Unmute ambient Christmas chimes and wind' : 'Mute ambient audio'}
              title={audioMuted ? 'Unmute chimes & winter wind (M)' : 'Mute ambient audio (M)'}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                !audioMuted
                  ? 'border-emerald-300/45 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/25'
                  : 'border-white/10 bg-[#101c38] text-slate-400 hover:text-slate-200'
              }`}
            >
              {audioMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>{audioMuted ? 'Muted' : 'Audio'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleReel}
              aria-pressed={snapshot.reelMode}
              aria-label={snapshot.reelMode ? 'Switch to full screen view' : 'Switch to 9:16 Reel view'}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                snapshot.reelMode
                  ? 'border-amber-300/45 bg-amber-300/15 text-amber-100 hover:bg-amber-300/25'
                  : 'border-white/10 bg-[#101c38] text-slate-200 hover:bg-[#16254a]'
              }`}
            >
              {snapshot.reelMode ? (
                <Monitor className="h-3.5 w-3.5" />
              ) : (
                <Smartphone className="h-3.5 w-3.5" />
              )}
              <span>{snapshot.reelMode ? 'Full View' : '9:16 Reel'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFps}
              disabled={snapshot.isRecording}
              aria-label={`Recording frame rate ${snapshot.recordFps} FPS. Click to switch to ${snapshot.recordFps === 30 ? 60 : 30} FPS.`}
              title="Toggle recording frame rate (30 / 60 FPS)"
              className="flex h-8 items-center rounded-lg border border-white/10 bg-[#101c38] px-2.5 text-xs font-medium tabular-nums text-slate-200 hover:bg-[#16254a] hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
            >
              {snapshot.recordFps} FPS
            </button>

            <button
              type="button"
              onClick={onToggleRecord}
              aria-pressed={snapshot.isRecording}
              aria-label={snapshot.isRecording ? 'Stop recording' : 'Record 25 second reel'}
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60 ${
                snapshot.isRecording
                  ? 'border-rose-400/60 bg-rose-500/25 text-rose-100 hover:bg-rose-500/35'
                  : 'border-white/10 bg-[#101c38] text-slate-200 hover:bg-[#16254a]'
              }`}
            >
              {snapshot.isRecording ? (
                <>
                  <Square className="h-3 w-3" fill="currentColor" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Video className="h-3.5 w-3.5" />
                  <span>Record</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onEnterCleanMode}
              aria-label="Hide all UI controls for clean recording"
              title="Clean recording mode (Press H to restore)"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#101c38] px-2.5 text-xs font-medium text-slate-200 hover:bg-[#16254a] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/60"
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clean Mode</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
