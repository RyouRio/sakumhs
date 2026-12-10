package handlers

import (
	"math"
	"net/http"
	"strconv"
	"time"

	"keuangan-mahasiswa-backend/config"
	"keuangan-mahasiswa-backend/middleware"
	"keuangan-mahasiswa-backend/models"
	"keuangan-mahasiswa-backend/utils"

	"github.com/gin-gonic/gin"
)

type BudgetRequest struct {
	CategoryID  *uint   `json:"category_id"`
	Month       uint8   `json:"month" binding:"required,min=1,max=12"`
	Year        uint16  `json:"year" binding:"required,min=2000"`
	AmountLimit float64 `json:"amount_limit" binding:"required,gt=0"`
}

type BudgetUpdateRequest struct {
	AmountLimit float64 `json:"amount_limit" binding:"required,gt=0"`
}

type BudgetWithProgress struct {
	ID              uint             `json:"id"`
	UserID          uint             `json:"user_id"`
	CategoryID      *uint            `json:"category_id"`
	Category        *models.Category `json:"category,omitempty"`
	CategoryName    string           `json:"category_name"`
	Month           uint8            `json:"month"`
	Year            uint16           `json:"year"`
	AmountLimit     float64          `json:"amount_limit"`
	SpentAmount     float64          `json:"spent_amount"`
	RemainingAmount float64          `json:"remaining_amount"`
	Percentage      float64          `json:"percentage"`
	Status          string           `json:"status"` // safe (<70%), warning (70-90%), danger (>90%)
}

func computeBudgetProgress(userID uint, b models.Budget) BudgetWithProgress {
	var spent float64
	query := config.DB.Model(&models.Transaction{}).
		Select("COALESCE(SUM(amount), 0)").
		Where("user_id = ? AND type = 'expense' AND MONTH(transaction_date) = ? AND YEAR(transaction_date) = ?",
			userID, b.Month, b.Year)

	categoryName := "Anggaran Keseluruhan Bulanan"
	if b.CategoryID != nil {
		query = query.Where("category_id = ?", *b.CategoryID)
		if b.Category != nil {
			categoryName = b.Category.Name
		}
	}

	query.Scan(&spent)

	remaining := b.AmountLimit - spent
	percentage := 0.0
	if b.AmountLimit > 0 {
		percentage = math.Round((spent/b.AmountLimit)*1000) / 10
	}

	status := "safe"
	if percentage > 90 {
		status = "danger"
	} else if percentage >= 70 {
		status = "warning"
	}

	return BudgetWithProgress{
		ID:              b.ID,
		UserID:          b.UserID,
		CategoryID:      b.CategoryID,
		Category:        b.Category,
		CategoryName:    categoryName,
		Month:           b.Month,
		Year:            b.Year,
		AmountLimit:     b.AmountLimit,
		SpentAmount:     spent,
		RemainingAmount: remaining,
		Percentage:      percentage,
		Status:          status,
	}
}

func GetBudgets(c *gin.Context) {
	userID := middleware.GetUserID(c)
	now := time.Now()
	month := int(now.Month())
	year := now.Year()

	if m, err := strconv.Atoi(c.Query("month")); err == nil && m >= 1 && m <= 12 {
		month = m
	}
	if y, err := strconv.Atoi(c.Query("year")); err == nil && y >= 2000 {
		year = y
	}

	var budgets []models.Budget
	if err := config.DB.Preload("Category").
		Where("user_id = ? AND month = ? AND year = ?", userID, month, year).
		Order("category_id IS NOT NULL ASC, id ASC").
		Find(&budgets).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memuat daftar anggaran.")
		return
	}

	result := make([]BudgetWithProgress, 0, len(budgets))
	for _, b := range budgets {
		result = append(result, computeBudgetProgress(userID, b))
	}

	utils.Success(c, http.StatusOK, "Daftar anggaran bulanan berhasil dimuat.", result)
}

func CreateBudget(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req BudgetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Data anggaran tidak valid. Pastikan bulan, tahun, dan nominal batas (> 0) terisi benar.")
		return
	}

	if req.CategoryID != nil {
		var cat models.Category
		if err := config.DB.Where("id = ? AND user_id = ?", *req.CategoryID, userID).First(&cat).Error; err != nil {
			utils.Error(c, http.StatusBadRequest, "Kategori tidak ditemukan.")
			return
		}
		if cat.Type != "expense" {
			utils.Error(c, http.StatusBadRequest, "Anggaran hanya dapat ditetapkan untuk kategori pengeluaran.")
			return
		}
	}

	var existing models.Budget
	dupQuery := config.DB.Where("user_id = ? AND month = ? AND year = ?", userID, req.Month, req.Year)
	if req.CategoryID == nil {
		dupQuery = dupQuery.Where("category_id IS NULL")
	} else {
		dupQuery = dupQuery.Where("category_id = ?", *req.CategoryID)
	}
	if err := dupQuery.First(&existing).Error; err == nil {
		utils.Error(c, http.StatusConflict, "Anggaran untuk periode dan kategori tersebut sudah ada. Silakan ubah anggaran yang tersedia.")
		return
	}

	budget := models.Budget{
		UserID:      userID,
		CategoryID:  req.CategoryID,
		Month:       req.Month,
		Year:        req.Year,
		AmountLimit: req.AmountLimit,
	}

	if err := config.DB.Create(&budget).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan anggaran.")
		return
	}

	config.DB.Preload("Category").First(&budget, budget.ID)
	utils.Success(c, http.StatusCreated, "Anggaran bulanan berhasil ditetapkan.", computeBudgetProgress(userID, budget))
}

func UpdateBudget(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID anggaran tidak valid.")
		return
	}

	var budget models.Budget
	if err := config.DB.Preload("Category").Where("id = ? AND user_id = ?", id, userID).First(&budget).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Anggaran tidak ditemukan.")
		return
	}

	var req BudgetUpdateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Nominal batas anggaran harus lebih besar dari 0.")
		return
	}

	budget.AmountLimit = req.AmountLimit
	if err := config.DB.Save(&budget).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memperbarui anggaran.")
		return
	}

	utils.Success(c, http.StatusOK, "Anggaran bulanan berhasil diperbarui.", computeBudgetProgress(userID, budget))
}

func DeleteBudget(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID anggaran tidak valid.")
		return
	}

	var budget models.Budget
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&budget).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Anggaran tidak ditemukan.")
		return
	}

	if err := config.DB.Delete(&budget).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghapus anggaran.")
		return
	}

	utils.Success(c, http.StatusOK, "Anggaran berhasil dihapus.", nil)
}
