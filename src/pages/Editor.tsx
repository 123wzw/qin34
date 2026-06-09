import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, Download, ArrowLeft, Film, Settings, Share2 } from 'lucide-react';
import MediaLibrary from '@/components/media-library/MediaLibrary';
import VideoPreview from '@/components/preview/VideoPreview';
import PropertyPanel from '@/components/properties/PropertyPanel';
import Timeline from '@/components/timeline/Timeline';
import { useEditorStore } from '@/stores/editorStore';
import { ffmpegManager } from '@/utils/ffmpegManager';

const Editor: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { project, loadProject, addTrack, addMediaItem } = useEditorStore();
  const [isFFmpegLoading, setIsFFmpegLoading] = useState(false);
  const [ffmpegStatus, setFfmpegStatus] = useState<string>('');
  const [showExportModal, setShowExportModal] = useState(false);

  useEffect(() => {
    if (!projectId) return;

    loadProject(
      {
        id: projectId,
        name: `项目 ${projectId}`,
        fps: 30,
        width: 1920,
        height: 1080,
        duration: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      [
        {
          id: 'video-track-1',
          type: 'video',
          name: '视频轨 1',
          clips: [],
          locked: false,
          muted: false,
          height: 80,
        },
        {
          id: 'video-track-2',
          type: 'video',
          name: '视频轨 2',
          clips: [],
          locked: false,
          muted: false,
          height: 80,
        },
        {
          id: 'audio-track-1',
          type: 'audio',
          name: '音频轨 1',
          clips: [],
          locked: false,
          muted: false,
          height: 60,
        },
        {
          id: 'subtitle-track-1',
          type: 'subtitle',
          name: '字幕轨 1',
          clips: [],
          locked: false,
          muted: false,
          height: 50,
        },
      ],
      []
    );
  }, [projectId, loadProject]);

  useEffect(() => {
    const initFFmpeg = async () => {
      setIsFFmpegLoading(true);
      setFfmpegStatus('正在加载 FFmpeg...');
      try {
        await ffmpegManager.init();
        setFfmpegStatus('FFmpeg 已就绪');
        setTimeout(() => setIsFFmpegLoading(false), 1000);
      } catch (err) {
        setFfmpegStatus('FFmpeg 加载失败，使用降级模式');
        setTimeout(() => setIsFFmpegLoading(false), 2000);
      }
    };

    initFFmpeg();
  }, []);

  const handleSave = () => {
    alert('项目已保存（演示模式）');
  };

  const handleExport = () => {
    setShowExportModal(true);
  };

  return (
    <div className="h-screen flex flex-col bg-bg-primary text-text-primary overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2 bg-bg-secondary border-b border-border-subtle flex-shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-gradient-to-br from-accent-cyan to-accent-purple flex items-center justify-center">
              <Film size={14} className="text-white" />
            </div>
            <span className="font-display font-semibold text-text-primary">
              {project?.name || '未命名项目'}
            </span>
          </div>

          {isFFmpegLoading && (
            <span className="text-xs text-text-muted px-2 py-1 bg-bg-tertiary rounded animate-pulse">
              {ffmpegStatus}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors"
          >
            <Save size={16} />
            保存
          </button>
          
          <button className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors">
            <Share2 size={16} />
          </button>
          
          <button className="p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors">
            <Settings size={16} />
          </button>
          
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-1.5 text-sm bg-accent-cyan text-bg-primary font-medium rounded hover:bg-accent-cyan/90 transition-colors"
          >
            <Download size={16} />
            导出
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <MediaLibrary />

        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 flex items-center justify-center p-4 bg-bg-primary overflow-hidden">
            <div className="w-full h-full max-w-4xl max-h-96">
              <VideoPreview width={1280} height={720} />
            </div>
          </div>

          <Timeline height={320} />
        </div>

        <PropertyPanel />
      </div>

      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-bg-secondary border border-border-subtle rounded-xl w-96 shadow-2xl">
            <div className="p-4 border-b border-border-subtle">
              <h3 className="text-lg font-medium text-text-primary">导出视频</h3>
            </div>
            
            <div className="p-4 space-y-4">
              <div>
                <label className="text-sm text-text-secondary block mb-2">格式</label>
                <select className="w-full px-3 py-2 bg-bg-tertiary border border-border-subtle rounded text-text-primary text-sm focus:outline-none focus:border-accent-cyan/50">
                  <option>MP4 (H.264)</option>
                  <option>WebM</option>
                  <option>MOV</option>
                </select>
              </div>
              
              <div>
                <label className="text-sm text-text-secondary block mb-2">分辨率</label>
                <select className="w-full px-3 py-2 bg-bg-tertiary border border-border-subtle rounded text-text-primary text-sm focus:outline-none focus:border-accent-cyan/50">
                  <option>1920 × 1080 (1080p)</option>
                  <option>1280 × 720 (720p)</option>
                  <option>854 × 480 (480p)</option>
                </select>
              </div>
              
              <div>
                <label className="text-sm text-text-secondary block mb-2">帧率</label>
                <select className="w-full px-3 py-2 bg-bg-tertiary border border-border-subtle rounded text-text-primary text-sm focus:outline-none focus:border-accent-cyan/50">
                  <option>30 fps</option>
                  <option>24 fps</option>
                  <option>60 fps</option>
                </select>
              </div>
              
              <div>
                <label className="text-sm text-text-secondary block mb-2">码率</label>
                <select className="w-full px-3 py-2 bg-bg-tertiary border border-border-subtle rounded text-text-primary text-sm focus:outline-none focus:border-accent-cyan/50">
                  <option>高质量 (8 Mbps)</option>
                  <option>中等质量 (4 Mbps)</option>
                  <option>低质量 (2 Mbps)</option>
                </select>
              </div>
            </div>
            
            <div className="p-4 border-t border-border-subtle flex justify-end gap-2">
              <button
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 text-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary rounded transition-colors"
              >
                取消
              </button>
              <button
                onClick={() => {
                  setShowExportModal(false);
                  alert('导出任务已提交到后端队列（演示）');
                }}
                className="px-4 py-2 text-sm bg-accent-cyan text-bg-primary font-medium rounded hover:bg-accent-cyan/90 transition-colors"
              >
                开始导出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Editor;
