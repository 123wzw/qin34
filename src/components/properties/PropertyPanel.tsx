import React, { useCallback, useMemo } from 'react';
import { Settings, Trash2, Scissors, Plus, Diamond, ChevronDown, ChevronRight } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore';
import { formatTimeShort } from '@/utils/time';
import type { KeyframeProperty } from '@/types';

const PropertyPanel: React.FC = () => {
  const {
    tracks,
    mediaItems,
    timeline,
    keyframes,
    updateClip,
    removeClip,
    splitClip,
    setCurrentTime,
    addKeyframe,
    removeKeyframe,
    updateKeyframe,
  } = useEditorStore();
  const { selectedClipId, currentTime } = timeline;

  const selectedClip = tracks
    .flatMap((t) => t.clips)
    .find((c) => c.id === selectedClipId);

  const selectedMedia = selectedClip
    ? mediaItems.find((m) => m.id === selectedClip.mediaId)
    : null;

  const clipKeyframes = useMemo(() => {
    if (!selectedClipId) return [];
    return keyframes.filter((k) => k.clipId === selectedClipId);
  }, [selectedClipId, keyframes]);

  const hasKeyframeAtCurrentTime = useCallback(
    (property: KeyframeProperty): boolean => {
      if (!selectedClipId) return false;
      return clipKeyframes.some(
        (k) => k.property === property && Math.abs(k.time - currentTime) < 0.034
      );
    },
    [clipKeyframes, currentTime, selectedClipId]
  );

  const handleOpacityChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!selectedClipId) return;
      updateClip(selectedClipId, { opacity: parseFloat(e.target.value) });
    },
    [selectedClipId, updateClip]
  );

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!selectedClipId) return;
      updateClip(selectedClipId, { volume: parseFloat(e.target.value) });
    },
    [selectedClipId, updateClip]
  );

  const handleSpeedChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!selectedClipId) return;
      const speed = parseFloat(e.target.value);
      updateClip(selectedClipId, { speed });
    },
    [selectedClipId, updateClip]
  );

  const handleTransformChange = useCallback(
    (property: 'x' | 'y' | 'scale' | 'rotation', value: number) => {
      if (!selectedClipId) return;
      updateClip(selectedClipId, {
        transform: {
          x: selectedClip?.transform?.x ?? 0,
          y: selectedClip?.transform?.y ?? 0,
          scale: selectedClip?.transform?.scale ?? 1,
          rotation: selectedClip?.transform?.rotation ?? 0,
          opacity: selectedClip?.transform?.opacity ?? 1,
          [property]: value,
        },
      });
    },
    [selectedClipId, selectedClip, updateClip]
  );

  const handleAddKeyframe = useCallback(
    (property: KeyframeProperty) => {
      if (!selectedClipId || !selectedClip) return;

      let value: number;
      switch (property) {
        case 'x':
          value = selectedClip.transform?.x ?? 0;
          break;
        case 'y':
          value = selectedClip.transform?.y ?? 0;
          break;
        case 'scale':
          value = selectedClip.transform?.scale ?? 1;
          break;
        case 'rotation':
          value = selectedClip.transform?.rotation ?? 0;
          break;
        case 'opacity':
          value = selectedClip.opacity;
          break;
        default:
          value = 0;
      }

      addKeyframe(selectedClipId, currentTime, property, value, 'linear');
    },
    [selectedClipId, selectedClip, currentTime, addKeyframe]
  );

  const handleRemoveKeyframe = useCallback(
    (keyframeId: string) => {
      removeKeyframe(keyframeId);
    },
    [removeKeyframe]
  );

  const handleKeyframeValueChange = useCallback(
    (keyframeId: string, value: number) => {
      updateKeyframe(keyframeId, { value });
    },
    [updateKeyframe]
  );

  const handleJumpToKeyframe = useCallback(
    (time: number) => {
      setCurrentTime(time);
    },
    [setCurrentTime]
  );

  const handleDelete = useCallback(() => {
    if (selectedClipId) {
      removeClip(selectedClipId);
    }
  }, [selectedClipId, removeClip]);

  const handleSplit = useCallback(() => {
    if (selectedClipId && selectedClip && currentTime > selectedClip.start && currentTime < selectedClip.end) {
      splitClip(selectedClipId, currentTime);
    }
  }, [selectedClipId, selectedClip, currentTime, splitClip]);

  const properties: { key: KeyframeProperty; label: string; value: number; min: number; max: number; step: number; unit: string }[] = useMemo(() => {
    if (!selectedClip) return [];
    return [
      { key: 'x', label: '位置 X', value: selectedClip.transform?.x ?? 0, min: -500, max: 500, step: 1, unit: 'px' },
      { key: 'y', label: '位置 Y', value: selectedClip.transform?.y ?? 0, min: -500, max: 500, step: 1, unit: 'px' },
      { key: 'scale', label: '缩放', value: selectedClip.transform?.scale ?? 1, min: 0.1, max: 3, step: 0.01, unit: 'x' },
      { key: 'rotation', label: '旋转', value: selectedClip.transform?.rotation ?? 0, min: -180, max: 180, step: 1, unit: '°' },
      { key: 'opacity', label: '不透明度', value: selectedClip.opacity, min: 0, max: 1, step: 0.01, unit: '%' },
    ];
  }, [selectedClip]);

  if (!selectedClip) {
    return (
      <div className="flex flex-col h-full bg-bg-secondary border-l border-border-subtle w-72">
        <div className="p-3 border-b border-border-subtle">
          <h3 className="text-sm font-medium text-text-primary flex items-center gap-2">
            <Settings size={16} />
            属性
          </h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-xs text-text-muted text-center">
            选择一个片段来查看和编辑属性
          </p>
        </div>
      </div>
    );
  }

  const keyframesByProperty = useMemo(() => {
    const grouped: Record<string, typeof clipKeyframes> = {};
    for (const kf of clipKeyframes) {
      if (!grouped[kf.property]) {
        grouped[kf.property] = [];
      }
      grouped[kf.property].push(kf);
    }
    return grouped;
  }, [clipKeyframes]);

  return (
    <div className="flex flex-col h-full bg-bg-secondary border-l border-border-subtle w-72">
      <div className="p-3 border-b border-border-subtle">
        <h3 className="text-sm font-medium text-text-primary flex items-center gap-2">
          <Settings size={16} />
          属性
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-3 space-y-4">
          <div>
            <label className="text-xs text-text-secondary block mb-1">片段名称</label>
            <p className="text-sm text-text-primary bg-bg-tertiary px-2 py-1.5 rounded truncate">
              {selectedClip.name || selectedMedia?.name || '未命名'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-text-secondary block mb-1">起始</label>
              <p className="text-xs font-mono text-text-primary bg-bg-tertiary px-2 py-1.5 rounded text-center">
                {formatTimeShort(selectedClip.start)}
              </p>
            </div>
            <div>
              <label className="text-xs text-text-secondary block mb-1">结束</label>
              <p className="text-xs font-mono text-text-primary bg-bg-tertiary px-2 py-1.5 rounded text-center">
                {formatTimeShort(selectedClip.end)}
              </p>
            </div>
          </div>

          <div>
            <label className="text-xs text-text-secondary block mb-1">
              时长: {formatTimeShort(selectedClip.end - selectedClip.start)}
            </label>
          </div>
        </div>

        <div className="border-t border-border-subtle p-3">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-medium text-text-primary">变换</h4>
            <span className="text-[10px] text-text-muted">支持关键帧动画</span>
          </div>

          <div className="space-y-3">
            {properties.map((prop) => (
              <div key={prop.key} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-text-secondary">{prop.label}</label>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-text-muted font-mono">
                      {prop.key === 'opacity'
                        ? `${Math.round(prop.value * 100)}%`
                        : `${prop.value.toFixed(prop.step < 1 ? 2 : 0)}${prop.unit}`}
                    </span>
                    <button
                      onClick={() =>
                        hasKeyframeAtCurrentTime(prop.key)
                          ? handleRemoveKeyframe(
                              clipKeyframes.find(
                                (k) =>
                                  k.property === prop.key &&
                                  Math.abs(k.time - currentTime) < 0.034
                              )?.id || ''
                            )
                          : handleAddKeyframe(prop.key)
                      }
                      className={`p-1 rounded transition-colors ${
                        hasKeyframeAtCurrentTime(prop.key)
                          ? 'text-accent-cyan bg-accent-cyan/20'
                          : 'text-text-muted hover:text-text-primary hover:bg-bg-tertiary'
                      }`}
                      title={hasKeyframeAtCurrentTime(prop.key) ? '删除关键帧' : '添加关键帧'}
                    >
                      <Diamond size={12} fill={hasKeyframeAtCurrentTime(prop.key) ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={prop.min}
                  max={prop.max}
                  step={prop.step}
                  value={prop.value}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (prop.key === 'opacity') {
                      updateClip(selectedClipId, { opacity: val });
                    } else {
                      handleTransformChange(prop.key as 'x' | 'y' | 'scale' | 'rotation', val);
                    }

                    const existingKf = clipKeyframes.find(
                      (k) =>
                        k.property === prop.key && Math.abs(k.time - currentTime) < 0.034
                    );
                    if (existingKf) {
                      updateKeyframe(existingKf.id, { value: val });
                    }
                  }}
                  className="w-full h-1.5 bg-bg-tertiary rounded-lg appearance-none cursor-pointer accent-accent-cyan"
                />
              </div>
            ))}
          </div>
        </div>

        {clipKeyframes.length > 0 && (
          <div className="border-t border-border-subtle p-3">
            <h4 className="text-xs font-medium text-text-primary mb-3 flex items-center gap-2">
              <Diamond size={12} className="text-accent-cyan" />
              关键帧列表
            </h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {Object.entries(keyframesByProperty).map(([property, kfs]) => (
                <div key={property} className="bg-bg-tertiary rounded p-2">
                  <div className="text-[11px] text-text-secondary mb-1.5 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-accent-cyan"></span>
                    {properties.find(p => p.key === property)?.label || property}
                    <span className="ml-auto text-text-muted">{kfs.length} 帧</span>
                  </div>
                  <div className="space-y-1">
                    {kfs
                      .sort((a, b) => a.time - b.time)
                      .map((kf) => (
                        <div
                          key={kf.id}
                          className={`flex items-center gap-1.5 text-[10px] py-1 px-1.5 rounded cursor-pointer transition-colors ${
                            Math.abs(kf.time - currentTime) < 0.034
                              ? 'bg-accent-cyan/20 text-accent-cyan'
                              : 'hover:bg-bg-elevated text-text-muted'
                          }`}
                          onClick={() => handleJumpToKeyframe(kf.time)}
                        >
                          <Diamond size={10} fill="currentColor" />
                          <span className="font-mono">{formatTimeShort(kf.time)}</span>
                          <span className="ml-auto font-mono">
                            {kf.property === 'opacity'
                              ? `${Math.round(kf.value * 100)}%`
                              : kf.value.toFixed(kf.value % 1 === 0 ? 0 : 2)}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveKeyframe(kf.id);
                            }}
                            className="p-0.5 opacity-0 hover:opacity-100 text-text-muted hover:text-red-400 transition-all"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-border-subtle p-3">
          <div className="mb-4">
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs text-text-secondary">音量</label>
              <span className="text-xs text-text-muted font-mono">
                {Math.round(selectedClip.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="2"
              step="0.01"
              value={selectedClip.volume}
              onChange={handleVolumeChange}
              className="w-full h-1.5 bg-bg-tertiary rounded-lg appearance-none cursor-pointer accent-accent-cyan"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs text-text-secondary">播放速度</label>
              <span className="text-xs text-text-muted font-mono">
                {selectedClip.speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.25"
              max="4"
              step="0.05"
              value={selectedClip.speed}
              onChange={handleSpeedChange}
              className="w-full h-1.5 bg-bg-tertiary rounded-lg appearance-none cursor-pointer accent-accent-cyan"
            />
          </div>
        </div>

        <div className="border-t border-border-subtle p-3 space-y-2">
          <button
            onClick={handleSplit}
            disabled={
              !selectedClip ||
              currentTime <= selectedClip.start ||
              currentTime >= selectedClip.end
            }
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs bg-bg-tertiary hover:bg-bg-elevated text-text-primary rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Scissors size={14} />
            在播放头处分割
          </button>
          
          <button
            onClick={handleDelete}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded transition-colors"
          >
            <Trash2 size={14} />
            删除片段
          </button>
        </div>
      </div>
    </div>
  );
};

export default PropertyPanel;
