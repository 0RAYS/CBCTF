package oa

import (
	"embed"
	"fmt"

	"CBCTF/internal/config"
	"CBCTF/internal/model"
)

var (
	//go:embed logo/hduhelp.png
	hduhelpFile    embed.FS
	HDUHelpLogo, _ = hduhelpFile.ReadFile("logo/hduhelp.png")
)

func GetDefaultHDUHelpOauth() model.Oauth {
	return model.Oauth{
		AuthURL:          "https://api.hduhelp.com/oauth/authorize",
		TokenURL:         "https://api.hduhelp.com/oauth/token",
		UserInfoURL:      "https://api.hduhelp.com/salmon_base/student/info",
		CallbackURL:      fmt.Sprintf("%s/oauth/hduhelp/callback", config.Get().PublicURL),
		ClientID:         "",
		ClientSecret:     "",
		Provider:         "HDUHelp",
		Uri:              "hduhelp",
		IDClaim:          "{data.staffId}",
		NameClaim:        "{data.staffId}",
		EmailClaim:       "{data.staffId}@hdu.edu.cn",
		PictureClaim:     "",
		DescriptionClaim: "{data.unitName} {data.majorName} {data.staffName}",
		On:               false,
		Picture:          model.FileURL(fmt.Sprintf("%s/assets?filename=hduhelp", config.Get().PublicURL)),
	}
}
