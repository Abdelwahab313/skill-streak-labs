package main

// The pure half of the checkpoint report (specs/1-mvp/005-instrumentation/data-model.md
// "Report model", plan.md "Founder-run commands" steps 3-6). No I/O, no clock: every date
// is a civil YYYY-MM-DD string and day N is day 0 plus N calendar days.

import (
	"fmt"
	"maps"
	"slices"
	"sort"
	"strings"
	"time"
	_ "time/tzdata" // the report must not depend on the host's zoneinfo
)

// doneRow is one done day as either source reports it, keyed by learner (FR-005).
type doneRow struct {
	Install    string
	Key        string
	LocalDay   string // never derived from a timestamp
	DoneAt     time.Time
	TimeZone   string    // "" when the record's zone is null (pre-003 session)
	ReceivedAt time.Time // server rows only; zero for PostHog
}

// posthogEvent is one row of the query in contracts/api.md "Report → PostHog".
type posthogEvent struct {
	DistinctID string
	Event      string
	LocalDay   string
	DoneAt     time.Time
	TimeZone   string
	LearnerID  string
	Timestamp  time.Time
}

type learnerResult struct {
	Key      string
	Day0     string
	DoneDays []string // sorted, distinct
	D30      bool
	W1       bool
}

type sourceResult struct {
	Checkpoint string
	Candidates int
	Cohort     []learnerResult // sorted by key
	Later      []learnerResult // candidates whose day 30 falls after the checkpoint
	D30Active  int             // over the cohort
	Week1      int             // over the cohort
	Verdict    string          // "" until the day after the checkpoint
}

type flags struct {
	ClockSkew       []string
	InconsistentDay []string
	PossiblyPending []string
}

type difference struct {
	Key     string
	What    string // "cohort", "day0" or "day N"
	Server  string
	PostHog string
}

type payerRow struct {
	Key    string
	Kind   string
	Door   string
	Email  string
	Domain string
	At     time.Time
}

type payerResult struct {
	ProTaps       int
	TeamTaps      int
	InvitesPro    int
	InvitesTeam   int
	SharedDomains int
}

const (
	checkpointDays = 56
	clockSkewMax   = 5 * time.Minute
)

func dateOf(day string) time.Time {
	t, _ := time.Parse(time.DateOnly, day)
	return t
}

func addDays(day string, n int) string {
	return dateOf(day).AddDate(0, 0, n).Format(time.DateOnly)
}

func lower(s string) string { return strings.ToLower(s) }

// posthogDoneRows reduces PostHog events to done rows. An install's key is the learner id
// of its latest install_linked event, else the install id (FR-005).
func posthogDoneRows(events []posthogEvent) []doneRow {
	linked := map[string]posthogEvent{}
	for _, e := range events {
		if e.Event == "install_linked" && e.LearnerID != "" {
			if prev, ok := linked[e.DistinctID]; !ok || e.Timestamp.After(prev.Timestamp) {
				linked[e.DistinctID] = e
			}
		}
	}
	var rows []doneRow
	for _, e := range events {
		if e.Event != "daily_session_done" || e.LocalDay == "" {
			continue
		}
		key := e.DistinctID
		if l, ok := linked[e.DistinctID]; ok {
			key = l.LearnerID
		}
		rows = append(rows, doneRow{Install: e.DistinctID, Key: key, LocalDay: e.LocalDay, DoneAt: e.DoneAt, TimeZone: e.TimeZone})
	}
	return rows
}

// measure computes one source's candidates, beta cohort, metrics and verdict (FR-006 to
// FR-011). Rows of erased installs are dropped first (FR-025).
func measure(rows []doneRow, launch, asOf string, excluded, erased map[string]bool) (sourceResult, error) {
	if _, err := time.Parse(time.DateOnly, launch); err != nil {
		return sourceResult{}, fmt.Errorf("launch date %q: want YYYY-MM-DD", launch)
	}
	if _, err := time.Parse(time.DateOnly, asOf); err != nil {
		return sourceResult{}, fmt.Errorf("as-of date %q: want YYYY-MM-DD", asOf)
	}
	days := map[string]map[string]bool{}
	for _, r := range rows {
		if erased[r.Install] {
			continue
		}
		if days[r.Key] == nil {
			days[r.Key] = map[string]bool{}
		}
		days[r.Key][r.LocalDay] = true
	}

	res := sourceResult{Checkpoint: addDays(launch, checkpointDays)}
	for key, set := range days {
		done := slices.Sorted(maps.Keys(set))
		day0 := done[0]
		if day0 < launch || excluded[key] {
			continue
		}
		res.Candidates++
		l := learnerResult{Key: key, Day0: day0, DoneDays: done, D30: set[addDays(day0, 30)]}
		week := 0
		for n := range 7 {
			if set[addDays(day0, n)] {
				week++
			}
		}
		l.W1 = week >= 4
		if addDays(day0, 30) <= res.Checkpoint {
			res.Cohort = append(res.Cohort, l)
			if l.D30 {
				res.D30Active++
			}
			if l.W1 {
				res.Week1++
			}
		} else {
			res.Later = append(res.Later, l)
		}
	}
	byKey := func(a, b learnerResult) int { return strings.Compare(a.Key, b.Key) }
	slices.SortFunc(res.Cohort, byKey)
	slices.SortFunc(res.Later, byKey)

	if asOf > res.Checkpoint {
		res.Verdict = verdict(len(res.Cohort), res.D30Active, res.Week1)
	}
	return res, nil
}

