package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/config"
	learnerday "skillstreak/api/internal/day"
	"skillstreak/api/internal/mail"
	"skillstreak/api/internal/posthog"
	"skillstreak/api/internal/push"
	"skillstreak/api/internal/supabase"
)

type Server struct {
	pool          *pgxpool.Pool
	q             *sqlc.Queries
	keyfunc       jwt.Keyfunc
	issuer        string
	minAppVersion string
	minWebVersion string // 012: for X-Platform: web
	webOrigin     string // 012: CORS origin; empty means no CORS
	supabase      *supabase.Admin
	posthog       *posthog.Client // nil when POSTHOG_* is unset
	siteURL       string          // 007: where the beta form is redirected back to
	beta          *limiter        // 007: per-address limiter for the beta form
	now           func() time.Time
	push          push.Sender // 004 silent cancel
	mail          mail.Sender // 014 problem reports
	mailFrom      string
	reportTo      string
	problems      *limiter // 014: per-address limiter for POST /v1/report
}

func New(ctx context.Context, pool *pgxpool.Pool, cfg config.Config) (*Server, error) {
	base := strings.TrimSuffix(cfg.SupabaseURL, "/")
	k, err := keyfunc.NewDefaultCtx(ctx, []string{base + "/auth/v1/.well-known/jwks.json"})
	if err != nil {
		return nil, err
	}
	return &Server{
		pool:          pool,
		q:             sqlc.New(pool),
		keyfunc:       k.Keyfunc,
		issuer:        base + "/auth/v1",
		minAppVersion: cfg.MinAppVersion,
		minWebVersion: cfg.MinWebVersion,
		webOrigin:     strings.TrimSuffix(cfg.WebOrigin, "/"),
		supabase:      supabase.New(base, cfg.SupabaseSecretKey, &http.Client{Timeout: 10 * time.Second}),
		posthog:       posthog.New(cfg),
		siteURL:       strings.TrimSuffix(cfg.SiteURL, "/"),
		beta:          newLimiter(betaLimit, betaWindow),
		now:           time.Now,
		push:          push.New(cfg),
		mail:          mail.New(cfg),
		mailFrom:      cfg.MailFrom,
		reportTo:      cfg.ReportTo,
		problems:      newLimiter(problemLimit, problemWindow),
	}, nil
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.healthz)
	mux.Handle("PUT /v1/me", s.authed(true, s.putMe))
	mux.Handle("POST /v1/sync", s.authed(false, s.postSync))
	mux.Handle("GET /v1/me/export", s.authed(false, s.getExport))
	mux.Handle("DELETE /v1/me/data", s.authed(false, s.deleteData))
	mux.Handle("DELETE /v1/me", s.authed(true, s.deleteMe))
	mux.HandleFunc("POST /v1/install/sync", s.postInstallSync) // no sign-in (005 FR-001)
	mux.HandleFunc("POST /v1/beta/signup", s.postBetaSignup)   // browser form: no sign-in, no version check (007)
	mux.HandleFunc("GET /v1/content/manifest", s.getManifest)  // public content, no sign-in, no version check (012)
	mux.HandleFunc("GET /v1/content/{bank_version}/tracks/{slug}", s.getTrackBundle)
	mux.HandleFunc("POST /v1/report", s.postReport) // optional sign-in, no version check (014)
	return withCORS(mux, s.webOrigin)
}

