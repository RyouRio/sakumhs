package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"keuangan-mahasiswa-backend/config"
	"keuangan-mahasiswa-backend/middleware"
	"keuangan-mahasiswa-backend/models"
	"keuangan-mahasiswa-backend/utils"

	"github.com/gin-gonic/gin"
)

type CategoryRequest struct {
	Name string `json:"name" binding:"required"`
	Type string `json:"type" binding:"required,oneof=income expense"`
}

func GetCategories(c *gin.Context) {
	userID := middleware.GetUserID(c)
	catType := c.Query("type")

	query := config.DB.Where("user_id = ?", userID)
	if catType == "income" || catType == "expense" {
		query = query.Where("type = ?", catType)
	}

	var categories []models.Category
	if err := query.Order("type ASC, id ASC").Find(&categories).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memuat daftar kategori.")
		return
	}

	utils.Success(c, http.StatusOK, "Daftar kategori berhasil dimuat.", categories)
}

func CreateCategory(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req CategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Nama kategori dan tipe (income/expense) wajib diisi.")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		utils.Error(c, http.StatusBadRequest, "Nama kategori tidak boleh kosong.")
		return
	}

	var existing models.Category
	if err := config.DB.Where("user_id = ? AND LOWER(name) = LOWER(?) AND type = ?", userID, req.Name, req.Type).
		First(&existing).Error; err == nil {
		utils.Error(c, http.StatusConflict, "Kategori dengan nama dan tipe tersebut sudah ada.")
		return
	}

	category := models.Category{
		UserID: userID,
		Name:   req.Name,
		Type:   req.Type,
	}
	if err := config.DB.Create(&category).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menambahkan kategori.")
		return
	}

	utils.Success(c, http.StatusCreated, "Kategori berhasil ditambahkan.", category)
}

func UpdateCategory(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID kategori tidak valid.")
		return
	}

	var category models.Category
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&category).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Kategori tidak ditemukan.")
		return
	}

	var req CategoryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.Error(c, http.StatusBadRequest, "Nama kategori dan tipe wajib diisi.")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" {
		utils.Error(c, http.StatusBadRequest, "Nama kategori tidak boleh kosong.")
		return
	}

	if req.Type != category.Type {
		var txCount int64
		config.DB.Model(&models.Transaction{}).Where("category_id = ? AND user_id = ?", category.ID, userID).Count(&txCount)
		if txCount > 0 {
			utils.Error(c, http.StatusBadRequest, "Tipe kategori tidak dapat diubah karena sudah memiliki catatan transaksi.")
			return
		}
	}

	var duplicate models.Category
	if err := config.DB.Where("user_id = ? AND LOWER(name) = LOWER(?) AND type = ? AND id != ?", userID, req.Name, req.Type, category.ID).
		First(&duplicate).Error; err == nil {
		utils.Error(c, http.StatusConflict, "Kategori dengan nama dan tipe tersebut sudah ada.")
		return
	}

	category.Name = req.Name
	category.Type = req.Type
	if err := config.DB.Save(&category).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal memperbarui kategori.")
		return
	}

	utils.Success(c, http.StatusOK, "Kategori berhasil diperbarui.", category)
}

func DeleteCategory(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		utils.Error(c, http.StatusBadRequest, "ID kategori tidak valid.")
		return
	}

	var category models.Category
	if err := config.DB.Where("id = ? AND user_id = ?", id, userID).First(&category).Error; err != nil {
		utils.Error(c, http.StatusNotFound, "Kategori tidak ditemukan.")
		return
	}

	var txCount int64
	config.DB.Model(&models.Transaction{}).Where("category_id = ? AND user_id = ?", category.ID, userID).Count(&txCount)
	if txCount > 0 {
		utils.Error(c, http.StatusBadRequest, "Kategori tidak dapat dihapus karena masih digunakan oleh transaksi.")
		return
	}

	if err := config.DB.Delete(&category).Error; err != nil {
		utils.Error(c, http.StatusInternalServerError, "Gagal menghapus kategori.")
		return
	}

	utils.Success(c, http.StatusOK, "Kategori berhasil dihapus.", nil)
}
