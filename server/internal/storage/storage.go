package storage

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"sync"

	"flowedit-server/internal/model"
)

type FileStorage struct {
	basePath string
	mu       sync.RWMutex
}

func NewFileStorage(basePath string) *FileStorage {
	os.MkdirAll(filepath.Join(basePath, "projects"), 0755)
	os.MkdirAll(filepath.Join(basePath, "media"), 0755)
	os.MkdirAll(filepath.Join(basePath, "exports"), 0755)
	return &FileStorage{basePath: basePath}
}

func (s *FileStorage) projectsDir() string {
	return filepath.Join(s.basePath, "projects")
}

func (s *FileStorage) mediaDir() string {
	return filepath.Join(s.basePath, "media")
}

func (s *FileStorage) exportsDir() string {
	return filepath.Join(s.basePath, "exports")
}

func (s *FileStorage) projectPath(id string) string {
	return filepath.Join(s.projectsDir(), id+".json")
}

func (s *FileStorage) ListProjects() ([]model.Project, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	files, err := os.ReadDir(s.projectsDir())
	if err != nil {
		return nil, err
	}

	var projects []model.Project
	for _, f := range files {
		if filepath.Ext(f.Name()) != ".json" {
			continue
		}

		data, err := os.ReadFile(filepath.Join(s.projectsDir(), f.Name()))
		if err != nil {
			continue
		}

		var proj model.Project
		if err := json.Unmarshal(data, &proj); err != nil {
			continue
		}
		projects = append(projects, proj)
	}

	sort.Slice(projects, func(i, j int) bool {
		return projects[i].UpdatedAt.After(projects[j].UpdatedAt)
	})

	return projects, nil
}

func (s *FileStorage) GetProject(id string) (*model.Project, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	data, err := os.ReadFile(s.projectPath(id))
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	var proj model.Project
	if err := json.Unmarshal(data, &proj); err != nil {
		return nil, err
	}
	return &proj, nil
}

func (s *FileStorage) SaveProject(proj *model.Project) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	data, err := json.MarshalIndent(proj, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(s.projectPath(proj.ID), data, 0644)
}

func (s *FileStorage) DeleteProject(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	return os.Remove(s.projectPath(id))
}

func (s *FileStorage) SaveExportTask(task *model.ExportTask) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	dir := s.exportsDir()
	path := filepath.Join(dir, task.ID+".json")

	data, err := json.MarshalIndent(task, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(path, data, 0644)
}

func (s *FileStorage) GetExportTask(id string) (*model.ExportTask, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	path := filepath.Join(s.exportsDir(), id+".json")
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	var task model.ExportTask
	if err := json.Unmarshal(data, &task); err != nil {
		return nil, err
	}
	return &task, nil
}

func (s *FileStorage) GetMediaPath(projectID, mediaID string) string {
	dir := filepath.Join(s.mediaDir(), projectID)
	os.MkdirAll(dir, 0755)
	return filepath.Join(dir, mediaID)
}
