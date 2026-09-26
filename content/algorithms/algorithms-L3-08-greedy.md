---
lesson: algorithms-L3-08-greedy
title: Greedy patterns
skill: algorithms
track: dp-greedy
level: L3
status: verified
version-pin: "none (timeless; snippets Python 3.12)"
question-count: 12
updated: 2026-09-26
---

## algorithms-L3-08-greedy-q01

```yaml
id: algorithms-L3-08-greedy-q01
format: mcq
difficulty: 3
tags: [greedy-choice-property, optimal-substructure]
source: https://en.wikipedia.org/wiki/Greedy_algorithm
last-verified: 2026-09-26
status: verified
```

### Stem

Beyond optimal substructure (which DP also needs), what property must a
problem have for a greedy algorithm to be exact?

### Options

- A) Overlapping subproblems, so each greedy step can be memoized
- B) Monotone objective values, so each step strictly improves the running
  total
- C) A totally ordered input, so the greedy scan has a well-defined direction
- D) The greedy-choice property: some locally optimal first choice is part
  of *some* globally optimal solution, so committing to it never closes off
  optimality

### Answer

D

### Why

Greedy correctness rests on optimal substructure plus the greedy-choice
property: a globally optimal solution can be assembled from locally optimal
choices that are never reconsidered. The proof obligation is exactly that
the greedy pick can be exchanged into some optimal solution (Wikipedia,
Greedy algorithm: the exchange argument). DP keeps
all options open and compares; greedy is only sound when commitment is
provably safe.

### Why not

- A) Overlapping subproblems motivate *memoization*; greedy solves one
  subproblem per step and never revisits, so overlap is irrelevant.
- B) Local improvement without the exchange property is hill climbing, which
  gets stuck at local optima.
- C) Many greedy algorithms sort first, but ordering is a technique, not the
  correctness condition — sorting the wrong key still fails.

## algorithms-L3-08-greedy-q02

```yaml
id: algorithms-L3-08-greedy-q02
format: predict-output
difficulty: 3
tags: [activity-selection, earliest-finish-time]
source: https://en.wikipedia.org/wiki/Activity_selection_problem
last-verified: 2026-09-26
status: verified
```

### Stem

This runs the earliest-finish-time rule for activity selection. What does it
print?

### Code

```python
def max_events(iv):
    iv.sort(key=lambda p: p[1])
    count, end = 0, float("-inf")
    for s, e in iv:
        if s >= end:
            count += 1
            end = e
    return count

print(max_events([(1, 4), (3, 5), (0, 6), (5, 7),
                  (3, 9), (5, 9), (6, 10), (8, 11)]))
```

### Answer

`3`

### Why

Sorted by finish time the scan picks (1, 4) — earliest finisher; skips
(3, 5) and (0, 6) which start before 4; picks (5, 7); skips everything
starting before 7 until (8, 11). Selected: (1, 4), (5, 7), (8, 11) — three
activities. Finishing earliest leaves the most room for the rest, and the
exchange argument shows no schedule beats it.

## algorithms-L3-08-greedy-q03

```yaml
id: algorithms-L3-08-greedy-q03
format: predict-output
difficulty: 3
tags: [coin-change, greedy-failure, counterexample]
source: https://en.wikipedia.org/wiki/Change-making_problem
last-verified: 2026-09-26
status: verified
```

### Stem

Largest-coin-first change making, on a *non-canonical* coin system. What
does it print?

### Code

```python
def greedy_coins(coins, x):
    coins = sorted(coins, reverse=True)
    n = 0
    for c in coins:
        n += x // c
        x %= c
    return n

print(greedy_coins([1, 3, 4], 6), greedy_coins([1, 3, 4], 8))
```

### Answer

`3 2`

### Why

For 6: greedy takes 4, then 1 + 1 → three coins, but the optimum is
3 + 3 = two coins — greedy is wrong here. For 8: 4 + 4 → two coins, which
happens to be optimal. Largest-first is only exact for *canonical* systems
(US/EU denominations); with {1, 3, 4} the greedy choice 4 closes off the
3 + 3 decomposition. One coin system, one target wrong, another right —
which is what makes this failure sneaky in tests.

## algorithms-L3-08-greedy-q04

```yaml
id: algorithms-L3-08-greedy-q04
format: debug-snippet
difficulty: 3
tags: [activity-selection, sort-key]
source: https://en.wikipedia.org/wiki/Activity_selection_problem
last-verified: 2026-09-26
status: verified
```

