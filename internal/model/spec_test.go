package model

import "testing"

func TestFlagBindingSite(t *testing.T) {
	sites := map[FlagBindingType]FlagBindingSite{
		EnvFlagBindingType:           FlagSiteEnvironment,
		FileFlagBindingType:          FlagSiteVolumeFile,
		CloudInitFileFlagBindingType: FlagSiteCloudInitFile,
		DeclaredFlagBindingType:      FlagSiteDeclared,
		"secret":                     FlagSiteUnknown,
	}
	for binding, want := range sites {
		if got := binding.Site(); got != want {
			t.Errorf("%q: site %d, want %d", binding, got, want)
		}
	}
}
