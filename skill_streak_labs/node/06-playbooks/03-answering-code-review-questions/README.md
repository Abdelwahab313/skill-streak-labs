# Answering Code Review Questions

_Playbook_

## What it covers
What interviewers grade in a code review round, the questions they tend to ask, how to phrase review comments, a worked example, and how the bar rises from mid-level to staff.

## Key takeaways
- The grade is about prioritisation and evidence, not the number of comments. Three well-argued blockers beat fifteen nits.
- Read the PR description first: the stated goal tells you which failures matter most (a retry fix that still double-charges is the headline).
- Order your pass: correctness and data loss, then concurrency and failure handling, then security, then performance, then observability, then style.
- Every blocking comment needs a concrete failure scenario: the input, timing or state that breaks it, and what the user sees.
- Distinguish blocking from non-blocking explicitly. Saying what you would *not* block on is a seniority signal.
- In an unfamiliar language, review the logic, contracts and failure modes, and ask about language-specific semantics instead of guessing.
- Suggest the fix shape and the test that would prove the bug, but keep the review about the author's code, not a rewrite.

## Checklist

### Comment structure (use for every comment)
- [ ] **Severity**: blocker / major / minor / nit / question
- [ ] **What**: one sentence naming the defect
- [ ] **Failure scenario**: the concrete sequence that breaks it
- [ ] **Fix direction**: the smallest change that removes it
- [ ] **Proof**: the test you'd add that fails today

### Worked example (original snippet)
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

### How the bar rises by level
- [ ] **Mid**: finds the obvious correctness bugs, comments are accurate.
- [ ] **Senior**: finds concurrency and failure-mode bugs, ranks them, gives failure scenarios and tests, skips noise.
- [ ] **Staff**: also questions the design (should this be a ledger, not a mutable balance?), the rollout and migration plan, and what monitoring would catch a regression.

### Questions with my answers
- [ ] "Walk me through how you'd review this PR."
  <details><summary>Answer</summary>Read the description and the tests first, then the data flow end to end, then a focused pass per risk category. Summarise blockers at the top, then the rest by severity.</details>
- [ ] "This function isn't thread-safe. How would you flag it?"
  <details><summary>Answer</summary>Name the shared state, the interleaving that corrupts it, and the observable result; propose the narrowest fix (atomic op, lock around the critical section, or single owner); give the concurrent test that fails today.</details>
- [ ] "How do you review code in a language you don't know well?"
  <details><summary>Answer</summary>Focus on logic, contracts, error paths and concurrency, which carry across languages. Mark language-specific doubts as questions, and lean on the tests.</details>
- [ ] "What would you NOT block a PR for?"
  <details><summary>Answer</summary>Style the linter doesn't enforce, naming preferences, alternative designs that aren't clearly better, and missing nice-to-haves. Leave them as non-blocking suggestions.</details>

### Practise here
- [ ] All 19 [Review Room](../../01-review-room/) items; start with [Idempotency middleware](../../01-review-room/06-retry-safe-charge-endpoint/PROBLEM.md) and finish with the [approve-it exercise](../../01-review-room/10-build-info-health-route/PROBLEM.md).
