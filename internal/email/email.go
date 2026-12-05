package email

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"sync"
	"time"

	"github.com/wneessen/go-mail"

	"CBCTF/internal/db"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// connection 是一条已建立的 SMTP 连接。
type connection interface {
	Send(...*mail.Msg) error
	Close() error
}

type Sender struct {
	CreatedAt  time.Time
	Auth       connection
	Smtp       model.Smtp
	UpdateLock sync.Mutex
}

var (
	Senders []*Sender
	lock    sync.RWMutex
)

// dial 建立到 SMTP 服务器的连接。服务器提供 STARTTLS 时升级为加密连接，
// 否则明文发送；465 端口直接使用隐式 TLS。
var dial = func(smtp model.Smtp) (connection, error) {
	options := []mail.Option{
		mail.WithPort(smtp.Port),
		mail.WithHELO("localhost"),
		mail.WithTLSPolicy(mail.TLSOpportunistic),
	}
	if smtp.Port == 465 {
		options = append(options, mail.WithSSL())
	}
	if smtp.Address != "" {
		options = append(options,
			mail.WithSMTPAuth(mail.SMTPAuthPlain),
			mail.WithUsername(smtp.Address),
			mail.WithPassword(smtp.Pwd),
		)
	}
	client, err := mail.NewClient(smtp.Host, options...)
	if err != nil {
		return nil, err
	}
	if err := client.DialWithContext(context.Background()); err != nil {
		return nil, err
	}
	return client, nil
}

func Init() {
	lock.Lock()
	Senders = make([]*Sender, 0)
	lock.Unlock()
	smtpL, _, ret := db.InitSmtpRepo(db.DB).List(-1, -1, db.GetOptions{Conditions: map[string]any{"on": true}})
	if !ret.OK {
		log.Logger.Info("No enabled SMTP sender configured")
		return
	}
	for _, smtp := range smtpL {
		go AddSenders(smtp)
	}
}

func AddSenders(smtp model.Smtp) {
	auth, err := dial(smtp)
	if err != nil {
		log.Logger.Warningf("Failed to connect to email server %s:%d: %s", smtp.Host, smtp.Port, err)
		return
	}
	lock.Lock()
	Senders = append(Senders, &Sender{
		Auth:      auth,
		Smtp:      smtp,
		CreatedAt: time.Now(),
	})
	lock.Unlock()
}

func DelSenders(smtp model.Smtp) {
	lock.Lock()
	removed := make([]*Sender, 0)
	kept := make([]*Sender, 0, len(Senders))
	for _, sender := range Senders {
		if sender != nil && sender.Smtp.ID == smtp.ID {
			removed = append(removed, sender)
			continue
		}
		kept = append(kept, sender)
	}
	Senders = kept
	lock.Unlock()
	for _, sender := range removed {
		closeSender(sender)
	}
}

// closeSender 等在途的发送结束后关闭连接。
func closeSender(sender *Sender) {
	sender.UpdateLock.Lock()
	defer sender.UpdateLock.Unlock()
	if sender.Auth != nil {
		_ = sender.Auth.Close()
		sender.Auth = nil
	}
}

// Redial 重新建立连接并关闭旧连接，调用方必须持有 old.UpdateLock。
func Redial(old *Sender) error {
	auth, err := dial(old.Smtp)
	if err != nil {
		log.Logger.Warningf("Failed to connect to email server %s:%d: %s", old.Smtp.Host, old.Smtp.Port, err)
		return err
	}
	if old.Auth != nil {
		_ = old.Auth.Close()
	}
	old.Auth = auth
	old.CreatedAt = time.Now()
	log.Logger.Debugf("Redialed email server %s:%d successfully", old.Smtp.Host, old.Smtp.Port)
	return nil
}

// SendEmailWithSender sends an HTML email using a specific Sender.
func SendEmailWithSender(sender *Sender, to, subject, htmlContent string) error {
	message := mail.NewMsg(mail.WithNoDefaultUserAgent())
	err := message.From(sender.Smtp.Address)
	if err == nil {
		err = message.To(to)
	}
	if err != nil {
		return err
	}
	message.Subject(subject)
	message.SetBodyString(mail.TypeTextHTML, htmlContent)
	email := model.Email{
		SmtpID:  sender.Smtp.ID,
		From:    sender.Smtp.Address,
		To:      to,
		Subject: subject,
		Content: htmlContent,
		Success: true,
	}
	err = sender.Auth.Send(message)
	if err != nil {
		email.Success = false
	}
	if _, ret := db.InitEmailRepo(db.DB).Create(email); !ret.OK {
		log.Logger.Warningf("Failed to record email delivery: to=%s subject=%s reason=%v", to, subject, ret)
	}
	return err
}

// SendTestEmailViaSMTP dials the given SMTP config directly (bypassing the pool)
// and sends a fixed test HTML email to `to`. It does NOT require the config to be On.
func SendTestEmailViaSMTP(smtp model.Smtp, to string) error {
	html := buildTestHTML(smtp.Address)
	auth, err := dial(smtp)
	if err != nil {
		return fmt.Errorf("failed to connect to SMTP server %s:%d: %w", smtp.Host, smtp.Port, err)
	}
	defer func() { _ = auth.Close() }()
	sender := &Sender{Auth: auth, Smtp: smtp, CreatedAt: time.Now()}
	return SendEmailWithSender(sender, to, "SMTP Test Email", html)
}

// pickSender 随机取一个发送器，池为空时返回 nil。
func pickSender() *Sender {
	lock.RLock()
	defer lock.RUnlock()
	if len(Senders) == 0 {
		return nil
	}
	index, _ := rand.Int(rand.Reader, big.NewInt(int64(len(Senders))))
	return Senders[index.Int64()]
}

// SendEmail sends an HTML email via a randomly selected Sender from the pool.
func SendEmail(to, subject, htmlContent string) error {
	log.Logger.Debugf("Sending email to %s", to)
	for count := 1; ; count++ {
		sender := pickSender()
		if sender == nil {
			return fmt.Errorf("no email sender configured")
		}
		// 连接在发送期间不能被重拨或关闭，所以锁持有到发送结束。
		sender.UpdateLock.Lock()
		if sender.CreatedAt.Add(time.Minute).After(time.Now()) || Redial(sender) == nil {
			err := SendEmailWithSender(sender, to, subject, htmlContent)
			sender.UpdateLock.Unlock()
			return err
		}
		sender.UpdateLock.Unlock()
		if count > 5 {
			return fmt.Errorf("failed too many times to connect smtp servers")
		}
	}
}
