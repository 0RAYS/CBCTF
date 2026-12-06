package cmd

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
)

var path string

func init() {
	i18n.Init()
	log.Init()
}

func Cmd() {
	fs := flag.NewFlagSet(os.Args[0], flag.ExitOnError)
	fs.StringVar(&path, "c", "config.yaml", "Path to config file")
	fs.Usage = func() {
		_, _ = fmt.Fprintf(os.Stderr, "Usage: %s [options] [command]\n\n", os.Args[0])
		_, _ = fmt.Fprintln(os.Stderr, "Options:")
		fs.PrintDefaults()
	}
	_ = fs.Parse(os.Args[1:])

	config.Init(path)
	if err := log.AttachFile(filepath.Join(config.Env.DataDir, "logs")); err != nil {
		log.Logger.Warningf("Failed to attach the log file mirror: %s", err)
	}
	run()
}
