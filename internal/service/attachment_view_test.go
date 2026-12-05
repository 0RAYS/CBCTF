package service

import (
	"os"
	"path/filepath"
	"testing"

	"CBCTF/internal/config"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

func TestChallengeListAndStatusUseDownloadNameInsteadOfServerPath(t *testing.T) {
	previous, previousLog := config.Env, log.Logger
	config.Env = &config.Config{DataDir: t.TempDir()}
	log.Init()
	t.Cleanup(func() { config.Env, log.Logger = previous, previousLog })
	// Only file presentation is exercised; database queries run without a connection.
	tx := queryFailureDB(t)
	challenge := model.Challenge{ID: 3, Type: model.StaticChallengeType}
	if err := os.MkdirAll(filepath.Dir(challenge.StaticPath()), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(challenge.StaticPath(), []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	list, listRet := BuildChallengeRuntimeView(tx, model.Team{}, challenge)
	if !listRet.OK {
		t.Fatalf("runtime view: %+v", listRet)
	}
	status, ret := GetChallengeStatus(tx, model.Team{}, challenge)
	if !ret.OK {
		t.Fatal(ret)
	}
	if list.FileName != model.AttachmentFileName || status.FileName != list.FileName {
		t.Fatalf("list file=%q, status file=%q", list.FileName, status.FileName)
	}
}
