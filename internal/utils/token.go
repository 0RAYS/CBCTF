package utils

import (
	"errors"
	"strconv"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type Claims struct {
	jwt.RegisteredClaims
	Name   string `json:"name"`
	UserID uint   `json:"id"`
	Gen    string `json:"gen,omitempty"`
}

// TokenTTL 登录令牌的有效期。
// 认证 cookie 的有效期必须与它一致, 否则 cookie 先过期会让用户在令牌仍然有效时被登出。
const TokenTTL = 6 * time.Hour

func GenerateToken(id uint, name, secret string, generation uint64) (tokenString string, err error) {
	claim := Claims{
		UserID:    id,
		Name:      name,
		Gen:       strconv.FormatUint(generation, 10),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(TokenTTL)),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
		NotBefore: jwt.NewNumericDate(time.Now())}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claim)
	tokenString, err = token.SignedString([]byte(secret))
	return tokenString, err
}

func ParseToken(t, secret string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(t, &Claims{}, func(_ *jwt.Token) (any, error) {
		return []byte(secret), nil
	})
	if err != nil {
		return nil, err
	}
	if token.Valid {
		if claims, ok := token.Claims.(*Claims); ok {
			return claims, nil
		}
	}
	return nil, errors.New("couldn't handle this token")
}
