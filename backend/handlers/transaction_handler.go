package handlers

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"keuangan-mahasiswa-backend/config"
	"keuangan-mahasiswa-backend/middleware"
	"keuangan-mahasiswa-backend/models"
	"keuangan-mahasiswa-backend/utils"

	"github.com/gin-gonic/gin"
)

type TransactionRequest struct {
	CategoryID      uint    `json:"category_id" binding:"required"`
	Type            string  `json:"type" binding:"required,oneof=income expense"`
	Amount          float64 `json:"amount" binding:"required,gt=0"`
	TransactionDate string  `json:"transaction_date" binding:"required"`
	Note            string  `json:"note"`
}

func GetTransactions(c *gin.Context) {
	userID := middleware.GetUserID(c)

	query := config.DB.Preload("Category").Where("transactions.user_id = ?", userID)

	if txType := c.Query("type"); txType == "income" || txType == "expense" {
		query = query.Where("transactions.type = ?", txType)
	}
	if catID := c.Query("category_id"); catID != "" {
		query = query.Where("transactions.category_id = ?", catID)
	}
	if monthStr := c.Query("month"); monthStr != "" {
		if m, err := strconv.Atoi(monthStr); err == nil && m >= 1 && m <= 12 {
			query = query.Where("MONTH(transactions.transaction_date) = ?", m)
		}
	}
	if yearStr := c.Query("year"); yearStr != "" {
		if y, err := strconv.Atoi(yearStr); err == nil && y >= 2000 {
			query = query.Where("YEAR(transactions.transaction_date) = ?", y)
		}
	}
	if search := strings.TrimSpace(c.Query("search")); search != "" {
		likePattern := "%" + search + "%"
		query = query.Joins("LEFT JOIN categories ON categories.id = transactions.category_id").
			Where("transactions.note LIKE ? OR categories.name LIKE ?", likePattern, likePattern)
	}

	var transactions []models.Transaction
	if err := query.Order("transactions.transaction_date DESC, transactions.id DESC").Find(&transactions).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memuat riwayat transaksi.")
		return
	}

	utils.Success(c, http.StatusOK, "Riwayat transaksi berhasil dimuat.", transactions)
}

func CreateTransaction(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req TransactionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Data transaksi tidak valid. Pastikan tipe, kategori, nominal (> 0), dan tanggal terisi benar.")
		return
	}

	if _, err := time.Parse("2006-01-02", req.TransactionDate); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format tanggal harus YYYY-MM-DD.")
		return
	}

	var category models.Category
	if err := config.DB.Where("id = ? AND user_id = ?", req.CategoryID, userID).First(&category).Error; err != nil {
		utils.Error(c, http.StatusBadRequest, "Kategori tidak ditemukan.")
		return
	}
	if category.Type != req.Type {
		utils.Error(c, http.StatusBadRequest, "Kategori yang dipilih tidak sesuai dengan tipe transaksi.")
		return
	}

	tx := models.Transaction{
		UserID:          userID,
		CategoryID:      req.CategoryID,
		Type:            req.Type,
		Amount:          req.Amount,
		TransactionDate: req.TransactionDate,
		Note:            strings.TrimSpace(req.Note),
	}

	if err := config.DB.Create(&tx).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menyimpan transaksi.")
		return
	}

	config.DB.Preload("Category").First(&tx, tx.ID)
	utils.Success(c, http.StatusCreated, "Transaksi berhasil dicatat.", tx)
}

func UpdateTransaction(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID transaksi tidak valid.")
		return
	}

	var tx models.Transaction
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&tx).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Transaksi tidak ditemukan.")
		return
	}

	var req TransactionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Data pembaruan transaksi tidak valid.")
		return
	}

	if _, err := time.Parse("2006-01-02", req.TransactionDate); err != nil {
		utils.Error(c, http.StatusBadRequest, "Format tanggal harus YYYY-MM-DD.")
		return
	}

	var category models.Category
	if err := config.DB.Where("id = ? AND user_id = ?", req.CategoryID, userID).First(&category).Error; err != nil {
		utils.Error(c, http.StatusBadRequest, "Kategori tidak ditemukan.")
		return
	}
	if category.Type != req.Type {
		utils.Error(c, http.StatusBadRequest, "Kategori yang dipilih tidak sesuai dengan tipe transaksi.")
		return
	}

	tx.CategoryID = req.CategoryID
	tx.Type = req.Type
	tx.Amount = req.Amount
	tx.TransactionDate = req.TransactionDate
	tx.Note = strings.TrimSpace(req.Note)

	if err := config.DB.Save(&tx).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memperbarui transaksi.")
		return
	}

	config.DB.Preload("Category").First(&tx, tx.ID)
	utils.Success(c, http.StatusOK, "Transaksi berhasil diperbarui.", tx)
}

func DeleteTransaction(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID transaksi tidak valid.")
		return
	}

	var tx models.Transaction
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&tx).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Transaksi tidak ditemukan.")
		return
	}

	if err := config.DB.Delete(&tx).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghapus transaksi.")
		return
	}

	utils.Success(c, http.StatusOK, "Transaksi berhasil dihapus.", nil)
}
