# Answering Code Review Questions: Go angle

Shared notes: [README.md](README.md)

## Worked example (original snippet)
```go
func (s *Service) Withdraw(ctx context.Context, userID string, cents int64) error {
	acct, err := s.repo.Get(ctx, userID)
	if err != nil {
		return nil
	}
	if acct.Balance < cents {
		return ErrInsufficientFunds
	}
	acct.Balance -= cents
	go s.audit.Record(context.Background(), userID, -cents)
	return s.repo.Save(ctx, acct)
}
```
Comments I'd leave:
1. **Blocker**: read-check-write isn't atomic. Two concurrent withdrawals of 80 from 100 both read 100, both pass the check, and both `Save` a balance of 20: 160 is paid out against 100 and one debit is lost (lost update). The balance never shows negative, which is why this slips through. Use a conditional update (`balance = balance - $1 WHERE balance >= $1`) or a row lock. Test: 50 concurrent withdrawals against a real DB, assert the final balance equals start minus successful withdrawals.
2. **Blocker**: `return nil` on a repository error reports success when nothing happened. Return the error.
3. **Major**: the audit record is written before `Save` and in a goroutine with a detached context, so a failed save still produces an audit entry, and audit failures are dropped silently. Write the audit row in the same transaction (or an outbox).
4. **Minor**: no validation that `cents > 0`; a negative amount credits the account.
5. **Not blocking**: naming and the missing doc comment.
