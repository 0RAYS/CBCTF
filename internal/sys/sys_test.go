package sys

import (
	"os"
	"os/exec"
	"testing"
	"time"
)

// TestHelperProcess blocks until the process is killed. It runs as a child of
// the test binary so Restart acts on a process of its own.
func TestHelperProcess(t *testing.T) {
	if os.Getenv("CBCTF_SYS_HELPER") != "1" {
		t.Skip("helper process")
	}
	time.Sleep(time.Minute)
}

func TestRestartStopsTheProcess(t *testing.T) {
	command := exec.Command(os.Args[0], "-test.run=TestHelperProcess")
	command.Env = append(os.Environ(), "CBCTF_SYS_HELPER=1")
	if err := command.Start(); err != nil {
		t.Fatal(err)
	}
	process, err := os.FindProcess(command.Process.Pid)
	if err != nil {
		_ = command.Process.Kill()
		t.Fatal(err)
	}
	if err := Restart(process); err != nil {
		_ = command.Process.Kill()
		t.Fatal(err)
	}

	exited := make(chan struct{})
	go func() {
		_ = command.Wait()
		close(exited)
	}()
	select {
	case <-exited:
	case <-time.After(30 * time.Second):
		_ = command.Process.Kill()
		t.Fatal("the process is still running after Restart")
	}
}
