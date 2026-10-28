package ops

import (
	"encoding/json"
	"math"
	"net/http"
	"runtime/debug"
	"time"
)

// Set at build time:
//
//	go build -ldflags "-X skillstreaklabs/01-review-room/10-build-info-health-route/pr.version=1.8.3 -X ...pr.commit=$(git rev-parse HEAD)"
var (
	version = "dev"
	commit  = ""
)

type BuildInfo struct {
	Version string `json:"version"`
	Commit  string `json:"commit"`
}

// CurrentBuild prefers ldflags values and falls back to the VCS stamp Go embeds.
func CurrentBuild() BuildInfo {
	b := BuildInfo{Version: version, Commit: commit}
	if b.Commit != "" {
		return b
	}
	if info, ok := debug.ReadBuildInfo(); ok {
		for _, s := range info.Settings {
			if s.Key == "vcs.revision" {
				b.Commit = s.Value
			}
		}
	}
	if b.Commit == "" {
		b.Commit = "unknown"
	}
	return b
}

type healthzResponse struct {
	Status        string `json:"status"`
	Version       string `json:"version"`
	Commit        string `json:"commit"`
	UptimeSeconds int64  `json:"uptime_seconds"`
}

// Healthz is a liveness endpoint: it answers as long as the process can
// serve HTTP and deliberately checks no dependencies (readiness is /readyz).
type Healthz struct {
	build   BuildInfo
	started time.Time
	since   func(time.Time) time.Duration
}

func NewHealthz(build BuildInfo, started time.Time) *Healthz {
	return &Healthz{build: build, started: started, since: time.Since}
}

func (h *Healthz) ServeHTTP(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_ = json.NewEncoder(w).Encode(healthzResponse{
		Status:        "ok",
		Version:       h.build.Version,
		Commit:        h.build.Commit,
		UptimeSeconds: int64(math.Floor(h.since(h.started).Seconds())),
	})
}
