export function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  
  if (hrs > 0) {
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
}

export function formatTimeShort(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function timeToFrames(time: number, fps: number): number {
  return Math.round(time * fps);
}

export function framesToTime(frames: number, fps: number): number {
  return frames / fps;
}

export function snapToFrame(time: number, fps: number): number {
  return Math.round(time * fps) / fps;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}

export function seededRandom(seed: string): () => number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  
  return function() {
    hash = Math.sin(hash) * 10000;
    return hash - Math.floor(hash);
  };
}

export function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export function generateWaveformValue(mediaId: string, time: number): number {
  const seed = hashString(mediaId);
  
  const freq1 = 2.5 + (seed % 100) / 50;
  const freq2 = 5.3 + ((seed >> 3) % 100) / 40;
  const freq3 = 11.7 + ((seed >> 7) % 100) / 30;
  const freq4 = 23.1 + ((seed >> 11) % 100) / 20;
  
  const noiseFreq = 50 + (seed % 100);
  
  const noise = (Math.sin(time * noiseFreq + seed) * 0.5 + 0.5) * 0.3;
  
  const wave1 = Math.sin(time * freq1 * Math.PI * 2) * 0.3;
  const wave2 = Math.sin(time * freq2 * Math.PI * 2 + seed * 0.1) * 0.25;
  const wave3 = Math.sin(time * freq3 * Math.PI * 2 + seed * 0.3) * 0.15;
  const wave4 = Math.sin(time * freq4 * Math.PI * 2 + seed * 0.5) * 0.1;
  
  let amplitude = 0.6 + noise * 0.4;
  const env = 0.5 + 0.5 * Math.sin(time * 0.3 + seed * 0.01);
  amplitude *= env;
  
  const value = (wave1 + wave2 + wave3 + wave4 + noise * 0.2) * amplitude;
  return Math.abs(value) * 0.7 + 0.15;
}

export function generateWaveformData(
  mediaId: string,
  startTime: number,
  duration: number,
  numBars: number
): number[] {
  const barDuration = duration / numBars;
  const result: number[] = [];
  
  for (let i = 0; i < numBars; i++) {
    const t = startTime + i * barDuration + barDuration / 2;
    result.push(generateWaveformValue(mediaId, t));
  }
  
  return result;
}

export function getNextFrameTime(time: number, fps: number): number {
  const frame = Math.floor(time * fps);
  return (frame + 1) / fps;
}

export function getPrevFrameTime(time: number, fps: number): number {
  const frame = Math.ceil(time * fps);
  return (frame - 1) / fps;
}
