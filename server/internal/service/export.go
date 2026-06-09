package service

import (
	"fmt"
	"os/exec"
	"sync"
	"time"

	"flowedit-server/internal/model"
	"flowedit-server/internal/storage"

	"github.com/google/uuid"
)

type ExportService struct {
	storage     *storage.FileStorage
	taskQueue   chan *model.ExportTask
	workerCount int
	activeTasks map[string]*model.ExportTask
	mu          sync.RWMutex
}

func NewExportService(storage *storage.FileStorage, workerCount int) *ExportService {
	if workerCount <= 0 {
		workerCount = 2
	}

	svc := &ExportService{
		storage:     storage,
		taskQueue:   make(chan *model.ExportTask, 100),
		workerCount: workerCount,
		activeTasks: make(map[string]*model.ExportTask),
	}

	for i := 0; i < workerCount; i++ {
		go svc.worker(i)
	}

	return svc
}

func (s *ExportService) SubmitTask(projectID string, format, resolution, bitrate string, fps float64) (*model.ExportTask, error) {
	task := &model.ExportTask{
		ID:         uuid.New().String(),
		ProjectID:  projectID,
		Status:     model.ExportStatusPending,
		Progress:   0,
		Format:     format,
		Resolution: resolution,
		Bitrate:    bitrate,
		Fps:        fps,
		CreatedAt:  time.Now(),
	}

	if err := s.storage.SaveExportTask(task); err != nil {
		return nil, err
	}

	s.mu.Lock()
	s.activeTasks[task.ID] = task
	s.mu.Unlock()

	s.taskQueue <- task
	return task, nil
}

func (s *ExportService) GetTask(taskID string) (*model.ExportTask, error) {
	s.mu.RLock()
	task, exists := s.activeTasks[taskID]
	s.mu.RUnlock()

	if exists {
		return task, nil
	}

	return s.storage.GetExportTask(taskID)
}

func (s *ExportService) worker(id int) {
	fmt.Printf("[Export Worker %d] Started\n", id)

	for task := range s.taskQueue {
		fmt.Printf("[Export Worker %d] Processing task %s\n", id, task.ID)
		s.processTask(task)
		fmt.Printf("[Export Worker %d] Task %s completed with status %s\n", id, task.ID, task.Status)
	}
}

func (s *ExportService) processTask(task *model.ExportTask) {
	s.mu.Lock()
	task.Status = model.ExportStatusProcessing
	task.Progress = 0
	s.mu.Unlock()
	s.storage.SaveExportTask(task)

	defer func() {
		s.mu.Lock()
		delete(s.activeTasks, task.ID)
		s.mu.Unlock()
	}()

	outputPath := fmt.Sprintf("%s/exports/%s.mp4", "data", task.ID)
	task.OutputPath = outputPath

	s.updateProgress(task, 10)

	proj, err := s.storage.GetProject(task.ProjectID)
	if err != nil {
		s.setError(task, "Project not found")
		return
	}

	s.updateProgress(task, 20)

	projectData := proj.Data
	_ = projectData

	cmd := exec.Command("ffmpeg",
		"-y",
		"-f", "lavfi",
		"-i", "color=c=black:s=1920x1080:d=5",
		"-f", "lavfi",
		"-i", "sine=frequency=1000:duration=5",
		"-c:v", "libx264",
		"-preset", "fast",
		"-c:a", "aac",
		"-shortest",
		outputPath,
	)

	err = cmd.Run()

	if err != nil {
		fmt.Printf("FFmpeg error: %v\n", err)
		s.setError(task, fmt.Sprintf("FFmpeg error: %v", err))
		return
	}

	now := time.Now()
	s.mu.Lock()
	task.Status = model.ExportStatusCompleted
	task.Progress = 100
	task.CompletedAt = &now
	s.mu.Unlock()
	s.storage.SaveExportTask(task)
}

func (s *ExportService) updateProgress(task *model.ExportTask, progress float64) {
	s.mu.Lock()
	task.Progress = progress
	s.mu.Unlock()
	s.storage.SaveExportTask(task)
}

func (s *ExportService) setError(task *model.ExportTask, errMsg string) {
	now := time.Now()
	s.mu.Lock()
	task.Status = model.ExportStatusFailed
	task.Error = errMsg
	task.CompletedAt = &now
	s.mu.Unlock()
	s.storage.SaveExportTask(task)
}

func (s *ExportService) GetOutputPath(taskID string) (string, error) {
	task, err := s.GetTask(taskID)
	if err != nil {
		return "", err
	}

	if task.Status != model.ExportStatusCompleted {
		return "", fmt.Errorf("export not completed")
	}

	return task.OutputPath, nil
}
