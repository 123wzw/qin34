import React, { useRef, useState, useCallback, useMemo } from 'react';
import type { Clip as ClipType, TrackType } from '@/types';
import { useEditorStore } from '@/stores/editorStore';
import { generateWaveformData } from '@/utils/time';

interface ClipProps {
  clip: ClipType;
  trackType: TrackType;
  pixelsPerSecond: number;
  isSelected: boolean;
  isLocked: boolean;
}

type DragMode = 'move' | 'resize-left' | 'resize-right' | null;

const Clip: React.FC<ClipProps> = ({
  clip,
  trackType,
  pixelsPerSecond,
  isSelected,
  isLocked,
}) => {
  const clipRef = useRef<HTMLDivElement>(null);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartStart, setDragStartStart] = useState(0);
  const [dragStartEnd, setDragStartEnd] = useState(0);

  const moveClipSafe = useEditorStore((state) => state.moveClipSafe);
  const resizeClipSafe = useEditorStore((state) => state.resizeClipSafe);
  const selectClip = useEditorStore((state) => state.selectClip);
  const removeClip = useEditorStore((state) => state.removeClip);
  const splitClip = useEditorStore((state) => state.splitClip);

  const left = clip.start * pixelsPerSecond;
  const width = (clip.end - clip.start) * pixelsPerSecond;

  const waveformData = useMemo(() => {
    if (trackType !== 'audio') return [];
    
    const bars = Math.max(10, Math.floor(width / 8));
    const duration = clip.end - clip.start;
    const speed = clip.speed || 1;
    
    return generateWaveformData(
      clip.mediaId,
      clip.offset,
      duration * speed,
      bars
    );
  }, [trackType, clip.mediaId, clip.offset, clip.start, clip.end, clip.speed, width]);

  const getClipColor = () => {
    if (!isSelected) {
      switch (trackType) {
        case 'video':
          return 'bg-gradient-to-b from-accent-purple/60 to-accent-purple/40 border-accent-purple';
        case 'audio':
          return 'bg-gradient-to-b from-accent-cyan/60 to-accent-cyan/40 border-accent-cyan';
        case 'subtitle':
          return 'bg-gradient-to-b from-accent-orange/60 to-accent-orange/40 border-accent-orange';
        default:
          return 'bg-gradient-to-b from-gray-500/60 to-gray-500/40 border-gray-500';
      }
    }
    return 'bg-gradient-to-b from-white/30 to-white/20 border-white shadow-glow-cyan';
  };

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, mode: DragMode) => {
      if (isLocked) return;
      e.stopPropagation();
      e.preventDefault();
      
      setDragMode(mode);
      setDragStartX(e.clientX);
      setDragStartStart(clip.start);
      setDragStartEnd(clip.end);
      selectClip(clip.id);
    },
    [clip, isLocked, selectClip]
  );

  React.useEffect(() => {
    if (!dragMode) return;

    let rafId: number | null = null;
    let lastDeltaX = 0;

    const handleMouseMove = (e: MouseEvent) => {
      lastDeltaX = e.clientX - dragStartX;
      
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          const deltaTime = lastDeltaX / pixelsPerSecond;

          if (dragMode === 'move') {
            const newStart = dragStartStart + deltaTime;
            const newEnd = dragStartEnd + deltaTime;
            moveClipSafe(clip.id, newStart, newEnd);
          } else if (dragMode === 'resize-left') {
            const newLeftEdge = dragStartStart + deltaTime;
            resizeClipSafe(clip.id, 'left', newLeftEdge);
          } else if (dragMode === 'resize-right') {
            const newRightEdge = dragStartEnd + deltaTime;
            resizeClipSafe(clip.id, 'right', newRightEdge);
          }
          
          rafId = null;
        });
      }
    };

    const handleMouseUp = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      setDragMode(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [dragMode, dragStartX, dragStartStart, dragStartEnd, pixelsPerSecond, clip.id, moveClipSafe, resizeClipSafe]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      
      const action = window.prompt('操作：1.删除 2.分割');
      if (action === '1') {
        removeClip(clip.id);
      } else if (action === '2') {
        const rect = clipRef.current?.getBoundingClientRect();
        if (rect) {
          const x = e.clientX - rect.left;
          const time = clip.start + x / pixelsPerSecond;
          splitClip(clip.id, time);
        }
      }
    },
    [clip, pixelsPerSecond, removeClip, splitClip]
  );

  return (
    <div
      ref={clipRef}
      className={`absolute top-1 bottom-1 rounded border ${getClipColor()} cursor-move overflow-hidden transition-shadow ${
        isLocked ? 'cursor-not-allowed' : ''
      }`}
      style={{
        left,
        width: Math.max(width, 4),
      }}
      onMouseDown={(e) => handleMouseDown(e, 'move')}
      onContextMenu={handleContextMenu}
    >
      <div className="absolute inset-0 flex items-center px-2 z-10">
        <span className="text-xs text-white/90 font-medium truncate drop-shadow">
          {clip.name || clip.mediaId}
        </span>
      </div>

      <div
        className={`absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize z-20 ${
          dragMode === 'resize-left' ? 'bg-white' : 'bg-white/30'
        } hover:bg-white/60 transition-colors`}
        onMouseDown={(e) => handleMouseDown(e, 'resize-left')}
      />

      <div
        className={`absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize z-20 ${
          dragMode === 'resize-right' ? 'bg-white' : 'bg-white/30'
        } hover:bg-white/60 transition-colors`}
        onMouseDown={(e) => handleMouseDown(e, 'resize-right')}
      />

      {trackType === 'audio' && (
        <div className="absolute inset-0 flex items-end justify-around px-1 pb-1 pt-6 opacity-40">
          {waveformData.map((height, i) => (
            <div
              key={i}
              className="w-0.5 bg-white rounded-full"
              style={{ height: `${height * 100}%` }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Clip;
