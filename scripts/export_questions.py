#!/usr/bin/env python3
"""Export every lesson and question under content/ as JSON rows.

Usage: export_questions.py            write exports/lessons.json and exports/questions.json
       export_questions.py --check    exit 1 if the committed exports are stale

Unlike build_content.py (launch formats, shipped tracks only), this covers all
formats and all tracks, held ones included. One object per row, shaped for a
future `lesson` / `question` table; row layout is documented in
content/SCHEMA.md → "JSON export". Markdown stays the source of truth.
"""
import json
import re
import sys
from pathlib import Path

import build_content as b
import validate_content as vc

OUT = vc.ROOT / "exports"
BODY = ["Code", "Config", "Scenario", "Output", "Diff", "Lines", "Decoys", "Frames",
        "Goroutines", "Goal", "Expected", "Code A", "Code B", "Bug"]
REVEAL = ["Why", "Why not", "Handle", "Deeper", "Probe", "Verified-output"]
LETTERED = {"Options": "[A-D]", "Comments": "[A-D]", "Explanations": "[A-C]", "Steps": "[A-Z]"}
TABLE_ROW = re.compile(r"^\|.*\|\s*$")
TABLE_RULE = re.compile(r"^\|[\s:|-]+\|\s*$")
STEP = re.compile(r"^Step (\d+)")
TYPED = {"fill-blank", "cloze-config", "predict-run", "trace-state"}


def key(name):
    return name.lower().replace(" ", "_").replace("-", "_")


def cells(qid, line):
    return [b.spans(qid, c.strip()) for c in line.strip().strip("|").split("|")]


def blocks(qid, text):
    """build_content blocks, plus pipe tables as {"table": {"header", "rows"}}."""
    out, prose, lines, i = [], [], text.strip("\n").splitlines(), 0
    fence = False
    while i < len(lines):
        if lines[i].startswith("```"):
            fence = not fence
        if not fence and TABLE_ROW.match(lines[i]) and i + 1 < len(lines) and TABLE_RULE.match(lines[i + 1]):
            if prose:
                out += b.blocks(qid, "\n".join(prose))
                prose = []
            header, i, rows = cells(qid, lines[i]), i + 2, []
            while i < len(lines) and TABLE_ROW.match(lines[i]):
                rows.append(cells(qid, lines[i]))
                i += 1
            out.append({"table": {"header": header, "rows": rows}})
            continue
        prose.append(lines[i])
        i += 1
    if prose:
        out += b.blocks(qid, "\n".join(prose))
    return out


def lettered(qid, text, letters):
    return [{"key": k, "text": v} for k, v in sorted(b.items(qid, text, letters).items())]


def answer_for(qid, fmt, sec):
    raw = sec["Answer"].strip()
    first = raw.splitlines()[0].strip()
    ans = {"raw": blocks(qid, raw)}
    if "Options" in sec or fmt in {"critique", "compiler-says", "read-the-output", "version-shift"} and re.match(r"^[A-D]\b", first):
        grading, ans["key"] = "key", vc.key_letter(fmt, raw)
    elif fmt == "order-steps":
        grading, ans["key"] = "sequence", b.ORDER_KEY.match(raw).group(0)
    elif fmt == "parsons":
        grading = "lines-in-order"
    elif fmt == "review-diff":
        m = re.match(r"line (\d+), ([A-D])", first)
        grading, ans["line"], ans["key"] = "diff-line", int(m.group(1)), m.group(2)
    elif fmt == "same-or-not":
        m = re.match(r"(same|different)(?:\D+(\d+))?", first)
        grading, ans["same"] = "same-or-not", m.group(1) == "same"
        if m.group(2):
            ans["line"] = int(m.group(2))
    elif fmt == "tap-line":
        grading, ans["line"] = "line", int(re.match(r"\d+", first).group(0))
    elif fmt in TYPED and not first.startswith("```"):
        grading, ans["accepted"] = "typed", b.accepted_values(raw)
    elif fmt == "case-file":
        parts = re.split(r"^(\d+): ", raw, flags=re.M)[1:]
        grading = "per-step"
        ans["steps"] = [{"n": int(n), "answer": blocks(qid, text)} for n, text in zip(parts[::2], parts[1::2])]
    else:
        grading = "self"
    if grading == "key" and not ans["key"]:
        raise b.BuildError(f"{qid}: cannot read key letter from Answer")
    return grading, ans


def case_steps(qid, sec):
    steps = []
    for name, text in sec.items():
        if m := STEP.match(name):
            subs = dict(re.findall(r"^#### (.+?)\s*\n(.*?)(?=^#### |\Z)", text, re.S | re.M))
            step = {"n": int(m.group(1)), "title": name,
                    "format": subs.pop("Format", "").strip().strip("`")}
            for sub, body in subs.items():
                body = body.strip()
                if sub in LETTERED and re.search(r"^- [A-Z]\) ", body, re.M):
                    step[key(sub)] = lettered(qid, body, LETTERED[sub])
                else:
                    step[key(sub)] = blocks(qid, body)
            steps.append(step)
    return sorted(steps, key=lambda s: s["n"])


