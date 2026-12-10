package handlers

import (
	"net/http"
	"strings"
	"time"

	"keuangan-mahasiswa-backend/config"
	"keuangan-mahasiswa-backend/middleware"
	"keuangan-mahasiswa-backend/models"
	"keuangan-mahasiswa-backend/utils"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type RegisterRequest struct {
	Name            string `json:"name" binding:"required"`
	Email           string `json:"email" binding:"required,email"`
	Password        string `json:"password" binding:"required,min=6"`
	ConfirmPassword string `json:"confirm_password" binding:"required"`
}

type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

type ReminderSettingsRequest struct {
	ReminderEnabled bool   `json:"reminder_enabled"`
	ReminderTime    string `json:"reminder_time" binding:"required"`
}

var defaultCategories = []struct {
	Name string
	Type string
}{
	// Pengeluaran
	{Name: "Makan & Minum", Type: "expense"},
	{Name: "Transportasi", Type: "expense"},
	{Name: "Kuliah & Tugas", Type: "expense"},
	{Name: "Hiburan", Type: "expense"},
	{Name: "Kos & Tagihan", Type: "expense"},
	{Name: "Lainnya", Type: "expense"},
	// Pemasukan
	{Name: "Uang Saku / Kiriman Orang Tua", Type: "income"},
	{Name: "Gaji / Magang", Type: "income"},
	{Name: "Beasiswa", Type: "income"},
	{Name: "Lainnya", Type: "income"},
}

func Register(c *gin.Context) {
	var req RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Data pendaftaran tidak valid. Pastikan nama, email valid, dan password minimal 6 karakter.")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	if req.Name == "" {
		utils.Error(c, http.StatusBadRequest, "Nama lengkap wajib diisi.")
		return
	}
	if req.Password != req.ConfirmPassword {
		utils.Error(c, http.StatusBadRequest, "Konfirmasi password tidak cocok.")
		return
	}

	var existing models.User
	if err := config.DB.Where("email = ?", req.Email).First(&existing).Error; err == nil {
		utils.Error(c, http.StatusConflict, "Email sudah terdaftar. Silakan gunakan email lain atau masuk.")
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memproses password.")
		return
	}

	user := models.User{
		Name:            req.Name,
		Email:           req.Email,
		PasswordHash:    string(hashedPassword),
		ReminderEnabled: true,
		ReminderTime:    "20:00:00",
	}

	err = config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&user).Error; err != nil {
			return err
		}

		categories := make([]models.Category, 0, len(defaultCategories))
		for _, dc := range defaultCategories {
			categories = append(categories, models.Category{
				UserID: user.ID,
				Name:   dc.Name,
				Type:   dc.Type,
			})
		}
		if err := tx.Create(&categories).Error; err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal membuat akun baru.")
		return
	}

	token, err := utils.GenerateToken(user.ID, user.Email)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Akun berhasil dibuat, namun gagal membuat token sesi.")
		return
	}

	utils.Success(c, http.StatusCreated, "Pendaftaran berhasil! Selamat datang.", gin.H{
		"token": token,
		"user":  user,
	})
}

func Login(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Masukkan email dan password yang valid.")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	var user models.User
	if err := config.DB.Where("email = ?", email).First(&user).Error; err != nil {
		utils.Error(c, http.StatusUnauthorized, "Email atau password salah.")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		utils.Error(c, http.StatusUnauthorized, "Email atau password salah.")
		return
	}

	token, err := utils.GenerateToken(user.ID, user.Email)
	if err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal membuat token sesi.")
		return
	}

	utils.Success(c, http.StatusOK, "Berhasil masuk.", gin.H{
		"token": token,
		"user":  user,
	})
}

func Me(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Pengguna tidak ditemukan.")
		return
	}

	utils.Success(c, http.StatusOK, "Profil pengguna berhasil dimuat.", user)
}

func UpdateReminderSettings(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req ReminderSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format pengaturan pengingat tidak valid.")
		return
	}

	timeStr := strings.TrimSpace(req.ReminderTime)
	if len(timeStr) == 5 {
		timeStr += ":00"
	}
	if _, err := time.Parse("15:04:05", timeStr); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format jam pengingat harus HH:MM (contoh: 20:00).")
		return
	}

	var user models.User
	if err := config.DB.First(&user, userID).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Pengguna tidak ditemukan.")
		return
	}

	user.ReminderEnabled = req.ReminderEnabled
	user.ReminderTime = timeStr

	if err := config.DB.Save(&user).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan pengaturan pengingat.")
		return
	}

	utils.Success(c, http.StatusOK, "Pengaturan pengingat harian berhasil diperbarui.", user)
}
