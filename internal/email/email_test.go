package email

import (
	"io"
	"testing"
	"time"

	"gopkg.in/gomail.v2"

	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type fakeConn struct{ closed int }

func (*fakeConn) Send(string, []string, io.WriterTo) error { return nil }

func (c *fakeConn) Close() error {
	c.closed++
	return nil
}

func newSender(smtp model.Smtp, conn gomail.SendCloser) *Sender {
	return &Sender{Auth: &conn, Smtp: smtp, CreatedAt: time.Now()}
}

func TestRedialClosesThePreviousConnection(t *testing.T) {
	log.Init()
	previous := dial
	t.Cleanup(func() { dial = previous })
	old, current := &fakeConn{}, &fakeConn{}
	dial = func(model.Smtp) (gomail.SendCloser, error) { return current, nil }
	sender := newSender(model.Smtp{ID: 1}, old)

	if err := Redial(sender); err != nil {
		t.Fatal(err)
	}
	if old.closed != 1 {
		t.Fatalf("previous connection closed %d times, want 1", old.closed)
	}
	if *sender.Auth != gomail.SendCloser(current) {
		t.Fatal("the sender must use the new connection")
	}
}

func TestDelSendersClosesTheRemovedConnections(t *testing.T) {
	log.Init()
	removed, kept := &fakeConn{}, &fakeConn{}
	lock.Lock()
	previous := Senders
	Senders = []*Sender{newSender(model.Smtp{ID: 1}, removed), newSender(model.Smtp{ID: 2}, kept)}
	lock.Unlock()
	t.Cleanup(func() {
		lock.Lock()
		Senders = previous
		lock.Unlock()
	})

	DelSenders(model.Smtp{ID: 1})

	if removed.closed != 1 {
		t.Fatalf("removed connection closed %d times, want 1", removed.closed)
	}
	if kept.closed != 0 {
		t.Fatalf("kept connection closed %d times, want 0", kept.closed)
	}
	if len(Senders) != 1 || Senders[0].Smtp.ID != 2 {
		t.Fatalf("pool after removal: %+v", Senders)
	}
}
