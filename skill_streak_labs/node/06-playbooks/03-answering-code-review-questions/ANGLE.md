# Answering Code Review Questions: Node.js angle

Shared notes: [README.md](README.md)

## Worked example (original snippet)
```ts
async withdraw(userId: string, cents: number): Promise<void> {
  let acct: Account;
  try {
    acct = await this.repo.get(userId);
  } catch {
    return;
  }
  if (acct.balance < cents) {
    throw new InsufficientFundsError();
  }
  acct.balance -= cents;
  void this.audit.record(userId, -cents);
  await this.repo.save(acct);
}
```
Comments I'd leave:
1. **Blocker**: read-check-write isn't atomic. Node is single-threaded, but every `await` is an interleaving point: two concurrent withdrawals of 80 from 100 both read 100 before either saves, both pass the check, and both save a balance of 20: 160 is paid out against 100 and one debit is lost (lost update). The balance never shows negative, which is why this slips through. Use a conditional update (`balance = balance - $1 WHERE balance >= $1`) or a row lock. Test: `Promise.all` of 50 withdrawals against a store that yields between read and write; assert the final balance equals start minus successful withdrawals.
2. **Blocker**: the empty `catch { return; }` on a repository error resolves the promise as success when nothing happened. Let the error propagate.
3. **Major**: `void this.audit.record(...)` is a floating promise started before `save`, so a failed save still produces an audit entry, and an audit rejection becomes an unhandled rejection (which crashes Node by default). Write the audit row in the same transaction (or an outbox).
4. **Minor**: no validation that `cents > 0`; a negative amount credits the account.
5. **Not blocking**: naming and the missing doc comment.
