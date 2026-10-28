package app

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func validPayload() map[string]string {
	return map[string]string{
		"email":    "ada@example.com",
		"phone":    "+447700900123",
		"postcode": "SW1A 1AA",
		"country":  "GB",
		"name":     "Ada Lovelace",
	}
}

func TestValidate_AcceptsValidPayload(t *testing.T) {
	if errs := NewValidator(DefaultRules).Validate(validPayload()); len(errs) != 0 {
		t.Fatalf("unexpected errors: %+v", errs)
	}
}

func TestValidate_FlagsBadEmailAndMissingCountry(t *testing.T) {
	p := validPayload()
	p["email"] = "not-an-email"
	delete(p, "country")
	errs := NewValidator(DefaultRules).Validate(p)
	if len(errs) != 2 {
		t.Fatalf("errors = %+v, want 2", errs)
	}
}

func TestValidate_CountsStats(t *testing.T) {
	v := NewValidator(DefaultRules)
	v.Validate(validPayload())
	v.Validate(map[string]string{})
	s := v.Stats()
	if s["validated"] != 2 || s["rejected"] != 1 {
		t.Fatalf("stats = %v", s)
	}
}

func TestHandler_Returns422OnInvalid(t *testing.T) {
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/validate", strings.NewReader(`{"email":"x"}`))
	NewValidator(DefaultRules).Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422", rec.Code)
	}
}
