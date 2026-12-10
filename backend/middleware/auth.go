package middleware

import (
	"net/http"
	"strings"

	"keuangan-mahasiswa-backend/utils"

	"github.com/gin-gonic/gin"
)

const ContextUserIDKey = "user_id"

// AuthRequired memverifikasi token JWT pada header Authorization: Bearer <token>.
func AuthRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
			utils.Error(c, http.StatusUnauthorized, "Sesi tidak ditemukan. Silakan masuk terlebih dahulu.")
			c.Abort()
			return
		}

		tokenStr := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		claims, err := utils.ParseToken(tokenStr)
		if err != nil {
			utils.Error(c, http.StatusUnauthorized, "Sesi telah berakhir atau token tidak valid. Silakan masuk kembali.")
			c.Abort()
			return
		}

		c.Set(ContextUserIDKey, claims.UserID)
		c.Next()
	}
}

// GetUserID mengambil ID pengguna yang sedang login dari Gin context.
func GetUserID(c *gin.Context) uint {
	val, exists := c.Get(ContextUserIDKey)
	if !exists {
		return 0
	}
	userID, ok := val.(uint)
	if !ok {
		return 0
	}
	return userID
}
