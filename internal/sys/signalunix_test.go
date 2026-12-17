//go:build !windows

package sys

import (
	"os"
	"os/signal"
	"syscall"
	"testing"
	"time"
)

func TestRegisteredSignalsReachTheirChannel(t *testing.T) {
	stop := make(chan os.Signal, 1)
	restart := make(chan os.Signal, 1)
	RegisterStopSignals(stop)
	RegisterRestartSignals(restart)
	t.Cleanup(func() {
		signal.Stop(stop)
		signal.Stop(restart)
	})

	for _, want := range []syscall.Signal{syscall.SIGINT, syscall.SIGTERM} {
		if err := syscall.Kill(syscall.Getpid(), want); err != nil {
			t.Fatal(err)
		}
		select {
		case got := <-stop:
			if got != want {
				t.Fatalf("the stop channel received %v, want %v", got, want)
			}
		case <-time.After(10 * time.Second):
			t.Fatalf("%v did not reach the stop channel", want)
		}
	}

	if err := syscall.Kill(syscall.Getpid(), syscall.SIGUSR1); err != nil {
		t.Fatal(err)
	}
	select {
	case got := <-restart:
		if got != syscall.SIGUSR1 {
			t.Fatalf("the restart channel received %v, want %v", got, syscall.SIGUSR1)
		}
	case got := <-stop:
		t.Fatalf("the restart signal reached the stop channel: %v", got)
	case <-time.After(10 * time.Second):
		t.Fatal("SIGUSR1 did not reach the restart channel")
	}
}
