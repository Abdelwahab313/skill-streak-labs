package profile

import (
	"context"
	"database/sql"
	"time"
)

// Existing repositories (unchanged by the PR), shown so the reviewer can see
// what each call costs.

type Order struct {
	ID              int64     `json:"id"`
	UserID          int64     `json:"user_id"`
	Status          string    `json:"status"`
	TotalCents      int64     `json:"total_cents"`
	Currency        string    `json:"currency"`
	ShippingAddress string    `json:"shipping_address"`
	GiftMessage     string    `json:"gift_message"`
	CreatedAt       time.Time `json:"created_at"`
}

type LineItem struct {
	ID             int64 `json:"id"`
	OrderID        int64 `json:"order_id"`
	ProductID      int64 `json:"product_id"`
	Quantity       int   `json:"quantity"`
	UnitPriceCents int64 `json:"unit_price_cents"`
}

type Product struct {
	ID           int64    `json:"id"`
	Name         string   `json:"name"`
	Description  string   `json:"description"` // HTML, typically 5-20 KB
	ThumbnailURL string   `json:"thumbnail_url"`
	ImageURLs    []string `json:"image_urls"`
	SpecsJSON    string   `json:"specs_json"` // typically 2-10 KB
	Brand        string   `json:"brand"`
}

type OrderRepo interface {
	ListByUser(ctx context.Context, userID int64) ([]Order, error)
}

type LineItemRepo interface {
	ListByOrder(ctx context.Context, orderID int64) ([]LineItem, error)
}

type ProductRepo interface {
	Get(ctx context.Context, id int64) (Product, error)
}

type PGOrders struct{ DB *sql.DB }

func (r PGOrders) ListByUser(ctx context.Context, userID int64) ([]Order, error) {
	rows, err := r.DB.QueryContext(ctx, `SELECT * FROM orders WHERE user_id = $1`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Order
	for rows.Next() {
		var o Order
		if err := rows.Scan(&o.ID, &o.UserID, &o.Status, &o.TotalCents, &o.Currency, &o.ShippingAddress, &o.GiftMessage, &o.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

type PGLineItems struct{ DB *sql.DB }

func (r PGLineItems) ListByOrder(ctx context.Context, orderID int64) ([]LineItem, error) {
	rows, err := r.DB.QueryContext(ctx, `SELECT * FROM line_items WHERE order_id = $1`, orderID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []LineItem
	for rows.Next() {
		var li LineItem
		if err := rows.Scan(&li.ID, &li.OrderID, &li.ProductID, &li.Quantity, &li.UnitPriceCents); err != nil {
			return nil, err
		}
		out = append(out, li)
	}
	return out, rows.Err()
}

type PGProducts struct{ DB *sql.DB }

func (r PGProducts) Get(ctx context.Context, id int64) (Product, error) {
	var p Product
	var images string
	err := r.DB.QueryRowContext(ctx, `SELECT * FROM products WHERE id = $1`, id).
		Scan(&p.ID, &p.Name, &p.Description, &p.ThumbnailURL, &images, &p.SpecsJSON, &p.Brand)
	return p, err
}
