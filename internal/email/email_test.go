package email

import (
	"bufio"
	"encoding/base64"
	"fmt"
	"io"
	"mime/quotedprintable"
	"net"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/wneessen/go-mail"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type fakeConn struct{ closed int }

func (*fakeConn) Send(...*mail.Msg) error { return nil }

func (c *fakeConn) Close() error {
	c.closed++
	return nil
}

func newSender(smtp model.Smtp, conn connection) *Sender {
	return &Sender{Auth: conn, Smtp: smtp, CreatedAt: time.Now()}
}

func TestRedialClosesThePreviousConnection(t *testing.T) {
	log.Init()
	previous := dial
	t.Cleanup(func() { dial = previous })
	old, current := &fakeConn{}, &fakeConn{}
	dial = func(model.Smtp) (connection, error) { return current, nil }
	sender := newSender(model.Smtp{ID: 1}, old)

	if err := Redial(sender); err != nil {
		t.Fatal(err)
	}
	if old.closed != 1 {
		t.Fatalf("previous connection closed %d times, want 1", old.closed)
	}
	if sender.Auth != connection(current) {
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

// stubSMTP 是一个最小的 SMTP 服务器，只提供 PLAIN 认证且不提供 STARTTLS，
// 记录会话命令与收到的邮件原文。
type stubSMTP struct {
	listener net.Listener
	mu       sync.Mutex
	commands []string
	message  string
}

func startStubSMTP(t *testing.T) *stubSMTP {
	t.Helper()
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	stub := &stubSMTP{listener: listener}
	go func() {
		for {
			conn, err := listener.Accept()
			if err != nil {
				return
			}
			go stub.serve(conn)
		}
	}()
	t.Cleanup(func() { _ = listener.Close() })
	return stub
}

func (s *stubSMTP) serve(conn net.Conn) {
	defer func() { _ = conn.Close() }()
	reader := bufio.NewReader(conn)
	_, _ = fmt.Fprint(conn, "220 stub ESMTP\r\n")
	var data strings.Builder
	inData := false
	for {
		line, err := reader.ReadString('\n')
		if err != nil {
			return
		}
		line = strings.TrimRight(line, "\r\n")
		if inData {
			if line == "." {
				inData = false
				s.mu.Lock()
				s.message = data.String()
				s.mu.Unlock()
				_, _ = fmt.Fprint(conn, "250 OK queued\r\n")
				continue
			}
			data.WriteString(strings.TrimPrefix(line, ".") + "\r\n")
			continue
		}
		s.mu.Lock()
		s.commands = append(s.commands, line)
		s.mu.Unlock()
		switch command := strings.ToUpper(line); {
		case strings.HasPrefix(command, "EHLO"):
			_, _ = fmt.Fprint(conn, "250-stub\r\n250 AUTH PLAIN\r\n")
		case strings.HasPrefix(command, "HELO"):
			_, _ = fmt.Fprint(conn, "250 stub\r\n")
		case strings.HasPrefix(command, "AUTH"):
			_, _ = fmt.Fprint(conn, "235 2.7.0 OK\r\n")
		case command == "DATA":
			inData = true
			data.Reset()
			_, _ = fmt.Fprint(conn, "354 End data with <CR><LF>.<CR><LF>\r\n")
		case command == "QUIT":
			_, _ = fmt.Fprint(conn, "221 Bye\r\n")
			return
		default:
			_, _ = fmt.Fprint(conn, "250 OK\r\n")
		}
	}
}

// TestSendTestEmailViaSMTPDeliversTheMessage 发送测试邮件到一个不提供 STARTTLS 的
// 服务器，固定信封命令、认证凭据与邮件头。
func TestSendTestEmailViaSMTPDeliversTheMessage(t *testing.T) {
	log.Init()
	database, err := gorm.Open(postgres.Open("host=127.0.0.1 dbname=test"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true, SkipDefaultTransaction: true, Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	previous := db.DB
	db.DB = database
	t.Cleanup(func() { db.DB = previous })

	stub := startStubSMTP(t)
	address := stub.listener.Addr().(*net.TCPAddr)
	smtp := model.Smtp{Host: address.IP.String(), Port: address.Port, Address: "sender@example.com", Pwd: "secret"}
	if err := SendTestEmailViaSMTP(smtp, "receiver@example.com"); err != nil {
		t.Fatal(err)
	}

	stub.mu.Lock()
	commands, message := slices.Clone(stub.commands), stub.message
	stub.mu.Unlock()
	credentials := base64.StdEncoding.EncodeToString([]byte("\x00sender@example.com\x00secret"))
	for _, command := range []string{
		"EHLO localhost",
		"AUTH PLAIN " + credentials,
		"MAIL FROM:<sender@example.com>",
		"RCPT TO:<receiver@example.com>",
		"DATA",
	} {
		if !slices.Contains(commands, command) {
			t.Fatalf("the session lacks %q: %v", command, commands)
		}
	}

	headers, body, found := strings.Cut(message, "\r\n\r\n")
	if !found {
		t.Fatalf("the message has no body: %q", message)
	}
	for _, header := range []string{
		"From: <sender@example.com>",
		"To: <receiver@example.com>",
		"Subject: SMTP Test Email",
		"Content-Type: text/html; charset=UTF-8",
		"Content-Transfer-Encoding: quoted-printable",
	} {
		if !slices.Contains(strings.Split(headers, "\r\n"), header) {
			t.Fatalf("the message lacks the header %q: %q", header, headers)
		}
	}
	decoded, err := io.ReadAll(quotedprintable.NewReader(strings.NewReader(body)))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(decoded), "sender@example.com") {
		t.Fatalf("the body does not carry the sender address: %q", decoded)
	}
}
