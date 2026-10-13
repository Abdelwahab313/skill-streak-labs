package supabase

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
)

type Admin struct {
	BaseURL   string
	SecretKey string
	Client    *http.Client
}

func New(baseURL, secretKey string, client *http.Client) *Admin {
	return &Admin{BaseURL: baseURL, SecretKey: secretKey, Client: client}
}

// DeleteUser removes the Supabase Auth user; a user that is already gone counts as done.
func (a *Admin) DeleteUser(ctx context.Context, id string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		a.BaseURL+"/auth/v1/admin/users/"+url.PathEscape(id), nil)
	if err != nil {
		return err
	}
	req.Header.Set("apikey", a.SecretKey)
	res, err := a.Client.Do(req)
	if err != nil {
		return err
	}
	res.Body.Close()
	if res.StatusCode == http.StatusNotFound || res.StatusCode/100 == 2 {
		return nil
	}
	return fmt.Errorf("supabase admin delete: status %d", res.StatusCode)
}