def question_row(fm, lesson_id, q):
    meta, sec, qid = q["meta"], q["sections"], q["id"]
    fmt = meta["format"]
    grading, answer = answer_for(qid, fmt, sec)
    row = {
        "id": qid,
        "lesson_id": lesson_id,
        "track": fm["skill"],
        "domain": fm.get("track"),
        "level": fm["level"],
        "lesson": int(re.search(r"-(?:L\d|BR)-(\d\d)-", lesson_id).group(1)),
        "q": int(re.search(r"-q(\d+)", qid).group(1)),
        "format": fmt,
        "input": b.input_for(fmt, sec) if fmt in b.LAUNCH_FORMATS else None,
        "grading": grading,
        "status": meta.get("status"),
        "difficulty": int(meta["difficulty"]),
        "tags": meta.get("tags") or [],
        "intent": meta.get("intent") or [],
        "title": meta["title"].strip('"') if meta.get("title") else None,
        "trap": str(meta.get("trap")).lower() == "true",
        "variant_of": meta.get("variant-of"),
        "min_version": meta["min-version"].strip('"') if meta.get("min-version") else None,
        "also": meta.get("also") or [],
        "source": meta.get("source"),
        "last_verified": meta.get("last-verified"),
        "stem": blocks(qid, sec["Stem"]),
        "body": {key(s): blocks(qid, sec[s]) for s in BODY if s in sec},
        "choices": {key(s): lettered(qid, sec[s], l) for s, l in LETTERED.items() if s in sec},
        "answer": answer,
        "reveal": {key(s): blocks(qid, sec[s]) for s in REVEAL if s in sec},
    }
    if "Tradeoffs" in sec:
        row["reveal"]["tradeoffs"] = [
            {"key": k, "verdict": vc.VERDICT.match(line).group(1), "text": item["text"]}
            for (k, line), item in zip(sorted(vc.option_lines(sec["Tradeoffs"]).items()),
                                       lettered(qid, sec["Tradeoffs"], "[A-D]"))]
    if fmt == "case-file":
        row["case_steps"] = case_steps(qid, sec)
    row["launch"] = None
    if "Launch" in sec:
        lr = question_row(fm, lesson_id, vc.launch_view(q))
        row["launch"] = {k: lr[k] for k in ("format", "input", "grading", "stem", "body", "choices", "answer")}
        inherited = {key(s) for s in vc.LAUNCH_INHERITS}
        row["launch"]["reveal"] = {k: v for k, v in lr["reveal"].items()
                                   if k not in inherited or row["reveal"].get(k) != v}
    return row


def lesson_row(fm, lesson_id, questions):
    return {
        "id": lesson_id,
        "track": fm["skill"],
        "domain": fm.get("track"),
        "level": fm["level"],
        "lesson": int(re.search(r"-(?:L\d|BR)-(\d\d)-", lesson_id).group(1)),
        "title": fm.get("title"),
        "status": fm.get("status"),
        "schema": int(fm.get("schema") or 1),
        "version_pin": fm.get("version-pin"),
        "question_count": sum(1 for q in questions if q["meta"].get("status") != "retired"),
        "updated": fm.get("updated"),
    }


def rows_text(rows):
    return "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n"


def export():
    lessons, questions = [], []
    for p in sorted(vc.CONTENT.glob("*/*.md")):
        if not b.LESSON_FILE.match(p.name):
            continue
        text = p.read_text()
        fm = vc.parse_frontmatter(text)
        lesson_id = fm.get("lesson", p.stem)
        parsed = vc.parse_questions(text, lesson_id)
        lessons.append(lesson_row(fm, lesson_id, parsed))
        questions += [question_row(fm, lesson_id, q) for q in parsed]
    order = lambda r: (r["track"], b.LEVELS.index(r["level"]), r["lesson"], r.get("q", 0))
    return {"lessons.json": rows_text(sorted(lessons, key=order)),
            "questions.json": rows_text(sorted(questions, key=order))}, len(lessons), len(questions)


def main(argv):
    try:
        files, n_lessons, n_questions = export()
    except (b.BuildError, AttributeError, KeyError, ValueError) as e:
        print(f"export failed: {e!r}", file=sys.stderr)
        return 1
    if argv[:1] == ["--check"]:
        stale = [n for n, t in files.items() if not (OUT / n).exists() or (OUT / n).read_text() != t]
        print(f"stale: {', '.join(stale)}; run scripts/export_questions.py" if stale else "exports up to date")
        return 1 if stale else 0
    OUT.mkdir(exist_ok=True)
    for name, text in files.items():
        (OUT / name).write_text(text)
    print(f"{n_lessons} lessons, {n_questions} questions -> {OUT.relative_to(vc.ROOT)}/")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
