import React, { useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Maximize2 } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { formatTimeShort } from '@/utils/time';

const PlayControls: React.FC = () => {
  const { timeline, setPlaying, setCurrentTime, getTotalDuration, project } = useEditorStore();
  const { currentTime, isPlaying } = timeline;

  const totalDuration = getTotalDuration();
  const fps = project?.fps ?? 30;

  const togglePlay = useCallback(() => {
    setPlaying(!isPlaying);
  }, [isPlaying, setPlaying]);

  const skipBack = useCallback(() => {
    const newTime = Math.max(0, currentTime - 5);
    setCurrentTime(newTime);
  }, [currentTime, setCurrentTime]);

  const skipForward = useCallback(() => {
    const newTime = Math.min(totalDuration, currentTime + 5);
    setCurrentTime(newTime);
  }, [currentTime, totalDuration, setCurrentTime]);

  const frameBack = useCallback(() => {
    const newTime = Math.max(0, currentTime - 1 / fps);
    setCurrentTime(newTime);
  }, [currentTime, fps, setCurrentTime]);

  const frameForward = useCallback(() => {
    const newTime = Math.min(totalDuration, currentTime + 1 / fps);
    setCurrentTime(newTime);
  }, [currentTime, fps, totalDuration, setCurrentTime]);

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseFloat(e.target.value);
      setCurrentTime(value);
    },
    [setCurrentTime]
  );

  const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div className="bg-gradient-to-t from-black/90 via-black/70 to-transparent px-4 py-3">
      <div className="mb-2">
        <div className="relative h-1.5 bg-white/20 rounded-full overflow-hidden group">
          <div
            className="absolute left-0 top-0 h-full bg-accent-cyan rounded-full"
            style={{ width: `${progress}%` }}
          />
          <input
            type="range"
            min={0}
            max={totalDuration || 100}
            step={0.01}
            value={currentTime}
            onChange={handleSeek}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <span className="text-xs text-white/80 font-mono">
            {formatTimeShort(currentTime)}
          </span>
          <span className="text-xs text-white/40">/</span>
          <span className="text-xs text-white/60 font-mono">
            {formatTimeShort(totalDuration)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={skipBack}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="后退 5 秒"
          >
            <SkipBack size={16} />
          </button>
          
          <button
            onClick={frameBack}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="上一帧"
          >
            <span className="text-xs font-bold">⟨</span>
          </button>

          <button
            onClick={togglePlay}
            className="p-2.5 mx-1 bg-accent-cyan text-bg-primary rounded-full hover:bg-accent-cyan/90 transition-colors"
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>

          <button
            onClick={frameForward}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="下一帧"
          >
            <span className="text-xs font-bold">⟩</span>
          </button>

          <button
            onClick={skipForward}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="前进 5 秒"
          >
            <SkipForward size={16} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors">
            <Volume2 size={16} />
          </button>
          <button className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded transition-colors">
            <Maximize2 size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlayControls;
