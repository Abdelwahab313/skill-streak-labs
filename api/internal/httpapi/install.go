package httpapi

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"skillstreak/api/db/sqlc"
)

// POST /v1/install/sync (specs/1-mvp/005-instrumentation/contracts/api.md): install-only
// done records (FR-001) and payer signals (FR-021) for one install, without a sign-in token;
// 004 adds nothing-due days and the push registration.

type wireInstallDay struct {
	LocalDay string  `json:"local_day"`
	DoneAt   int64   `json:"done_at"`
	TimeZone *string `json:"time_zone"`
}

type wireSignal struct {
	ID     string  `json:"id"`
	Kind   string  `json:"kind"`
	Door   *string `json:"door"`
	Email  *string `json:"email"`
	Domain *string `json:"domain"`
	At     int64   `json:"at"`
}

// wirePush is the 004 push registration (004 contracts/api.md).
type wirePush struct {
	Token    string `json:"token"`
	Platform string `json:"platform"`
	TimeZone string `json:"time_zone"`
}

type installRequest struct {
	InstallID string           `json:"install_id"`
	Days      []wireInstallDay `json:"days"`
	Signals   []wireSignal     `json:"signals"`
	EmptyDays []string         `json:"empty_days"`
	Push      *wirePush        `json:"push"`
}

var signalKinds = map[string]bool{"fake_door_tap": true, "fake_door_invite": true, "work_domain": true}

func doorOK(d *string) bool { return d != nil && (*d == "pro" || *d == "team") }

func emailOK(e *string) bool {
	return e != nil && len(*e) >= 3 && len(*e) <= 254 && strings.Count(*e, "@") == 1
}

func domainOK(d *string) bool {
	return d != nil && len(*d) >= 1 && len(*d) <= 253 && !strings.Contains(*d, "@")
}

func lowerText(v *string) pgtype.Text {
	if v == nil {
		return pgtype.Text{}
	}
	return pgtype.Text{String: strings.ToLower(*v), Valid: true}
}

type installParams struct {
	install pgtype.UUID
	days    []sqlc.InsertInstallDayParams
	signals []sqlc.InsertPayerSignalParams
	empty   []sqlc.InsertEmptyDayParams
	push    *sqlc.UpsertPushTokenParams
}

// params validates the whole batch (FR-002); ok is false on any invalid item.
func (req installRequest) params() (installParams, bool) {
	var p installParams
	var ok bool
	if p.install, ok = parseUUID(req.InstallID); !ok {
		return p, false
	}
	if len(req.Days) > maxSyncItems || len(req.Signals) > maxSyncItems || len(req.EmptyDays) > maxSyncItems {
		return p, false
	}
	seenEmpty := map[string]bool{}
	for _, e := range req.EmptyDays {
		d, ok := day(e)
		if !ok || seenEmpty[e] {
			return p, false
		}
		seenEmpty[e] = true
		p.empty = append(p.empty, sqlc.InsertEmptyDayParams{InstallID: p.install, LocalDay: d})
	}
	if pu := req.Push; pu != nil {
		if len(pu.Token) < 1 || len(pu.Token) > 512 || (pu.Platform != "ios" && pu.Platform != "android") || pu.TimeZone == "" {
			return p, false
		}
		p.push = &sqlc.UpsertPushTokenParams{InstallID: p.install, Token: pu.Token, Platform: pu.Platform, TimeZone: pu.TimeZone}
	}
	seenDays := map[string]bool{}
	for _, d := range req.Days {
		day, ok := day(d.LocalDay)
		if !ok || d.DoneAt <= 0 || (d.TimeZone != nil && *d.TimeZone == "") || seenDays[d.LocalDay] {
			return p, false
		}
		seenDays[d.LocalDay] = true
		p.days = append(p.days, sqlc.InsertInstallDayParams{
			InstallID: p.install, LocalDay: day, DoneAt: ms(d.DoneAt), TimeZone: text(d.TimeZone),
		})
	}
	for _, s := range req.Signals {
		id, ok := parseUUID(s.ID)
		if !ok || !signalKinds[s.Kind] || s.At <= 0 {
			return p, false
		}
		var valid bool
		switch s.Kind {
		case "fake_door_tap":
			valid = doorOK(s.Door) && s.Email == nil && s.Domain == nil
		case "fake_door_invite":
			valid = doorOK(s.Door) && emailOK(s.Email) && s.Domain == nil
		case "work_domain":
			valid = s.Door == nil && s.Email == nil && domainOK(s.Domain)
		}
		if !valid {
			return p, false
		}
		p.signals = append(p.signals, sqlc.InsertPayerSignalParams{
			ID: id, InstallID: p.install, Kind: s.Kind, Door: text(s.Door),
			Email: lowerText(s.Email), Domain: lowerText(s.Domain), At: ms(s.At),
		})
	}
	return p, true
}

func (s *Server) postInstallSync(w http.ResponseWriter, r *http.Request) {
	if !s.versionOK(w, r) {
		return
	}
	var req installRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxSyncBody)).Decode(&req); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "too_large")
			return
		}
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}
	p, ok := req.params()
	if !ok {
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}

	// No advisory lock: both inserts are DO NOTHING on their keys, so concurrent
	// batches for one install cannot conflict (plan.md "API changes").
	ctx := r.Context()
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.EnsureInstall(ctx, sqlc.EnsureInstallParams{ID: p.install, Platform: platformOf(r)}); err != nil {
			return err
		}
		if err := batchErr(q.InsertInstallDay(ctx, p.days).Exec); err != nil {
			return err
		}
		if err := batchErr(q.InsertEmptyDay(ctx, p.empty).Exec); err != nil {
			return err
		}
		if p.push != nil {
			if err := q.UpsertPushToken(ctx, *p.push); err != nil {
				return err
			}
		}
		return batchErr(q.InsertPayerSignal(ctx, p.signals).Exec)
	})
	if err != nil {
		log.Printf("install sync %s: %v", uuidString(p.install), err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	writeJSON(w, http.StatusOK, struct{}{})
}
