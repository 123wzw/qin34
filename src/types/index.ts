export interface Project {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  duration: number;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string;
}

export type MediaType = 'video' | 'audio' | 'image' | 'subtitle';

export interface MediaItem {
  id: string;
  name: string;
  type: MediaType;
  url: string;
  duration: number;
  width?: number;
  height?: number;
  fps?: number;
  size?: number;
  createdAt: number;
}

export type TrackType = 'video' | 'audio' | 'subtitle';

export interface Track {
  id: string;
  type: TrackType;
  name: string;
  clips: Clip[];
  locked: boolean;
  muted: boolean;
  height: number;
}

export interface ClipTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export type KeyframeProperty = keyof ClipTransform;

export interface Keyframe {
  id: string;
  clipId: string;
  time: number;
  property: KeyframeProperty;
  value: number;
  easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface Clip {
  id: string;
  trackId: string;
  mediaId: string;
  start: number;
  end: number;
  offset: number;
  speed: number;
  opacity: number;
  volume: number;
  name?: string;
  transform: ClipTransform;
}

export type TransitionType = 'fade' | 'dissolve' | 'wipe';

export interface Transition {
  id: string;
  type: TransitionType;
  duration: number;
  fromClipId: string;
  toClipId: string;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
  style?: SubtitleStyle;
}

export interface SubtitleStyle {
  fontSize?: number;
  fontColor?: string;
  backgroundColor?: string;
  position?: 'top' | 'center' | 'bottom';
}

export interface TimelineState {
  currentTime: number;
  isPlaying: boolean;
  zoom: number;
  scrollLeft: number;
  selectedClipId: string | null;
  selectedTrackId: string | null;
}

export interface ExportSettings {
  format: 'mp4' | 'webm' | 'mov';
  resolution: '1080p' | '720p' | '480p' | 'custom';
  width?: number;
  height?: number;
  bitrate: string;
  fps: number;
}

export type ExportStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface ExportTask {
  id: string;
  projectId: string;
  status: ExportStatus;
  progress: number;
  settings: ExportSettings;
  createdAt: number;
  completedAt?: number;
  downloadUrl?: string;
  error?: string;
}

export interface FrameData {
  imageData: ImageData;
  timestamp: number;
  width: number;
  height: number;
}

export interface GLTexture {
  texture: WebGLTexture;
  width: number;
  height: number;
}
