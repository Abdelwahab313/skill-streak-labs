package httpapi

// api report --launch YYYY-MM-DD [--as-of YYYY-MM-DD]: the checkpoint report (005 FR-012),
// run by the founder against the production database and the beta PostHog project.
// I/O lives here; the numbers come from internal/metrics.

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"skillstreak/api/db/sqlc"
	"skillstreak/api/internal/config"
	"skillstreak/api/internal/metrics"
	"skillstreak/api/internal/posthog"
)

type reportResult struct {
	RunAt        time.Time
	AsOf         string
	Launch       string
	Checkpoint   string
	Server       metrics.SourceResult
	PostHog      metrics.SourceResult
	Differences  []metrics.Difference
	Flags        metrics.Flags
	Pending      int    // installs still pending PostHog deletion after the retry
	PendingError string // why the retry did not clear them, if it did not
	Payer        metrics.PayerResult
}

const reportUsage = "usage: api report --launch YYYY-MM-DD [--as-of YYYY-MM-DD]"

const posthogEventsQuery = "SELECT distinct_id, event, properties.local_day, properties.done_at, properties.time_zone, properties.learner_id, timestamp " +
	"FROM events WHERE event IN ('daily_session_done', 'install_linked') ORDER BY timestamp, uuid"

func Report(ctx context.Context, cfg config.Config, args []string) error {
	var launch, asOf string
	for i := 0; i < len(args); i++ {
		switch {
		case args[i] == "--launch" && i+1 < len(args):
			launch = args[i+1]
			i++
		case args[i] == "--as-of" && i+1 < len(args):
			asOf = args[i+1]
			i++
		default:
			return errors.New(reportUsage)
		}
	}
	if launch == "" {
		return errors.New(reportUsage)
	}
	if _, err := time.Parse(time.DateOnly, launch); err != nil {
		return fmt.Errorf("--launch %q: want YYYY-MM-DD", launch)
	}
	if asOf == "" {
		asOf = time.Now().Format(time.DateOnly)
	} else if _, err := time.Parse(time.DateOnly, asOf); err != nil {
		return fmt.Errorf("--as-of %q: want YYYY-MM-DD", asOf)
	}
	if cfg.DatabaseURL == "" {
		return errors.New("DATABASE_URL is not set")
	}
	ph := posthog.New(cfg)
	if ph == nil {
		return posthog.ErrUnconfigured
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	r, err := runReport(ctx, pool, ph, launch, asOf)
	if err != nil {
		return err
	}
	_, err = os.Stdout.WriteString(render(r))
	return err
}

// runReport does the steps of plan.md "Founder-run commands": retry pending deletions,
// load both sources, resolve exclusions, measure each source, reconcile, count payer
// signals. Apart from the retry it changes nothing.
func runReport(ctx context.Context, pool *pgxpool.Pool, ph *posthog.Client, launch, asOf string) (reportResult, error) {
	q := sqlc.New(pool)
	r := reportResult{RunAt: time.Now(), AsOf: asOf, Launch: launch}

	pending, err := ph.DeletePending(ctx, q)
	if err != nil {
		if pending < 0 {
			return r, err
		}
		r.PendingError = err.Error()
	}
	r.Pending = pending

	links, err := q.InstallLinks(ctx)
	if err != nil {
		return r, err
	}
	erased := map[string]bool{}
	keyOf := map[string]string{}
	webAnonymous := map[string]bool{} // unlinked web installs, by key (012 FR-020)
	webLinked := 0
	for _, l := range links {
		id := uuidString(l.ID)
		keyOf[id] = id
		if l.LearnerID.Valid {
			keyOf[id] = uuidString(l.LearnerID)
		}
		if l.ErasedAt.Valid {
			erased[id] = true
		}
		if l.Platform.String == "web" {
			if l.LearnerID.Valid {
				webLinked++
			} else {
				webAnonymous[id] = true
			}
		}
	}

	serverRows, err := q.ServerDoneRows(ctx)
	if err != nil {
		return r, err
	}
	server := make([]metrics.Row, 0, len(serverRows))
	for _, row := range serverRows {
		server = append(server, metrics.Row{
			Install: uuidString(row.InstallID), Key: uuidString(row.Key), LocalDay: dayString(row.LocalDay),
			DoneAt: row.DoneAt.Time.UTC(), TimeZone: row.TimeZone.String, ReceivedAt: row.ReceivedAt.Time.UTC(),
		})
	}

	events, err := loadPosthogEvents(ctx, ph)
	if err != nil {
		return r, err
	}

	exclusions, err := q.ListExclusions(ctx)
	if err != nil {
		return r, err
	}
	excluded := map[string]bool{}
	for _, x := range exclusions {
		switch x.Kind {
		case "install":
			if k, ok := keyOf[x.Value]; ok {
				excluded[k] = true
			} else {
				excluded[x.Value] = true // the install may exist only in PostHog
			}
		case "email":
			id, err := learnerByEmail(ctx, pool, x.Value)
			if err != nil {
				return r, err
			}
			if id != "" {
				excluded[id] = true
			}
		}
	}

	if r.Server, err = metrics.Measure(server, launch, asOf, excluded, erased); err != nil {
		return r, err
	}
	if r.PostHog, err = metrics.Measure(metrics.PosthogDoneRows(events), launch, asOf, excluded, erased); err != nil {
		return r, err
	}
	r.Checkpoint = r.Server.Checkpoint
	r.Differences = metrics.Reconcile(r.Server, r.PostHog)
	r.Flags = metrics.FlagRows(server, r.Server.Cohort)
	for _, l := range r.Server.Cohort {
		if webAnonymous[l.Key] {
			r.Flags.WebAnonymous = append(r.Flags.WebAnonymous, l.Key)
		}
	}
	r.Flags.WebLinked = webLinked

	signals, err := q.PayerSignalRows(ctx)
	if err != nil {
		return r, err
	}
	payer := make([]metrics.PayerRow, 0, len(signals))
	for _, s := range signals {
		payer = append(payer, metrics.PayerRow{Key: uuidString(s.Key), Kind: s.Kind, Door: s.Door.String, Email: s.Email.String, Domain: s.Domain.String, At: s.At.Time})
	}
	cohortKeys := map[string]bool{}
	for _, l := range r.Server.Cohort {
		cohortKeys[l.Key] = true
	}
	r.Payer = metrics.PayerFigures(payer, cohortKeys)
	return r, nil
}

// loadPosthogEvents reads the second source through the query API (FR-020).
func loadPosthogEvents(ctx context.Context, ph *posthog.Client) ([]metrics.Event, error) {
	rows, err := ph.QueryAll(ctx, posthogEventsQuery)
	if err != nil {
		return nil, err
	}
	out := make([]metrics.Event, 0, len(rows))
	for i, row := range rows {
		if len(row) < 7 {
			return nil, fmt.Errorf("posthog row %d has %d columns, want 7", i, len(row))
		}
		e := metrics.Event{DistinctID: str(row[0]), Event: str(row[1]), LocalDay: str(row[2]), TimeZone: str(row[4]), LearnerID: str(row[5])}
		if ms, ok := numberOf(row[3]); ok {
			e.DoneAt = time.UnixMilli(ms).UTC()
		}
		if e.Timestamp, err = parsePosthogTime(row[6]); err != nil {
			return nil, fmt.Errorf("posthog row %d: %w", i, err)
		}
		out = append(out, e)
	}
	return out, nil
}

func str(v any) string {
	s, _ := v.(string)
	return s
}

// numberOf accepts done_at as a JSON number or a numeric string (contracts/api.md).
func numberOf(v any) (int64, bool) {
	switch x := v.(type) {
	case float64:
		return int64(x), true
	case string:
		if n, err := strconv.ParseFloat(x, 64); err == nil {
			return int64(n), true
		}
	}
	return 0, false
}

var posthogTimeLayouts = []string{
	time.RFC3339Nano, "2006-01-02T15:04:05.999999999", "2006-01-02 15:04:05.999999999Z07:00", "2006-01-02 15:04:05.999999999",
}

func parsePosthogTime(v any) (time.Time, error) {
	s, ok := v.(string)
	if !ok {
		if ms, ok := numberOf(v); ok {
			return time.UnixMilli(ms).UTC(), nil
		}
		return time.Time{}, fmt.Errorf("timestamp %v is not a string", v)
	}
	for _, layout := range posthogTimeLayouts {
		if t, err := time.Parse(layout, s); err == nil {
			return t.UTC(), nil
		}
	}
	return time.Time{}, fmt.Errorf("timestamp %q not understood", s)
}

func pct(n, of int) string {
	if of == 0 {
		return "n/a"
	}
	return fmt.Sprintf("%.1f%%", 100*float64(n)/float64(of))
}

// render prints the report in plan.md "Output" order. Only the run-time line changes
// between two runs on the same data and flags.
func render(r reportResult) string {
	var b strings.Builder
	p := func(format string, args ...any) { fmt.Fprintf(&b, format+"\n", args...) }

	p("SkillStreak checkpoint report")
	p("run at              %s", r.RunAt.UTC().Format(time.RFC3339))
	p("as of               %s", r.AsOf)
	p("beta launch         %s", r.Launch)
	p("checkpoint          %s (launch + %d days)", r.Checkpoint, metrics.CheckpointDays)
	p("")
	p("%-28s %14s %14s", "sources", "server", "PostHog")
	p("%-28s %14d %14d", "candidates", r.Server.Candidates, r.PostHog.Candidates)
	p("%-28s %14d %14d", "beta cohort", len(r.Server.Cohort), len(r.PostHog.Cohort))
	p("%-28s %14s %14s", "D30 active", fmt.Sprintf("%d (%s)", r.Server.D30Active, pct(r.Server.D30Active, len(r.Server.Cohort))),
		fmt.Sprintf("%d (%s)", r.PostHog.D30Active, pct(r.PostHog.D30Active, len(r.PostHog.Cohort))))
	p("%-28s %14s %14s", "week-1 completion", fmt.Sprintf("%d (%s)", r.Server.Week1, pct(r.Server.Week1, len(r.Server.Cohort))),
		fmt.Sprintf("%d (%s)", r.PostHog.Week1, pct(r.PostHog.Week1, len(r.PostHog.Cohort))))
	p("%-28s %14d %14d", "later candidates", len(r.Server.Later), len(r.PostHog.Later))
	p("")
	if len(r.Differences) == 0 {
		p("agreement           sources agree")
	} else {
		p("agreement           sources disagree (%d differences)", len(r.Differences))
		p("%-38s %-8s %-12s %-12s", "  learner key", "what", "server", "PostHog")
		for _, d := range r.Differences {
			p("  %-36s %-8s %-12s %-12s", d.Key, d.What, d.Server, d.PostHog)
		}
	}
	p("")
	switch {
	case r.AsOf <= r.Checkpoint:
		p("verdict             none yet: the checkpoint is %s", r.Checkpoint)
	case len(r.Differences) > 0:
		p("verdict             unagreed: server says %q, PostHog says %q", r.Server.Verdict, r.PostHog.Verdict)
	default:
		p("verdict             %s", r.Server.Verdict)
	}
	p("")
	p("later candidates (day 30 after the checkpoint; outside the verdict): %d", len(r.Server.Later))
	for _, l := range r.Server.Later {
		p("  %-36s day 0 %s  D30 %-5v  week-1 %v", l.Key, l.Day0, l.D30, l.W1)
	}
	p("")
	p("flags (change no number)")
	p("  clock skew (done_at > received_at + 5 min): %s", listOrNone(r.Flags.ClockSkew))
	p("  inconsistent day (local_day differs from done_at in its zone): %s", listOrNone(r.Flags.InconsistentDay))
	p("  possibly pending (nothing received after the end of day 30): %s", listOrNone(r.Flags.PossiblyPending))
	p("  web-anonymous learners in the beta cohort: %s", listOrNone(r.Flags.WebAnonymous))
	p("  web installs linked to an account: %d", r.Flags.WebLinked)
	p("")
	if r.PendingError != "" {
		p("pending PostHog deletions: %d (retry failed: %s)", r.Pending, r.PendingError)
	} else {
		p("pending PostHog deletions: %d", r.Pending)
	}
	p("")
	p("payer signals over the server beta cohort (single-sourced, reported not gated)")
	p("  Pro fake-door tap rate    %d / %d (%s)", r.Payer.ProTaps, len(r.Server.Cohort), pct(r.Payer.ProTaps, len(r.Server.Cohort)))
	p("  team fake-door tap rate   %d / %d (%s)", r.Payer.TeamTaps, len(r.Server.Cohort), pct(r.Payer.TeamTaps, len(r.Server.Cohort)))
	p("  invite emails             Pro %d, team %d", r.Payer.InvitesPro, r.Payer.InvitesTeam)
	p("  work domains shared by 2+ learners  %d", r.Payer.SharedDomains)
	return b.String()
}

func listOrNone(keys []string) string {
	if len(keys) == 0 {
		return "none"
	}
	return fmt.Sprintf("%d: %s", len(keys), strings.Join(keys, ", "))
}
