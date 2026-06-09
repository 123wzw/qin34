package model

import "time"

type Project struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Fps       float64   `json:"fps"`
	Width     int       `json:"width"`
	Height    int       `json:"height"`
	Data      string    `json:"data"`
	Thumbnail string    `json:"thumbnail,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type MediaItem struct {
	ID        string    `json:"id"`
	ProjectID string    `json:"projectId"`
	Name      string    `json:"name"`
	Type      string    `json:"type"`
	FileName  string    `json:"-"`
	Size      int64     `json:"size"`
	Duration  float64   `json:"duration"`
	Width     int       `json:"width,omitempty"`
	Height    int       `json:"height,omitempty"`
	Fps       float64   `json:"fps,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
}

type ExportTask struct {
	ID          string     `json:"id"`
	ProjectID   string     `json:"projectId"`
	Status      string     `json:"status"`
	Progress    float64    `json:"progress"`
	Format      string     `json:"format"`
	Resolution  string     `json:"resolution"`
	Bitrate     string     `json:"bitrate"`
	Fps         float64    `json:"fps"`
	OutputPath  string     `json:"-"`
	Error       string     `json:"error,omitempty"`
	CreatedAt   time.Time  `json:"createdAt"`
	CompletedAt *time.Time `json:"completedAt,omitempty"`
}

const (
	ExportStatusPending    = "pending"
	ExportStatusProcessing = "processing"
	ExportStatusCompleted  = "completed"
	ExportStatusFailed     = "failed"
)
