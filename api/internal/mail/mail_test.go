package mail

import (
	"bufio"
	"context"
	"net"
	"strings"
	"sync"
	"testing"
	"time"

	"skillstreak/api/internal/config"
)

// fakeSMTP is a minimal SMTP server on 127.0.0.1:0. It advertises AUTH PLAIN (no
// STARTTLS, which net/smtp allows on loopback), records the envelope and the DATA, and
// answers DATA's end with dataReply.
type fakeSMTP struct {
	addr      string
	dataReply string

	mu    sync.Mutex
	auth  string
	from  string
	rcpts []string
	data  string
	done  chan struct{}
}

func newFakeSMTP(t *testing.T, dataReply string) *fakeSMTP {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	f := &fakeSMTP{addr: ln.Addr().String(), dataReply: dataReply, done: make(chan struct{})}
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		defer close(f.done)
		f.serve(conn)
	}()
	return f
}

func (f *fakeSMTP) serve(conn net.Conn) {
	r := bufio.NewReader(conn)
	w := func(s string) { conn.Write([]byte(s + "\r\n")) }
	w("220 fake ESMTP")
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			return
		}
		line = strings.TrimRight(line, "\r\n")
		cmd := strings.ToUpper(line)
		switch {
		case strings.HasPrefix(cmd, "EHLO"), strings.HasPrefix(cmd, "HELO"):
			w("250-fake")
			w("250 AUTH PLAIN")
		case strings.HasPrefix(cmd, "AUTH"):
			f.mu.Lock()
			f.auth = line
			f.mu.Unlock()
			w("235 ok")
		case strings.HasPrefix(cmd, "MAIL FROM:"):
			f.mu.Lock()
			f.from = line[len("MAIL FROM:"):]
			f.mu.Unlock()
			w("250 ok")
		case strings.HasPrefix(cmd, "RCPT TO:"):
			f.mu.Lock()
			f.rcpts = append(f.rcpts, line[len("RCPT TO:"):])
			f.mu.Unlock()
			w("250 ok")
		case cmd == "DATA":
			w("354 go on")
			var b strings.Builder
			for {
				l, err := r.ReadString('\n')
				if err != nil {
					return
				}
				if l == ".\r\n" {
					break
				}
				b.WriteString(l)
			}
			f.mu.Lock()
			f.data = b.String()
			f.mu.Unlock()
			w(f.dataReply)
		case cmd == "QUIT":
			w("221 bye")
			return
		default:
			w("250 ok")
		}
	}
}

func (f *fakeSMTP) sender() SMTPSender {
	host, port, _ := net.SplitHostPort(f.addr)
	return SMTPSender{Host: host, Port: port, User: "u", Password: "p", Timeout: 5 * time.Second}
}

var msg = Message{
	From:    "reports@skillstreak.example",
	To:      []string{"owner@skillstreak.example"},
	Subject: "SkillStreak report: go-L2-03-slices-q04",
	Body:    "Card: go-L2-03-slices-q04\nNote: Option C is also right\n.leading dot line",
}

func TestSMTPSenderDelivers(t *testing.T) {
	f := newFakeSMTP(t, "250 queued")
	if err := f.sender().Send(context.Background(), msg); err != nil {
		t.Fatalf("send: %v", err)
	}
	<-f.done
	f.mu.Lock()
	defer f.mu.Unlock()
	if !strings.HasPrefix(f.auth, "AUTH PLAIN") {
		t.Errorf("auth = %q, want AUTH PLAIN", f.auth)
	}
	if f.from != "<reports@skillstreak.example>" {
		t.Errorf("MAIL FROM = %q", f.from)
	}
	if len(f.rcpts) != 1 || f.rcpts[0] != "<owner@skillstreak.example>" {
		t.Errorf("RCPT TO = %q", f.rcpts)
	}
	for _, want := range []string{
		"From: reports@skillstreak.example\r\n",
		"To: owner@skillstreak.example\r\n",
		"Subject: SkillStreak report: go-L2-03-slices-q04\r\n",
		"Content-Type: text/plain; charset=UTF-8\r\n",
		"\r\n\r\nCard: go-L2-03-slices-q04\r\nNote: Option C is also right\r\n",
		"\r\n..leading dot line", // dot-stuffed on the wire
	} {
		if !strings.Contains(f.data, want) {
			t.Errorf("DATA lacks %q:\n%s", want, f.data)
		}
	}
}

func TestSMTPSender5xxIsError(t *testing.T) {
	f := newFakeSMTP(t, "554 rejected")
	err := f.sender().Send(context.Background(), msg)
	if err == nil || !strings.Contains(err.Error(), "554") {
		t.Fatalf("err = %v, want the 554", err)
	}
}

func TestSMTPSenderRefusesHeaderInjection(t *testing.T) {
	bad := msg
	bad.Subject = "x\r\nBcc: someone@example.com"
	if err := (SMTPSender{Host: "127.0.0.1", Port: "1"}).Send(context.Background(), bad); err == nil {
		t.Fatal("a subject with CRLF was accepted")
	}
}

func TestSMTPSenderTimesOut(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	go func() { // accepts and never greets
		c, err := ln.Accept()
		if err == nil {
			defer c.Close()
			time.Sleep(2 * time.Second)
		}
	}()
	host, port, _ := net.SplitHostPort(ln.Addr().String())
	start := time.Now()
	err = SMTPSender{Host: host, Port: port, Timeout: 200 * time.Millisecond}.Send(context.Background(), msg)
	if err == nil {
		t.Fatal("a silent server did not time out")
	}
	if d := time.Since(start); d > time.Second {
		t.Fatalf("timed out after %v, want about 200ms", d)
	}
}

func TestNewPicksSender(t *testing.T) {
	if _, ok := New(config.Config{}).(OffSender); !ok {
		t.Error("unset SMTP_HOST does not select OffSender")
	}
	s, ok := New(config.Config{SMTPHost: "smtp.example", SMTPPort: "2525", SMTPUser: "u", SMTPPassword: "p"}).(SMTPSender)
	if !ok || s.Host != "smtp.example" || s.Port != "2525" || s.User != "u" || s.Timeout != Timeout {
		t.Errorf("New = %#v", s)
	}
	if err := (OffSender{}).Send(context.Background(), msg); err != nil {
		t.Errorf("OffSender: %v", err)
	}
}
