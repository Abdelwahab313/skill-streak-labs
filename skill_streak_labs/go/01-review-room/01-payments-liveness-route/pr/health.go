package health

import (
	"context"
	"encoding/json"
	"net/http"
)

// Pinger is satisfied by *sql.DB and our pgx pool wrapper.
type Pinger interface {
	Ping(ctx context.Context) error
}

// PSPClient is the subset of the payment provider client the check needs.
type PSPClient interface {
	GetBalance(ctx context.Context) (int64, error)
}

type Checker struct {
	DB      Pinger
	PSP     PSPClient
	Version string
}

type checkResult struct {
	Name   string `json:"name"`
	Status string `json:"status"`
	Error  string `json:"error,omitempty"`
}

type response struct {
	Status  string        `json:"status"`
	Version string        `json:"version"`
	Checks  []checkResult `json:"checks"`
}

func (c *Checker) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	ctx := context.Background()

	resp := response{Status: "up", Version: c.Version}
	resp.Checks = append(resp.Checks, run(ctx, "postgres", c.DB.Ping))
	resp.Checks = append(resp.Checks, run(ctx, "psp", func(ctx context.Context) error {
		_, err := c.PSP.GetBalance(ctx)
		return err
	}))

	for _, ch := range resp.Checks {
		if ch.Status != "up" {
			resp.Status = "down"
		}
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(resp)
}

func run(ctx context.Context, name string, check func(context.Context) error) checkResult {
	if err := check(ctx); err != nil {
		return checkResult{Name: name, Status: "down", Error: err.Error()}
	}
	return checkResult{Name: name, Status: "up"}
}
