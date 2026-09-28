package main

import "net/http"

type supabaseAdmin struct {
	baseURL   string
	secretKey string
	client    *http.Client
}
