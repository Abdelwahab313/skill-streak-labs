package main

import (
	"context"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// loadCohortDB writes the fixture's server side into an empty migrated database.
func loadCohortDB(t *testing.T, pool *pgxpool.Pool, f cohortFixture) {
	t.Helper()
	ctx := context.Background()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, sql, args...); err != nil {
			t.Fatalf("%s: %v", sql, err)
		}
	}
	learners := map[string]bool{}
	for _, i := range f.Installs {
		if i.LearnerID != nil {
			learners[*i.LearnerID] = true
		}
	}
	for _, s := range f.DailySession {
		learners[s.LearnerID] = true
	}
	for id := range learners {
		exec("INSERT INTO learner (id) VALUES ($1)", id)
	}
	for _, i := range f.Installs {
		var erased *time.Time
		if i.ErasedAt != nil {
			at := msTime(*i.ErasedAt)
			erased = &at
		}
		exec("INSERT INTO install (id, learner_id, linked_at, erased_at, platform) VALUES ($1, $2, CASE WHEN $2::uuid IS NULL THEN NULL ELSE now() END, $3, $4)", i.ID, i.LearnerID, erased, i.Platform)
	}
	for _, d := range f.InstallDayDone {
		exec("INSERT INTO install_day_done (install_id, local_day, done_at, time_zone, received_at) VALUES ($1, $2, $3, $4, $5)",
			d.InstallID, dateOf(d.LocalDay), msTime(d.DoneAt), d.TimeZone, msTime(d.ReceivedAt))
	}
	for _, s := range f.DailySession {
		exec("INSERT INTO daily_session (id, learner_id, install_id, local_day, card_ids, created_at, done_at, time_zone, received_at) VALUES ($1, $2, $3, $4, '{}', $5, $5, $6, $7)",
			s.ID, s.LearnerID, s.InstallID, dateOf(s.LocalDay), msTime(s.DoneAt), s.TimeZone, msTime(s.ReceivedAt))
	}
	for _, p := range f.PayerSignal {
		exec("INSERT INTO payer_signal (id, install_id, kind, door, email, domain, at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
			p.ID, p.InstallID, p.Kind, p.Door, p.Email, p.Domain, msTime(p.At))
	}
	for _, x := range f.CohortExclusion {
		exec("INSERT INTO cohort_exclusion (kind, value, note) VALUES ($1, $2, $3)", x.Kind, x.Value, x.Note)
	}
	ensureAuthUsers(t, pool)
	for _, u := range f.AuthUsers {
		addAuthUser(t, pool, u.ID, u.Email)
	}
}

// posthogRows serves the fixture's second source in the query API's row shape, with
// timestamps as ISO strings and done_at as numbers, as PostHog returns them.
func (f cohortFixture) posthogQueryRows() [][]any {
	var rows [][]any
	for _, e := range f.PostHog {
		var doneAt any
		if e.DoneAt != nil {
			doneAt = float64(*e.DoneAt)
		}
		rows = append(rows, []any{e.DistinctID, e.Event, nilOr(e.LocalDay), doneAt, nilOr(e.TimeZone), nilOr(e.LearnerID),
			msTime(e.Timestamp).Format("2006-01-02T15:04:05.000000Z")})
	}
	return rows
}

func nilOr(s *string) any {
	if s == nil {
		return nil
	}
	return *s
}

