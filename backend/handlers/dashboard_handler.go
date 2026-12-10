package handlers

import (
	"fmt"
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

type BudgetAlert struct {
	BudgetID     uint    `json:"budget_id"`
	CategoryName string  `json:"category_name"`
	AmountLimit  float64 `json:"amount_limit"`
	SpentAmount  float64 `json:"spent_amount"`
	Percentage   float64 `json:"percentage"`
	IsExceeded   bool    `json:"is_exceeded"`
}

type DailyReminderStatus struct {
	Enabled             bool   `json:"enabled"`
	Time                string `json:"time"`
	HasTransactionToday bool   `json:"has_transaction_today"`
	ShouldRemind        bool   `json:"should_remind"`
}

type TrendPoint struct {
	Label   string  `json:"label"`
	Income  float64 `json:"income"`
	Expense float64 `json:"expense"`
}

type CategoryProportion struct {
	CategoryID   uint    `json:"category_id"`
	CategoryName string  `json:"category_name"`
	TotalAmount  float64 `json:"total_amount"`
	Percentage   float64 `json:"percentage"`
}

func GetDashboardSummary(c *gin.Context) {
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

	var totalIncome, totalExpense float64
	config.DB.Model(&models.Transaction{}).
		Select("COALESCE(SUM(amount), 0)").
		Where("user_id = ? AND type = 'income'", userID).
		Scan(&totalIncome)
	config.DB.Model(&models.Transaction{}).
		Select("COALESCE(SUM(amount), 0)").
		Where("user_id = ? AND type = 'expense'", userID).
		Scan(&totalExpense)

	var monthlyIncome, monthlyExpense float64
	config.DB.Model(&models.Transaction{}).
		Select("COALESCE(SUM(amount), 0)").
		Where("user_id = ? AND type = 'income' AND MONTH(transaction_date) = ? AND YEAR(transaction_date) = ?", userID, month, year).
		Scan(&monthlyIncome)
	config.DB.Model(&models.Transaction{}).
		Select("COALESCE(SUM(amount), 0)").
		Where("user_id = ? AND type = 'expense' AND MONTH(transaction_date) = ? AND YEAR(transaction_date) = ?", userID, month, year).
		Scan(&monthlyExpense)

	// Peringatan anggaran (>= 80% terpakai)
	var budgets []models.Budget
	config.DB.Preload("Category").
		Where("user_id = ? AND month = ? AND year = ?", userID, month, year).
		Find(&budgets)

	alerts := make([]BudgetAlert, 0)
	for _, b := range budgets {
		prog := computeBudgetProgress(userID, b)
		if prog.Percentage >= 80 {
			alerts = append(alerts, BudgetAlert{
				BudgetID:     prog.ID,
				CategoryName: prog.CategoryName,
				AmountLimit:  prog.AmountLimit,
				SpentAmount:  prog.SpentAmount,
				Percentage:   prog.Percentage,
				IsExceeded:   prog.SpentAmount > prog.AmountLimit,
			})
		}
	}

	// Status pengingat harian
	var user models.User
	config.DB.First(&user, userID)

	todayStr := now.Format("2006-01-02")
	var todayCount int64
	config.DB.Model(&models.Transaction{}).
		Where("user_id = ? AND transaction_date = ?", userID, todayStr).
		Count(&todayCount)

	hasTxToday := todayCount > 0
	reminderStatus := DailyReminderStatus{
		Enabled:             user.ReminderEnabled,
		Time:                user.ReminderTime,
		HasTransactionToday: hasTxToday,
		ShouldRemind:        user.ReminderEnabled && !hasTxToday,
	}

	// 5 transaksi terbaru pada periode terpilih
	var recentTx []models.Transaction
	config.DB.Preload("Category").
		Where("user_id = ? AND MONTH(transaction_date) = ? AND YEAR(transaction_date) = ?", userID, month, year).
		Order("transaction_date DESC, id DESC").
		Limit(5).
		Find(&recentTx)

	utils.Success(c, http.StatusOK, "Ringkasan dashboard berhasil dimuat.", gin.H{
		"month":               month,
		"year":                year,
		"current_balance":     totalIncome - totalExpense,
		"monthly_income":      monthlyIncome,
		"monthly_expense":     monthlyExpense,
		"budget_alerts":       alerts,
		"daily_reminder":      reminderStatus,
		"recent_transactions": recentTx,
	})
}

var indonesianMonths = []string{
	"", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
	"Jul", "Agu", "Sep", "Okt", "Nov", "Des",
}

func GetDashboardCharts(c *gin.Context) {
	userID := middleware.GetUserID(c)
	now := time.Now()
	period := c.DefaultQuery("period", "daily")
	month := int(now.Month())
	year := now.Year()
	days := 7

	if m, err := strconv.Atoi(c.Query("month")); err == nil && m >= 1 && m <= 12 {
		month = m
	}
	if y, err := strconv.Atoi(c.Query("year")); err == nil && y >= 2000 {
		year = y
	}
	if d, err := strconv.Atoi(c.Query("days")); err == nil && (d == 7 || d == 30) {
		days = d
	}

	trend := make([]TrendPoint, 0)

	switch period {
	case "monthly":
		type row struct {
			M       int
			Type    string
			Total   float64
		}
		var rows []row
		config.DB.Model(&models.Transaction{}).
			Select("MONTH(transaction_date) as m, type, COALESCE(SUM(amount), 0) as total").
			Where("user_id = ? AND YEAR(transaction_date) = ?", userID, year).
			Group("MONTH(transaction_date), type").
			Scan(&rows)

		incomeMap := make(map[int]float64)
		expenseMap := make(map[int]float64)
		for _, r := range rows {
			if r.Type == "income" {
				incomeMap[r.M] = r.Total
			} else {
				expenseMap[r.M] = r.Total
			}
		}
		for m := 1; m <= 12; m++ {
			trend = append(trend, TrendPoint{
				Label:   indonesianMonths[m],
				Income:  incomeMap[m],
				Expense: expenseMap[m],
			})
		}

	case "yearly":
		startYear := year - 4
		type row struct {
			Y     int
			Type  string
			Total float64
		}
		var rows []row
		config.DB.Model(&models.Transaction{}).
			Select("YEAR(transaction_date) as y, type, COALESCE(SUM(amount), 0) as total").
			Where("user_id = ? AND YEAR(transaction_date) BETWEEN ? AND ?", userID, startYear, year).
			Group("YEAR(transaction_date), type").
			Scan(&rows)

		incomeMap := make(map[int]float64)
		expenseMap := make(map[int]float64)
		for _, r := range rows {
			if r.Type == "income" {
				incomeMap[r.Y] = r.Total
			} else {
				expenseMap[r.Y] = r.Total
			}
		}
		for y := startYear; y <= year; y++ {
			trend = append(trend, TrendPoint{
				Label:   strconv.Itoa(y),
				Income:  incomeMap[y],
				Expense: expenseMap[y],
			})
		}

	default: // "daily" (7 atau 30 hari terakhir)
		endDate := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
		startDate := endDate.AddDate(0, 0, -(days - 1))

		type row struct {
			DateStr string
			Type    string
			Total   float64
		}
		var rows []row
		config.DB.Model(&models.Transaction{}).
			Select("DATE_FORMAT(transaction_date, '%Y-%m-%d') as date_str, type, COALESCE(SUM(amount), 0) as total").
			Where("user_id = ? AND transaction_date BETWEEN ? AND ?", userID, startDate.Format("2006-01-02"), endDate.Format("2006-01-02")).
			Group("DATE_FORMAT(transaction_date, '%Y-%m-%d'), type").
			Scan(&rows)

		incomeMap := make(map[string]float64)
		expenseMap := make(map[string]float64)
		for _, r := range rows {
			if r.Type == "income" {
				incomeMap[r.DateStr] = r.Total
			} else {
				expenseMap[r.DateStr] = r.Total
			}
		}

		for d := 0; d < days; d++ {
			cur := startDate.AddDate(0, 0, d)
			key := cur.Format("2006-01-02")
			label := fmt.Sprintf("%02d %s", cur.Day(), indonesianMonths[int(cur.Month())])
			trend = append(trend, TrendPoint{
				Label:   label,
				Income:  incomeMap[key],
				Expense: expenseMap[key],
			})
		}
	}

	// Proporsi kategori pengeluaran pada bulan & tahun terpilih
	type catRow struct {
		CategoryID   uint
		CategoryName string
		TotalAmount  float64
	}
	var catRows []catRow
	config.DB.Table("transactions").
		Select("transactions.category_id, categories.name as category_name, COALESCE(SUM(transactions.amount), 0) as total_amount").
		Joins("JOIN categories ON categories.id = transactions.category_id").
		Where("transactions.user_id = ? AND transactions.type = 'expense' AND MONTH(transactions.transaction_date) = ? AND YEAR(transactions.transaction_date) = ?",
			userID, month, year).
		Group("transactions.category_id, categories.name").
		Order("total_amount DESC").
		Scan(&catRows)

	var grandTotal float64
	for _, r := range catRows {
		grandTotal += r.TotalAmount
	}

	proportions := make([]CategoryProportion, 0, len(catRows))
	for _, r := range catRows {
		pct := 0.0
		if grandTotal > 0 {
			pct = math.Round((r.TotalAmount/grandTotal)*1000) / 10
		}
		proportions = append(proportions, CategoryProportion{
			CategoryID:   r.CategoryID,
			CategoryName: r.CategoryName,
			TotalAmount:  r.TotalAmount,
			Percentage:   pct,
		})
	}

	utils.Success(c, http.StatusOK, "Data grafik berhasil dimuat.", gin.H{
		"period":              period,
		"trend":               trend,
		"category_proportion": proportions,
	})
}
