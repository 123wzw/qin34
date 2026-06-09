import React, { useState } from 'react';
import { Plus, Film, MoreVertical, Trash2, Clock, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ProjectItem {
  id: string;
  name: string;
  thumbnail?: string;
  duration: number;
  updatedAt: number;
}

const mockProjects: ProjectItem[] = [
  {
    id: '1',
    name: '旅行 vlog 第一集',
    duration: 125.5,
    updatedAt: Date.now() - 3600000 * 2,
  },
  {
    id: '2',
    name: '产品介绍视频',
    duration: 45.2,
    updatedAt: Date.now() - 86400000,
  },
  {
    id: '3',
    name: '教学课程 - 第一章',
    duration: 320.0,
    updatedAt: Date.now() - 86400000 * 3,
  },
];

const ProjectList: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectItem[]>(mockProjects);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateProject = () => {
    const newProject: ProjectItem = {
      id: Date.now().toString(),
      name: `新项目 ${projects.length + 1}`,
      duration: 0,
      updatedAt: Date.now(),
    };
    setProjects([newProject, ...projects]);
    navigate(`/editor/${newProject.id}`);
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 3600000) {
      return `${Math.floor(diff / 60000)} 分钟前`;
    } else if (diff < 86400000) {
      return `${Math.floor(diff / 3600000)} 小时前`;
    } else {
      return `${Math.floor(diff / 86400000)} 天前`;
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDeleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('确定要删除这个项目吗？')) {
      setProjects(projects.filter((p) => p.id !== id));
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      <header className="border-b border-border-subtle bg-bg-secondary/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent-cyan to-accent-purple flex items-center justify-center">
              <Film size={18} className="text-white" />
            </div>
            <span className="text-lg font-display font-semibold bg-gradient-to-r from-accent-cyan to-accent-purple bg-clip-text text-transparent">
              FlowEdit
            </span>
          </div>
          
          <button
            onClick={handleCreateProject}
            className="flex items-center gap-2 px-4 py-2 bg-accent-cyan text-bg-primary rounded-lg font-medium text-sm hover:bg-accent-cyan/90 transition-all hover:shadow-glow-cyan"
          >
            <Plus size={18} />
            新建项目
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-display font-bold text-text-primary mb-1">
              我的项目
            </h1>
            <p className="text-sm text-text-secondary">
              {projects.length} 个项目
            </p>
          </div>

          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="搜索项目..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 w-64 text-sm bg-bg-secondary border border-border-subtle rounded-lg text-text-primary placeholder-text-muted focus:outline-none focus:border-accent-cyan/50 focus:ring-1 focus:ring-accent-cyan/30"
            />
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-bg-secondary flex items-center justify-center">
              <Film size={32} className="text-text-muted" />
            </div>
            <h3 className="text-lg font-medium text-text-primary mb-2">
              {searchQuery ? '没有找到匹配的项目' : '还没有项目'}
            </h3>
            <p className="text-sm text-text-secondary mb-6">
              {searchQuery ? '试试其他关键词' : '创建你的第一个视频项目'}
            </p>
            {!searchQuery && (
              <button
                onClick={handleCreateProject}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent-cyan text-bg-primary rounded-lg font-medium text-sm hover:bg-accent-cyan/90 transition-all"
              >
                <Plus size={18} />
                新建项目
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((project) => (
              <div
                key={project.id}
                onClick={() => navigate(`/editor/${project.id}`)}
                className="group bg-bg-secondary border border-border-subtle rounded-xl overflow-hidden cursor-pointer hover:border-accent-cyan/30 hover:shadow-lg hover:shadow-accent-cyan/5 transition-all duration-200"
              >
                <div className="aspect-video bg-bg-tertiary relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-accent-purple/20 to-accent-cyan/20 flex items-center justify-center">
                    <Film size={40} className="text-white/30" />
                  </div>
                  
                  <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs font-mono text-white">
                    {formatDuration(project.duration)}
                  </div>

                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => handleDeleteProject(project.id, e)}
                      className="p-1.5 bg-black/70 hover:bg-red-500/80 rounded text-white/80 hover:text-white"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-text-primary truncate group-hover:text-accent-cyan transition-colors">
                      {project.name}
                    </h3>
                    <button className="p-0.5 text-text-muted hover:text-text-secondary">
                      <MoreVertical size={16} />
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-1 mt-2 text-xs text-text-muted">
                    <Clock size={12} />
                    <span>{formatDate(project.updatedAt)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default ProjectList;
