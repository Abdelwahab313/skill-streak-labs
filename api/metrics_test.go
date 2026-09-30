package main

import (
	"encoding/json"
	"fmt"
	"os"
	"slices"
	"testing"
	"time"
)

// cohortFixture is api/testdata/cohort-{60,55}.json, written by packages/core/scripts/cohort.ts.
type cohortFixture struct {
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

func loadCohort(t *testing.T, name string) cohortFixture {
	t.Helper()
	raw, err := os.ReadFile("testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	var f cohortFixture
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	return f
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func msTime(v int64) time.Time { return time.UnixMilli(v).UTC() }

// installKey resolves each install to its learner key from the fixture's install links.
func (f cohortFixture) installKey() map[string]string {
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

func (f cohortFixture) erasedInstalls() map[string]bool {
	out := map[string]bool{}
	for _, i := range f.Installs {
		if i.ErasedAt != nil {
			out[i.ID] = true
		}
	}
	return out
}

// serverRows is the fixture's first source in the shape ServerDoneRows returns.
func (f cohortFixture) serverRows() []doneRow {
	keys := f.installKey()
	var rows []doneRow
	for _, d := range f.InstallDayDone {
		rows = append(rows, doneRow{Install: d.InstallID, Key: keys[d.InstallID], LocalDay: d.LocalDay,
			DoneAt: msTime(d.DoneAt), TimeZone: deref(d.TimeZone), ReceivedAt: msTime(d.ReceivedAt)})
	}
	for _, s := range f.DailySession {
		rows = append(rows, doneRow{Install: s.InstallID, Key: s.LearnerID, LocalDay: s.LocalDay,
			DoneAt: msTime(s.DoneAt), TimeZone: deref(s.TimeZone), ReceivedAt: msTime(s.ReceivedAt)})
	}
	return rows
}

func (f cohortFixture) posthogEvents() []posthogEvent {
	var out []posthogEvent
	for _, e := range f.PostHog {
		ev := posthogEvent{DistinctID: e.DistinctID, Event: e.Event, LocalDay: deref(e.LocalDay),
			TimeZone: deref(e.TimeZone), LearnerID: deref(e.LearnerID), Timestamp: msTime(e.Timestamp)}
		if e.DoneAt != nil {
			ev.DoneAt = msTime(*e.DoneAt)
		}
		out = append(out, ev)
	}
	return out
}

// excludedKeys resolves the exclusion list as the report does: an install id to its key,
// an email to the learner id in auth_users.
func (f cohortFixture) excludedKeys() map[string]bool {
	keys := f.installKey()
	byEmail := map[string]string{}
	for _, u := range f.AuthUsers {
		byEmail[lower(u.Email)] = u.ID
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

func (f cohortFixture) payerRows() []payerRow {
	keys := f.installKey()
	erased := f.erasedInstalls()
	var out []payerRow
	for _, p := range f.PayerSignal {
		if erased[p.InstallID] {
			continue
		}
		out = append(out, payerRow{Key: keys[p.InstallID], Kind: p.Kind, Door: deref(p.Door),
			Email: deref(p.Email), Domain: deref(p.Domain), At: msTime(p.At)})
	}
	return out
}

func (f cohortFixture) measureBoth(t *testing.T, asOf string) (server, posthog sourceResult) {
	t.Helper()
	var err error
	server, err = measure(f.serverRows(), f.Launch, asOf, f.excludedKeys(), f.erasedInstalls())
	if err != nil {
		t.Fatal(err)
	}
	posthog, err = measure(posthogDoneRows(f.posthogEvents()), f.Launch, asOf, f.excludedKeys(), f.erasedInstalls())
	if err != nil {
		t.Fatal(err)
	}
	return server, posthog
}

func byKey(rs []learnerResult) map[string]learnerResult {
	out := map[string]learnerResult{}
	for _, r := range rs {
		out[r.Key] = r
	}
	return out
}

func checkSource(t *testing.T, name string, got sourceResult, f cohortFixture) {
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
	cohort, later := byKey(got.Cohort), byKey(got.Later)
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
		if r.Day0 != deref(l.Day0) || r.D30 != l.D30 || r.W1 != l.W1 || !slices.Equal(r.DoneDays, l.DoneDays) {
			t.Errorf("%s: %s got day0 %s d30 %v w1 %v days %v, want %s %v %v %v", name, l.Label, r.Day0, r.D30, r.W1, r.DoneDays, deref(l.Day0), l.D30, l.W1, l.DoneDays)
		}
	}
}

func TestMeasureCohort60(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	if len(f.Expected.Learners) != 62 { // 60 from cohort.ts plus the two web learners of 012 T024
		t.Fatalf("fixture has %d learners, want 62", len(f.Expected.Learners))
	}
	server, posthog := f.measureBoth(t, f.AsOf)
	checkSource(t, "server", server, f)
	checkSource(t, "posthog", posthog, f)

	got := flagRows(f.serverRows(), server.Cohort)
	exp := f.Expected.Flags
	for _, c := range []struct {
		name      string
		got, want []string
	}{
		{"clock_skew", got.ClockSkew, exp.ClockSkew},
		{"inconsistent_day", got.InconsistentDay, exp.InconsistentDay},
		{"possibly_pending", got.PossiblyPending, exp.PossiblyPending},
	} {
		if !slices.Equal(c.got, c.want) {
			t.Errorf("flag %s: got %v, want %v", c.name, c.got, c.want)
		}
	}

	if diffs := reconcile(server, posthog); len(diffs) != 0 {
		t.Errorf("sources disagree: %v", diffs)
	}
}

// SC-002: one record removed from or added to one source, on day 0-6 or 30 of a cohort
// learner, is exactly one named difference.
func TestReconcileSingleDifference(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	serverRows, posthogRows := f.serverRows(), posthogDoneRows(f.posthogEvents())
	server, posthog := f.measureBoth(t, f.AsOf)
	if len(reconcile(server, posthog)) != 0 {
		t.Fatal("fixture sources disagree before any change")
	}
	installOf := map[string]string{}
	for _, r := range serverRows {
		installOf[r.Key] = r.Install
	}
	measureOf := func(rows []doneRow) sourceResult {
		res, err := measure(rows, f.Launch, f.AsOf, f.excludedKeys(), f.erasedInstalls())
		if err != nil {
			t.Fatal(err)
		}
		return res
	}
	days := []int{0, 1, 2, 3, 4, 5, 6, 30}
	for _, l := range server.Cohort {
		for _, n := range days {
			day := addDays(l.Day0, n)
			for _, side := range []string{"server", "posthog"} {
				rows := serverRows
				if side == "posthog" {
					rows = posthogRows
				}
				changed := slices.DeleteFunc(slices.Clone(rows), func(r doneRow) bool { return r.Key == l.Key && r.LocalDay == day })
				action := "remove"
				if len(changed) == len(rows) {
					action = "add"
					changed = append(changed, doneRow{Install: installOf[l.Key], Key: l.Key, LocalDay: day,
						DoneAt: dateOf(day).Add(12 * time.Hour), ReceivedAt: dateOf(day).Add(12*time.Hour + time.Minute)})
				}
				var diffs []difference
				if side == "server" {
					diffs = reconcile(measureOf(changed), posthog)
				} else {
					diffs = reconcile(server, measureOf(changed))
				}
				if len(diffs) != 1 || diffs[0].Key != l.Key {
					t.Errorf("%s %s day %d for %s: %d differences %v", action, side, n, l.Key, len(diffs), diffs)
					continue
				}
				want := fmt.Sprintf("day %d", n)
				if n == 0 && action == "remove" {
					if diffs[0].What != "day0" && diffs[0].What != "cohort" {
						t.Errorf("remove day 0 for %s: what %q", l.Key, diffs[0].What)
					}
				} else if diffs[0].What != want {
					t.Errorf("%s %s for %s: what %q, want %q", action, side, l.Key, diffs[0].What, want)
				}
			}
		}
	}

	t.Run("a learner only on the server is a cohort difference", func(t *testing.T) {
		key := server.Cohort[0].Key
		fewer := slices.DeleteFunc(slices.Clone(posthogRows), func(r doneRow) bool { return r.Key == key })
		diffs := reconcile(server, measureOf(fewer))
		if len(diffs) != 1 || diffs[0].Key != key || diffs[0].What != "cohort" {
			t.Errorf("got %v", diffs)
		}
	})

	t.Run("a day 0 moved earlier in one source is a day0 difference", func(t *testing.T) {
		l := server.Cohort[1]
		earlier := addDays(l.Day0, -1)
		if earlier < f.Launch {
			t.Skip("cohort[1] starts on launch day")
		}
		more := append(slices.Clone(serverRows), doneRow{Install: installOf[l.Key], Key: l.Key, LocalDay: earlier,
			DoneAt: dateOf(earlier).Add(12 * time.Hour), ReceivedAt: dateOf(earlier).Add(12*time.Hour + time.Minute)})
		diffs := reconcile(measureOf(more), posthog)
		if len(diffs) != 1 || diffs[0].Key != l.Key || (diffs[0].What != "day0" && diffs[0].What != "cohort") {
			t.Errorf("got %v", diffs)
		}
	})
}

// SC-007: a cohort under 50 is a miss on its own; later candidates are listed apart.
func TestMeasureCohort55(t *testing.T) {
	f := loadCohort(t, "cohort-55.json")
	server, posthog := f.measureBoth(t, f.AsOf)
	checkSource(t, "server", server, f)
	checkSource(t, "posthog", posthog, f)
	if len(server.Cohort) != 47 || len(server.Later) != 8 || server.Verdict != "missed: beta cohort under 50" {
		t.Errorf("cohort %d later %d verdict %q", len(server.Cohort), len(server.Later), server.Verdict)
	}
	if server.Checkpoint != addDays(f.Launch, 56) {
		t.Errorf("checkpoint %s", server.Checkpoint)
	}
	if diffs := reconcile(server, posthog); len(diffs) != 0 {
		t.Errorf("sources disagree: %v", diffs)
	}
}

// SC-008: the four payer figures over the cohort keys.
func TestPayerFigures(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	server, _ := f.measureBoth(t, f.AsOf)
	cohortKeys := map[string]bool{}
	for _, l := range server.Cohort {
		cohortKeys[l.Key] = true
	}
	got := payerFigures(f.payerRows(), cohortKeys)
	exp := f.Expected.Payer
	if got.ProTaps != exp.ProTaps || got.TeamTaps != exp.TeamTaps || got.InvitesPro != exp.Invites.Pro ||
		got.InvitesTeam != exp.Invites.Team || got.SharedDomains != exp.SharedDomains {
		t.Errorf("got %+v, want pro %d team %d invites %d/%d shared %d", got, exp.ProTaps, exp.TeamTaps, exp.Invites.Pro, exp.Invites.Team, exp.SharedDomains)
	}
}

// 006 SC-005: hand-written rows for 8 learners, L8 outside the cohort; three taps by one learner,
// the same email twice through one door and through both doors, a mixed-case invite, a domain
// changed later, and a domain shared only with the excluded learner.
func TestPayerFiguresDoorScenarios(t *testing.T) {
	row := func(key, kind, door, email, domain string, at int64) payerRow {
		return payerRow{Key: key, Kind: kind, Door: door, Email: email, Domain: domain, At: msTime(at)}
	}
	rows := []payerRow{
		row("L1", "fake_door_tap", "pro", "", "", 1),
		row("L1", "fake_door_tap", "pro", "", "", 2),
		row("L1", "fake_door_tap", "pro", "", "", 3),
		row("L1", "fake_door_invite", "pro", "a@acme.example", "", 4),
		row("L1", "fake_door_invite", "pro", "a@acme.example", "", 5),
		row("L1", "fake_door_invite", "team", "a@acme.example", "", 6),
		row("L1", "work_domain", "", "", "acme.example", 7),
		row("L1", "work_domain", "", "", "newco.example", 8),
		row("L2", "work_domain", "", "", "newco.example", 9),
		row("L3", "fake_door_tap", "team", "", "", 10),
		row("L3", "fake_door_invite", "team", "B@Beta.Example", "", 11),
		row("L3", "work_domain", "", "", "acme.example", 12),
		row("L4", "fake_door_tap", "pro", "", "", 13),
		row("L4", "fake_door_invite", "pro", "c@c.example", "", 14),
		row("L5", "fake_door_tap", "pro", "", "", 15),
		row("L5", "fake_door_invite", "pro", "A@ACME.EXAMPLE", "", 16),
		row("L7", "work_domain", "", "", "solo.example", 17),
		row("L8", "fake_door_tap", "pro", "", "", 18),
		row("L8", "fake_door_tap", "team", "", "", 19),
		row("L8", "fake_door_invite", "team", "z@z.example", "", 20),
		row("L8", "work_domain", "", "", "solo.example", 21),
	}
	cohort := map[string]bool{}
	for _, k := range []string{"L1", "L2", "L3", "L4", "L5", "L6", "L7"} {
		cohort[k] = true
	}
	// ProTaps L1, L4, L5; TeamTaps L3; InvitesPro a@acme.example, c@c.example; InvitesTeam
	// a@acme.example, b@beta.example; SharedDomains newco.example (L1's latest and L2).
	want := payerResult{ProTaps: 3, TeamTaps: 1, InvitesPro: 2, InvitesTeam: 2, SharedDomains: 1}
	if got := payerFigures(rows, cohort); got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestVerdictOnlyAfterCheckpoint(t *testing.T) {
	f := loadCohort(t, "cohort-60.json")
	on, _ := f.measureBoth(t, f.Checkpoint)
	if on.Verdict != "" {
		t.Errorf("verdict %q on the checkpoint date, want none", on.Verdict)
	}
	after, _ := f.measureBoth(t, addDays(f.Checkpoint, 1))
	if after.Verdict == "" {
		t.Error("no verdict the day after the checkpoint")
	}
	if _, err := measure(nil, "2027-2-20", f.AsOf, nil, nil); err == nil {
		t.Error("malformed launch date accepted")
	}
}
