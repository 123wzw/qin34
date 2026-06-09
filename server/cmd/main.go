package main

import (
	"log"

	"flowedit-server/internal/handler"
	"flowedit-server/internal/service"
	"flowedit-server/internal/storage"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	store := storage.NewFileStorage("data")

	projectService := service.NewProjectService(store)
	exportService := service.NewExportService(store, 2)

	h := handler.NewHandler(projectService, exportService, store)

	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowAllOrigins:  true,
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	api := r.Group("/api")
	{
		projects := api.Group("/projects")
		{
			projects.GET("", h.ListProjects)
			projects.POST("", h.CreateProject)
			projects.GET("/:id", h.GetProject)
			projects.PUT("/:id", h.UpdateProject)
			projects.DELETE("/:id", h.DeleteProject)
		}

		media := api.Group("/projects/:projectId/media")
		{
			media.POST("", h.UploadMedia)
		}

		exports := api.Group("/exports")
		{
			exports.POST("/:projectId", h.CreateExport)
			exports.GET("/:id", h.GetExport)
			exports.GET("/:id/download", h.DownloadExport)
		}
	}

	log.Println("FlowEdit server starting on :8080")
	if err := r.Run(":8080"); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
