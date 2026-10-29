package config

import (
	"os"
	"strings"
	"time"
)

type Config struct {
	DatabaseURL        string
	MigrateDatabaseURL string
	SupabaseURL        string
	SupabaseSecretKey  string
	MinAppVersion      string
	Port               string
	// PostHog private API (005 contracts/api.md "Config"). All three or none.
	PostHogHost      string
	PostHogProjectID string
	PostHogKey       string
	PostHogTimeout   time.Duration // zero means 5 s
	// The static site's origin, no trailing slash (007 contracts/api.md "Config").
	SiteURL string
	// The web client's origin for CORS and its minimum version (012 contracts/content-api.md
	// "Config"); both optional.
	WebOrigin     string
	MinWebVersion string
	// 004 contracts/api.md "Config": `expo` (default) or `off`; the optional Expo access token.
	PushProvider    string
	ExpoAccessToken string
	// 014 contracts/problem-api.md "Config": unset SMTPHost means no email (logging sender).
	SMTPHost     string
	SMTPPort     string // default 587
	SMTPUser     string
	SMTPPassword string
	MailFrom     string
	ReportTo     string
}

func Load() Config {
	c := Config{
		DatabaseURL:        os.Getenv("DATABASE_URL"),
		MigrateDatabaseURL: os.Getenv("MIGRATE_DATABASE_URL"),
		SupabaseURL:        os.Getenv("SUPABASE_URL"),
		SupabaseSecretKey:  os.Getenv("SUPABASE_SECRET_KEY"),
		MinAppVersion:      os.Getenv("MIN_APP_VERSION"),
		Port:               os.Getenv("PORT"),
		PostHogHost:        os.Getenv("POSTHOG_HOST"),
		PostHogProjectID:   os.Getenv("POSTHOG_PROJECT_ID"),
		PostHogKey:         os.Getenv("POSTHOG_PERSONAL_API_KEY"),
		SiteURL:            strings.TrimSuffix(os.Getenv("SITE_URL"), "/"),
		WebOrigin:          strings.TrimSuffix(os.Getenv("WEB_ORIGIN"), "/"),
		MinWebVersion:      os.Getenv("MIN_WEB_VERSION"),
		PushProvider:       os.Getenv("PUSH_PROVIDER"),
		ExpoAccessToken:    os.Getenv("EXPO_ACCESS_TOKEN"),
		SMTPHost:           os.Getenv("SMTP_HOST"),
		SMTPPort:           os.Getenv("SMTP_PORT"),
		SMTPUser:           os.Getenv("SMTP_USER"),
		SMTPPassword:       os.Getenv("SMTP_PASSWORD"),
		MailFrom:           os.Getenv("MAIL_FROM"),
		ReportTo:           os.Getenv("REPORT_TO"),
	}
	if c.SMTPPort == "" {
		c.SMTPPort = "587"
	}
	if c.MigrateDatabaseURL == "" {
		c.MigrateDatabaseURL = c.DatabaseURL
	}
	if c.Port == "" {
		c.Port = "8080"
	}
	return c
}