### Stem

This activity selector returns 1 on `[(0, 100), (1, 2), (3, 4)]` where the
answer is 2. What is the bug?

### Code

```python
def max_events(iv):
    iv.sort(key=lambda p: p[0])      # suspicious
    count, end = 0, float("-inf")
    for s, e in iv:
        if s >= end:
            count += 1
            end = e
    return count
```

### Options

- A) It must sort by duration ascending — shortest activities always fit best
- B) The comparison must be `s > end` — touching endpoints are being
  double-booked, so a back-to-back activity blocks the rest of the schedule
- C) It sorts by *start* time, so an early-starting long activity is picked
  first and blocks all it overlaps; sort by finish time
- D) `end` should start at 0, not −∞, so activities with negative starts are
  handled

### Answer

C

### Why

Sorted by start, (0, 100) is scanned first, accepted, and `end = 100` then
rejects (1, 2) and (3, 4) — one activity instead of two. Earliest *finish*
time is the provably safe key: the activity that frees the room soonest can
be exchanged into any optimal schedule. Start-time greedy has no such
exchange argument, and this input is its standard counterexample.

### Why not

- A) Shortest-duration also fails (a short activity straddling two others
  kills both); it is the other classic wrong key.
- B) `s >= end` vs `s > end` only changes whether back-to-back activities
  (end == next start) are allowed — a spec choice, not this failure.
- D) −∞ correctly accepts the first activity whatever its start; 0 would
  wrongly reject negative starts.

## algorithms-L3-08-greedy-q05

```yaml
id: algorithms-L3-08-greedy-q05
format: mcq
difficulty: 4
tags: [exchange-argument, proof-technique]
source: https://en.wikipedia.org/wiki/Greedy_algorithm
last-verified: 2026-09-26
status: verified
```

### Stem

The standard "exchange argument" proves a greedy algorithm optimal. What is
its logical shape?

### Options

- A) Swap the greedy choice into any optimal solution that disagrees,
  without making it worse; so some optimum contains it — recurse on the rest
- B) Assume greedy is suboptimal and derive a contradiction by induction on
  the input size alone, without touching the solutions or their individual
  choices
- C) Show every possible sequence of choices is enumerated by the greedy
  scan, so the best one is found
- D) Show the greedy solution's value matches an LP relaxation's upper
  bound, so no integral solution beats it

### Answer

A

### Why

The exchange argument (the standard greedy-choice proof) starts from an arbitrary optimal solution O: if O already makes the
greedy choice, done; otherwise exchange the differing element of O for the
greedy one and show the objective doesn't degrade — e.g. swapping O's first
activity for the earliest finisher can only free up more room. Optimal
substructure then reduces the remainder to a smaller instance and induction
closes it.

### Why not

- B) The contradiction has to be constructed *through the swap*; induction
  on size with no exchange step never confronts the differing choice.
- C) Greedy's whole point is that it does *not* enumerate alternatives; it
  commits.
- D) LP-duality bounds prove some approximation guarantees, but it is not
  the elementary greedy proof pattern.

## algorithms-L3-08-greedy-q06

```yaml
id: algorithms-L3-08-greedy-q06
format: what-breaks
difficulty: 4
tags: [knapsack, fractional-vs-01, greedy-failure]
source: https://en.wikipedia.org/wiki/Knapsack_problem
last-verified: 2026-09-26
status: verified
```

### Stem

A pricing engine packs a truck by value-per-kilogram, greedily, taking
fractions of the last item — provably optimal. A new requirement forbids
splitting items (take all of an item or none). The team keeps the
ratio-greedy code, minus the fractional tail. What happens?

### Scenario

```text
capacity = 10
items (weight, value): (6, 30) ratio 5.0 · (5, 24) ratio 4.8 · (5, 24) ratio 4.8
```

### Options

- A) The code crashes on inputs where no single item fits the capacity
- B) Greedy's answer is at most one item worse than optimal, which is
  acceptable for large capacities
- C) Greedy still finds the optimum but wastes time sorting; the fractional
  step was only ever a tie-breaker for items that share the same ratio
- D) Greedy takes the ratio-5.0 item (value 30) and fits nothing else,
  missing the two 4.8-ratio items (value 48); the gap is unbounded

