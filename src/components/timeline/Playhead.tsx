import React from 'react';

interface PlayheadProps {
  currentTime: number;
  pixelsPerSecond: number;
  tracksHeight: number;
}

const Playhead: React.FC<PlayheadProps> = ({
  currentTime,
  pixelsPerSecond,
  tracksHeight,
}) => {
  const left = currentTime * pixelsPerSecond;

  return (
    <div
      className="absolute top-0 bottom-0 z-20 pointer-events-none"
      style={{ left }}
    >
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1">
        <svg width="16" height="12" viewBox="0 0 16 12" className="drop-shadow-lg">
          <polygon
            points="0,0 16,0 8,12"
            fill="#00f0ff"
            stroke="#fff"
            strokeWidth="1"
          />
        </svg>
      </div>

      <div
        className="absolute top-2 left-1/2 w-0.5 h-full"
        style={{
          background: 'linear-gradient(to bottom, #00f0ff, transparent)',
          boxShadow: '0 0 8px rgba(0, 240, 255, 0.5)',
          height: tracksHeight + 40,
        }}
      />
    </div>
  );
};

export default Playhead;
