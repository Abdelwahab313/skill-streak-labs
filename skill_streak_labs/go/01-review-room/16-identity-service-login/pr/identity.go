package login

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
)

// IdentityUser is the auth team's user record (identity-service v1 API).
type IdentityUser struct {
	ID            string `json:"id"` // UUID
	Email         string `json:"email"`
	PasswordHash  string `json:"password_hash"`
	Status        string `json:"status"` // active | suspended | pending_verification | deleted
	EmailVerified bool   `json:"email_verified"`
}

var ErrNotFound = errors.New("identity: user not found")

type IdentityClient interface {
	LookupByEmail(ctx context.Context, email string) (IdentityUser, error)
}

// HTTPIdentityClient calls identity-service over the internal network.
type HTTPIdentityClient struct {
	BaseURL string
	HTTP    *http.Client
}

func NewHTTPIdentityClient(baseURL string) *HTTPIdentityClient {
	return &HTTPIdentityClient{BaseURL: baseURL, HTTP: &http.Client{}}
}

func (c *HTTPIdentityClient) LookupByEmail(ctx context.Context, email string) (IdentityUser, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.BaseURL+"/v1/users?email="+url.QueryEscape(email), nil)
	if err != nil {
		return IdentityUser{}, err
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return IdentityUser{}, err
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case http.StatusOK:
	case http.StatusNotFound:
		return IdentityUser{}, ErrNotFound
	default:
		return IdentityUser{}, fmt.Errorf("identity: unexpected status %d", resp.StatusCode)
	}
	var u IdentityUser
	if err := json.NewDecoder(resp.Body).Decode(&u); err != nil {
		return IdentityUser{}, err
	}
	return u, nil
}
