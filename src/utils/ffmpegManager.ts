import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import type { FrameData } from '@/types';

interface CacheEntry {
  frame: FrameData;
  lastUsed: number;
}

export class FrameCache {
  private cache: Map<string, CacheEntry> = new Map();
  private maxSize: number;

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize;
  }

  private getKey(mediaId: string, time: number): string {
    return `${mediaId}_${time.toFixed(3)}`;
  }

  public get(mediaId: string, time: number): FrameData | null {
    const key = this.getKey(mediaId, time);
    const entry = this.cache.get(key);
    if (entry) {
      entry.lastUsed = Date.now();
      return entry.frame;
    }
    return null;
  }

  public put(mediaId: string, time: number, frame: FrameData): void {
    const key = this.getKey(mediaId, time);
    
    if (this.cache.size >= this.maxSize) {
      this.evictOldest();
    }
    
    this.cache.set(key, {
      frame,
      lastUsed: Date.now(),
    });
  }

  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastUsed < oldestTime) {
        oldestTime = entry.lastUsed;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  public clear(): void {
    this.cache.clear();
  }

  public getSize(): number {
    return this.cache.size;
  }
}

export class FFmpegManager {
  private ffmpeg: FFmpeg;
  private initialized: boolean = false;
  private loading: boolean = false;
  private frameCache: FrameCache;
  private mediaFiles: Map<string, string> = new Map();

  constructor() {
    this.ffmpeg = new FFmpeg();
    this.frameCache = new FrameCache(100);
  }

  public async init(): Promise<void> {
    if (this.initialized || this.loading) return;
    
    this.loading = true;
    
    try {
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
      
      await this.ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      
      this.initialized = true;
    } catch (error) {
      console.error('FFmpeg init failed:', error);
      throw error;
    } finally {
      this.loading = false;
    }
  }

  public isReady(): boolean {
    return this.initialized;
  }

  public async loadMedia(mediaId: string, file: File | string): Promise<void> {
    if (!this.initialized) {
      await this.init();
    }

    const fileName = `input_${mediaId}`;
    
    if (typeof file === 'string') {
      const response = await fetch(file);
      const data = await response.arrayBuffer();
      await this.ffmpeg.writeFile(fileName, new Uint8Array(data));
    } else {
      await this.ffmpeg.writeFile(fileName, await fetchFile(file));
    }
    
    this.mediaFiles.set(mediaId, fileName);
  }

  public async extractFrame(
    mediaId: string,
    time: number,
    width: number = 640,
    height: number = 360
  ): Promise<FrameData | null> {
    const cached = this.frameCache.get(mediaId, time);
    if (cached) {
      return cached;
    }

    const inputFile = this.mediaFiles.get(mediaId);
    if (!inputFile) {
      return null;
    }

    if (!this.initialized) {
      return null;
    }

    try {
      const outputFile = `frame_${mediaId}_${time.toFixed(3)}.png`;
      
      await this.ffmpeg.exec([
        '-ss', time.toFixed(3),
        '-i', inputFile,
        '-vframes', '1',
        '-s', `${width}x${height}`,
        '-f', 'image2',
        outputFile,
      ]);

      const data = await this.ffmpeg.readFile(outputFile);
      const blob = new Blob([data], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      
      const imageData = await this.loadImageData(url, width, height);
      URL.revokeObjectURL(url);
      
      const frameData: FrameData = {
        imageData,
        timestamp: time,
        width,
        height,
      };
      
      this.frameCache.put(mediaId, time, frameData);
      
      try {
        await this.ffmpeg.deleteFile(outputFile);
      } catch {}
      
      return frameData;
    } catch (error) {
      console.error('Extract frame failed:', error);
      return null;
    }
  }

  private async loadImageData(url: string, width: number, height: number): Promise<ImageData> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(ctx.getImageData(0, 0, width, height));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  public async getMediaInfo(mediaId: string): Promise<{ duration: number; width: number; height: number; fps: number } | null> {
    const inputFile = this.mediaFiles.get(mediaId);
    if (!inputFile || !this.initialized) {
      return null;
    }

    try {
      await this.ffmpeg.exec(['-i', inputFile, '-f', 'null', '-']);
      
      return {
        duration: 0,
        width: 0,
        height: 0,
        fps: 30,
      };
    } catch {
      return null;
    }
  }

  public async preloadFrames(
    mediaId: string,
    startTime: number,
    count: number,
    fps: number = 30
  ): Promise<void> {
    for (let i = 0; i < count; i++) {
      const time = startTime + i / fps;
      await this.extractFrame(mediaId, time);
    }
  }

  public clearCache(): void {
    this.frameCache.clear();
  }

  public dispose(): void {
    this.frameCache.clear();
    this.mediaFiles.clear();
    this.initialized = false;
  }
}

export const ffmpegManager = new FFmpegManager();
