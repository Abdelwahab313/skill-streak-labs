package app

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"sync"
	"time"
)

const (
	defaultPageSize = 20
	maxPageSize     = 100
)

type Order struct {
	ID         string    `json:"id"`
	CustomerID string    `json:"customer_id"`
	TotalCents int64     `json:"total_cents"`
	CreatedAt  time.Time `json:"created_at"`
}

type Store struct {
	mu     sync.RWMutex
	orders []Order
}

func NewStore() *Store { return &Store{} }

func (s *Store) Insert(o Order) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.orders = append(s.orders, o)
}

// List mirrors:
//
//	SELECT * FROM orders WHERE customer_id = $1
//	ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3
func (s *Store) List(customerID string, limit, offset int) []Order {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var rows []Order
	for _, o := range s.orders {
		if o.CustomerID == customerID {
			rows = append(rows, o)
		}
	}
	sort.Slice(rows, func(i, j int) bool {
		if !rows[i].CreatedAt.Equal(rows[j].CreatedAt) {
			return rows[i].CreatedAt.After(rows[j].CreatedAt)
		}
		return rows[i].ID > rows[j].ID
	})
	if offset >= len(rows) {
		return nil
	}
	end := offset + limit
	if end > len(rows) {
		end = len(rows)
	}
	return rows[offset:end]
}

type Page struct {
	Items    []Order `json:"items"`
	Page     int     `json:"page"`
	PageSize int     `json:"page_size"`
	NextPage *int    `json:"next_page,omitempty"`
}

type Service struct {
	store *Store
}

func NewService(s *Store) *Service { return &Service{store: s} }

func (svc *Service) ListOrders(customerID string, page, size int) Page {
	if page < 1 {
		page = 1
	}
	if size <= 0 {
		size = defaultPageSize
	}
	if size > maxPageSize {
		size = maxPageSize
	}
	offset := (page - 1) * size

	rows := svc.store.List(customerID, size+1, offset)
	p := Page{Items: rows, Page: page, PageSize: size}
	if len(rows) > size {
		next := page + 1
		p.NextPage = &next
	}
	if p.Items == nil {
		p.Items = []Order{}
	}
	return p
}

// Handler serves GET /orders?page=N&page_size=M for the customer in X-Customer-ID.
func (svc *Service) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		customerID := r.Header.Get("X-Customer-ID")
		if customerID == "" {
			http.Error(w, "unauthenticated", http.StatusUnauthorized)
			return
		}
		page, _ := strconv.Atoi(r.URL.Query().Get("page"))
		size, _ := strconv.Atoi(r.URL.Query().Get("page_size"))
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(svc.ListOrders(customerID, page, size))
	})
}
