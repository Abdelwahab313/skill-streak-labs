package config

import "testing"

func TestLoadMail(t *testing.T) {
	t.Setenv("SMTP_HOST", "smtp.example")
	t.Setenv("SMTP_PORT", "")
	t.Setenv("SMTP_USER", "u")
	t.Setenv("SMTP_PASSWORD", "p")
	t.Setenv("MAIL_FROM", "reports@skillstreak.example")
	t.Setenv("REPORT_TO", "owner@skillstreak.example")
	c := Load()
	if c.SMTPHost != "smtp.example" || c.SMTPPort != "587" || c.SMTPUser != "u" || c.SMTPPassword != "p" ||
		c.MailFrom != "reports@skillstreak.example" || c.ReportTo != "owner@skillstreak.example" {
		t.Errorf("Load = %+v", c)
	}
	t.Setenv("SMTP_PORT", "2525")
	if got := Load().SMTPPort; got != "2525" {
		t.Errorf("SMTP_PORT = %q, want 2525", got)
	}
}
