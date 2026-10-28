package orders

import (
	"context"
	"database/sql"
	"time"
)

type OrderRow struct {
	ID            int64
	AccountID     int64
	Number        string
	Status        int16 // 0 pending, 1 paid, 2 shipped, 3 cancelled, 4 refunded
	AmountCents   int64
	Currency      string
	CustomerEmail string
	Notes         sql.NullString
	ShippedAt     sql.NullTime
	CreatedAt     time.Time
}

type Store interface {
	ListOrders(ctx context.Context, accountID int64, offset, limit int) ([]OrderRow, error)
}

const listOrdersSQL = `
SELECT id, account_id, number, status, amount_cents, currency, customer_email, notes, shipped_at, created_at
FROM orders
WHERE account_id = $1
ORDER BY created_at DESC
OFFSET $2 LIMIT $3`

type PGStore struct{ DB *sql.DB }

func (s PGStore) ListOrders(ctx context.Context, accountID int64, offset, limit int) ([]OrderRow, error) {
	rows, err := s.DB.QueryContext(ctx, listOrdersSQL, accountID, offset, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []OrderRow
	for rows.Next() {
		var o OrderRow
		if err := rows.Scan(&o.ID, &o.AccountID, &o.Number, &o.Status, &o.AmountCents, &o.Currency,
			&o.CustomerEmail, &o.Notes, &o.ShippedAt, &o.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}
