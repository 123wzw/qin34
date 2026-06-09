## 1. 架构设计

```mermaid
flowchart TD
    subgraph "前端 (React + TypeScript)"
        A["UI 层 (React 组件)"]
        B["状态管理 (Zustand)"]
        C["时间轴引擎"]
        D["WebGL 渲染器"]
        E["FFmpeg WASM 管理器"]
        F["帧缓存系统"]
    end
    
    subgraph "后端 (Go)"
        G["HTTP 服务 (Gin)"]
        H["项目存储 (文件系统)"]
        I["导出任务队列"]
        J["FFmpeg 渲染器"]
    end
    
    A --> B
    B --> C
    C --> E
    E --> F
    F --> D
    D --> A
    
    G --> H
    G --> I
    I --> J
    J --> H
    
    A <-->|REST API| G
```

## 2. 技术栈描述

### 2.1 前端技术栈
- **框架**: React 18 + TypeScript
- **构建工具**: Vite 5
- **样式**: Tailwind CSS 3
- **状态管理**: Zustand
- **路由**: React Router DOM 6
- **图标**: Lucide React
- **WebGL**: 原生 WebGL2（多层合成渲染）
- **FFmpeg**: @ffmpeg/ffmpeg + @ffmpeg/core (WebAssembly)
- **拖拽**: 原生 HTML5 Drag & Drop API

### 2.2 后端技术栈
- **语言**: Go 1.21+
- **Web 框架**: Gin
- **任务队列**: 内存队列（轻量级，支持并发限制）
- **视频处理**: 系统 FFmpeg（命令行调用）
- **存储**: 本地文件系统
- **配置**: Viper

## 3. 前端核心模块

### 3.1 目录结构
```
src/
├── components/
│   ├── timeline/          # 时间轴相关组件
│   │   ├── Timeline.tsx
│   │   ├── Track.tsx
│   │   ├── Clip.tsx
│   │   ├── Ruler.tsx
│   │   └── Playhead.tsx
│   ├── preview/           # 预览相关组件
│   │   ├── VideoPreview.tsx
│   │   └── PlayControls.tsx
│   ├── media-library/     # 素材库
│   │   └── MediaLibrary.tsx
│   ├── properties/        # 属性面板
│   │   └── PropertyPanel.tsx
│   └── common/            # 通用组件
├── hooks/
│   ├── useTimeline.ts     # 时间轴逻辑 hook
│   ├── useFFmpeg.ts       # FFmpeg WASM hook
│   └── useWebGL.ts        # WebGL 渲染 hook
├── stores/
│   ├── projectStore.ts    # 项目状态
│   └── timelineStore.ts   # 时间轴状态
├── utils/
│   ├── time.ts            # 时间/帧转换工具
│   └── ffmpeg.ts          # FFmpeg 工具函数
├── types/
│   └── index.ts           # 类型定义
└── pages/
    ├── ProjectList.tsx
    └── Editor.tsx
```

### 3.2 核心数据结构

```typescript
interface Project {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  duration: number;
  createdAt: number;
  updatedAt: number;
}

interface MediaItem {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'image' | 'subtitle';
  url: string;
  duration: number;
  width?: number;
  height?: number;
  fps?: number;
}

interface Clip {
  id: string;
  trackId: string;
  mediaId: string;
  start: number;      // 时间轴起始时间（秒）
  end: number;        // 时间轴结束时间（秒）
  offset: number;     // 素材起始偏移（秒）
  speed: number;      // 播放速度
  opacity: number;    // 不透明度
  volume: number;     // 音量
}

interface Track {
  id: string;
  type: 'video' | 'audio' | 'subtitle';
  name: string;
  clips: Clip[];
  locked: boolean;
  muted: boolean;
}

interface Transition {
  id: string;
  type: 'fade' | 'dissolve' | 'wipe';
  duration: number;
  fromClipId: string;
  toClipId: string;
}
```

## 4. 后端 API 定义

### 4.1 路由定义

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | /api/projects | 获取项目列表 |
| POST | /api/projects | 创建新项目 |
| GET | /api/projects/:id | 获取项目详情 |
| PUT | /api/projects/:id | 更新项目数据 |
| DELETE | /api/projects/:id | 删除项目 |
| POST | /api/media | 上传素材 |
| GET | /api/media/:id | 获取素材文件 |
| POST | /api/exports | 创建导出任务 |
| GET | /api/exports/:id | 获取导出状态 |
| GET | /api/exports/:id/download | 下载导出文件 |

### 4.2 数据模型

```go
type Project struct {
    ID        string    `json:"id"`
    Name      string    `json:"name"`
    Fps       float64   `json:"fps"`
    Width     int       `json:"width"`
    Height    int       `json:"height"`
    Data      string    `json:"data"` // JSON 字符串，存储完整时间轴数据
    CreatedAt time.Time `json:"createdAt"`
    UpdatedAt time.Time `json:"updatedAt"`
}

type ExportTask struct {
    ID        string    `json:"id"`
    ProjectID string    `json:"projectId"`
    Status    string    `json:"status"` // pending, processing, completed, failed
    Progress  float64   `json:"progress"`
    Format    string    `json:"format"`
    Resolution string   `json:"resolution"`
    Bitrate   string    `json:"bitrate"`
    OutputPath string   `json:"-"`
    CreatedAt time.Time `json:"createdAt"`
    CompletedAt *time.Time `json:"completedAt,omitempty"`
}
```

## 5. 后端架构

```mermaid
flowchart TD
    A["HTTP Handler (Gin)"] --> B["Project Controller"]
    A --> C["Media Controller"]
    A --> D["Export Controller"]
    
    B --> E["Project Service"]
    C --> F["Media Service"]
    D --> G["Export Service"]
    
    E --> H["File Storage"]
    F --> H
    G --> I["Task Queue"]
    
    I --> J["FFmpeg Worker Pool"]
    J --> K["FFmpeg CLI"]
    K --> H
```

## 6. 帧缓存系统设计

### 6.1 缓存策略
- LRU 缓存，限制最大帧数（默认 100 帧）
- 预解码前后各 N 帧（播放方向预判）
- 关键帧优先缓存

### 6.2 帧数据结构
```typescript
interface FrameData {
  texture: WebGLTexture;
  timestamp: number;
  width: number;
  height: number;
}

class FrameCache {
  private cache: Map<string, FrameData>;
  private maxSize: number;
  
  get(mediaId: string, time: number): FrameData | null;
  put(mediaId: string, time: number, frame: FrameData): void;
  preload(mediaId: string, startTime: number, count: number): Promise<void>;
  clear(): void;
}
```

## 7. WebGL 渲染管线

### 7.1 渲染层级
1. **背景层**: 纯色或棋盘格
2. **视频层**: 视频帧纹理（多个视频轨混合）
3. **转场层**: 片段间转场效果
4. **字幕层**: 文字/字幕纹理
5. **特效层**: 滤镜、调整等

### 7.2 着色器
- 顶点着色器：简单的全屏四边形
- 片段着色器：多层纹理混合 + 转场算法