func writeError(w http.ResponseWriter, status int, code string) {
	writeJSON(w, status, map[string]string{"error": code})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func (s *Server) healthz(w http.ResponseWriter, r *http.Request) {
	var one int
	if err := s.pool.QueryRow(r.Context(), "SELECT 1").Scan(&one); err != nil {
		http.Error(w, "db unavailable", http.StatusServiceUnavailable)
		return
	}
	_, _ = w.Write([]byte("ok"))
}

func parseUUID(s string) (pgtype.UUID, bool) {
	id, err := uuid.Parse(s)
	if err != nil {
		return pgtype.UUID{}, false
	}
	return pgtype.UUID{Bytes: id, Valid: true}, true
}

func (s *Server) putMe(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	var req struct {
		InstallID string `json:"install_id"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}
	install, ok := parseUUID(req.InstallID)
	if !ok {
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}

	ctx := r.Context()
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.CreateLearner(ctx, learner); err != nil {
			return err
		}
		return q.LinkInstall(ctx, sqlc.LinkInstallParams{InstallID: install, LearnerID: learner, Platform: platformOf(r)})
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	days, err := s.q.DaysDone(ctx, learner)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	tracks, err := s.q.ActiveTrackNames(ctx, learner)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	if tracks == nil {
		tracks = []string{}
	}
	last, err := s.q.LearnerLastDay(ctx, learner)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	var lastDay any // JSON null when the learner has no review
	if last.Valid {
		lastDay = dayString(last)
	}
	st, rem, err := s.streakOf(ctx, learner, install, "")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"learner_id": uuid.UUID(learner.Bytes).String(),
		"summary":    map[string]any{"days_done": days, "active_tracks": tracks, "last_day": lastDay, "streak": st, "reminder": rem},
	})
}

// wireReminder is the learner's reminder setting (004 FR-012).
type wireReminder struct {
	On     bool `json:"on"`
	Minute int  `json:"minute"`
}

// streakOf computes the learner's streak of record (004 FR-002). today is the syncing
// install's local day when known, else now in the install's push zone or the learner's zone.
func (s *Server) streakOf(ctx context.Context, learner, install pgtype.UUID, today string) (streak, wireReminder, error) {
	rem, err := s.q.GetReminder(ctx, learner)
	if err != nil {
		return streak{}, wireReminder{}, err
	}
	if today == "" {
		zone := "UTC"
		if z, err := s.q.InstallToken(ctx, install); err == nil {
			zone = z
		} else if rem.TimeZone.Valid {
			zone = rem.TimeZone.String
		}
		loc, err := time.LoadLocation(zone)
		if err != nil {
			loc = time.UTC
		}
		today = learnerday.LearnerDay(s.now(), loc)
	}
	rows, err := s.q.LearnerDayRecords(ctx, learner)
	if err != nil {
		return streak{}, wireReminder{}, err
	}
	records := make([]dayRecord, len(rows))
	for i, r := range rows {
		records[i] = dayRecord{Day: dayString(r.LocalDay), Status: "empty"}
		if r.Done {
			records[i].Status = "done"
		}
	}
	return computeStreak(records, today), wireReminder{On: rem.ReminderOn, Minute: int(rem.ReminderMinute)}, nil
}

const (
	maxSyncBody  = 1 << 20
	maxSyncItems = 500
)

type wireReview struct {
	ID            string  `json:"id"`
	CardID        string  `json:"card_id"`
	Track         string  `json:"track"`
	LocalDay      string  `json:"local_day"`
	AnsweredAt    int64   `json:"answered_at"`
	Verdict       string  `json:"verdict"`
	Overruled     bool    `json:"overruled"`
	OverruledAt   *int64  `json:"overruled_at"`
	SelfGraded    bool    `json:"self_graded"`
	MsTaken       int64   `json:"ms_taken"`
	BundleVersion *string `json:"bundle_version"`
}

type wireSession struct {
	ID        string   `json:"id"`
	LocalDay  string   `json:"local_day"`
	CardIDs   []string `json:"card_ids"`
	CreatedAt int64    `json:"created_at"`
	DoneAt    *int64   `json:"done_at"`
	TimeZone  *string  `json:"time_zone"`
}

type wireEvent struct {
	ID       string  `json:"id"`
	Kind     string  `json:"kind"`
	Track    string  `json:"track"`
	OldGoal  *string `json:"old_goal"`
	NewGoal  *string `json:"new_goal"`
	At       int64   `json:"at"`
	LocalDay string  `json:"local_day"`
}

type wireActiveTrack struct {
	Track    string `json:"track"`
	Goal     string `json:"goal"`
	Position int32  `json:"position"`
}

type syncRequest struct {
	InstallID string `json:"install_id"`
	TimeZone  *struct {
		Zone  string `json:"zone"`
		Since int64  `json:"since"`
	} `json:"time_zone"`
	ActiveTracks []wireActiveTrack `json:"active_tracks"`
	Reviews      []wireReview      `json:"reviews"`
	Sessions     []wireSession     `json:"sessions"`
	TrackEvents  []wireEvent       `json:"track_events"`
	Reminder     *wireReminder     `json:"reminder"` // 004
}

var (
	goals      = map[string]bool{"learn": true, "refresh": true, "polish": true}
	eventKinds = map[string]bool{"onboarding_complete": true, "goal_change": true, "track_add": true, "track_remove": true}
)

func ms(v int64) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: time.UnixMilli(v).UTC(), Valid: true}
}

func msPtr(v *int64) pgtype.Timestamptz {
	if v == nil {
		return pgtype.Timestamptz{}
	}
	return ms(*v)
}

func text(v *string) pgtype.Text {
	if v == nil {
		return pgtype.Text{}
	}
	return pgtype.Text{String: *v, Valid: true}
}

func day(s string) (pgtype.Date, bool) {
	t, err := time.Parse(time.DateOnly, s)
	if err != nil {
		return pgtype.Date{}, false
	}
	return pgtype.Date{Time: t, Valid: true}, true
}

func goalOK(g *string) bool { return g == nil || goals[*g] }

// syncParams validates the request and converts it to query params; ok is false on any invalid item.
type syncParams struct {
	install  pgtype.UUID
	reviews  []sqlc.UpsertReviewParams
	sessions []sqlc.UpsertSessionParams
	events   []sqlc.InsertTrackEventParams
	tracks   []sqlc.InsertActiveTrackParams
}

func (req syncRequest) params(learner pgtype.UUID) (syncParams, bool) {
	var p syncParams
	var ok bool
	if p.install, ok = parseUUID(req.InstallID); !ok {
		return p, false
	}
	if len(req.Reviews) > maxSyncItems || len(req.Sessions) > maxSyncItems ||
		len(req.TrackEvents) > maxSyncItems || len(req.ActiveTracks) > maxSyncItems {
		return p, false
	}
	if req.TimeZone != nil && (req.TimeZone.Zone == "" || req.TimeZone.Since <= 0) {
		return p, false
	}
	if req.Reminder != nil && (req.Reminder.Minute < 0 || req.Reminder.Minute > 1439) {
		return p, false
	}
	for _, r := range req.Reviews {
		id, ok1 := parseUUID(r.ID)
		d, ok2 := day(r.LocalDay)
		valid := ok1 && ok2 && r.CardID != "" && r.Track != "" && r.AnsweredAt > 0 &&
			(r.Verdict == "pass" || r.Verdict == "fail") && (!r.Overruled || r.Verdict == "pass") &&
			r.MsTaken >= 0 && r.MsTaken <= math.MaxInt32
		if !valid {
			return p, false
		}
		p.reviews = append(p.reviews, sqlc.UpsertReviewParams{
			ID: id, LearnerID: learner, InstallID: p.install, CardID: r.CardID, Track: r.Track,
			LocalDay: d, AnsweredAt: ms(r.AnsweredAt), Verdict: r.Verdict, Overruled: r.Overruled,
			OverruledAt: msPtr(r.OverruledAt), SelfGraded: r.SelfGraded, MsTaken: int32(r.MsTaken),
			BundleVersion: text(r.BundleVersion),
		})
	}
	for _, s := range req.Sessions {
		id, ok1 := parseUUID(s.ID)
		d, ok2 := day(s.LocalDay)
		if !ok1 || !ok2 || s.CreatedAt <= 0 {
			return p, false
		}
		cards := s.CardIDs
		if cards == nil {
			cards = []string{}
		}
		p.sessions = append(p.sessions, sqlc.UpsertSessionParams{
			ID: id, LearnerID: learner, InstallID: p.install, LocalDay: d, CardIds: cards,
			CreatedAt: ms(s.CreatedAt), DoneAt: msPtr(s.DoneAt), TimeZone: text(s.TimeZone),
		})
	}
	for _, e := range req.TrackEvents {
		id, ok1 := parseUUID(e.ID)
		d, ok2 := day(e.LocalDay)
		if !ok1 || !ok2 || !eventKinds[e.Kind] || e.Track == "" || e.At <= 0 || !goalOK(e.OldGoal) || !goalOK(e.NewGoal) {
			return p, false
		}
		p.events = append(p.events, sqlc.InsertTrackEventParams{
			ID: id, LearnerID: learner, InstallID: p.install, Kind: e.Kind, Track: e.Track,
			OldGoal: text(e.OldGoal), NewGoal: text(e.NewGoal), At: ms(e.At), LocalDay: d,
		})
	}
	seen := map[string]bool{}
	for _, t := range req.ActiveTracks {
		if t.Track == "" || !goals[t.Goal] || t.Position < 0 || seen[t.Track] {
			return p, false
		}
		seen[t.Track] = true
		p.tracks = append(p.tracks, sqlc.InsertActiveTrackParams{
			LearnerID: learner, Track: t.Track, Goal: t.Goal, Position: t.Position,
		})
	}
	return p, true
}

// batchErr collects the first error from a sqlc :batchexec result.
func batchErr(exec func(func(int, error))) error {
	var first error
	exec(func(_ int, err error) {
		if err != nil && first == nil {
			first = err
		}
	})
	return first
}

func (s *Server) postSync(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	var req syncRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxSyncBody)).Decode(&req); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "too_large")
			return
		}
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}
	p, ok := req.params(learner)
	if !ok {
		writeError(w, http.StatusBadRequest, "bad_request")
		return
	}

	platform := platformOf(r)
	appVersion := r.Header.Get("X-App-Version")

	ctx := r.Context()
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.LockLearner(ctx, uuid.UUID(learner.Bytes).String()); err != nil {
			return err
		}
		if err := q.LinkInstallIfUnlinked(ctx, sqlc.LinkInstallIfUnlinkedParams{InstallID: p.install, LearnerID: learner, Platform: platform}); err != nil {
			return err
		}
		if err := batchErr(q.UpsertReview(ctx, p.reviews).Exec); err != nil {
			return err
		}
		if len(p.reviews) > 0 {
			if err := q.RecomputeDuplicates(ctx, learner); err != nil {
				return err
			}
		}
		if err := batchErr(q.UpsertSession(ctx, p.sessions).Exec); err != nil {
			return err
		}
		if err := batchErr(q.InsertTrackEvent(ctx, p.events).Exec); err != nil {
			return err
		}
		if req.ActiveTracks != nil {
			if err := q.DeleteActiveTracks(ctx, learner); err != nil {
				return err
			}
			if err := batchErr(q.InsertActiveTrack(ctx, p.tracks).Exec); err != nil {
				return err
			}
		}
		if req.TimeZone != nil {
			if err := q.InsertTimezoneChange(ctx, sqlc.InsertTimezoneChangeParams{
				LearnerID: learner, TimeZone: req.TimeZone.Zone, EffectiveFrom: ms(req.TimeZone.Since),
			}); err != nil {
				return err
			}
			if err := q.SetLearnerTimeZone(ctx, learner); err != nil {
				return err
			}
		}
		if req.Reminder != nil {
			if err := q.SetReminder(ctx, sqlc.SetReminderParams{
				ReminderOn: req.Reminder.On, ReminderMinute: int32(req.Reminder.Minute), ID: learner,
			}); err != nil {
				return err
			}
		}
		return q.UpdateLearnerSync(ctx, sqlc.UpdateLearnerSyncParams{
			AppVersion: pgtype.Text{String: appVersion, Valid: appVersion != ""}, Platform: platform, ID: learner,
		})
	})
	if err != nil {
		log.Printf("sync %s: %v", uuid.UUID(learner.Bytes), err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	today := ""
	for _, x := range req.Sessions {
		if x.LocalDay > today {
			today = x.LocalDay
		}
	}
	st, rem, err := s.streakOf(ctx, learner, p.install, today)
	if err != nil {
		log.Printf("sync streak %s: %v", uuid.UUID(learner.Bytes), err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	var doneDays []string
	for _, x := range req.Sessions {
		if x.DoneAt != nil {
			doneDays = append(doneDays, x.LocalDay)
		}
	}
	s.cancelOthers(ctx, learner, p.install, doneDays, rem)
	writeJSON(w, http.StatusOK, map[string]any{"streak": st, "reminder": rem})
}

func uuidString(u pgtype.UUID) string { return uuid.UUID(u.Bytes).String() }

func dayString(d pgtype.Date) string { return d.Time.Format(time.DateOnly) }

func msOf(t pgtype.Timestamptz) *int64 {
	if !t.Valid {
		return nil
	}
	v := t.Time.UnixMilli()
	return &v
}

func textOf(t pgtype.Text) *string {
	if !t.Valid {
		return nil
	}
	return &t.String
}

type exportResponse struct {
	ActiveTracks []wireActiveTrack `json:"active_tracks"`
	Reviews      []wireReview      `json:"reviews"`
	Sessions     []wireSession     `json:"sessions"`
	TrackEvents  []wireEvent       `json:"track_events"`
	TimeZone     *string           `json:"time_zone"`
}

func (s *Server) getExport(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	ctx := r.Context()
	out := exportResponse{
		ActiveTracks: []wireActiveTrack{}, Reviews: []wireReview{},
		Sessions: []wireSession{}, TrackEvents: []wireEvent{},
	}
	err := pgx.BeginTxFunc(ctx, s.pool, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly}, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		tracks, err := q.ExportActiveTracks(ctx, learner)
		if err != nil {
			return err
		}
		for _, t := range tracks {
			out.ActiveTracks = append(out.ActiveTracks, wireActiveTrack{Track: t.Track, Goal: t.Goal, Position: t.Position})
		}
		reviews, err := q.ExportReviews(ctx, learner)
		if err != nil {
			return err
		}
		for _, rv := range reviews {
			out.Reviews = append(out.Reviews, wireReview{
				ID: uuidString(rv.ID), CardID: rv.CardID, Track: rv.Track, LocalDay: dayString(rv.LocalDay),
				AnsweredAt: rv.AnsweredAt.Time.UnixMilli(), Verdict: rv.Verdict, Overruled: rv.Overruled,
				OverruledAt: msOf(rv.OverruledAt), SelfGraded: rv.SelfGraded, MsTaken: int64(rv.MsTaken),
				BundleVersion: textOf(rv.BundleVersion),
			})
		}
		sessions, err := q.ExportSessions(ctx, learner)
		if err != nil {
			return err
		}
		for _, se := range sessions {
			out.Sessions = append(out.Sessions, wireSession{
				ID: uuidString(se.ID), LocalDay: dayString(se.LocalDay), CardIDs: se.CardIds,
				CreatedAt: se.CreatedAt.Time.UnixMilli(), DoneAt: msOf(se.DoneAt), TimeZone: textOf(se.TimeZone),
			})
		}
		events, err := q.ExportTrackEvents(ctx, learner)
		if err != nil {
			return err
		}
		for _, e := range events {
			out.TrackEvents = append(out.TrackEvents, wireEvent{
				ID: uuidString(e.ID), Kind: e.Kind, Track: e.Track, OldGoal: textOf(e.OldGoal),
				NewGoal: textOf(e.NewGoal), At: e.At.Time.UnixMilli(), LocalDay: dayString(e.LocalDay),
			})
		}
		zone, err := q.LearnerTimeZone(ctx, learner)
		if err != nil {
			return err
		}
		out.TimeZone = textOf(zone)
		return nil
	})
	if err != nil {
		log.Printf("export %s: %v", uuidString(learner), err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) deleteData(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	ctx := r.Context()
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.LockLearner(ctx, uuidString(learner)); err != nil {
			return err
		}
		for _, del := range []func(context.Context, pgtype.UUID) error{
			q.DeleteReviews, q.DeleteSessions, q.DeleteTrackEvents, q.DeleteActiveTracks, q.DeleteTimezoneChanges,
		} {
			if err := del(ctx, learner); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		log.Printf("delete data %s: %v", uuidString(learner), err)
		writeError(w, http.StatusInternalServerError, "server_error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// authDeleteError marks a failure at the identity provider after the rows are gone.
type authDeleteError struct{ err error }

func (e authDeleteError) Error() string { return "auth user delete: " + e.err.Error() }
func (e authDeleteError) Unwrap() error { return e.err }

// DeleteLearner erases the learner's installs and their install-only and payer-signal
// rows (005 FR-025), hard-deletes the learner (FK cascades), asks PostHog to delete every
// pending install (FR-026, FR-027; failures only logged), then deletes the Supabase user.
// It runs without a learner row so a retry after a failed auth delete still works. Shared
// by DELETE /v1/me and the founder-run `api delete-learner` (007).
func (s *Server) DeleteLearner(ctx context.Context, learner pgtype.UUID) error {
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := q.LockLearner(ctx, uuidString(learner)); err != nil {
			return err
		}
		// Before DeleteLearner: ON DELETE SET NULL would clear the links first.
		ids, err := q.EraseLearnerInstalls(ctx, learner)
		if err != nil {
			return err
		}
		if err := q.DeleteInstallDays(ctx, ids); err != nil {
			return err
		}
		if err := q.DeletePayerSignals(ctx, ids); err != nil {
			return err
		}
		// 004 FR-014: push tokens, sends and nothing-due days of the erased installs.
		if err := q.DeletePushSends(ctx, ids); err != nil {
			return err
		}
		if err := q.DeletePushTokens(ctx, ids); err != nil {
			return err
		}
		if err := q.DeleteEmptyDays(ctx, ids); err != nil {
			return err
		}
		return q.DeleteLearner(ctx, learner)
	})
	if err != nil {
		return err
	}
	if pending, err := s.posthog.DeletePending(ctx, s.q); err != nil {
		log.Printf("delete learner %s: %d installs still pending posthog deletion: %v", uuidString(learner), pending, err)
	}
	if err := s.supabase.DeleteUser(ctx, uuidString(learner)); err != nil {
		return authDeleteError{err}
	}
	return nil
}

func (s *Server) deleteMe(w http.ResponseWriter, r *http.Request, learner pgtype.UUID) {
	err := s.DeleteLearner(r.Context(), learner)
	var auth authDeleteError
	switch {
	case errors.As(err, &auth):
		log.Printf("delete auth user %s: %v", uuidString(learner), auth.err)
		writeError(w, http.StatusBadGateway, "server_error")
	case err != nil:
		log.Printf("delete learner %s: %v", uuidString(learner), err)
		writeError(w, http.StatusInternalServerError, "server_error")
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}
