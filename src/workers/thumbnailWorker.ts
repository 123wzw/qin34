export interface ThumbnailRequest {
  type: 'generate';
  imageData: ImageData;
  targetWidth: number;
  targetHeight: number;
  index: number;
  requestId: string;
}

export interface ThumbnailResult {
  type: 'thumbnail';
  imageData: ImageData;
  index: number;
  requestId: string;
}

export interface BatchThumbnailRequest {
  type: 'generateBatch';
  frames: { imageData: ImageData; index: number }[];
  targetWidth: number;
  targetHeight: number;
  requestId: string;
}

export interface BatchThumbnailResult {
  type: 'batchResult';
  thumbnails: { imageData: ImageData; index: number }[];
  requestId: string;
}

export type WorkerMessage = ThumbnailRequest | BatchThumbnailRequest;
export type WorkerResponse = ThumbnailResult | BatchThumbnailResult;

const ctx: Worker = self as unknown as Worker;

function resizeImageData(source: ImageData, targetWidth: number, targetHeight: number): ImageData {
  const srcWidth = source.width;
  const srcHeight = source.height;
  const srcData = source.data;
  
  const result = new ImageData(targetWidth, targetHeight);
  const dstData = result.data;
  
  const scaleX = srcWidth / targetWidth;
  const scaleY = srcHeight / targetHeight;
  
  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const srcX = Math.floor(x * scaleX);
      const srcY = Math.floor(y * scaleY);
      
      const srcIdx = (srcY * srcWidth + srcX) * 4;
      const dstIdx = (y * targetWidth + x) * 4;
      
      dstData[dstIdx] = srcData[srcIdx];
      dstData[dstIdx + 1] = srcData[srcIdx + 1];
      dstData[dstIdx + 2] = srcData[srcIdx + 2];
      dstData[dstIdx + 3] = srcData[srcIdx + 3];
    }
  }
  
  return result;
}

ctx.onmessage = (e: MessageEvent<WorkerMessage>) => {
  const msg = e.data;
  
  if (msg.type === 'generate') {
    const thumbnail = resizeImageData(msg.imageData, msg.targetWidth, msg.targetHeight);
    
    const response: ThumbnailResult = {
      type: 'thumbnail',
      imageData: thumbnail,
      index: msg.index,
      requestId: msg.requestId,
    };
    
    ctx.postMessage(response, [thumbnail.data.buffer]);
  } else if (msg.type === 'generateBatch') {
    const results: { imageData: ImageData; index: number }[] = [];
    
    for (const frame of msg.frames) {
      const thumbnail = resizeImageData(frame.imageData, msg.targetWidth, msg.targetHeight);
      results.push({ imageData: thumbnail, index: frame.index });
    }
    
    const response: BatchThumbnailResult = {
      type: 'batchResult',
      thumbnails: results,
      requestId: msg.requestId,
    };
    
    const transferables = results.map(r => r.imageData.data.buffer);
    ctx.postMessage(response, transferables);
  }
};

export default ctx;
