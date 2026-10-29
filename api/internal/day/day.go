// Package day mirrors packages/core/src/day.ts: the learner day turns at 04:00 local
// (CONTEXT.md "Learner day", 014 FR-040). Both are tested on api/testdata/learner-day.json.
package day

import "time"

// StartHour is the local hour at which a learner day begins.
const StartHour = 4

// LearnerDay is the YYYY-MM-DD learner day holding t in loc: before 04:00 it is still the
// previous calendar day.
func LearnerDay(t time.Time, loc *time.Location) string {
	local := t.In(loc)
	if local.Hour() < StartHour {
		local = local.AddDate(0, 0, -1)
	}
	return local.Format(time.DateOnly)
}

// Start is the first instant of learner day `day` in loc. A search rather than wall-clock
// arithmetic, so DST days come out exact, as in day.ts; UTC offsets span -12 h to +14 h, so
// 04:00 local lies within [UTC 04:00 - 14 h, UTC 04:00 + 12 h].
func Start(day string, loc *time.Location) time.Time {
	d, err := time.Parse(time.DateOnly, day)
	if err != nil {
		return time.Time{}
	}
	base := d.Add(StartHour * time.Hour).UnixMilli()
	lo, hi := base-15*3_600_000, base+13*3_600_000
	for hi-lo > 1 {
		mid := lo + (hi-lo)/2
		if LearnerDay(time.UnixMilli(mid), loc) >= day {
			hi = mid
		} else {
			lo = mid
		}
	}
	return time.UnixMilli(hi).In(loc)
}

// MinuteOfDay turns a clock minute (0..1439 from local midnight) into minutes since the
// learner day began, so 04:00 is 0 and 03:59 is the day's last minute.
func MinuteOfDay(clockMinute int) int {
	return (clockMinute - StartHour*60 + 24*60) % (24 * 60)
}
