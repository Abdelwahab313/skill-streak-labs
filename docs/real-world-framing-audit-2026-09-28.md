# Real-world framing audit — shipped bank, 2026-09-28

Question: how much of the 12 shipped tracks (4,464 questions) puts the learner in a
job moment (a service, an incident, a review, a deploy, a constraint, a decision)
versus asking for doc recall ("What does flag X do?"). Calibration: the pilot lessons
`backend-engineering-L3-01-idempotent-retries` and `sre-L3-01-error-budget-burn`
(q01–q03 read), and AUTHORING.md "Quality rules" and "Stems and voice", which sets the
bar at **"at L2 and above, at least half of the stems put the learner in a job moment"**
(`content/AUTHORING.md:146-148`, read 2026-09-28).

Two independent measurements. Every number below is labelled proxy (regex, whole bank)
or hand (311 stems read across 24 lessons). Where they disagree, the hand rating is the
one to plan from; the reasons are in section 3.

## 1. Proxy — whole bank (verified: script below, run 2026-09-28)

**v1** is the prescribed rule: stem text only, job-moment = situational cue AND a
concrete number/unit, recall = starts with which/what/how/when/where/in and has no cue.
**v2** fixes two blind spots: 776 items carry their situation in a `### Scenario` block
outside `### Stem` (`kubernetes-L3-03-network-policies-q06`'s stem is just "What
actually happens to traffic?"), so v2 reads Stem+Scenario; and 173 bare "What does this
program print?" stems are code-reading, not doc recall, so v2 moves them to mixed.
"definition" counts stems starting "What is …" / "What does X do/mean".

| track | n | v1 JM | v1 mixed | v1 recall | v1 JM% | v1 recall% | v2 JM% | v2 recall% | definition |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| go | 378 | 27 | 252 | 99 | 7% | 26% | 8% | 10% | 11 |
| kubernetes | 354 | 20 | 288 | 46 | 6% | 13% | 6% | 12% | 13 |
| postgres | 354 | 18 | 278 | 58 | 5% | 16% | 6% | 13% | 9 |
| system-design | 350 | 47 | 275 | 28 | 13% | 8% | 19% | 8% | 7 |
| algorithms | 354 | 19 | 242 | 93 | 5% | 26% | 6% | 10% | 14 |
| aws-cloud | 356 | 39 | 276 | 41 | 11% | 12% | 13% | 10% | 7 |
| linux | 596 | 73 | 429 | 94 | 12% | 16% | 17% | 14% | 11 |
| rust | 342 | 8 | 256 | 78 | 2% | 23% | 3% | 6% | 5 |
| nestjs | 354 | 13 | 319 | 22 | 4% | 6% | 4% | 4% | 3 |
| data-intensive | 342 | 53 | 269 | 20 | 15% | 6% | 17% | 6% | 1 |
| agentic-engineering | 342 | 17 | 286 | 39 | 5% | 11% | 7% | 9% | 11 |
| ai-fundamentals | 342 | 16 | 243 | 83 | 5% | 24% | 8% | 16% | 9 |
| **all** | 4464 | 350 | 3413 | 701 | 8% | 16% | 10% | 10% | 101 |

| level | n | v1 JM | v1 mixed | v1 recall | v1 JM% | v1 recall% | v2 JM% | v2 recall% |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| L1 | 885 | 33 | 641 | 211 | 4% | 24% | 4% | 15% |
| L2 | 1207 | 65 | 909 | 233 | 5% | 19% | 7% | 12% |
| L3 | 1210 | 83 | 974 | 153 | 7% | 13% | 9% | 7% |
| L4 | 754 | 44 | 624 | 86 | 6% | 11% | 8% | 9% |
| BR | 408 | 125 | 265 | 18 | 31% | 4% | 38% | 1% |

Boring tells, whole bank: 0 "which of the following" (the AUTHORING ban holds); 101
definition-form stems; 173 bare "What does this program print?" stems, concentrated in
go (61), rust (54), algorithms (52). Format mix: mcq 1450, what-breaks 749,
predict-output 605, fill-blank 382, debug-snippet 353, order-steps 236.

## 2. Hand rating — 24 lessons, 311 stems (read 2026-09-28)

Rule: for every track, the `L2-02` and `L3-03` lesson (all 24 exist; linux lessons hold
23–24 items, the rest 12), every stem read with its Scenario. Hand job-moment = a
concrete situation with an actor or artifact (team, PR, on-call, batch job, refactor,
teammate's claim) plus a decision or diagnosis; numbers not required. Hand recall =
answerable from docs with no situation. Mixed = code-anchored with no context (compiler
error, fill-the-blank, "what does this print"). Boring = definition recall, bare
predict-output, name-the-field cloze.

| track | n | hand JM% | hand recall% | hand boring% | proxy v1 JM% / recall% | proxy v2 JM% / recall% | disagreement >15 pts |
|---|---:|---:|---:|---:|---|---|---|
| go | 24 | 4% | 38% | 71% | 0% / 38% | 0% / 21% | recall (v2 under by 17) |
| kubernetes | 24 | 25% | 21% | 50% | 4% / 13% | 8% / 4% | JM under 17; recall under 17 |
| postgres | 24 | 25% | 25% | 63% | 8% / 25% | 8% / 17% | JM under 17 |
| system-design | 24 | 50% | 21% | 42% | 4% / 13% | 13% / 13% | JM under 37 |
| algorithms | 24 | 13% | 42% | 79% | 4% / 29% | 4% / 8% | recall (v2 under by 34) |
| aws-cloud | 24 | 21% | 29% | 67% | 4% / 17% | 8% / 17% | none (JM 13, recall 12) |
| linux | 47 | 36% | 21% | 47% | 4% / 13% | 11% / 13% | JM under 25 |
| rust | 24 | 13% | 8% | 54% | 0% / 25% | 4% / 4% | v1 recall over by 17 |
| nestjs | 24 | 21% | 13% | 54% | 0% / 13% | 0% / 8% | JM under 21 |
| data-intensive | 24 | 46% | 33% | 46% | 13% / 4% | 17% / 4% | JM under 29; recall under 29 |
| agentic-engineering | 24 | 38% | 33% | 58% | 0% / 13% | 0% / 8% | JM under 38; recall under 25 |
| ai-fundamentals | 24 | 17% | 21% | 71% | 4% / 21% | 4% / 17% | none |
| **all** | 311 | **26%** | 25% | 58% | 4% / 18% | 7% / 11% | JM under 19 |

Hand-rated job-moment ids, for re-checking: go L2-02 q10; kubernetes L2-02 q05 q07,
L3-03 q03 q06 q08 q12; postgres L2-02 q08, L3-03 q03 q04 q07 q10 q11; system-design
L2-02 q01 q04 q05 q06 q08 q09 q11, L3-03 q02 q06 q07 q08 q11; algorithms L2-02 q06 q10,
L3-03 q07; aws-cloud L2-02 q04 q06 q11, L3-03 q04 q10; linux L2-02 q04 q09 q13 q15 q18
q19 q23, L3-03 q03 q06 q07 q09 q10 q16 q18 q19 q20 q23; rust L2-02 q08, L3-03 q08 q11;
nestjs L2-02 q02 q06, L3-03 q08 q09 q11; data-intensive L2-02 q02 q05 q08 q11, L3-03 q02
q04 q05 q06 q09 q10 q12; agentic L2-02 q02 q04 q05 q07 q12, L3-03 q04 q05 q08 q12;
ai-fundamentals L2-02 q07 q08, L3-03 q05 q09.

## 3. Which measurement to trust

Trust the hand rating. Seven tracks disagree with v2 on job-moment by more than 15
points, all in the same direction: the proxy is a floor. Cause, verified by reading the
misses: the "cue AND number" conjunction drops most real scenarios, which have an actor
but no figure ("A batch job saves `ctid` values now and deletes by them hours later"),
and the cue list lacks the words the bank uses: "a team", "a developer", "refactor", "QA
reports", "nightly job". On recall the proxy is also a floor (algorithms 8% vs 42%),
because mechanism-recall stems start with "A …" rather than "What". The proxy's
per-track *ordering* is right (system-design, data-intensive, linux top; go, rust,
algorithms bottom), so it works as a trend metric once the cue list is widened and the
number requirement dropped.

Headline, hand-rated and single-sourced (one reader): at L2/L3 the bank is at **~26%
job-moment** against the AUTHORING target of 50%. Only system-design (50%) meets it;
data-intensive (46%), agentic (38%) and linux (36%) are close; go (4%), algorithms (13%),
rust (13%) and ai-fundamentals (17%) are far off. Bank-wide, extrapolating the hand/v2
ratio (~3.5×) to the v2 whole-bank 10% gives an estimate in the 25–35% range, with BR
(v2 38%) the one clearly scenario-led level.
About 58% of sampled stems read as boring by the two-word test; the worst are algorithms
(79%), go and ai-fundamentals (71%), driven by bare predict-output and complexity/definition
recall.

## 4. Calibration examples (all verified against raw file lines, 2026-09-28)

Best existing job-moment stems:

1. `linux-L1-03-disks-filesystems-basics-q12` — "A disk-full alert fires. You `rm` a 5 GiB
   `scratch.log` that a running service is still writing to, and `df` shows no change.
   What happened?"
2. `system-design-L3-06-idempotency-retries-q07` — "A service normally runs at 70%
   capacity. Its clients retry every failure up to 2 extra times with no retry budget. A
   deploy briefly cuts capacity by a third. [Scenario] The deploy is rolled back and full
   capacity restored, yet the service stays saturated and error rates stay high. Why?"
3. `postgres-L3-01-explain-analyze-q03` — "A colleague wants to see why a cleanup query is
   slow, so on the production primary they run the statement below
   (`EXPLAIN ANALYZE DELETE FROM sessions …`), outside any explicit transaction. What is
   the consequence?"
4. `aws-cloud-L3-05-cost-tools-q12` — "An account's only spend control is a monthly
   budget alert at 100% of $50k. On the 3rd of the month a misconfigured job starts
   burning $2k/day (normal is $300/day). What breaks about this alerting setup?"
5. `linux-L3-03-oom-killer-q18` — "The PR says "the indexer keeps getting OOM-killed;
   make it immune". It is the largest process on its hosts. Which line do you block,
   with which comment?"

Most recall-flat stems:

1. `kubernetes-L1-01-pods-basics-q01` — "What is the smallest deployable compute unit you
   can create and manage in Kubernetes?"
2. `go-L2-02-error-handling-q11` — "What is the definition of the built-in `error`
   interface?"
3. `algorithms-L2-03-linked-lists-q02` — "What is the cost of reading the element at
   position i in a singly linked list?"
4. `aws-cloud-L2-02-vpc-networking-q01` — "What is the scope of a subnet within a VPC?"
5. `ai-fundamentals-L2-02-backprop-training-loop-q01` — "What does backpropagation
   compute?"

Also flat as a class: the 173 bare "What does this program print?" stems (go, rust,
algorithms) and the 13 "What is the time complexity / cost of …" items in algorithms
(12 of them at L1–L2).

## 5. Recommendation

Enrichment pays most where the gap to the 50% target is widest and the mechanism already
has a natural work anchor: **go, rust and algorithms at L2–L3** (4–13% job-moment by
hand, 71–79% boring, and between them 167 of the bank's 173 bare predict-output stems
across all levels — each
can keep its code and gain a one-line frame: a PR, a flaky test, a p99 regression, a
review comment), then **ai-fundamentals L2–L3** and **aws-cloud L2** (recall-heavy exam
phrasing). Do it by re-framing existing stems rather than writing new items: the
Scenario mechanism already exists, and the linux L3-03 and data-intensive L3-03 lessons
show the target shape inside the current schema. Leave system-design, data-intensive,
linux L3+ and all BR lessons alone; they are at or near target. L1 may stay
definitional per AUTHORING ("playful concrete scenarios are fine"), though the flat
examples above would still gain from a concrete object in the sentence.

## Appendix — proxy script (`/tmp/ss-rw-audit/framing_audit.py`)

```python
#!/usr/bin/env python3
"""Whole-bank proxy: classify every question stem as job-moment / recall / mixed.

job-moment : stem contains a situational cue AND a concrete number/unit
recall     : stem starts with which/what/how/when/where/in AND has no cue
mixed      : everything else
Also flags "boring" tells: which-of-the-following, definition recall, trivia.
"""
import re, sys, glob, os, collections, json

ROOT = "/Users/abdelwahab/projects/playground/skill-streak/content"
TRACKS = ["go", "kubernetes", "postgres", "system-design", "algorithms",
          "aws-cloud", "linux", "rust", "nestjs", "data-intensive",
          "agentic-engineering", "ai-fundamentals"]

CUE = re.compile(
    r"\b(you|your|you're|team|teammate|colleague|on-call|oncall|incident|production|prod|"
    r"deploy|deploys|deployed|deployment|PR|pull request|review|reviewer|ticket|customer|customers|"
    r"pager|page|paged|alert|alerts|outage|latency|SLO|SLA|migration|rollout|rolled out|"
    r"at 3 ?a\.?m\.?|3am|postmortem|post-mortem|CI|pipeline|dashboard|runbook|"
    r"junior|senior|manager|stakeholder|user reports|users report|complains|complaint)\b",
    re.IGNORECASE)
# concrete number or unit: digits, or unit words, or code-ish literals
NUM = re.compile(
    r"(\d+(\.\d+)?\s?(ms|s|sec|seconds?|min|minutes?|h|hours?|days?|%|GB|MB|KB|TB|GiB|MiB|"
    r"req/s|rps|qps|ops|rows|records|nodes|pods|replicas|cores|vCPU|x|×)\b"
    r"|\b\d{2,}\b|\b\d+\.\d+\b|\bp9[59]\b|\b\d+%)",
    re.IGNORECASE)
RECALL_START = re.compile(r"^\s*(which|what|how|when|where|in)\b", re.IGNORECASE)
WOTF = re.compile(r"which of the following|all of the following", re.IGNORECASE)
DEFN = re.compile(r"^\s*(what is|what does .* (mean|do|return|stand for)|define|which (type|keyword|flag|command|option|method|function|field) (is|does|would)\b)", re.IGNORECASE)

Q_RE = re.compile(r"^## (\S+)\s*$", re.M)
STEM_RE = re.compile(r"### Stem\s*\n(.*?)(?=\n### |\Z)", re.S)
SCEN_RE = re.compile(r"### Scenario\s*\n(.*?)(?=\n### |\Z)", re.S)
BARE_PREDICT = re.compile(r"^(what|how many|which)\b.*\b(print|prints|printed|output|report|return|returns)\b", re.IGNORECASE)
LEVEL_RE = re.compile(r"-(L[1-4]|BR)-")
FMT_RE = re.compile(r"^format:\s*(\S+)", re.M)

def classify(stem, scenario="", fmt="", v2=False):
    text = (scenario + " " + stem) if v2 else stem
    cue = bool(CUE.search(text))
    num = bool(NUM.search(text))
    starts_recall = bool(RECALL_START.match(stem))
    if cue and num:
        cls = "job-moment"
    elif starts_recall and not cue:
        cls = "recall"
        # v2: a bare predict-output stem over a code block is code-reading, not doc recall
        if v2 and fmt in ("predict-output", "predict-run", "trace-state") and BARE_PREDICT.match(stem):
            cls = "mixed"
    else:
        cls = "mixed"
    boring = []
    if WOTF.search(stem): boring.append("wotf")
    if DEFN.search(stem): boring.append("definition")
    if cls == "recall" and len(stem.split()) <= 12: boring.append("short-recall")
    return cls, boring

rows = []
for track in TRACKS:
    for path in sorted(glob.glob(f"{ROOT}/{track}/*.md")):
        text = open(path, encoding="utf-8").read()
        lesson = os.path.basename(path)[:-3]
        m = LEVEL_RE.search(lesson)
        level = m.group(1) if m else "?"
        # split into question blocks
        parts = Q_RE.split(text)
        # parts: [preamble, id1, body1, id2, body2, ...]
        for i in range(1, len(parts), 2):
            qid, body = parts[i], parts[i+1]
            sm = STEM_RE.search(body)
            if not sm:
                continue
            stem = " ".join(sm.group(1).split())
            fm = FMT_RE.search(body)
            fmt = fm.group(1) if fm else "?"
            scm = SCEN_RE.search(body)
            scenario = " ".join(scm.group(1).split()) if scm else ""
            cls, boring = classify(stem)
            cls2, _ = classify(stem, scenario, fmt, v2=True)
            rows.append(dict(track=track, level=level, lesson=lesson, id=qid,
                             fmt=fmt, cls=cls, cls2=cls2, boring=boring, stem=stem, scenario=scenario))

by_track = collections.defaultdict(collections.Counter)
by_level = collections.defaultdict(collections.Counter)
by_lesson = collections.defaultdict(collections.Counter)
boring_total = collections.Counter()
for r in rows:
    by_track[r["track"]][r["cls"]] += 1
    by_level[r["level"]][r["cls"]] += 1
    by_lesson[r["lesson"]][r["cls"]] += 1
    by_track[r["track"]]["v2:"+r["cls2"]] += 1
    by_level[r["level"]]["v2:"+r["cls2"]] += 1
    by_lesson[r["lesson"]]["v2:"+r["cls2"]] += 1
    for b in r["boring"]:
        boring_total[b] += 1
        by_track[r["track"]]["boring:"+b] += 1

def table(d, keyname, order=None):
    keys = order or sorted(d)
    out = [f"| {keyname} | n | v1 JM | v1 mixed | v1 recall | v1 JM% | v1 recall% | v2 JM% | v2 recall% | definition |",
           "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    tot = collections.Counter()
    for k in keys:
        c = d[k]; n = c["job-moment"] + c["mixed"] + c["recall"]
        if n == 0: continue
        tot.update(c)
        out.append(f"| {k} | {n} | {c['job-moment']} | {c['mixed']} | {c['recall']} | "
                   f"{100*c['job-moment']/n:.0f}% | {100*c['recall']/n:.0f}% | "
                   f"{100*c['v2:job-moment']/n:.0f}% | {100*c['v2:recall']/n:.0f}% | {c['boring:definition']} |")
    n = tot["job-moment"] + tot["mixed"] + tot["recall"]
    out.append(f"| **all** | {n} | {tot['job-moment']} | {tot['mixed']} | {tot['recall']} | "
               f"{100*tot['job-moment']/n:.0f}% | {100*tot['recall']/n:.0f}% | "
               f"{100*tot['v2:job-moment']/n:.0f}% | {100*tot['v2:recall']/n:.0f}% | {tot['boring:definition']} |")
    return "\n".join(out)

print("## Proxy by track\n")
print(table(by_track, "track", TRACKS))
print("\n## Proxy by level\n")
print(table(by_level, "level", ["L1", "L2", "L3", "L4", "BR"]))
print("\n## Boring tells (whole bank)\n")
for k, v in boring_total.most_common():
    print(f"- {k}: {v}")

# sample-lesson proxy (for the hand-rating comparison)
print("\n## Proxy for the 24 sample lessons\n")
for lesson in sorted(by_lesson):
    if re.search(r"-(L2-02|L3-03)-", lesson):
        c = by_lesson[lesson]; n = sum(c[x] for x in ("job-moment","mixed","recall"))
        print(f"- {lesson}: n={n} v1 JM={c['job-moment']} recall={c['recall']} | v2 JM={c['v2:job-moment']} recall={c['v2:recall']}")

with open("/tmp/ss-rw-audit/rows.json", "w") as f:
    json.dump(rows, f, indent=0)
# dump sample stems for hand-rating
with open("/tmp/ss-rw-audit/sample_stems.md", "w") as f:
    for r in rows:
        if re.search(r"-(L2-02|L3-03)-", r["lesson"]):
            f.write(f"{r['id']} [{r['fmt']}] [{r['cls']}/{r['cls2']}]\n  SCEN: {r['scenario'][:200]}\n  {r['stem']}\n" if r['scenario'] else f"{r['id']} [{r['fmt']}] [{r['cls']}/{r['cls2']}]\n  {r['stem']}\n")
# dump recall-flagged and wotf across bank for example picking
with open("/tmp/ss-rw-audit/recall_stems.md", "w") as f:
    for r in rows:
        if r["cls"] == "recall" or r["boring"]:
            f.write(f"{r['id']} {r['boring']}\n  {r['stem']}\n")
with open("/tmp/ss-rw-audit/jm_stems.md", "w") as f:
    for r in rows:
        if r["cls2"] == "job-moment":
            f.write(f"{r['id']}\n  {r['scenario']} || {r['stem']}\n")
```
