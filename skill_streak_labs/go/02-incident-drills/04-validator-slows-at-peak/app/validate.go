package app

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sync"
)

type Rule struct {
	Field    string
	Required bool
	MaxLen   int
	Pattern  string
}

type FieldError struct {
	Field  string `json:"field"`
	Reason string `json:"reason"`
}

var DefaultRules = []Rule{
	{Field: "email", Required: true, MaxLen: 254, Pattern: `^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$`},
	{Field: "phone", MaxLen: 20, Pattern: `^\+?[1-9][0-9]{7,14}$`},
	{Field: "postcode", MaxLen: 10, Pattern: `^[A-Za-z0-9][A-Za-z0-9 \-]{2,9}$`},
	{Field: "country", Required: true, MaxLen: 2, Pattern: `^[A-Z]{2}$`},
	{Field: "name", Required: true, MaxLen: 100},
}

type Validator struct {
	mu    sync.Mutex
	rules []Rule
	stats map[string]int
}

func NewValidator(rules []Rule) *Validator {
	return &Validator{rules: rules, stats: map[string]int{}}
}

func (v *Validator) Validate(payload map[string]string) []FieldError {
	v.mu.Lock()
	defer v.mu.Unlock()

	var errs []FieldError
	for _, r := range v.rules {
		val, ok := payload[r.Field]
		if !ok || val == "" {
			if r.Required {
				errs = append(errs, FieldError{Field: r.Field, Reason: "required"})
			}
			continue
		}
		if r.MaxLen > 0 && len(val) > r.MaxLen {
			errs = append(errs, FieldError{Field: r.Field, Reason: "too long"})
			continue
		}
		if r.Pattern != "" {
			re := regexp.MustCompile(r.Pattern)
			if !re.MatchString(val) {
				errs = append(errs, FieldError{Field: r.Field, Reason: "invalid format"})
			}
		}
	}

	v.stats["validated"]++
	if len(errs) > 0 {
		v.stats["rejected"]++
	}
	return errs
}

func (v *Validator) Stats() map[string]int {
	v.mu.Lock()
	defer v.mu.Unlock()
	out := make(map[string]int, len(v.stats))
	for k, n := range v.stats {
		out[k] = n
	}
	return out
}

type response struct {
	Valid  bool         `json:"valid"`
	Errors []FieldError `json:"errors,omitempty"`
}

// Handler serves POST /validate with a flat JSON object of string fields.
func (v *Validator) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		var payload map[string]string
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&payload); err != nil {
			http.Error(w, "invalid json", http.StatusBadRequest)
			return
		}
		errs := v.Validate(payload)
		w.Header().Set("Content-Type", "application/json")
		if len(errs) > 0 {
			w.WriteHeader(http.StatusUnprocessableEntity)
		}
		_ = json.NewEncoder(w).Encode(response{Valid: len(errs) == 0, Errors: errs})
	})
}
