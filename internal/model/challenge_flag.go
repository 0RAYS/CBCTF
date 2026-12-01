package model

import (
	"math"
	"regexp"
	"time"

	"CBCTF/internal/utils"
)

var (
	StaticFlagTmpl  = regexp.MustCompile(`static\{(.*?)}`)
	UUIDFlagTmpl    = regexp.MustCompile(`uuid\{(.*?)}`)
	DynamicFlagTmpl = regexp.MustCompile(`leet\{(.*?)}`)
)

// RenderFlagValue 渲染 flag 模板:static 取字面量,leet 做字符替换,uuid 每次生成新值。
func RenderFlagValue(value string) string {
	if result := StaticFlagTmpl.FindAllStringSubmatch(value, 1); len(result) > 0 {
		return result[0][1]
	}
	if result := DynamicFlagTmpl.FindAllStringSubmatch(value, 1); len(result) > 0 {
		return utils.Leet(result[0][1])
	}
	if result := UUIDFlagTmpl.FindAllStringSubmatch(value, 1); len(result) > 0 {
		return utils.UUID()
	}
	return value
}

// 申明 flag 的取值必须与队伍无关,leet{} 与 uuid{} 会随队伍变化,不能用来申明。
var declaredFlagDynamicTmpl = regexp.MustCompile(`(leet|uuid)\{.*?}`)

// IsStaticFlagValue 判断取值是不是静态文本。
func IsStaticFlagValue(value string) bool {
	return !declaredFlagDynamicTmpl.MatchString(value)
}

// DeclaredFlagValue 取申明 flag 的取值,static{} 展开成花括号里的字面量,其余文本原样保留。
func DeclaredFlagValue(value string) string {
	if result := StaticFlagTmpl.FindAllStringSubmatch(value, 1); len(result) > 0 {
		return result[0][1]
	}
	return value
}

type ScoreType uint

const (
	StaticScoreType      ScoreType = 0
	LinearScoreType      ScoreType = 1
	LogarithmicScoreType ScoreType = 2

	FirstBloodRate  float64 = 0.05
	SecondBloodRate float64 = 0.03
	ThirdBloodRate  float64 = 0.01

	DefaultFlagScore    float64 = 1000
	DefaultFlagDecay    float64 = 100
	DefaultFlagMinScore float64 = 100
)

// ChallengeFlag 题目上的 flag 定义，同时承载计分参数。
// Binding 是 flag 注入绑定。
// Generation 为代次，flag 模板变更时旧代次归档，新代次继续递增。
// Active 表示该 flag 是否为当前生效代次，只有生效代次参与发题与计分。
type ChallengeFlag struct {
	ChallengeID  uint         `gorm:"index" json:"challenge_id"`
	Challenge    Challenge    `json:"-"`
	Submissions  []Submission `gorm:"constraint:OnDelete:CASCADE;" json:"-"`
	TeamFlags    []TeamFlag   `gorm:"constraint:OnDelete:CASCADE;" json:"-"`
	Value        string       `json:"value"`
	Binding      FlagBinding  `gorm:"serializer:json;type:jsonb;default:'{}'" json:"binding"`
	Generation   int          `gorm:"default:1;index:idx_challenge_flags_challenge_active,priority:3" json:"generation"`
	Active       bool         `gorm:"default:true;index:idx_challenge_flags_challenge_active,priority:2" json:"active"`
	Score        float64      `gorm:"default:1000" json:"score"`
	CurrentScore float64      `gorm:"default:1000" json:"current_score"`
	Decay        float64      `gorm:"default:100" json:"decay"`
	MinScore     float64      `gorm:"default:100" json:"min_score"`
	ScoreType    ScoreType    `gorm:"default:0" json:"score_type"`
	Solvers      int64        `json:"solvers"`
	Last         time.Time    `gorm:"default:null" json:"last"`
	BaseModel
}

// NewChallengeFlag 构造带默认计分参数的 flag。
// 所有写入题库的 flag 都从这里取默认值,计分参数才不会随创建路径分叉。
func NewChallengeFlag(challengeID uint, value string, binding FlagBinding) ChallengeFlag {
	return ChallengeFlag{
		ChallengeID:  challengeID,
		Value:        value,
		Binding:      binding,
		Generation:   1,
		Active:       true,
		Score:        DefaultFlagScore,
		CurrentScore: DefaultFlagScore,
		Decay:        DefaultFlagDecay,
		MinScore:     DefaultFlagMinScore,
		ScoreType:    StaticScoreType,
		Last:         time.Now(),
	}
}

// IsDeclared 判断这个 flag 是申明在环境里的 flag。
// 申明 flag 不由平台注入,答案就是申明值。
func (c ChallengeFlag) IsDeclared() bool {
	return c.Binding.Type == DeclaredFlagBindingType
}

func (c ChallengeFlag) CalcScore(solvers int64) float64 {
	if solvers < 0 {
		solvers = 0
	}
	var calc float64 = 0
	switch c.ScoreType {
	case StaticScoreType:
		calc = c.Score
	case LinearScoreType:
		calc = c.Score - float64(solvers)*c.Decay
	case LogarithmicScoreType:
		if c.Decay > 0 {
			k := 5.0 / c.Decay
			calc = (c.Score-c.MinScore)*math.Exp(-k*float64(solvers)) + c.MinScore
		} else {
			calc = c.MinScore
		}
	default:
		calc = c.Score
	}
	if calc < c.MinScore {
		calc = c.MinScore
	}
	return math.Trunc(calc*100) / 100
}
