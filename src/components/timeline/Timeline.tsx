import React, { useRef, useEffect, useCallback } from 'react';
import { useEditorStore } from '@/stores/editorStore';
import { formatTimeShort } from '@/utils/time';
import Ruler from './Ruler';
import Track from './Track';
import Playhead from './Playhead';

interface TimelineProps {
  height?: number;
}

const Timeline: React.FC<TimelineProps> = ({ height = 300 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollInnerRef = useRef<HTMLDivElement>(null);
  const {
    tracks,
    timeline,
    setZoom,
    setScrollLeft,
    setCurrentTime,
    setPlaying,
    getTotalDuration,
  } = useEditorStore();

  const { zoom, scrollLeft, currentTime, isPlaying } = timeline;

  const pixelsPerSecond = zoom;
  const totalDuration = Math.max(getTotalDuration(), 60);
  const totalWidth = totalDuration * pixelsPerSecond;

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    
    if (e.ctrlKey || e.metaKey) {
      const delta = e.deltaY > 0 ? -10 : 10;
      const newZoom = Math.max(5, Math.min(500, zoom + delta));
      
      const rect = scrollContainerRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = e.clientX - rect.left + scrollLeft;
        const timeAtMouse = mouseX / pixelsPerSecond;
        const newScrollLeft = timeAtMouse * newZoom - (e.clientX - rect.left);
        setZoom(newZoom);
        setScrollLeft(Math.max(0, newScrollLeft));
      }
    } else {
      setScrollLeft(scrollLeft + e.deltaY);
    }
  }, [zoom, scrollLeft, pixelsPerSecond, setZoom, setScrollLeft]);

  const handleRulerClick = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollLeft;
    const time = x / pixelsPerSecond;
    setCurrentTime(time);
  }, [scrollLeft, pixelsPerSecond, setCurrentTime]);

  const handleTrackAreaClick = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left + scrollLeft;
    const time = x / pixelsPerSecond;
    setCurrentTime(time);
  }, [scrollLeft, pixelsPerSecond, setCurrentTime]);

  useEffect(() => {
    if (isPlaying) {
      const fps = useEditorStore.getState().project?.fps ?? 30;
      const frameInterval = 1000 / fps;
      
      let lastTime = performance.now();
      let animationId: number;
      
      const tick = (now: number) => {
        const delta = (now - lastTime) / 1000;
        lastTime = now;
        
        const state = useEditorStore.getState();
        const newTime = state.timeline.currentTime + delta;
        const duration = state.getTotalDuration();
        
        if (newTime >= duration) {
          state.setCurrentTime(duration);
          state.setPlaying(false);
          return;
        }
        
        state.setCurrentTime(newTime);
        animationId = requestAnimationFrame(tick);
      };
      
      animationId = requestAnimationFrame(tick);
      
      return () => cancelAnimationFrame(animationId);
    }
  }, [isPlaying]);

  const tracksHeight = tracks.reduce((sum, t) => sum + t.height + 4, 0);

  useEffect(() => {
    if (scrollInnerRef.current) {
      scrollInnerRef.current.scrollLeft = scrollLeft;
    }
  }, [scrollLeft]);

  return (
    <div 
      ref={containerRef}
      className="flex flex-col w-full bg-bg-secondary border-t border-border-subtle select-none"
      style={{ height }}
    >
      <div className="flex items-center justify-between px-4 py-2 bg-bg-tertiary border-b border-border-subtle">
        <div className="flex items-center gap-4">
          <span className="text-sm text-text-secondary">
            时间轴
          </span>
          <span className="text-xs text-text-muted font-mono">
            {formatTimeShort(currentTime)} / {formatTimeShort(totalDuration)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoom(zoom - 20)}
            className="w-7 h-7 flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-elevated rounded text-sm transition-colors"
          >
            −
          </button>
          <span className="text-xs text-text-muted w-14 text-center">
            {Math.round(zoom)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 20)}
            className="w-7 h-7 flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-elevated rounded text-sm transition-colors"
          >
            +
          </button>
        </div>
      </div>

      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-hidden relative"
        onWheel={handleWheel}
      >
        <div 
          ref={scrollInnerRef}
          className="absolute inset-0 overflow-auto"
          onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        >
          <div style={{ width: totalWidth + 200, minWidth: '100%' }}>
            <div className="flex sticky top-0 z-10 bg-bg-secondary">
              <div className="w-48 flex-shrink-0 bg-bg-tertiary border-r border-border-subtle" />
              <div 
                className="flex-1 relative cursor-pointer bg-bg-secondary"
                onClick={handleRulerClick}
              >
                <Ruler 
                  duration={totalDuration} 
                  pixelsPerSecond={pixelsPerSecond} 
                  scrollLeft={scrollLeft}
                />
              </div>
            </div>

            <div 
              className="relative"
              onClick={handleTrackAreaClick}
              style={{ height: tracksHeight + 16 }}
            >
              <div className="flex">
                <div className="w-48 flex-shrink-0 bg-bg-tertiary border-r border-border-subtle">
                  {tracks.map((track) => (
                    <div
                      key={track.id}
                      className="flex items-center px-3 border-b border-border-subtle"
                      style={{ height: track.height }}
                    >
                      <span className="text-sm text-text-secondary truncate">
                        {track.name}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex-1 relative">
                  {tracks.map((track) => (
                    <Track
                      key={track.id}
                      track={track}
                      pixelsPerSecond={pixelsPerSecond}
                    />
                  ))}
                </div>
              </div>

              <Playhead 
                currentTime={currentTime}
                pixelsPerSecond={pixelsPerSecond}
                tracksHeight={tracksHeight}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Timeline;
