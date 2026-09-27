#!/usr/bin/env python3
"""Replay a core review log through py-fsrs and compare every due date (SC-005).

Usage:
    pnpm --filter core exec tsx scripts/simulate.ts > /tmp/fsrs-log.json
    python3 scripts/fsrs_parity.py /tmp/fsrs-log.json

Requires `pip install fsrs` (py-fsrs 6.x, FSRS-6). Exits 0 only when every review's
memory state and due date match.

What is compared, per review, in log order:
  1. stability and difficulty after the review, to a relative 1e-6 (ts-fsrs rounds the
     decay factor, retrievability, stability and difficulty to 8 dp at each step; py-fsrs
     does not round, so a card reviewed 20 times drifts by about 3e-8 relative);
  2. the due date. py-fsrs's Scheduler returns the interval for the given rating alone;
     ts-fsrs's LongTermScheduler (the one core uses, `enable_short_term: false`) computes
     the interval for all four ratings and forces them apart before picking the given
     one (ts-fsrs 5.4.2 dist/index.mjs:1266-1269):
         again = min(again, hard); hard = max(hard, again + 1)
         good = max(good, hard + 1); easy = max(easy, good + 1)
     So the expected due is py-fsrs's four candidate intervals with that ordering applied.
     The count of dues that py-fsrs's bare interval would already match is also printed,
     so the effect of the rule is visible.
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime, timedelta

from fsrs import Card, Rating, Scheduler
from fsrs.scheduler import DEFAULT_PARAMETERS

TOLERANCE = 1e-6
RATINGS = (Rating.Again, Rating.Hard, Rating.Good, Rating.Easy)


def spaced_intervals(scheduler: Scheduler, card: Card, at: datetime) -> dict[Rating, int]:
    days = {}
    for rating in RATINGS:
        after, _ = scheduler.review_card(card, rating, at)
        days[rating] = (after.due - at).days
    again = min(days[Rating.Again], days[Rating.Hard])
    hard = max(days[Rating.Hard], again + 1)
    good = max(days[Rating.Good], hard + 1)
    easy = max(days[Rating.Easy], good + 1)
    return {Rating.Again: again, Rating.Hard: hard, Rating.Good: good, Rating.Easy: easy}


def main(path: str) -> int:
    with open(path) as f:
        log = json.load(f)
    params = log["params"]

    if tuple(params["w"]) != DEFAULT_PARAMETERS:
        print(f"weights differ from py-fsrs DEFAULT_PARAMETERS: {params['w']}", file=sys.stderr)
        return 2
    if params["enable_short_term"] or params["enable_fuzz"]:
        print("log was not produced with short-term steps and fuzz off", file=sys.stderr)
        return 2

    scheduler = Scheduler(
        parameters=DEFAULT_PARAMETERS,
        desired_retention=params["request_retention"],
        learning_steps=(),
        relearning_steps=(),
        maximum_interval=params["maximum_interval"],
        enable_fuzzing=False,
    )

    cards: dict[str, Card] = {}
    compared = 0
    bare_matches = 0
    due_mismatches: list[str] = []
    state_mismatches: list[str] = []

    for review in log["reviews"]:
        card_id = review["cardId"]
        at = datetime.fromisoformat(review["at"])
        rating = Rating(review["rating"])
        before = cards.get(card_id) or Card(card_id=len(cards) + 1)

        expected_days = spaced_intervals(scheduler, before, at)[rating]
        after, _ = scheduler.review_card(before, rating, at)
        cards[card_id] = after
        compared += 1

        core_due = datetime.fromisoformat(review["due"])
        if after.due == core_due:
            bare_matches += 1
        expected_due = at + timedelta(days=expected_days)
        if expected_due != core_due:
            due_mismatches.append(
                f"{card_id} @ {review['at']} {rating.name}: core {review['due']} "
                f"({review['scheduledDays']} d), py-fsrs {expected_due.isoformat()} ({expected_days} d)"
            )
        if not (
            math.isclose(after.stability, review["stability"], rel_tol=TOLERANCE)
            and math.isclose(after.difficulty, review["difficulty"], rel_tol=TOLERANCE)
        ):
            state_mismatches.append(
                f"{card_id} @ {review['at']}: core S={review['stability']} D={review['difficulty']}, "
                f"py-fsrs S={after.stability} D={after.difficulty}"
            )

    for line in due_mismatches[:20] + state_mismatches[:20]:
        print(line, file=sys.stderr)
    print(
        f"compared {compared} reviews of {len(cards)} cards over {log['days']} days: "
        f"{len(due_mismatches)} due mismatches, {len(state_mismatches)} memory-state mismatches "
        f"(relative tolerance {TOLERANCE}); {bare_matches}/{compared} dues equal py-fsrs's bare interval "
        f"before ts-fsrs's rating spacing"
    )
    return 0 if not due_mismatches and not state_mismatches else 1


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
