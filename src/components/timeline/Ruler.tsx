import React, { useMemo } from 'react';
import { formatTimeShort } from '@/utils/time';

interface RulerProps {
  duration: number;
  pixelsPerSecond: number;
  scrollLeft: number;
}

const Ruler: React.FC<RulerProps> = ({ duration, pixelsPerSecond, scrollLeft }) => {
  const ticks = useMemo(() => {
    const result: { time: number; major: boolean; label: boolean }[] = [];
    
    let interval = 1;
    if (pixelsPerSecond < 10) interval = 10;
    else if (pixelsPerSecond < 25) interval = 5;
    else if (pixelsPerSecond < 50) interval = 2;
    else if (pixelsPerSecond < 100) interval = 1;
    else if (pixelsPerSecond < 200) interval = 0.5;
    else interval = 0.25;
    
    const minorInterval = interval / 5;
    
    for (let t = 0; t <= duration + 10; t += minorInterval) {
      const isMajor = Math.abs(t % interval) < 0.001;
      const isLabel = isMajor && t % interval === 0;
      result.push({ time: t, major: isMajor, label: isLabel });
    }
    
    return result;
  }, [duration, pixelsPerSecond]);

  return (
    <div 
      className="relative h-10 bg-bg-secondary border-b border-border-subtle"
      style={{ width: duration * pixelsPerSecond + 100 }}
    >
      {ticks.map((tick, index) => {
        const left = tick.time * pixelsPerSecond;
        return (
          <div
            key={index}
            className="absolute top-0 flex flex-col items-center"
            style={{ left }}
          >
            <div 
              className={`bg-border ${
                tick.major ? 'w-px h-4' : 'w-px h-2 opacity-50'
              }`}
            />
            {tick.label && (
              <span className="text-xs text-text-muted mt-1 font-mono whitespace-nowrap transform -translate-x-1/2">
                {formatTimeShort(tick.time)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default Ruler;
