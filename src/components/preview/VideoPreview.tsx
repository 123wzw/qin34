import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { WebGLRenderer, VideoLayer, LayerTransform } from '@/utils/webglRenderer';
import { useEditorStore } from '@/stores/editorStore';
import { computeClipTransform } from '@/utils/keyframes';
import { ffmpegManager } from '@/utils/ffmpegManager';
import PlayControls from './PlayControls';
import type { Clip } from '@/types';

interface VideoPreviewProps {
  width?: number;
  height?: number;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({ width = 640, height = 360 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGLRenderer | null>(null);
  const videoElementsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const animationFrameRef = useRef<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { tracks, mediaItems, timeline, project, keyframes } = useEditorStore();
  const { currentTime, isPlaying } = timeline;

  useEffect(() => {
    if (!canvasRef.current) return;

    try {
      const renderer = new WebGLRenderer(canvasRef.current, 100);
      rendererRef.current = renderer;
      renderer.render([]);
    } catch (err) {
      setError('WebGL 初始化失败');
      console.error(err);
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      videoElementsRef.current.forEach(video => {
        video.pause();
        video.src = '';
        video.load();
      });
      videoElementsRef.current.clear();
      rendererRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.resize(width, height);
    }
  }, [width, height]);

  const getVideoElement = useCallback((mediaId: string, url: string): HTMLVideoElement | null => {
    let video = videoElementsRef.current.get(mediaId);
    
    if (!video) {
      video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;
      videoElementsRef.current.set(mediaId, video);
    }
    
    return video;
  }, []);

  const activeVideoClips = useMemo(() => {
    const clips: { clip: Clip; trackIndex: number }[] = [];
    
    tracks.forEach((track, trackIndex) => {
      if (track.type === 'video' && !track.muted) {
        for (const clip of track.clips) {
          if (currentTime >= clip.start && currentTime < clip.end) {
            clips.push({ clip, trackIndex });
            break;
          }
        }
      }
    });
    
    return clips;
  }, [tracks, currentTime]);

  useEffect(() => {
    if (!rendererRef.current) return;

    const renderer = rendererRef.current;
    const fps = project?.fps ?? 30;

    const renderFrame = () => {
      const layers: VideoLayer[] = [];
      
      activeVideoClips.forEach(({ clip, trackIndex }) => {
        const media = mediaItems.find(m => m.id === clip.mediaId);
        if (!media || !media.url) return;

        const video = getVideoElement(clip.mediaId, media.url);
        if (!video) return;

        const clipTime = (currentTime - clip.start) * clip.speed + clip.offset;
        
        if (Math.abs(video.currentTime - clipTime) > 0.05) {
          video.currentTime = Math.max(0, Math.min(clipTime, video.duration || clipTime));
        }

        const textureId = `clip_${clip.id}`;
        const updated = renderer.updateTextureFromVideo(textureId, video);
        
        if (!updated && video.readyState < 2) {
          return;
        }

        const baseTransform = {
          x: clip.transform?.x ?? 0,
          y: clip.transform?.y ?? 0,
          scale: clip.transform?.scale ?? 1,
          rotation: clip.transform?.rotation ?? 0,
          opacity: clip.opacity ?? 1,
        };

        const clipKeyframes = keyframes.filter(k => k.clipId === clip.id);
        const transform = computeClipTransform(clipKeyframes, clip.id, currentTime, baseTransform);

        const canvasHeight = height;
        const scaleFactor = canvasHeight / 2 * transform.scale;

        layers.push({
          id: clip.id,
          textureId,
          transform: {
            x: transform.x,
            y: transform.y,
            scale: scaleFactor / (canvasHeight / 2),
            rotation: transform.rotation,
            opacity: transform.opacity,
          },
          zIndex: trackIndex,
        });
      });

      layers.sort((a, b) => a.zIndex - b.zIndex);
      renderer.render(layers);

      animationFrameRef.current = requestAnimationFrame(renderFrame);
    };

    if (isPlaying) {
      animationFrameRef.current = requestAnimationFrame(renderFrame);
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      const layers: VideoLayer[] = [];
      
      activeVideoClips.forEach(({ clip, trackIndex }) => {
        const media = mediaItems.find(m => m.id === clip.mediaId);
        if (!media || !media.url) return;

        const video = getVideoElement(clip.mediaId, media.url);
        if (!video) return;

        const clipTime = (currentTime - clip.start) * clip.speed + clip.offset;
        
        const textureId = `clip_${clip.id}`;
        
        const updateAndRender = () => {
          renderer.updateTextureFromVideo(textureId, video);
          
          const baseTransform = {
            x: clip.transform?.x ?? 0,
            y: clip.transform?.y ?? 0,
            scale: clip.transform?.scale ?? 1,
            rotation: clip.transform?.rotation ?? 0,
            opacity: clip.opacity ?? 1,
          };

          const clipKeyframes = keyframes.filter(k => k.clipId === clip.id);
          const transform = computeClipTransform(clipKeyframes, clip.id, currentTime, baseTransform);

          layers.push({
            id: clip.id,
            textureId,
            transform: {
              x: transform.x,
              y: transform.y,
              scale: transform.scale,
              rotation: transform.rotation,
              opacity: transform.opacity,
            },
            zIndex: trackIndex,
          });

          if (layers.length === activeVideoClips.filter(c => {
            const m = mediaItems.find(mm => mm.id === c.clip.mediaId);
            return m && m.url;
          }).length) {
            layers.sort((a, b) => a.zIndex - b.zIndex);
            renderer.render(layers);
          }
        };

        if (Math.abs(video.currentTime - clipTime) > 0.03) {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            updateAndRender();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = Math.max(0, Math.min(clipTime, video.duration || clipTime));
        } else {
          updateAndRender();
        }
      });

      if (activeVideoClips.length === 0) {
        renderer.render([]);
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [activeVideoClips, currentTime, isPlaying, mediaItems, getVideoElement, keyframes, height, project?.fps]);

  return (
    <div className="flex flex-col w-full h-full bg-bg-primary rounded-lg overflow-hidden border border-border-subtle">
      <div className="flex items-center justify-between px-4 py-2 bg-bg-secondary border-b border-border-subtle">
        <span className="text-sm text-text-secondary font-medium">预览</span>
        {isLoading && (
          <span className="text-xs text-text-muted animate-pulse">
            加载中...
          </span>
        )}
      </div>

      <div className="flex-1 flex items-center justify-center bg-black relative overflow-hidden">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="max-w-full max-h-full"
          style={{ imageRendering: 'auto' }}
        />

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="text-center">
              <p className="text-red-400 text-sm">{error}</p>
              <p className="text-text-muted text-xs mt-2">
                WebGL 渲染失败
              </p>
            </div>
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0">
          <PlayControls />
        </div>
      </div>
    </div>
  );
};

export default VideoPreview;
