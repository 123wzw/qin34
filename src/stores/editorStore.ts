import { create } from 'zustand';
import type { Project, MediaItem, Track, Clip, Transition, TimelineState, Keyframe, KeyframeProperty } from '@/types';
import { generateId, clamp, snapToFrame, getNextFrameTime } from '@/utils/time';

interface EditorState {
  project: Project | null;
  mediaItems: MediaItem[];
  tracks: Track[];
  transitions: Transition[];
  keyframes: Keyframe[];
  timeline: TimelineState;
  setProject: (project: Project) => void;
  addMediaItem: (item: Omit<MediaItem, 'id' | 'createdAt'>) => MediaItem;
  removeMediaItem: (id: string) => void;
  addTrack: (type: Track['type'], name: string) => void;
  removeTrack: (trackId: string) => void;
  addClip: (trackId: string, mediaId: string, startTime: number) => Clip | null;
  removeClip: (clipId: string) => void;
  updateClip: (clipId: string, updates: Partial<Clip>) => void;
  splitClip: (clipId: string, time: number) => void;
  setCurrentTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setZoom: (zoom: number) => void;
  setScrollLeft: (scroll: number) => void;
  selectClip: (clipId: string | null) => void;
  addTransition: (fromClipId: string, toClipId: string, type: Transition['type'], duration: number) => void;
  removeTransition: (transitionId: string) => void;
  addKeyframe: (clipId: string, time: number, property: KeyframeProperty, value: number, easing?: Keyframe['easing']) => Keyframe;
  removeKeyframe: (keyframeId: string) => void;
  updateKeyframe: (keyframeId: string, updates: Partial<Keyframe>) => void;
  getClipKeyframes: (clipId: string) => Keyframe[];
  getTotalDuration: () => number;
  loadProject: (project: Project, tracks: Track[], mediaItems: MediaItem[]) => void;
  getTrackClips: (trackId: string) => Clip[];
  checkClipCollision: (trackId: string, clipId: string, newStart: number, newEnd: number) => boolean;
  moveClipSafe: (clipId: string, newStart: number, newEnd: number) => { success: boolean; actualStart?: number; actualEnd?: number };
  resizeClipSafe: (clipId: string, edge: 'left' | 'right', newPosition: number) => { success: boolean; actualPosition?: number };
  sortTrackClips: (trackId: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  mediaItems: [],
  tracks: [],
  transitions: [],
  keyframes: [],
  timeline: {
    currentTime: 0,
    isPlaying: false,
    zoom: 50,
    scrollLeft: 0,
    selectedClipId: null,
    selectedTrackId: null,
  },

  setProject: (project) => set({ project }),

  addMediaItem: (item) => {
    const newItem: MediaItem = {
      ...item,
      id: generateId(),
      createdAt: Date.now(),
    };
    set((state) => ({ mediaItems: [...state.mediaItems, newItem] }));
    return newItem;
  },

  removeMediaItem: (id) => {
    set((state) => ({
      mediaItems: state.mediaItems.filter((m) => m.id !== id),
    }));
  },

  addTrack: (type, name) => {
    const newTrack: Track = {
      id: generateId(),
      type,
      name,
      clips: [],
      locked: false,
      muted: false,
      height: type === 'video' ? 80 : type === 'audio' ? 60 : 50,
    };
    set((state) => ({ tracks: [...state.tracks, newTrack] }));
  },

  removeTrack: (trackId) => {
    set((state) => ({
      tracks: state.tracks.filter((t) => t.id !== trackId),
      transitions: state.transitions.filter(
        (tr) =>
          state.tracks
            .find((t) => t.id === trackId)
            ?.clips.every((c) => c.id !== tr.fromClipId && c.id !== tr.toClipId) ?? true
      ),
    }));
  },

  addClip: (trackId, mediaId, startTime) => {
    const state = get();
    const media = state.mediaItems.find((m) => m.id === mediaId);
    const track = state.tracks.find((t) => t.id === trackId);
    
    if (!media || !track || track.locked) return null;

    const fps = state.project?.fps ?? 30;
    const duration = media.duration || 10;
    let start = snapToFrame(startTime, fps);
    let end = snapToFrame(start + duration, fps);

    const otherClips = state.getTrackClips(trackId);
    for (const other of otherClips) {
      if (start < other.end && end > other.start) {
        if (start < other.start) {
          start = other.end;
          end = snapToFrame(start + duration, fps);
        } else {
          start = other.end;
          end = snapToFrame(start + duration, fps);
        }
      }
    }

    if (start < 0) {
      start = 0;
      end = snapToFrame(duration, fps);
    }

    const newClip: Clip = {
      id: generateId(),
      trackId,
      mediaId,
      start,
      end,
      offset: 0,
      speed: 1,
      opacity: 1,
      volume: 1,
      name: media.name,
      transform: {
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        opacity: 1,
      },
    };

    set((s) => ({
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? { ...t, clips: [...t.clips, newClip].sort((a, b) => a.start - b.start) }
          : t
      ),
    }));

    return newClip;
  },

