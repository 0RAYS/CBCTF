package service

import (
	"CBCTF/internal/model"
)

// buildRangeSpec 构造靶场实例的规格。
// 靶场与普通容器题一样投放实例,区别只是网段之间按 x-peers 建立三层互通,
// 选手从任意开放端口的容器进入。
func buildRangeSpec(challenge model.Challenge, victim model.Victim, source victimSpecSource) (model.VictimSpec, model.RetVal) {
	spec, ret := buildVictimSpec(nil, victim, source)
	if !ret.OK {
		return model.VictimSpec{}, ret
	}
	if challenge.RangeConfig != nil {
		spec.Peers = challenge.RangeConfig.Peers
	}
	return spec, model.SuccessRetVal()
}
