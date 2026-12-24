#!/usr/bin/env bash
# Gate before lead fast-forwards main: usage merge-check.sh [worktree] [--mobile]
set -uo pipefail

WT=$(cd "${1:-.}" && pwd)
SKIP=(--filter '!mobile')
for a in "$@"; do [ "$a" = "--mobile" ] && SKIP=(); done
fail=0
step() {
  local name=$1; shift
  if out=$("$@" 2>&1); then
    echo "PASS $name"
  else
    echo "FAIL $name"; echo "$out" | tail -20; fail=1
  fi
}

BRANCH=$(git -C "$WT" rev-parse --abbrev-ref HEAD)
step "clean worktree ($BRANCH)" test -z "$(git -C "$WT" status --porcelain)"
step "rebased on main" test "$(git -C "$WT" merge-base HEAD main)" = "$(git -C "$WT" rev-parse main)"
step "gofmt" test -z "$(gofmt -l "$WT/api")"
step "go vet" go -C "$WT/api" vet ./...
step "go build" go -C "$WT/api" build ./...
step "go test (testcontainers)" go -C "$WT/api" test -count=1 ./...
step "pnpm typecheck" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r "${SKIP[@]}" --if-present typecheck
step "pnpm lint" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r "${SKIP[@]}" --if-present lint
step "pnpm test" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r "${SKIP[@]}" --if-present test

echo "SHA $(git -C "$WT" rev-parse HEAD)"
[ "$fail" = 0 ] && echo "MERGE-CHECK PASS" || echo "MERGE-CHECK FAIL"
exit "$fail"
