package app

import (
	"fmt"
	"sort"
	"sync"
	"time"
)

type User struct {
	ID    string
	Email string
	TZ    string // IANA name, e.g. "Asia/Riyadh"
}

type Event struct {
	UserID string
	Kind   string
	At     time.Time // stored as timestamptz
}

type Store struct {
	mu     sync.RWMutex
	events []Event
}

func NewStore() *Store { return &Store{} }

func (s *Store) Add(e Event) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.events = append(s.events, e)
}

// EventsBetween mirrors: WHERE user_id = $1 AND at >= $2 AND at < $3.
func (s *Store) EventsBetween(userID string, start, end time.Time) []Event {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []Event
	for _, e := range s.events {
		if e.UserID == userID && !e.At.Before(start) && e.At.Before(end) {
			out = append(out, e)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].At.Before(out[j].At) })
	return out
}

// YesterdayWindow returns the half-open [start, end) range of the previous calendar day in loc.
func YesterdayWindow(now time.Time, loc *time.Location) (start, end time.Time) {
	today := now.In(loc).Truncate(24 * time.Hour)
	return today.Add(-24 * time.Hour), today
}

type Summary struct {
	UserID string
	Date   string
	Total  int
	ByKind map[string]int
}

type Service struct {
	store *Store
	now   func() time.Time
}

func NewService(store *Store, now func() time.Time) *Service {
	return &Service{store: store, now: now}
}

func (s *Service) BuildSummary(u User) (Summary, error) {
	loc, err := time.LoadLocation(u.TZ)
	if err != nil {
		return Summary{}, fmt.Errorf("user %s: load tz %q: %w", u.ID, u.TZ, err)
	}
	start, end := YesterdayWindow(s.now(), loc)
	events := s.store.EventsBetween(u.ID, start, end)

	sum := Summary{UserID: u.ID, Date: start.Format("2006-01-02"), Total: len(events), ByKind: map[string]int{}}
	for _, e := range events {
		sum.ByKind[e.Kind]++
	}
	return sum, nil
}

// RunDaily is triggered by cron at 02:00 UTC for every user.
func (s *Service) RunDaily(users []User, send func(User, Summary) error) []error {
	var errs []error
	for _, u := range users {
		sum, err := s.BuildSummary(u)
		if err == nil {
			err = send(u, sum)
		}
		if err != nil {
			errs = append(errs, err)
		}
	}
	return errs
}