### Answer

D

### Why

Fractional knapsack has the greedy-choice property because a sliver of the
best-ratio item can always be exchanged in; 0/1 knapsack does not — taking
the whole ratio-best item can block a *combination* that dominates it, as
here (30 vs 24 + 24 = 48). The property must be re-proved whenever
constraints change: 0/1 knapsack needs DP (weakly NP-hard), and the gap is
unbounded — with capacity W, a weight-1 item of value 2 out-ranks a
weight-W item of value W by ratio, so greedy gets 2 while the optimum is W.

### Why not

- A) Skipping items that don't fit is a one-line guard; the failure is
  optimality, not a crash.
- B) The gap is unbounded, not "one item": a tiny high-ratio item can
  block a single huge item whose value grows with the capacity.
- C) The fractional step is what *repairs* greedy's commitment at the
  boundary; without it the exchange argument collapses.

## algorithms-L3-08-greedy-q07

```yaml
id: algorithms-L3-08-greedy-q07
format: order-steps
difficulty: 3
tags: [huffman, priority-queue, trace]
source: https://en.wikipedia.org/wiki/Huffman_coding
last-verified: 2026-09-26
status: verified
```

### Stem

Build a Huffman tree for symbol frequencies {5, 9, 12}. Put the steps in
execution order.

### Steps

- A) Pop the two smallest entries, 5 and 9; merge them into an internal node
  of weight 14; push 14
- B) Load all frequencies into a min-priority queue: {5, 9, 12}
- C) The single remaining entry, 26, is the root — the tree is complete
- D) Pop the two smallest entries, 12 and 14; merge them into a node of
  weight 26; push 26

### Answer

B, A, D, C

### Why

Huffman's algorithm is a greedy loop over a min-priority queue: repeatedly
merge the two least-frequent subtrees, so the rarest symbols end up deepest
(longest codes). Each merge removes two entries and adds one, so n symbols
finish after n − 1 merges with the root as the sole survivor. The greedy
choice — merge the two minima — is exchange-provable: any optimal prefix
code can be rearranged to pair the two rarest symbols as deepest siblings.

## algorithms-L3-08-greedy-q08

```yaml
id: algorithms-L3-08-greedy-q08
format: predict-output
difficulty: 4
tags: [huffman, heapq, weighted-cost]
source: https://docs.python.org/3/library/heapq.html
last-verified: 2026-09-26
status: verified
```

### Stem

The total cost of all Huffman merges equals the weighted external path
length of the code tree (sum over symbols of frequency × code length). What
does this print?

### Code

```python
import heapq

def huffman_cost(freqs):
    h = list(freqs)
    heapq.heapify(h)
    total = 0
    while len(h) > 1:
        a, b = heapq.heappop(h), heapq.heappop(h)
        total += a + b
        heapq.heappush(h, a + b)
    return total

print(huffman_cost([5, 9, 12, 13, 16, 45]))
```

### Answer

`224`

### Why

Merges in order: 5+9=14, 12+13=25, 14+16=30, 25+30=55, 45+55=100; the
running total 14+25+30+55+100 = 224. Each symbol's frequency is counted
once per merge above it — i.e. once per bit of its code — so the merge
total *is* the encoded length in bits.

## algorithms-L3-08-greedy-q09

```yaml
id: algorithms-L3-08-greedy-q09
format: fill-blank
difficulty: 3
tags: [activity-selection, sort-key, python]
source: https://en.wikipedia.org/wiki/Activity_selection_problem
last-verified: 2026-09-26
status: verified
```

### Stem

Each interval is a `(start, finish)` pair. Fill in the tuple index so the
greedy activity selector sorts by the provably correct key.

### Code

```python
def max_events(intervals):
    intervals.sort(key=lambda p: p[____])
    count, end = 0, float("-inf")
    for s, e in intervals:
        if s >= end:
            count += 1
            end = e
    return count
```

### Answer

`1` — accepted variants: none

### Why

Index 1 is the finish time. Earliest-finish-first is the exchange-provable
key: the interval that ends soonest leaves maximal room, and any optimal
schedule can swap its first interval for it without loss. Index 0 (start
time) is the classic wrong key — one long early interval blocks the rest.

## algorithms-L3-08-greedy-q10

