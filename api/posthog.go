package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"skillstreak/api/db/sqlc"
)

// posthogAPI is the one client for PostHog's private API (specs/1-mvp/005-instrumentation/
// contracts/api.md): person deletion for DELETE /v1/me and the report, and the query API
// for the report. A nil *posthogAPI means the POSTHOG_* env is unset.
type posthogAPI struct {
	host      string
	projectID string
	key       string
	client    *http.Client
}

const (
	posthogBulkDeleteMax = 1000
	posthogQueryPage     = 10000
)

var errPosthogUnconfigured = errors.New("posthog: POSTHOG_HOST, POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_API_KEY are not all set")

func newPosthogAPI(cfg config) *posthogAPI {
	if cfg.PostHogHost == "" || cfg.PostHogProjectID == "" || cfg.PostHogKey == "" {
		return nil
	}
	timeout := cfg.PostHogTimeout
	if timeout == 0 {
		timeout = 5 * time.Second
	}
	return &posthogAPI{
		host: strings.TrimSuffix(cfg.PostHogHost, "/"), projectID: cfg.PostHogProjectID, key: cfg.PostHogKey,
		client: &http.Client{Timeout: timeout},
	}
}

func (p *posthogAPI) post(ctx context.Context, path string, body any) (int, []byte, error) {
	buf, err := json.Marshal(body)
	if err != nil {
		return 0, nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		fmt.Sprintf("%s/api/projects/%s/%s", p.host, p.projectID, path), bytes.NewReader(buf))
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+p.key)
	req.Header.Set("Content-Type", "application/json")
	res, err := p.client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return res.StatusCode, nil, err
	}
	return res.StatusCode, raw, nil
}

// bulkDelete asks PostHog to delete the persons and events of distinctIDs. Accepted means
// a 2xx whose deletion_errors is empty or missing (FR-026); anything else is an error.
func (p *posthogAPI) bulkDelete(ctx context.Context, distinctIDs []string) error {
	status, raw, err := p.post(ctx, "persons/bulk_delete/", map[string]any{
		"distinct_ids": distinctIDs, "delete_events": true,
	})
	if err != nil {
		return fmt.Errorf("posthog bulk_delete: %w", err)
	}
	if status/100 != 2 {
		return fmt.Errorf("posthog bulk_delete: status %d: %s", status, truncate(raw))
	}
	var reply struct {
		DeletionErrors []json.RawMessage `json:"deletion_errors"`
	}
	if err := json.Unmarshal(raw, &reply); err != nil {
		return fmt.Errorf("posthog bulk_delete: bad body: %w", err)
	}
	if len(reply.DeletionErrors) > 0 {
		return fmt.Errorf("posthog bulk_delete: deletion_errors %s", truncate(raw))
	}
	return nil
}

// deletePending retries every install pending PostHog deletion, oldest first, in batches
// of 1000, and marks each batch deleted once PostHog accepts it (FR-027). It stops at the
// first failed batch. It returns the number still pending afterwards.
func (p *posthogAPI) deletePending(ctx context.Context, q *sqlc.Queries) (int, error) {
	for {
		ids, err := q.PendingPosthogDeletions(ctx)
		if err != nil {
			return -1, err
		}
		if len(ids) == 0 {
			return 0, nil
		}
		if p == nil {
			return len(ids), errPosthogUnconfigured
		}
		distinct := make([]string, len(ids))
		for i, id := range ids {
			distinct[i] = uuidString(id)
		}
		if err := p.bulkDelete(ctx, distinct); err != nil {
			return len(ids), err
		}
		if err := q.MarkPosthogDeleted(ctx, ids); err != nil {
			return -1, err
		}
		if len(ids) < posthogBulkDeleteMax {
			return 0, nil
		}
	}
}

// queryAll runs a HogQL query and pages it with LIMIT/OFFSET until a short page. The
// query must carry its own ORDER BY.
func (p *posthogAPI) queryAll(ctx context.Context, hogql string) ([][]any, error) {
	if p == nil {
		return nil, errPosthogUnconfigured
	}
	var out [][]any
	for offset := 0; ; offset += posthogQueryPage {
		status, raw, err := p.post(ctx, "query/", map[string]any{
			"query": map[string]any{"kind": "HogQLQuery", "query": fmt.Sprintf("%s LIMIT %d OFFSET %d", hogql, posthogQueryPage, offset)},
		})
		if err != nil {
			return nil, fmt.Errorf("posthog query: %w", err)
		}
		if status/100 != 2 {
			return nil, fmt.Errorf("posthog query: status %d: %s", status, truncate(raw))
		}
		var reply struct {
			Results [][]any `json:"results"`
		}
		if err := json.Unmarshal(raw, &reply); err != nil {
			return nil, fmt.Errorf("posthog query: bad body: %w", err)
		}
		out = append(out, reply.Results...)
		if len(reply.Results) < posthogQueryPage {
			return out, nil
		}
	}
}

func truncate(b []byte) string {
	if len(b) > 200 {
		return string(b[:200]) + "…"
	}
	return string(b)
}

// pendingCount is the number of installs still pending PostHog deletion.
func pendingCount(ctx context.Context, q *sqlc.Queries) (int, error) {
	ids, err := q.PendingPosthogDeletions(ctx)
	return len(ids), err
}
