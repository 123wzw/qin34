import React, { useRef, useCallback } from 'react';
import { Upload, Film, Music, Image, Type, Trash2, Search } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { formatFileSize, formatTimeShort } from '@/utils/time';
import type { MediaType } from '@/types';

const MediaLibrary: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { mediaItems, addMediaItem, removeMediaItem } = useEditorStore();

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files) return;

      for (const file of Array.from(files)) {
        const url = URL.createObjectURL(file);
        let type: MediaType = 'video';
        
        if (file.type.startsWith('video/')) {
          type = 'video';
        } else if (file.type.startsWith('audio/')) {
          type = 'audio';
        } else if (file.type.startsWith('image/')) {
          type = 'image';
        } else if (file.name.endsWith('.srt') || file.name.endsWith('.vtt')) {
          type = 'subtitle';
        }

        const duration = await getMediaDuration(url, type);

        addMediaItem({
          name: file.name,
          type,
          url,
          duration,
          size: file.size,
        });
      }

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [addMediaItem]
  );

  const getMediaDuration = (url: string, type: MediaType): Promise<number> => {
    return new Promise((resolve) => {
      if (type === 'video' || type === 'audio') {
        const elem = document.createElement(type === 'video' ? 'video' : 'audio');
        elem.src = url;
        elem.onloadedmetadata = () => {
          resolve(elem.duration || 0);
        };
        elem.onerror = () => resolve(0);
      } else {
        resolve(0);
      }
    });
  };

  const handleDragStart = useCallback(
    (e: React.DragEvent, mediaId: string) => {
      e.dataTransfer.setData('mediaId', mediaId);
      e.dataTransfer.effectAllowed = 'copy';
    },
    []
  );

  const getIcon = (type: MediaType) => {
    switch (type) {
      case 'video':
        return <Film size={18} className="text-accent-purple" />;
      case 'audio':
        return <Music size={18} className="text-accent-cyan" />;
      case 'image':
        return <Image size={18} className="text-accent-orange" />;
      case 'subtitle':
        return <Type size={18} className="text-accent-pink" />;
    }
  };

  const getBgColor = (type: MediaType) => {
    switch (type) {
      case 'video':
        return 'bg-accent-purple/10';
      case 'audio':
        return 'bg-accent-cyan/10';
      case 'image':
        return 'bg-accent-orange/10';
      case 'subtitle':
        return 'bg-accent-pink/10';
    }
  };

  return (
    <div className="flex flex-col h-full bg-bg-secondary border-r border-border-subtle w-64">
      <div className="p-3 border-b border-border-subtle">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-text-primary">素材库</h3>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-1.5 text-accent-cyan hover:bg-accent-cyan/10 rounded transition-colors"
            title="导入素材"
          >
            <Upload size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*,image/*,.srt,.vtt"
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="搜索素材..."
            className="w-full pl-7 pr-3 py-1.5 text-xs bg-bg-tertiary border border-border-subtle rounded text-text-primary placeholder-text-muted focus:outline-none focus:border-accent-cyan/50"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {mediaItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <Film size={32} className="text-text-muted mb-2" />
            <p className="text-xs text-text-muted">暂无素材</p>
            <p className="text-xs text-text-muted/60 mt-1">
              点击上方按钮或拖拽文件到此处
            </p>
          </div>
        ) : (
          mediaItems.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => handleDragStart(e, item.id)}
              className={`flex items-center gap-2 p-2 rounded ${getBgColor(
                item.type
              )} border border-transparent hover:border-border cursor-grab active:cursor-grabbing group transition-colors`}
            >
              <div className="w-8 h-8 flex items-center justify-center bg-bg-tertiary rounded flex-shrink-0">
                {getIcon(item.type)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-text-primary truncate">{item.name}</p>
                <p className="text-xs text-text-muted">
                  {item.duration > 0 && formatTimeShort(item.duration)}
                  {item.size && ` · ${formatFileSize(item.size)}`}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeMediaItem(item.id);
                }}
                className="p-1 text-text-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="p-2 border-t border-border-subtle">
        <p className="text-xs text-text-muted text-center">
          {mediaItems.length} 个素材
        </p>
      </div>
    </div>
  );
};

export default MediaLibrary;
