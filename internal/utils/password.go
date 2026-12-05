package utils

import (
	"unicode"

	"golang.org/x/crypto/bcrypt"
)

// HashPassword 的 error 来自 bcrypt 本身，超出 72 字节的口令必须由调用方拒绝。
func HashPassword(password string) (string, error) {
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(hashedPassword), nil
}

func CompareHashAndPassword(hash string, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

func CheckPassword(password string) uint {
	var t, u, l, d, s uint

	if len(password) < 8 {
		return t
	}

	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			u++
		case unicode.IsLower(char):
			l++
		case unicode.IsDigit(char):
			d++
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			s++
		}
	}
	if u > 0 {
		t++
	}
	if l > 0 {
		t++
	}
	if d > 0 {
		t++
	}
	if s > 0 {
		t++
	}
	return t
}
