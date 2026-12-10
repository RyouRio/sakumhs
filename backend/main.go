package main

import (
	"log"
	"os"
	"strings"

	"keuangan-mahasiswa-backend/config"
	"keuangan-mahasiswa-backend/handlers"
	"keuangan-mahasiswa-backend/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("File .env tidak ditemukan, menggunakan environment variable sistem.")
	}

	config.ConnectDatabase()

	router := gin.Default()

	// Konfigurasi CORS untuk frontend lokal (Vite 5173 / CRA 3000)
	allowedOrigins := os.Getenv("ALLOWED_ORIGINS")
	if allowedOrigins == "" {
		allowedOrigins = "http://localhost:5173,http://localhost:3000"
	}
	originsList := strings.Split(allowedOrigins, ",")
	for i := range originsList {
		originsList[i] = strings.TrimSpace(originsList[i])
	}

	router.Use(cors.New(cors.Config{
		AllowOrigins:     originsList,
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	api := router.Group("/api")
	{
		// Rute Publik Autentikasi
		auth := api.Group("/auth")
		{
			auth.POST("/register", handlers.Register)
			auth.POST("/login", handlers.Login)
		}

		// Rute Terproteksi JWT
		protected := api.Group("")
		protected.Use(middleware.AuthRequired())
		{
			// Profil & Pengaturan Pengingat
			protected.GET("/auth/me", handlers.Me)
			protected.PUT("/auth/reminder-settings", handlers.UpdateReminderSettings)

			// Kategori
			protected.GET("/categories", handlers.GetCategories)
			protected.POST("/categories", handlers.CreateCategory)
			protected.PUT("/categories/:id", handlers.UpdateCategory)
			protected.DELETE("/categories/:id", handlers.DeleteCategory)

			// Transaksi
			protected.GET("/transactions", handlers.GetTransactions)
			protected.POST("/transactions", handlers.CreateTransaction)
			protected.PUT("/transactions/:id", handlers.UpdateTransaction)
			protected.DELETE("/transactions/:id", handlers.DeleteTransaction)

			// Anggaran Bulanan
			protected.GET("/budgets", handlers.GetBudgets)
			protected.POST("/budgets", handlers.CreateBudget)
			protected.PUT("/budgets/:id", handlers.UpdateBudget)
			protected.DELETE("/budgets/:id", handlers.DeleteBudget)

			// Dashboard & Grafik
			protected.GET("/dashboard/summary", handlers.GetDashboardSummary)
			protected.GET("/dashboard/charts", handlers.GetDashboardCharts)
		}
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server backend berjalan pada http://localhost:%s", port)
	if err := router.Run(":" + port); err != nil {
		log.Fatalf("Gagal menjalankan server: %v", err)
	}
}