func reportDB(t *testing.T, name string, f cohortFixture) (*pgxpool.Pool, string) {
	t.Helper()
	ctx := context.Background()
	url := freshDB(t, name)
	if err := migrate(ctx, url); err != nil {
		t.Fatal(err)
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	loadCohortDB(t, pool, f)
	return pool, url
}

func posthogFor(ph *fakePostHog) *posthogAPI {
	return newPosthogAPI(config{PostHogHost: ph.URL, PostHogProjectID: testPostHogProject, PostHogKey: testPostHogKey, PostHogTimeout: time.Second})
}

// SC-001 end to end: the report over a real database and a fake PostHog equals the
// fixture's hand-written expectations, and the sources agree.
func TestReportCohort60(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	pool, _ := reportDB(t, "report60", f)
	ph := newFakePostHog(t)
	ph.setRows(f.posthogQueryRows())

	r, err := runReport(context.Background(), pool, posthogFor(ph), f.Launch, f.AsOf)
	if err != nil {
		t.Fatal(err)
	}
	if r.Launch != f.Launch || r.AsOf != f.AsOf || r.Checkpoint != f.Checkpoint {
		t.Errorf("header %s %s %s", r.Launch, r.AsOf, r.Checkpoint)
	}
	checkSource(t, "server", r.Server, f)
	checkSource(t, "posthog", r.PostHog, f)
	if len(r.Differences) != 0 {
		t.Errorf("differences: %v", r.Differences)
	}
	exp := f.Expected
	if !reflect.DeepEqual(r.Flags, flags{ClockSkew: exp.Flags.ClockSkew, InconsistentDay: exp.Flags.InconsistentDay, PossiblyPending: exp.Flags.PossiblyPending,
		WebAnonymous: exp.Flags.WebAnonymous, WebLinked: exp.Flags.WebLinked}) {
		t.Errorf("flags %+v", r.Flags)
	}
	if r.Pending != 0 {
		t.Errorf("pending %d", r.Pending)
	}
	want := payerResult{ProTaps: exp.Payer.ProTaps, TeamTaps: exp.Payer.TeamTaps, InvitesPro: exp.Payer.Invites.Pro, InvitesTeam: exp.Payer.Invites.Team, SharedDomains: exp.Payer.SharedDomains}
	if r.Payer != want {
		t.Errorf("payer %+v, want %+v", r.Payer, want)
	}
	if ph.queryCount() == 0 {
		t.Error("PostHog was not queried")
	}
	// The excluded learners are out of both sources (FR-009).
	for _, l := range exp.Learners {
		if strings.HasPrefix(l.Label, "excluded") {
			for _, src := range []sourceResult{r.Server, r.PostHog} {
				if _, ok := byKey(src.Cohort)[l.Key]; ok {
					t.Errorf("%s still in the cohort", l.Label)
				}
			}
		}
	}
	text := render(r)
	// 012 FR-020: the two web lines under the flags.
	webLines := []string{
		"web-anonymous learners in the beta cohort: 2: " + strings.Join(exp.Flags.WebAnonymous, ", "),
		"web installs linked to an account: 1",
	}
	for _, want := range append([]string{"sources agree", "passed", "single-sourced", f.Checkpoint}, webLines...) {
		if !strings.Contains(text, want) {
			t.Errorf("rendered report lacks %q", want)
		}
	}
	t.Log("\n" + text)
}

// FR-012: the same data and inputs give the same output; only the run-time line differs.
func TestReportDeterministic(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	pool, url := reportDB(t, "reportdet", f)
	ph := newFakePostHog(t)
	ph.setRows(f.posthogQueryRows())
	ctx := context.Background()

	a, err := runReport(ctx, pool, posthogFor(ph), f.Launch, f.AsOf)
	if err != nil {
		t.Fatal(err)
	}
	b, err := runReport(ctx, pool, posthogFor(ph), f.Launch, f.AsOf)
	if err != nil {
		t.Fatal(err)
	}
	a.RunAt, b.RunAt = time.Time{}, time.Time{}
	if !reflect.DeepEqual(a, b) {
		t.Error("two runs gave different results")
	}
	ta, tb := withoutRunLine(render(a)), withoutRunLine(render(b))
	if ta != tb {
		t.Error("two runs rendered differently")
	}
	const golden = "testdata/report-60.golden.txt"
	if os.Getenv("UPDATE_GOLDEN") != "" {
		if err := os.WriteFile(golden, []byte(ta), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	want, err := os.ReadFile(golden)
	if err != nil {
		t.Fatalf("%v (run with UPDATE_GOLDEN=1 to write it)", err)
	}
	if string(want) != ta {
		t.Errorf("rendered report differs from %s:\n%s", golden, ta)
	}

	// The command entry point: flags and env are checked before anything runs.
	cfg := config{DatabaseURL: url, PostHogHost: ph.URL, PostHogProjectID: testPostHogProject, PostHogKey: testPostHogKey}
	for _, args := range [][]string{{}, {"--launch"}, {"--launch", "2027-2-20"}, {"--launch", f.Launch, "--as-of", "yesterday"}} {
		if err := report(ctx, cfg, args); err == nil {
			t.Errorf("args %v accepted", args)
		}
	}
	if err := report(ctx, config{DatabaseURL: url}, []string{"--launch", f.Launch}); err == nil {
		t.Error("report ran without POSTHOG_* set")
	}
	if err := report(ctx, cfg, []string{"--launch", f.Launch, "--as-of", f.AsOf}); err != nil {
		t.Errorf("report command: %v", err)
	}
}

func withoutRunLine(s string) string {
	var out []string
	for _, line := range strings.Split(s, "\n") {
		if strings.HasPrefix(line, "run at") {
			continue
		}
		out = append(out, line)
	}
	return strings.Join(out, "\n")
}

// SC-010 report half: a report run retries pending PostHog deletions and reports what is left.
func TestReportRetriesPending(t *testing.T) {
	f := loadCohort(t, "cohort-55.json")
	pool, _ := reportDB(t, "reportpending", f)
	ph := newFakePostHog(t)
	ph.setRows(f.posthogQueryRows())
	ctx := context.Background()
	erased := newID()
	if _, err := pool.Exec(ctx, "INSERT INTO install (id, erased_at) VALUES ($1, now())", erased); err != nil {
		t.Fatal(err)
	}

	ph.setDelete(500, `{"detail":"down"}`, 0)
	r, err := runReport(ctx, pool, posthogFor(ph), f.Launch, f.AsOf)
	if err != nil {
		t.Fatal(err)
	}
	if r.Pending != 1 || r.PendingError == "" {
		t.Errorf("after a failed retry: pending %d, error %q", r.Pending, r.PendingError)
	}

	ph.setDelete(202, `{"persons_found":0,"deletion_errors":[]}`, 0)
	r, err = runReport(ctx, pool, posthogFor(ph), f.Launch, f.AsOf)
	if err != nil {
		t.Fatal(err)
	}
	if r.Pending != 0 || r.PendingError != "" {
		t.Errorf("after an accepted retry: pending %d, error %q", r.Pending, r.PendingError)
	}
	var done bool
	pool.QueryRow(ctx, "SELECT posthog_deleted_at IS NOT NULL FROM install WHERE id = $1", erased).Scan(&done)
	if !done {
		t.Error("install not marked deleted")
	}
	if !strings.Contains(render(r), "pending PostHog deletions: 0") {
		t.Error("rendered report lacks the pending line")
	}
	if len(r.Server.Cohort) != 47 || r.Server.Verdict != "missed: beta cohort under 50" {
		t.Errorf("cohort %d verdict %q", len(r.Server.Cohort), r.Server.Verdict)
	}
}
