export interface SceneSnapshot {
  time: number;
  duration: number;
  sceneIndex: number;
  sceneTitle: string;
  isPlaying: boolean;
  isExploreMode: boolean;
  snowEnabled: boolean;
  lightsEnabled: boolean;
  reelMode: boolean;
  cleanMode: boolean;
  isRecording: boolean;
  recordFps: 30 | 60;
  titleOpacity: number;
  subtitleOpacity: number;
  ready: boolean;
  webglError: string | null;
}

export interface WonderlandController {
  play: () => void;
  pause: () => void;
  replay: () => void;
  seek: (seconds: number) => void;
  setSnowEnabled: (enabled: boolean) => void;
  setLightsEnabled: (enabled: boolean) => void;
  setReelMode: (enabled: boolean) => void;
  setRecordFps: (fps: 30 | 60) => void;
  setExploreMode: (enabled: boolean) => void;
  startRecording: () => Promise<boolean>;
  stopRecording: () => void;
  resetCamera: () => void;
  dispose: () => void;
}
