package main

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
)

type supabaseAdmin struct {
	baseURL   string
	secretKey string
	client    *http.Client
}

// deleteUser removes the Supabase Auth user; a user that is already gone counts as done.
func (a *supabaseAdmin) deleteUser(ctx context.Context, id string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		a.baseURL+"/auth/v1/admin/users/"+url.PathEscape(id), nil)
	if err != nil {
		return err
	}
	req.Header.Set("apikey", a.secretKey)
	res, err := a.client.Do(req)
	if err != nil {
		return err
	}
	res.Body.Close()
	if res.StatusCode == http.StatusNotFound || res.StatusCode/100 == 2 {
		return nil
	}
	return fmt.Errorf("supabase admin delete: status %d", res.StatusCode)
}