// verdict applies ADR-0002 as amended by ADR-0008, in integer arithmetic.
func verdict(cohort, d30, w1 int) string {
	var reasons []string
	if d30*10 < cohort {
		reasons = append(reasons, "D30 active below 10%")
	}
	if w1*5 < cohort*2 {
		reasons = append(reasons, "week-1 completion below 40%")
	}
	if cohort < 50 {
		reasons = append(reasons, "beta cohort under 50")
	}
	if len(reasons) == 0 {
		return "passed"
	}
	return "missed: " + strings.Join(reasons, ", ")
}

// flagRows computes the FR-015 flags over server rows; none changes a number.
func flagRows(rows []doneRow, cohort []learnerResult) flags {
	skew, inconsistent := map[string]bool{}, map[string]bool{}
	lastReceived := map[string]time.Time{}
	latestZone := map[string]doneRow{}
	for _, r := range rows {
		if !r.ReceivedAt.IsZero() && r.DoneAt.Sub(r.ReceivedAt) > clockSkewMax {
			skew[r.Key] = true
		}
		if r.TimeZone != "" {
			if loc, err := time.LoadLocation(r.TimeZone); err == nil && r.DoneAt.In(loc).Format(time.DateOnly) != r.LocalDay {
				inconsistent[r.Key] = true
			}
			if prev, ok := latestZone[r.Key]; !ok || r.DoneAt.After(prev.DoneAt) {
				latestZone[r.Key] = r
			}
		}
		if r.ReceivedAt.After(lastReceived[r.Key]) {
			lastReceived[r.Key] = r.ReceivedAt
		}
	}
	var pending []string
	for _, l := range cohort {
		loc := time.UTC
		if z, ok := latestZone[l.Key]; ok {
			if parsed, err := time.LoadLocation(z.TimeZone); err == nil {
				loc = parsed
			}
		}
		d := dateOf(addDays(l.Day0, 30))
		endOfDay30 := time.Date(d.Year(), d.Month(), d.Day()+1, 0, 0, 0, 0, loc)
		if !lastReceived[l.Key].After(endOfDay30) && !lastReceived[l.Key].Equal(endOfDay30) {
			pending = append(pending, l.Key)
		}
	}
	return flags{
		ClockSkew:       slices.Sorted(maps.Keys(skew)),
		InconsistentDay: slices.Sorted(maps.Keys(inconsistent)),
		PossiblyPending: pending,
	}
}

// reconcile lists every difference between the sources (FR-013, FR-014): cohort
// membership, then day 0, then each of days 0-6 and 30. A key with a cohort or day 0
// difference gets that one line only, since its day N values are relative to day 0.
func reconcile(server, posthog sourceResult) []difference {
	s, p := map[string]learnerResult{}, map[string]learnerResult{}
	for _, l := range server.Cohort {
		s[l.Key] = l
	}
	for _, l := range posthog.Cohort {
		p[l.Key] = l
	}
	keys := map[string]bool{}
	for k := range s {
		keys[k] = true
	}
	for k := range p {
		keys[k] = true
	}
	var out []difference
	for _, key := range slices.Sorted(maps.Keys(keys)) {
		sl, inS := s[key]
		pl, inP := p[key]
		if inS != inP {
			out = append(out, difference{Key: key, What: "cohort", Server: yesNo(inS), PostHog: yesNo(inP)})
			continue
		}
		if sl.Day0 != pl.Day0 {
			out = append(out, difference{Key: key, What: "day0", Server: sl.Day0, PostHog: pl.Day0})
			continue
		}
		for _, n := range []int{0, 1, 2, 3, 4, 5, 6, 30} {
			day := addDays(sl.Day0, n)
			sd, pd := slices.Contains(sl.DoneDays, day), slices.Contains(pl.DoneDays, day)
			if sd != pd {
				out = append(out, difference{Key: key, What: fmt.Sprintf("day %d", n), Server: doneNot(sd), PostHog: doneNot(pd)})
			}
		}
	}
	return out
}

func yesNo(b bool) string {
	if b {
		return "in cohort"
	}
	return "absent"
}

func doneNot(b bool) string {
	if b {
		return "done"
	}
	return "not done"
}

// payerFigures computes the four checkpoint figures over the cohort keys (FR-023).
func payerFigures(rows []payerRow, cohort map[string]bool) payerResult {
	pro, team := map[string]bool{}, map[string]bool{}
	invPro, invTeam := map[string]bool{}, map[string]bool{}
	latestDomain := map[string]payerRow{}
	for _, r := range rows {
		if !cohort[r.Key] {
			continue
		}
		switch r.Kind {
		case "fake_door_tap":
			if r.Door == "pro" {
				pro[r.Key] = true
			} else if r.Door == "team" {
				team[r.Key] = true
			}
		case "fake_door_invite":
			if r.Door == "pro" {
				invPro[lower(r.Email)] = true
			} else if r.Door == "team" {
				invTeam[lower(r.Email)] = true
			}
		case "work_domain":
			if prev, ok := latestDomain[r.Key]; !ok || r.At.After(prev.At) {
				latestDomain[r.Key] = r
			}
		}
	}
	holders := map[string]int{}
	for _, r := range latestDomain {
		holders[lower(r.Domain)]++
	}
	shared := 0
	for _, n := range holders {
		if n >= 2 {
			shared++
		}
	}
	return payerResult{ProTaps: len(pro), TeamTaps: len(team), InvitesPro: len(invPro), InvitesTeam: len(invTeam), SharedDomains: shared}
}

// sortedKeys is a small helper for deterministic output.
func sortedKeys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}
