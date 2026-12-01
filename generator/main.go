package main

import (
	"fmt"
	"log"
	"os"

	"CBCTF/internal/generator"
	"CBCTF/internal/version"
)

func main() {
	if len(os.Args) == 2 && os.Args[1] == "--version" {
		fmt.Println(version.Version, version.Commit)
		return
	}
	var err error
	if len(os.Args) == 3 && os.Args[1] == "--install" {
		err = generator.Install(os.Args[2])
	} else {
		err = generator.Serve(os.Getenv("CBCTF_GENERATOR_TOKEN"))
	}
	if err != nil {
		log.Fatal(err)
	}
}
