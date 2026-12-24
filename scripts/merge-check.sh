#!/usr/bin/env bash
# Gate before lead fast-forwards main: usage merge-check.sh [worktree] [--mobile] [--no-feature]
# --no-feature: lead only, lets product commits that name no feature through (small fixes, Dependabot, reverts)
set -uo pipefail

WT=$(cd "${1:-.}" && pwd)
SKIP=(--filter '!mobile')
NO_FEATURE=0
for a in "$@"; do
  [ "$a" = "--mobile" ] && SKIP=()
  [ "$a" = "--no-feature" ] && NO_FEATURE=1
done
fail=0
step() {
  local name=$1; shift
  if out=$("$@" 2>&1); then
    echo "PASS $name"
  else
    echo "FAIL $name"; echo "$out" | tail -20; fail=1
  fi
}

# Product code needs an owner-approved tasks.md, read from main so a branch cannot approve itself.
approved_tasks() {
  local commits sha subject n file bad=0
  commits=$(git -C "$WT" log --format='%h %s' main..HEAD -- apps packages api) || { echo "git log failed"; return 1; }
  while read -r sha subject; do
    [ -n "$sha" ] || continue
    if ! [[ $subject =~ ^([0-9]{3})[^0-9] ]]; then
      if [ "$NO_FEATURE" = 1 ]; then
        echo "NOTE $sha allowed by --no-feature: $subject" >&3
      else
        echo "$sha $subject: product code, but the subject does not start with a feature number"; bad=1
      fi
      continue
    fi
    n=${BASH_REMATCH[1]}
    file=$(git -C "$WT" ls-tree -r --name-only main -- specs | grep -E "/$n-[^/]+/tasks\.md$")
    if ! git -C "$WT" show "main:$file" 2>/dev/null | grep -E '^\*\*Status:?\*\*:? Approved' >/dev/null; then
      echo "$sha $subject: feature $n has no tasks.md with \"**Status**: Approved\" on main"; bad=1
    fi
  done <<< "$commits"
  return "$bad"
}

BRANCH=$(git -C "$WT" rev-parse --abbrev-ref HEAD)
step "clean worktree ($BRANCH)" test -z "$(git -C "$WT" status --porcelain)"
step "rebased on main" test "$(git -C "$WT" merge-base HEAD main)" = "$(git -C "$WT" rev-parse main)"
step "tasks approved on main" approved_tasks 3>&1
step "gofmt" test -z "$(gofmt -l "$WT/api")"
step "go vet" go -C "$WT/api" vet ./...
step "go build" go -C "$WT/api" build ./...
step "go test (testcontainers)" go -C "$WT/api" test -count=1 ./...
step "pnpm typecheck" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r ${SKIP[@]+"${SKIP[@]}"} --if-present typecheck
step "pnpm lint" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r ${SKIP[@]+"${SKIP[@]}"} --if-present lint
step "pnpm test" mise exec -C "$WT" pnpm@10.23.0 -- pnpm --dir "$WT" -r ${SKIP[@]+"${SKIP[@]}"} --if-present test

echo "SHA $(git -C "$WT" rev-parse HEAD)"
[ "$fail" = 0 ] && echo "MERGE-CHECK PASS" || echo "MERGE-CHECK FAIL"
exit "$fail"
