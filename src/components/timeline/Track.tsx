import React, { useCallback, useRef } from 'react';
import type { Track as TrackType } from '@/types';
import Clip from './Clip';
import { useEditorStore } from '@/stores/editorStore';

interface TrackProps {
  track: TrackType;
  pixelsPerSecond: number;
}

const Track: React.FC<TrackProps> = ({ track, pixelsPerSecond }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const addClip = useEditorStore((state) => state.addClip);
  const selectClip = useEditorStore((state) => state.selectClip);
  const selectedClipId = useEditorStore((state) => state.timeline.selectedClipId);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const mediaId = e.dataTransfer.getData('mediaId');
      const rect = trackRef.current?.getBoundingClientRect();
      
      if (mediaId && rect) {
        const x = e.clientX - rect.left;
        const startTime = x / pixelsPerSecond;
        addClip(track.id, mediaId, startTime);
      }
    },
    [track.id, pixelsPerSecond, addClip]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleTrackClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        selectClip(null);
      }
    },
    [selectClip]
  );

  const getTrackColor = (type: string) => {
    switch (type) {
      case 'video':
        return 'bg-accent-purple/10';
      case 'audio':
        return 'bg-accent-cyan/10';
      case 'subtitle':
        return 'bg-accent-orange/10';
      default:
        return 'bg-bg-tertiary';
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative border-b border-border-subtle ${getTrackColor(track.type)} ${
        track.locked ? 'opacity-60' : ''
      }`}
      style={{ height: track.height }}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={handleTrackClick}
    >
      {track.clips.map((clip) => (
        <Clip
          key={clip.id}
          clip={clip}
          trackType={track.type}
          pixelsPerSecond={pixelsPerSecond}
          isSelected={selectedClipId === clip.id}
          isLocked={track.locked}
        />
      ))}
    </div>
  );
};

export default Track;