```yaml
id: algorithms-L3-08-greedy-q10
format: mcq
difficulty: 3
tags: [greedy-vs-dp, problem-classification]
source: https://en.wikipedia.org/wiki/Fractional_knapsack_problem
last-verified: 2026-09-26
status: verified
```

### Stem

Which of these problems is solved *exactly* by a greedy algorithm?

### Options

- A) Fractional knapsack — fill by value-per-weight ratio, splitting the
  last item
- B) 0/1 knapsack — take whole items by value-per-weight ratio
- C) Longest common subsequence — always extend on the first character match
  in either string
- D) Edit distance — always match the cheapest next operation

### Answer

A

### Why

Fractional knapsack has the greedy-choice property (Dantzig's 1957 ratio
greedy is exact for it): since items divide, a sliver of the best-ratio item
exchanges into any optimal load, so ratio order is safe. The other three
all require comparing alternatives — they have optimal substructure but
committing locally can exclude the optimum, which is exactly the DP/greedy
boundary.

### Why not

- B) The 6/30-vs-two-24s style counterexample kills ratio greedy; 0/1
  knapsack is the canonical DP-not-greedy problem.
- C) First-match greedy commits early and blocks longer alignments: on
  "zab" vs "abz" it matches `z` first and ends at length 1, while the LCS
  "ab" has length 2.
- D) Cheapest-next-op ignores how the choice reshapes the remaining
  alignment; edit distance needs the full DP table.

## algorithms-L3-08-greedy-q11

```yaml
id: algorithms-L3-08-greedy-q11
format: mcq
difficulty: 4
tags: [scheduling, minimize-lateness, edf]
source: https://en.wikipedia.org/wiki/Single-machine_scheduling
last-verified: 2026-09-26
status: verified
```

### Stem

One machine, n jobs, each with processing time tᵢ and deadline dᵢ; you must
run them all and want to minimize the *maximum lateness* max(finishᵢ − dᵢ).
Which greedy order is optimal?

### Options

- A) Largest slack (dᵢ − tᵢ) first, so tight jobs are saved for last
- B) Shortest processing time first, ignoring deadlines
- C) Earliest deadline first, ignoring processing times entirely
- D) Largest tᵢ/dᵢ ratio first, balancing both quantities

### Answer

C

### Why

Earliest-deadline-first is optimal by the classic exchange argument on
*inversions*: if any schedule runs job j before job i with dᵢ < dⱼ
(an inversion), swapping the adjacent pair cannot increase either job's
lateness, so repeatedly removing inversions reaches EDF without ever making
max lateness worse. Strikingly, tᵢ never enters the ordering — every job
must run anyway, so only deadline order matters.

### Why not

- A) Slack-first is the tempting hybrid and has standard counterexamples —
  minimizing by slack can force a tight-deadline job late.
- B) SPT minimizes *average completion time*, a different objective; a
  short job with a loose deadline shouldn't jump a tight long one.
- D) Ratio rules fit knapsack-flavored objectives; no exchange argument
  supports one here.

## algorithms-L3-08-greedy-q12

```yaml
id: algorithms-L3-08-greedy-q12
format: mcq
difficulty: 4
tags: [dijkstra, greedy, negative-edges]
source: https://cp-algorithms.com/graph/dijkstra.html
last-verified: 2026-09-26
status: verified
```

### Stem

Dijkstra's algorithm is a greedy algorithm: it permanently settles the
unvisited vertex with the smallest tentative distance. What assumption
makes that commitment safe?

### Options

- A) The graph is acyclic, so no vertex can be reached twice
- B) Non-negative edge weights — no later path through unsettled vertices
  can undercut the minimum, since extending any path never decreases its
  length
- C) Edge weights are integers, so ties break deterministically
- D) The graph is connected, so every vertex eventually gets settled

### Answer

B

### Why

The greedy invariant (cp-algorithms states it as the algorithm's key
property: the vertex extracted with minimum tentative distance already has
its final shortest distance) holds because any alternative route to the
settled vertex must pass through some unsettled vertex whose tentative
distance is already ≥ the settled one — and with non-negative weights the
remaining hops can only add. One negative edge breaks the "can only add"
step, and with it the entire exchange-style argument.

### Why not

- A) Dijkstra handles cycles fine; positive-weight cycles never improve a
  path.
- C) Real-valued weights are fine; ties can settle in any order without
  affecting correctness.
- D) Disconnection just leaves unreachable vertices at infinity — harmless.
