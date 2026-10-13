package httpapi

import "time"

// The streak of record (004 FR-001–FR-004): the Go mirror of packages/core/src/streak.ts.
// Both are tested on testdata/streak.json (SC-001); change them together.

const (
	maxFreezes        = 2
	startFreezes      = 1
	sessionsPerFreeze = 7
)

type dayRecord struct {
	Day    string `json:"day"`
	Status string `json:"status"` // "done" or "empty"
}

type streak struct {
	Days          int     `json:"days"`
	Freezes       int     `json:"freezes"`
	Longest       int     `json:"longest"`
	LastDoneDay   *string `json:"last_done_day"`
	ExtendedToday bool    `json:"extended_today"`
	Restarts      int     `json:"restarts"`
}

func computeStreak(records []dayRecord, today string) streak {
	t, err := time.Parse(time.DateOnly, today)
	if err != nil {
		return streak{Freezes: startFreezes}
	}
	status := map[time.Time]string{}
	var first time.Time
	for _, r := range records {
		d, err := time.Parse(time.DateOnly, r.Day)
		if err != nil || d.After(t) {
			continue
		}
		if status[d] != "done" {
			status[d] = r.Status
		}
		if first.IsZero() || d.Before(first) {
			first = d
		}
	}

	s := streak{Freezes: startFreezes}
	run, earned := 0, 0
	var lastDone time.Time
	if !first.IsZero() {
		for d := first; !d.After(t); d = d.AddDate(0, 0, 1) {
			switch st := status[d]; {
			case st == "done":
				run++
				earned++
				if earned >= sessionsPerFreeze && s.Freezes < maxFreezes {
					s.Freezes++
					earned = 0
				}
				lastDone = d
			case st == "empty":
			case d.Before(t):
				earned = 0
				if s.Freezes > 0 {
					s.Freezes--
				} else {
					if run > 0 {
						s.Restarts++
					}
					run = 0
				}
			}
			s.Longest = max(s.Longest, run)
		}
	}
	s.Days = run
	if !lastDone.IsZero() {
		v := lastDone.Format(time.DateOnly)
		s.LastDoneDay = &v
	}
	s.ExtendedToday = status[t] == "done"
	return s
}
