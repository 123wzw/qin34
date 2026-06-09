import ThumbnailWorker from '@/workers/thumbnailWorker?worker';

export interface ThumbnailCallback {
  (index: number, imageData: ImageData): void;
}

export interface ThumbnailJob {
  mediaId: string;
  video: HTMLVideoElement;
  times: number[];
  width: number;
  height: number;
  onProgress: (index: number, imageData: ImageData) => void;
  onComplete: () => void;
  onError?: (error: Error) => void;
}

interface CacheEntry {
  imageData: ImageData;
  lastUsed: number;
}

export class ThumbnailGenerator {
  private worker: Worker | null = null;
  private cache: Map<string, CacheEntry> = new Map();
  private maxCacheSize: number;
  private pendingRequests: Map<string, ThumbnailJob> = new Map();
  private isProcessing: boolean = false;
  private jobQueue: ThumbnailJob[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  constructor(maxCacheSize: number = 200) {
    this.maxCacheSize = maxCacheSize;
    this.initWorker();
  }

  private initWorker(): void {
    this.worker = new ThumbnailWorker();
    this.worker.onmessage = this.handleWorkerMessage.bind(this);
    this.worker.onerror = this.handleWorkerError.bind(this);
  }

  private handleWorkerMessage(e: MessageEvent): void {
    const data = e.data;
    
    if (data.type === 'batchResult') {
      // Handle batch results
    }
  }

  private handleWorkerError(error: ErrorEvent): void {
    console.error('Thumbnail worker error:', error);
  }

  private getCanvas(): HTMLCanvasElement {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    return this.canvas;
  }

  private getCacheKey(mediaId: string, time: number, width: number, height: number): string {
    return `${mediaId}_${time.toFixed(3)}_${width}x${height}`;
  }

  public getCachedThumbnail(mediaId: string, time: number, width: number, height: number): ImageData | null {
    const key = this.getCacheKey(mediaId, time, width, height);
    const entry = this.cache.get(key);
    if (entry) {
      entry.lastUsed = Date.now();
      return entry.imageData;
    }
    return null;
  }

  private cacheThumbnail(mediaId: string, time: number, width: number, height: number, imageData: ImageData): void {
    const key = this.getCacheKey(mediaId, time, width, height);
    
    if (this.cache.size >= this.maxCacheSize) {
      this.evictOldCache();
    }
    
    this.cache.set(key, {
      imageData,
      lastUsed: Date.now(),
    });
  }

  private evictOldCache(): void {
    const entries = Array.from(this.cache.entries());
    entries.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    
    const removeCount = Math.floor(this.maxCacheSize * 0.2);
    for (let i = 0; i < Math.min(removeCount, entries.length); i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  public async captureFrame(video: HTMLVideoElement, width: number, height: number): Promise<ImageData | null> {
    const canvas = this.getCanvas();
    const ctx = this.ctx;
    if (!ctx) return null;

    canvas.width = width;
    canvas.height = height;
    
    ctx.drawImage(video, 0, 0, width, height);
    
    try {
      return ctx.getImageData(0, 0, width, height);
    } catch (e) {
      console.warn('Failed to capture frame:', e);
      return null;
    }
  }

  public async generateThumbnails(
    mediaId: string,
    video: HTMLVideoElement,
    times: number[],
    width: number,
    height: number,
    onProgress: ThumbnailCallback
  ): Promise<void> {
    const pendingTimes: number[] = [];
    const pendingIndices: number[] = [];
    
    for (let i = 0; i < times.length; i++) {
      const cached = this.getCachedThumbnail(mediaId, times[i], width, height);
      if (cached) {
        onProgress(i, cached);
      } else {
        pendingTimes.push(times[i]);
        pendingIndices.push(i);
      }
    }
    
    if (pendingTimes.length === 0) {
      return;
    }
    
    const originalCurrentTime = video.currentTime;
    const wasPaused = video.paused;
    
    try {
      video.pause();
      
      for (let i = 0; i < pendingTimes.length; i++) {
        const time = pendingTimes[i];
        const idx = pendingIndices[i];
        
        try {
          await this.seekToTime(video, time);
          const imageData = await this.captureFrame(video, width, height);
          
          if (imageData) {
            this.cacheThumbnail(mediaId, time, width, height, imageData);
            onProgress(idx, imageData);
          }
        } catch (e) {
          console.warn(`Failed to generate thumbnail at ${time}s:`, e);
        }
        
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    } finally {
      if (!wasPaused) {
        video.play().catch(() => {});
      } else {
        video.currentTime = originalCurrentTime;
      }
    }
  }

  private seekToTime(video: HTMLVideoElement, time: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const handleSeeked = () => {
        video.removeEventListener('seeked', handleSeeked);
        video.removeEventListener('error', handleError);
        resolve();
      };
      
      const handleError = () => {
        video.removeEventListener('seeked', handleSeeked);
        video.removeEventListener('error', handleError);
        reject(new Error('Seek failed'));
      };
      
      video.addEventListener('seeked', handleSeeked);
      video.addEventListener('error', handleError);
      
      try {
        video.currentTime = time;
      } catch (e) {
        reject(e);
      }
    });
  }

  public clearCache(): void {
    this.cache.clear();
  }

  public getCacheSize(): number {
    return this.cache.size;
  }

  public dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.cache.clear();
    this.jobQueue = [];
    this.pendingRequests.clear();
    this.canvas = null;
    this.ctx = null;
  }
}
