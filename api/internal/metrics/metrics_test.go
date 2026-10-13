package metrics_test

import (
	"fmt"
	"testing"
	"time"

	"slices"

	"skillstreak/api/internal/metrics"
	"skillstreak/api/internal/testutil"
)

func TestMeasureCohort60(t *testing.T) {
	f := testutil.LoadCohort(t, "cohort-60.json")
	if len(f.Expected.Learners) != 62 { // 60 from cohort.ts plus the two web learners of 012 T024
		t.Fatalf("fixture has %d learners, want 62", len(f.Expected.Learners))
	}
	server, posthog := f.MeasureBoth(t, f.AsOf)
	testutil.CheckSource(t, "server", server, f)
	testutil.CheckSource(t, "posthog", posthog, f)

	got := metrics.FlagRows(f.ServerRows(), server.Cohort)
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

	if diffs := metrics.Reconcile(server, posthog); len(diffs) != 0 {
		t.Errorf("sources disagree: %v", diffs)
	}
}

// SC-002: one record removed from or added to one source, on day 0-6 or 30 of a cohort
// learner, is exactly one named difference.
func TestReconcileSingleDifference(t *testing.T) {
	f := testutil.LoadCohort(t, "cohort-60.json")
	serverRows, posthogRows := f.ServerRows(), metrics.PosthogDoneRows(f.PosthogEvents())
	server, posthog := f.MeasureBoth(t, f.AsOf)
	if len(metrics.Reconcile(server, posthog)) != 0 {
		t.Fatal("fixture sources disagree before any change")
	}
	installOf := map[string]string{}
	for _, r := range serverRows {
		installOf[r.Key] = r.Install
	}
	measureOf := func(rows []metrics.Row) metrics.SourceResult {
		res, err := metrics.Measure(rows, f.Launch, f.AsOf, f.ExcludedKeys(), f.ErasedInstalls())
		if err != nil {
			t.Fatal(err)
		}
		return res
	}
	days := []int{0, 1, 2, 3, 4, 5, 6, 30}
	for _, l := range server.Cohort {
		for _, n := range days {
			day := metrics.AddDays(l.Day0, n)
			for _, side := range []string{"server", "posthog"} {
				rows := serverRows
				if side == "posthog" {
					rows = posthogRows
				}
				changed := slices.DeleteFunc(slices.Clone(rows), func(r metrics.Row) bool { return r.Key == l.Key && r.LocalDay == day })
				action := "remove"
				if len(changed) == len(rows) {
					action = "add"
					changed = append(changed, metrics.Row{Install: installOf[l.Key], Key: l.Key, LocalDay: day,
						DoneAt: metrics.DateOf(day).Add(12 * time.Hour), ReceivedAt: metrics.DateOf(day).Add(12*time.Hour + time.Minute)})
				}
				var diffs []metrics.Difference
				if side == "server" {
					diffs = metrics.Reconcile(measureOf(changed), posthog)
				} else {
					diffs = metrics.Reconcile(server, measureOf(changed))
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
		fewer := slices.DeleteFunc(slices.Clone(posthogRows), func(r metrics.Row) bool { return r.Key == key })
		diffs := metrics.Reconcile(server, measureOf(fewer))
		if len(diffs) != 1 || diffs[0].Key != key || diffs[0].What != "cohort" {
			t.Errorf("got %v", diffs)
		}
	})

	t.Run("a day 0 moved earlier in one source is a day0 difference", func(t *testing.T) {
		l := server.Cohort[1]
		earlier := metrics.AddDays(l.Day0, -1)
		if earlier < f.Launch {
			t.Skip("cohort[1] starts on launch day")
		}
		more := append(slices.Clone(serverRows), metrics.Row{Install: installOf[l.Key], Key: l.Key, LocalDay: earlier,
			DoneAt: metrics.DateOf(earlier).Add(12 * time.Hour), ReceivedAt: metrics.DateOf(earlier).Add(12*time.Hour + time.Minute)})
		diffs := metrics.Reconcile(measureOf(more), posthog)
		if len(diffs) != 1 || diffs[0].Key != l.Key || (diffs[0].What != "day0" && diffs[0].What != "cohort") {
			t.Errorf("got %v", diffs)
		}
	})
}

// SC-007: a cohort under 50 is a miss on its own; later candidates are listed apart.
func TestMeasureCohort55(t *testing.T) {
	f := testutil.LoadCohort(t, "cohort-55.json")
	server, posthog := f.MeasureBoth(t, f.AsOf)
	testutil.CheckSource(t, "server", server, f)
	testutil.CheckSource(t, "posthog", posthog, f)
	if len(server.Cohort) != 47 || len(server.Later) != 8 || server.Verdict != "missed: beta cohort under 50" {
		t.Errorf("cohort %d later %d verdict %q", len(server.Cohort), len(server.Later), server.Verdict)
	}
	if server.Checkpoint != metrics.AddDays(f.Launch, 56) {
		t.Errorf("checkpoint %s", server.Checkpoint)
	}
	if diffs := metrics.Reconcile(server, posthog); len(diffs) != 0 {
		t.Errorf("sources disagree: %v", diffs)
	}
}

// SC-008: the four payer figures over the cohort keys.
func TestPayerFigures(t *testing.T) {
	f := testutil.LoadCohort(t, "cohort-60.json")
	server, _ := f.MeasureBoth(t, f.AsOf)
	cohortKeys := map[string]bool{}
	for _, l := range server.Cohort {
		cohortKeys[l.Key] = true
	}
	got := metrics.PayerFigures(f.PayerRows(), cohortKeys)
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
	row := func(key, kind, door, email, domain string, at int64) metrics.PayerRow {
		return metrics.PayerRow{Key: key, Kind: kind, Door: door, Email: email, Domain: domain, At: testutil.MS(at)}
	}
	rows := []metrics.PayerRow{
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
	want := metrics.PayerResult{ProTaps: 3, TeamTaps: 1, InvitesPro: 2, InvitesTeam: 2, SharedDomains: 1}
	if got := metrics.PayerFigures(rows, cohort); got != want {
		t.Errorf("got %+v, want %+v", got, want)
	}
}

func TestVerdictOnlyAfterCheckpoint(t *testing.T) {
	f := testutil.LoadCohort(t, "cohort-60.json")
	on, _ := f.MeasureBoth(t, f.Checkpoint)
	if on.Verdict != "" {
		t.Errorf("verdict %q on the checkpoint date, want none", on.Verdict)
	}
	after, _ := f.MeasureBoth(t, metrics.AddDays(f.Checkpoint, 1))
	if after.Verdict == "" {
		t.Error("no verdict the day after the checkpoint")
	}
	if _, err := metrics.Measure(nil, "2027-2-20", f.AsOf, nil, nil); err == nil {
		t.Error("malformed launch date accepted")
	}
}
