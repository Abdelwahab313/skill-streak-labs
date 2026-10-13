package httpapi

import (
	"encoding/json"
	"os"
	"testing"
)

// streakCase is one history of testdata/streak.json, written by packages/core/scripts/streak.ts.
type streakCase struct {
	Name     string      `json:"name"`
	Today    string      `json:"today"`
	Records  []dayRecord `json:"records"`
	Expected streak      `json:"expected"`
}

func TestStreakFixture(t *testing.T) {
	raw, err := os.ReadFile("../../testdata/streak.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []streakCase
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) < 16 {
		t.Fatalf("fixture has %d cases, want at least 16", len(cases))
	}
	for _, c := range cases {
		t.Run(c.Name, func(t *testing.T) {
			got, _ := json.Marshal(computeStreak(c.Records, c.Today))
			want, _ := json.Marshal(c.Expected)
			if string(got) != string(want) {
				t.Errorf("got %s, want %s", got, want)
			}
			reversed := make([]dayRecord, len(c.Records))
			for i, r := range c.Records {
				reversed[len(c.Records)-1-i] = r
			}
			again, _ := json.Marshal(computeStreak(reversed, c.Today))
			if string(again) != string(want) {
				t.Errorf("reversed input: got %s", again)
			}
		})
	}
}

func TestStreakIgnoresFutureRecords(t *testing.T) {
	s := computeStreak([]dayRecord{{"2026-12-10", "done"}, {"2026-12-11", "done"}}, "2026-12-10")
	if s.Days != 1 || s.LastDoneDay == nil || *s.LastDoneDay != "2026-12-10" {
		t.Errorf("got %+v", s)
	}
}
