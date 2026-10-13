package testutil

import (
	"encoding/json"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"skillstreak/api/internal/metrics"
)

// Cohort is api/testdata/cohort-{60,55}.json, written by packages/core/scripts/cohort.ts.
type Cohort struct {
	Launch     string `json:"launch"`
	Checkpoint string `json:"checkpoint"`
	AsOf       string `json:"as_of"`
	Installs   []struct {
		ID        string  `json:"id"`
		LearnerID *string `json:"learner_id"`
		ErasedAt  *int64  `json:"erased_at"`
		Platform  *string `json:"platform"`
	} `json:"installs"`
	InstallDayDone []struct {
		InstallID  string  `json:"install_id"`
		LocalDay   string  `json:"local_day"`
		DoneAt     int64   `json:"done_at"`
		TimeZone   *string `json:"time_zone"`
		ReceivedAt int64   `json:"received_at"`
	} `json:"install_day_done"`
	DailySession []struct {
		ID         string  `json:"id"`
		LearnerID  string  `json:"learner_id"`
		InstallID  string  `json:"install_id"`
		LocalDay   string  `json:"local_day"`
		DoneAt     int64   `json:"done_at"`
		TimeZone   *string `json:"time_zone"`
		ReceivedAt int64   `json:"received_at"`
	} `json:"daily_session"`
	PayerSignal []struct {
		ID        string  `json:"id"`
		InstallID string  `json:"install_id"`
		Kind      string  `json:"kind"`
		Door      *string `json:"door"`
		Email     *string `json:"email"`
		Domain    *string `json:"domain"`
		At        int64   `json:"at"`
	} `json:"payer_signal"`
	CohortExclusion []struct {
		Kind  string  `json:"kind"`
		Value string  `json:"value"`
		Note  *string `json:"note"`
	} `json:"cohort_exclusion"`
	AuthUsers []struct {
		ID    string `json:"id"`
		Email string `json:"email"`
	} `json:"auth_users"`
	PostHog []struct {
		DistinctID string  `json:"distinct_id"`
		Event      string  `json:"event"`
		LocalDay   *string `json:"local_day"`
		DoneAt     *int64  `json:"done_at"`
		TimeZone   *string `json:"time_zone"`
		LearnerID  *string `json:"learner_id"`
		Timestamp  int64   `json:"timestamp"`
	} `json:"posthog"`
	Expected struct {
		Candidates int    `json:"candidates"`
		Cohort     int    `json:"cohort"`
		Later      int    `json:"later"`
		D30Active  int    `json:"d30_active"`
		Week1      int    `json:"week1"`
		Verdict    string `json:"verdict"`
		Learners   []struct {
			Label     string   `json:"label"`
			Key       string   `json:"key"`
			Candidate bool     `json:"candidate"`
			Day0      *string  `json:"day0"`
			Cohort    bool     `json:"cohort"`
			Later     bool     `json:"later"`
			D30       bool     `json:"d30"`
			W1        bool     `json:"w1"`
			DoneDays  []string `json:"done_days"`
		} `json:"learners"`
		Flags struct {
			ClockSkew       []string `json:"clock_skew"`
			InconsistentDay []string `json:"inconsistent_day"`
			PossiblyPending []string `json:"possibly_pending"`
			WebAnonymous    []string `json:"web_anonymous"`
			WebLinked       int      `json:"web_linked"`
		} `json:"flags"`
		Payer struct {
			ProTaps  int `json:"pro_taps"`
			TeamTaps int `json:"team_taps"`
			Invites  struct {
				Pro  int `json:"pro"`
				Team int `json:"team"`
			} `json:"invites"`
			SharedDomains int `json:"shared_domains"`
		} `json:"payer"`
	} `json:"expected"`
}