  removeClip: (clipId) => {
    set((state) => ({
      tracks: state.tracks.map((t) => ({
        ...t,
        clips: t.clips.filter((c) => c.id !== clipId),
      })),
      transitions: state.transitions.filter(
        (tr) => tr.fromClipId !== clipId && tr.toClipId !== clipId
      ),
      timeline: {
        ...state.timeline,
        selectedClipId: state.timeline.selectedClipId === clipId ? null : state.timeline.selectedClipId,
      },
    }));
  },

  updateClip: (clipId, updates) => {
    set((state) => ({
      tracks: state.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) =>
          c.id === clipId ? { ...c, ...updates } : c
        ),
      })),
    }));
  },

  splitClip: (clipId, time) => {
    const state = get();
    const fps = state.project?.fps ?? 30;
    const splitTime = snapToFrame(time, fps);
    const rightStartTime = getNextFrameTime(splitTime, fps);

    let leftClip: Clip | null = null;
    let rightClip: Clip | null = null;
    let targetTrackId: string | null = null;

    set((s) => ({
      tracks: s.tracks.map((t) => {
        const newClips: Clip[] = [];
        for (const clip of t.clips) {
          if (clip.id === clipId && splitTime > clip.start && splitTime < clip.end) {
            targetTrackId = t.id;
            const splitOffset = rightStartTime - clip.start + clip.offset;
            leftClip = {
              ...clip,
              id: generateId(),
              end: splitTime,
            };
            rightClip = {
              ...clip,
              id: generateId(),
              start: rightStartTime,
              offset: splitOffset,
            };
            newClips.push(leftClip, rightClip);
          } else {
            newClips.push(clip);
          }
        }
        newClips.sort((a, b) => a.start - b.start);
        return { ...t, clips: newClips };
      }),
    }));

    if (rightClip) {
      setTimeout(() => {
        get().selectClip(rightClip!.id);
      }, 0);
    }
  },

  setCurrentTime: (time) => {
    const state = get();
    const fps = state.project?.fps ?? 30;
    const duration = get().getTotalDuration();
    const clamped = clamp(snapToFrame(time, fps), 0, duration);
    set((s) => ({ timeline: { ...s.timeline, currentTime: clamped } }));
  },

  setPlaying: (playing) => {
    set((s) => ({ timeline: { ...s.timeline, isPlaying: playing } }));
  },

  setZoom: (zoom) => {
    set((s) => ({ timeline: { ...s.timeline, zoom: clamp(zoom, 5, 500) } }));
  },

  setScrollLeft: (scroll) => {
    set((s) => ({ timeline: { ...s.timeline, scrollLeft: Math.max(0, scroll) } }));
  },

  selectClip: (clipId) => {
    set((s) => ({ timeline: { ...s.timeline, selectedClipId: clipId } }));
  },

  addTransition: (fromClipId, toClipId, type, duration) => {
    const transition: Transition = {
      id: generateId(),
      type,
      duration,
      fromClipId,
      toClipId,
    };
    set((s) => ({ transitions: [...s.transitions, transition] }));
  },

  removeTransition: (transitionId) => {
    set((s) => ({
      transitions: s.transitions.filter((t) => t.id !== transitionId),
    }));
  },

  addKeyframe: (clipId, time, property, value, easing = 'linear') => {
    const state = get();
    const fps = state.project?.fps ?? 30;
    const snappedTime = snapToFrame(time, fps);
    const easingValue = easing as Keyframe['easing'];

    const existingKeyframe = state.keyframes.find(
      (k) => k.clipId === clipId && k.property === property && Math.abs(k.time - snappedTime) < 0.001
    );

    if (existingKeyframe) {
      const updated: Keyframe = { ...existingKeyframe, value, easing: easingValue };
      set((s) => ({
        keyframes: s.keyframes.map((k) =>
          k.id === existingKeyframe.id ? updated : k
        ),
      }));
      return updated;
    }

    const keyframe: Keyframe = {
      id: generateId(),
      clipId,
      time: snappedTime,
      property,
      value,
      easing: easingValue,
    };

    set((s) => ({
      keyframes: [...s.keyframes, keyframe].sort((a, b) => a.time - b.time),
    }));

    return keyframe;
  },

  removeKeyframe: (keyframeId) => {
    set((s) => ({
      keyframes: s.keyframes.filter((k) => k.id !== keyframeId),
    }));
  },

  updateKeyframe: (keyframeId, updates) => {
    set((s) => ({
      keyframes: s.keyframes
        .map((k) => (k.id === keyframeId ? { ...k, ...updates } : k))
        .sort((a, b) => a.time - b.time),
    }));
  },

  getClipKeyframes: (clipId) => {
    return get().keyframes.filter((k) => k.clipId === clipId);
  },

  getTotalDuration: () => {
    const state = get();
    let maxEnd = 0;
    for (const track of state.tracks) {
      for (const clip of track.clips) {
        if (clip.end > maxEnd) maxEnd = clip.end;
      }
    }
    return maxEnd;
  },

  getTrackClips: (trackId) => {
    const state = get();
    const track = state.tracks.find((t) => t.id === trackId);
    return track ? [...track.clips].sort((a, b) => a.start - b.start) : [];
  },

  checkClipCollision: (trackId, clipId, newStart, newEnd) => {
    const clips = get().getTrackClips(trackId);
    for (const clip of clips) {
      if (clip.id === clipId) continue;
      if (newStart < clip.end && newEnd > clip.start) {
        return true;
      }
    }
    return false;
  },

  moveClipSafe: (clipId, newStart, newEnd) => {
    const state = get();
    const clip = state.tracks
      .flatMap((t) => t.clips)
      .find((c) => c.id === clipId);
    
    if (!clip) return { success: false };

    const trackId = clip.trackId;
    const fps = state.project?.fps ?? 30;
    const duration = clip.end - clip.start;
    
    let actualStart = snapToFrame(newStart, fps);
    let actualEnd = snapToFrame(newEnd, fps);
    
    actualStart = Math.max(0, actualStart);
    actualEnd = actualStart + duration;

    const otherClips = state.getTrackClips(trackId).filter((c) => c.id !== clipId);
    
    for (const other of otherClips) {
      if (actualStart < other.end && actualEnd > other.start) {
        if (other.end <= actualStart) continue;
        
        if (actualStart < other.start) {
          actualStart = other.start - duration;
          if (actualStart < 0) {
            actualStart = 0;
          }
          actualEnd = actualStart + duration;
        } else {
          actualStart = other.end;
          actualEnd = actualStart + duration;
        }
        
        if (state.checkClipCollision(trackId, clipId, actualStart, actualEnd)) {
          return { success: false };
        }
      }
    }

    if (actualStart < 0) {
      actualStart = 0;
      actualEnd = duration;
    }

    set((s) => ({
      tracks: s.tracks.map((t) => ({
        ...t,
        clips: t.clips
          .map((c) =>
            c.id === clipId ? { ...c, start: actualStart, end: actualEnd } : c
          )
          .sort((a, b) => a.start - b.start),
      })),
    }));
    return { success: true, actualStart, actualEnd };
  },

  resizeClipSafe: (clipId, edge, newPosition) => {
    const state = get();
    const clip = state.tracks
      .flatMap((t) => t.clips)
      .find((c) => c.id === clipId);
    
    if (!clip) return { success: false };

    const trackId = clip.trackId;
    const fps = state.project?.fps ?? 30;
    let actualPosition = snapToFrame(newPosition, fps);
    const minDuration = 1 / fps;

    if (edge === 'left') {
      actualPosition = clamp(actualPosition, 0, clip.end - minDuration);
      
      const otherClips = state.getTrackClips(trackId).filter((c) => c.id !== clipId);
      for (const other of otherClips) {
        if (other.end <= clip.start) {
          if (actualPosition < other.end) {
            actualPosition = other.end;
            break;
          }
        }
      }
      
      const newOffset = clip.offset + (actualPosition - clip.start);
      set((s) => ({
        tracks: s.tracks.map((t) => ({
          ...t,
          clips: t.clips
            .map((c) =>
              c.id === clipId
                ? { ...c, start: actualPosition, offset: Math.max(0, newOffset) }
                : c
            )
            .sort((a, b) => a.start - b.start),
        })),
      }));
    } else {
      actualPosition = Math.max(actualPosition, clip.start + minDuration);
      
      const otherClips = state.getTrackClips(trackId).filter((c) => c.id !== clipId);
      for (const other of otherClips) {
        if (other.start >= clip.end) {
          if (actualPosition > other.start) {
            actualPosition = other.start;
            break;
          }
        }
      }
      
      set((s) => ({
        tracks: s.tracks.map((t) => ({
          ...t,
          clips: t.clips
            .map((c) => (c.id === clipId ? { ...c, end: actualPosition } : c))
            .sort((a, b) => a.start - b.start),
        })),
      }));
    }

    return { success: true, actualPosition };
  },

  sortTrackClips: (trackId) => {
    set((state) => ({
      tracks: state.tracks.map((t) =>
        t.id === trackId
          ? { ...t, clips: [...t.clips].sort((a, b) => a.start - b.start) }
          : t
      ),
    }));
  },

  loadProject: (project, tracks, mediaItems) => {
    set({
      project,
      tracks,
      mediaItems,
      transitions: [],
      timeline: {
        currentTime: 0,
        isPlaying: false,
        zoom: 50,
        scrollLeft: 0,
        selectedClipId: null,
        selectedTrackId: null,
      },
    });
  },
}));
