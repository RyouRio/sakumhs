package models

import "time"

type User struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	Name            string    `gorm:"size:100;not null" json:"name"`
	Email           string    `gorm:"size:150;uniqueIndex;not null" json:"email"`
	PasswordHash    string    `gorm:"size:255;not null" json:"-"`
	ReminderEnabled bool      `gorm:"default:true;not null" json:"reminder_enabled"`
	ReminderTime    string    `gorm:"type:time;default:'20:00:00';not null" json:"reminder_time"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type Category struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UserID    uint      `gorm:"not null;index" json:"user_id"`
	Name      string    `gorm:"size:80;not null" json:"name"`
	Type      string    `gorm:"type:enum('income','expense');not null" json:"type"`
	CreatedAt time.Time `json:"created_at"`
}

type Transaction struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	UserID          uint      `gorm:"not null;index" json:"user_id"`
	CategoryID      uint      `gorm:"not null;index" json:"category_id"`
	Category        *Category `gorm:"foreignKey:CategoryID" json:"category,omitempty"`
	Type            string    `gorm:"type:enum('income','expense');not null" json:"type"`
	Amount          float64   `gorm:"type:decimal(15,2);not null" json:"amount"`
	TransactionDate string    `gorm:"type:date;not null" json:"transaction_date"`
	Note            string    `gorm:"size:255;not null;default:''" json:"note"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type Budget struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	UserID      uint      `gorm:"not null;index" json:"user_id"`
	CategoryID  *uint     `gorm:"index" json:"category_id"`
	Category    *Category `gorm:"foreignKey:CategoryID" json:"category,omitempty"`
	Month       uint8     `gorm:"not null" json:"month"`
	Year        uint16    `gorm:"not null" json:"year"`
	AmountLimit float64   `gorm:"type:decimal(15,2);not null" json:"amount_limit"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}
