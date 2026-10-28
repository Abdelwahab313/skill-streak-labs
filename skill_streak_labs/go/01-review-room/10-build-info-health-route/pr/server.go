package ops

import (
	"net/http"
	"time"
)

// NewInternalServer serves operational endpoints on the internal listener
// (port 9090, reachable only from the VPC: ALB health checks, uptime probes,
// Prometheus). Public API routes live on a separate server.
func NewInternalServer(addr string, h *Healthz) *http.Server {
	mux := http.NewServeMux()
	mux.Handle("GET /healthz", h)
	return &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 2 * time.Second,
		ReadTimeout:       5 * time.Second,
		WriteTimeout:      5 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
}
