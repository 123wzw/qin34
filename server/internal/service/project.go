package service

import (
	"fmt"
	"time"

	"flowedit-server/internal/model"
	"flowedit-server/internal/storage"

	"github.com/google/uuid"
)

type ProjectService struct {
	storage *storage.FileStorage
}

func NewProjectService(storage *storage.FileStorage) *ProjectService {
	return &ProjectService{storage: storage}
}

func (s *ProjectService) ListProjects() ([]model.Project, error) {
	return s.storage.ListProjects()
}

func (s *ProjectService) GetProject(id string) (*model.Project, error) {
	return s.storage.GetProject(id)
}

func (s *ProjectService) CreateProject(name string, fps float64, width, height int) (*model.Project, error) {
	now := time.Now()
	proj := &model.Project{
		ID:        uuid.New().String(),
		Name:      name,
		Fps:       fps,
		Width:     width,
		Height:    height,
		Data:      "{}",
		CreatedAt: now,
		UpdatedAt: now,
	}

	if err := s.storage.SaveProject(proj); err != nil {
		return nil, err
	}

	return proj, nil
}

func (s *ProjectService) UpdateProject(id string, name, data string) (*model.Project, error) {
	proj, err := s.storage.GetProject(id)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	if name != "" {
		proj.Name = name
	}
	if data != "" {
		proj.Data = data
	}
	proj.UpdatedAt = time.Now()

	if err := s.storage.SaveProject(proj); err != nil {
		return nil, err
	}

	return proj, nil
}

func (s *ProjectService) DeleteProject(id string) error {
	return s.storage.DeleteProject(id)
}
