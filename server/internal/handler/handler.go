package handler

import (
	"net/http"
	"os"
	"path/filepath"

	"flowedit-server/internal/service"
	"flowedit-server/internal/storage"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	projectService *service.ProjectService
	exportService  *service.ExportService
	storage        *storage.FileStorage
}

func NewHandler(projectService *service.ProjectService, exportService *service.ExportService, storage *storage.FileStorage) *Handler {
	return &Handler{
		projectService: projectService,
		exportService:  exportService,
		storage:        storage,
	}
}

type CreateProjectRequest struct {
	Name   string  `json:"name"`
	Fps    float64 `json:"fps"`
	Width  int     `json:"width"`
	Height int     `json:"height"`
}

type UpdateProjectRequest struct {
	Name string `json:"name,omitempty"`
	Data string `json:"data,omitempty"`
}

type CreateExportRequest struct {
	Format     string `json:"format"`
	Resolution string `json:"resolution"`
	Bitrate    string `json:"bitrate"`
	Fps        float64 `json:"fps"`
}

func (h *Handler) ListProjects(c *gin.Context) {
	projects, err := h.projectService.ListProjects()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, projects)
}

func (h *Handler) GetProject(c *gin.Context) {
	id := c.Param("id")
	project, err := h.projectService.GetProject(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}
	c.JSON(http.StatusOK, project)
}

func (h *Handler) CreateProject(c *gin.Context) {
	var req CreateProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Name == "" {
		req.Name = "Untitled Project"
	}
	if req.Fps == 0 {
		req.Fps = 30
	}
	if req.Width == 0 {
		req.Width = 1920
	}
	if req.Height == 0 {
		req.Height = 1080
	}

	project, err := h.projectService.CreateProject(req.Name, req.Fps, req.Width, req.Height)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, project)
}

func (h *Handler) UpdateProject(c *gin.Context) {
	id := c.Param("id")

	var req UpdateProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	project, err := h.projectService.UpdateProject(id, req.Name, req.Data)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, project)
}

func (h *Handler) DeleteProject(c *gin.Context) {
	id := c.Param("id")
	if err := h.projectService.DeleteProject(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) UploadMedia(c *gin.Context) {
	projectID := c.Param("projectId")

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	mediaID := file.Filename
	savePath := filepath.Join("data", "media", projectID, mediaID)

	os.MkdirAll(filepath.Dir(savePath), 0755)
	if err := c.SaveUploadedFile(file, savePath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":       mediaID,
		"name":     file.Filename,
		"size":     file.Size,
		"projectId": projectID,
	})
}

func (h *Handler) CreateExport(c *gin.Context) {
	projectID := c.Param("projectId")

	var req CreateExportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Format == "" {
		req.Format = "mp4"
	}
	if req.Resolution == "" {
		req.Resolution = "1080p"
	}
	if req.Bitrate == "" {
		req.Bitrate = "4M"
	}
	if req.Fps == 0 {
		req.Fps = 30
	}

	task, err := h.exportService.SubmitTask(projectID, req.Format, req.Resolution, req.Bitrate, req.Fps)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, task)
}

func (h *Handler) GetExport(c *gin.Context) {
	id := c.Param("id")

	task, err := h.exportService.GetTask(id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Export task not found"})
		return
	}

	c.JSON(http.StatusOK, task)
}

func (h *Handler) DownloadExport(c *gin.Context) {
	id := c.Param("id")

	outputPath, err := h.exportService.GetOutputPath(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if _, err := os.Stat(outputPath); os.IsNotExist(err) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Export file not found"})
		return
	}

	c.FileAttachment(outputPath, "export.mp4")
}