func LoadCohort(t *testing.T, name string) Cohort {
	t.Helper()
	raw, err := os.ReadFile("../../testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	var f Cohort
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	return f
}

func Deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func MS(v int64) time.Time { return time.UnixMilli(v).UTC() }

// InstallKey resolves each install to its learner key from the fixture's install links.
func (f Cohort) InstallKey() map[string]string {
	keys := map[string]string{}
	for _, i := range f.Installs {
		if i.LearnerID != nil {
			keys[i.ID] = *i.LearnerID
		} else {
			keys[i.ID] = i.ID
		}
	}
	return keys
}

func (f Cohort) ErasedInstalls() map[string]bool {
	out := map[string]bool{}
	for _, i := range f.Installs {
		if i.ErasedAt != nil {
			out[i.ID] = true
		}
	}
	return out
}

// ServerRows is the fixture's first source in the shape ServerDoneRows returns.
func (f Cohort) ServerRows() []metrics.Row {
	keys := f.InstallKey()
	var rows []metrics.Row
	for _, d := range f.InstallDayDone {
		rows = append(rows, metrics.Row{Install: d.InstallID, Key: keys[d.InstallID], LocalDay: d.LocalDay,
			DoneAt: MS(d.DoneAt), TimeZone: Deref(d.TimeZone), ReceivedAt: MS(d.ReceivedAt)})
	}
	for _, s := range f.DailySession {
		rows = append(rows, metrics.Row{Install: s.InstallID, Key: s.LearnerID, LocalDay: s.LocalDay,
			DoneAt: MS(s.DoneAt), TimeZone: Deref(s.TimeZone), ReceivedAt: MS(s.ReceivedAt)})
	}
	return rows
}

func (f Cohort) PosthogEvents() []metrics.Event {
	var out []metrics.Event
	for _, e := range f.PostHog {
		ev := metrics.Event{DistinctID: e.DistinctID, Event: e.Event, LocalDay: Deref(e.LocalDay),
			TimeZone: Deref(e.TimeZone), LearnerID: Deref(e.LearnerID), Timestamp: MS(e.Timestamp)}
		if e.DoneAt != nil {
			ev.DoneAt = MS(*e.DoneAt)
		}
		out = append(out, ev)
	}
	return out
}

// ExcludedKeys resolves the exclusion list as the report does: an install id to its key,
// an email to the learner id in auth_users.
func (f Cohort) ExcludedKeys() map[string]bool {
	keys := f.InstallKey()
	byEmail := map[string]string{}
	for _, u := range f.AuthUsers {
		byEmail[strings.ToLower(u.Email)] = u.ID
	}
	out := map[string]bool{}
	for _, x := range f.CohortExclusion {
		switch x.Kind {
		case "install":
			if k, ok := keys[x.Value]; ok {
				out[k] = true
			}
		case "email":
			if id, ok := byEmail[x.Value]; ok {
				out[id] = true
			}
		}
	}
	return out
}

func (f Cohort) PayerRows() []metrics.PayerRow {
	keys := f.InstallKey()
	erased := f.ErasedInstalls()
	var out []metrics.PayerRow
	for _, p := range f.PayerSignal {
		if erased[p.InstallID] {
			continue
		}
		out = append(out, metrics.PayerRow{Key: keys[p.InstallID], Kind: p.Kind, Door: Deref(p.Door),
			Email: Deref(p.Email), Domain: Deref(p.Domain), At: MS(p.At)})
	}
	return out
}

// PosthogQueryRows serves the fixture's second source in the query API's row shape, with
// timestamps as ISO strings and done_at as numbers, as PostHog returns them.
func (f Cohort) PosthogQueryRows() [][]any {
	var rows [][]any
	for _, e := range f.PostHog {
		var doneAt any
		if e.DoneAt != nil {
			doneAt = float64(*e.DoneAt)
		}
		rows = append(rows, []any{e.DistinctID, e.Event, nilOr(e.LocalDay), doneAt, nilOr(e.TimeZone), nilOr(e.LearnerID),
			MS(e.Timestamp).Format("2006-01-02T15:04:05.000000Z")})
	}
	return rows
}

func nilOr(s *string) any {
	if s == nil {
		return nil
	}
	return *s
}

func (f Cohort) MeasureBoth(t *testing.T, asOf string) (server, posthog metrics.SourceResult) {
	t.Helper()
	var err error
	server, err = metrics.Measure(f.ServerRows(), f.Launch, asOf, f.ExcludedKeys(), f.ErasedInstalls())
	if err != nil {
		t.Fatal(err)
	}
	posthog, err = metrics.Measure(metrics.PosthogDoneRows(f.PosthogEvents()), f.Launch, asOf, f.ExcludedKeys(), f.ErasedInstalls())
	if err != nil {
		t.Fatal(err)
	}
	return server, posthog
}

func ByKey(rs []metrics.LearnerResult) map[string]metrics.LearnerResult {
	out := map[string]metrics.LearnerResult{}
	for _, r := range rs {
		out[r.Key] = r
	}
	return out
}

func CheckSource(t *testing.T, name string, got metrics.SourceResult, f Cohort) {
	t.Helper()
	exp := f.Expected
	if got.Candidates != exp.Candidates || len(got.Cohort) != exp.Cohort || len(got.Later) != exp.Later {
		t.Errorf("%s: candidates %d cohort %d later %d, want %d %d %d", name, got.Candidates, len(got.Cohort), len(got.Later), exp.Candidates, exp.Cohort, exp.Later)
	}
	if got.D30Active != exp.D30Active || got.Week1 != exp.Week1 {
		t.Errorf("%s: D30 %d W1 %d, want %d %d", name, got.D30Active, got.Week1, exp.D30Active, exp.Week1)
	}
	if got.Checkpoint != f.Checkpoint {
		t.Errorf("%s: checkpoint %s, want %s", name, got.Checkpoint, f.Checkpoint)
	}
	if got.Verdict != exp.Verdict {
		t.Errorf("%s: verdict %q, want %q", name, got.Verdict, exp.Verdict)
	}
	cohort, later := ByKey(got.Cohort), ByKey(got.Later)
	for _, l := range exp.Learners {
		r, inCohort := cohort[l.Key]
		if !inCohort {
			r, _ = later[l.Key]
		}
		_, inLater := later[l.Key]
		if !l.Candidate {
			if inCohort || inLater {
				t.Errorf("%s: %s (%s) is not a candidate but was measured", name, l.Label, l.Key)
			}
			continue
		}
		if inCohort != l.Cohort || inLater != l.Later {
			t.Errorf("%s: %s cohort=%v later=%v, want %v %v", name, l.Label, inCohort, inLater, l.Cohort, l.Later)
			continue
		}
		if r.Day0 != Deref(l.Day0) || r.D30 != l.D30 || r.W1 != l.W1 || !slices.Equal(r.DoneDays, l.DoneDays) {
			t.Errorf("%s: %s got day0 %s d30 %v w1 %v days %v, want %s %v %v %v", name, l.Label, r.Day0, r.D30, r.W1, r.DoneDays, Deref(l.Day0), l.D30, l.W1, l.DoneDays)
		}
	}
}
