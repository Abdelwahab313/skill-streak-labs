"""One-shot import of the markdown bank at tag `bank-freeze` (plan.md "Import"); deleted at cutover.

Reuses the frozen parsers (validate_content, build_content, export_questions) on a copy of the
tagged tree, maps every export row to a question document, and returns change set entries.
"""
import json
import re
import subprocess
import sys
import tarfile
import tempfile
from io import BytesIO
from pathlib import Path

import bank_doc

ROOT = bank_doc.ROOT
TAG = "bank-freeze"
HELD = {"backend-engineering", "frontend-engineering", "sre", "sql", "appsec"}  # build_content.py at the tag
VERSION_PIN = re.compile(r"[Vv]ersion pin \*\*(.+?)\*\*", re.S)
WEIGHT = re.compile(r"`([a-z0-9-]+)`(?:\s+\([^)]*\))?\s+(\d+)%")
TABLE_ROW = re.compile(r"^\| ([a-z0-9-]+-(?:L[1-4]|BR)-\d\d-[a-z0-9-]+) \| (.+?) \| (L[1-4]|BR) \| ([a-z0-9-]+) \| (\d+) \| (\w+)")


# ---------------------------------------------------------------- blocks

def blocks_from_export(blocks):
    out = []
    for b in blocks:
        if "p" in b:
            out.append({"type": "p", "text": bank_doc.encode_spans(b["p"])})
        elif "code" in b:
            out.append({"type": "code", "lang": b["lang"] or None, "text": b["code"]})
        elif "ul" in b:
            out.append({"type": "ul", "items": [bank_doc.encode_spans(item) for item in b["ul"]]})
        elif "table" in b:
            out.append({"type": "table", "header": [bank_doc.encode_spans(c) for c in b["table"]["header"]],
                        "rows": [[bank_doc.encode_spans(c) for c in row] for row in b["table"]["rows"]]})
        else:
            raise bank_doc.DocError(f"unknown export block {list(b)}")
    return out


def blocks_to_export(blocks):
    out = []
    for b in blocks:
        t = b["type"]
        if t == "p":
            out.append({"p": bank_doc.decode_prose(b["text"])})
        elif t == "code":
            out.append({"code": b["text"], "lang": b["lang"] or ""})
        elif t == "ul":
            out.append({"ul": [bank_doc.decode_prose(item) for item in b["items"]]})
        elif t == "table":
            out.append({"table": {"header": [bank_doc.decode_prose(c) for c in b["header"]],
                                  "rows": [[bank_doc.decode_prose(c) for c in row] for row in b["rows"]]}})
        else:
            raise bank_doc.DocError(f"unknown block type {t!r}")
    return out


def lettered_from_export(items):
    return {item["key"]: blocks_from_export(item["text"]) for item in items}


def lettered_to_export(group):
    return [{"key": k, "text": blocks_to_export(v)} for k, v in sorted(group.items())]


# ---------------------------------------------------------------- answers

def grading_for(fmt, answer):
    """The export's `grading`, derived from the format and the answer's fields (plan.md "Not stored")."""
    fixed = {"order-steps": "sequence", "parsons": "lines-in-order", "review-diff": "diff-line",
             "same-or-not": "same-or-not", "tap-line": "line", "case-file": "per-step"}
    if fmt in fixed:
        return fixed[fmt]
    if "key" in answer:
        return "key"
    if "accepted" in answer:
        return "typed"
    return "self"


def input_for(fmt, choices):
    if fmt not in bank_doc.LAUNCH_FORMATS:
        return None
    if fmt in ("mcq", "what-breaks", "debug-snippet") or (fmt == "predict-output" and "options" in choices):
        return "options"
    if fmt == "order-steps":
        return "order"
    if fmt in ("fill-blank", "cloze-config"):
        return "typed"
    return "reveal"


def answer_from_export(fmt, answer, grading):
    out = {}
    if grading == "sequence":
        out["sequence"] = answer["key"]
    elif "key" in answer:
        out["key"] = answer["key"]
    for k in ("accepted", "line", "same"):
        if k in answer:
            out[k] = answer[k]
    if grading != "key":
        out["text"] = blocks_from_export(answer["raw"])
    return out


def answer_to_export(fmt, answer, grading, case_steps=None):
    out = {}
    if grading == "key":
        out["raw"] = [{"p": [{"t": answer["key"]}]}]
    else:
        out["raw"] = blocks_to_export(answer["text"])
    if grading == "sequence":
        out["key"] = answer["sequence"]
    elif "key" in answer:
        out["key"] = answer["key"]
    for k in ("accepted", "line", "same"):
        if k in answer:
            out[k] = answer[k]
    if grading == "diff-line":
        out = {"raw": out["raw"], "line": out["line"], "key": out["key"]}
    if grading == "per-step":
        out["steps"] = [{"n": s["n"], "answer": blocks_to_export(s["answer"])} for s in case_steps]
    return out


# ---------------------------------------------------------------- row <-> doc

def _section_from_export(row):
    return {
        "stem": blocks_from_export(row["stem"]),
        "body": {k: blocks_from_export(v) for k, v in row["body"].items()},
        "choices": {k: lettered_from_export(v) for k, v in row["choices"].items()},
    }


def _reveal_from_export(reveal):
    out = {}
    for k, v in reveal.items():
        if k == "tradeoffs":
            out[k] = {item["key"]: {"verdict": item["verdict"], "text": blocks_from_export(item["text"])} for item in v}
        else:
            out[k] = blocks_from_export(v)
    return out


def _reveal_to_export(reveal):
    out = {}
    for k, v in reveal.items():
        if k == "tradeoffs":
            out[k] = [{"key": l, "verdict": item["verdict"], "text": blocks_to_export(item["text"])} for l, item in sorted(v.items())]
        else:
            out[k] = blocks_to_export(v)
    return out


def row_to_doc(row, schema_version):
    """An export row (content/SCHEMA.md "JSON export") to the canonical question document."""
    fmt = row["format"]
    doc = {
        "id": row["id"], "lesson_id": row["lesson_id"], "format": fmt, "status": row["status"],
        "title": row["title"], "difficulty": row["difficulty"], "intent": list(row["intent"]), "tags": list(row["tags"]),
        "trap": row["trap"], "variant_of": row["variant_of"], "min_version": row["min_version"], "also": list(row["also"]),
        "source": row["source"], "last_verified": row["last_verified"], "schema_version": schema_version,
        **_section_from_export(row),
        "answer": answer_from_export(fmt, row["answer"], row["grading"]),
        "reveal": _reveal_from_export(row["reveal"]),
    }
    if fmt == "case-file":
        answers = {s["n"]: blocks_from_export(s["answer"]) for s in row["answer"]["steps"]}
        steps = []
        for step in row["case_steps"]:
            s = {"n": step["n"], "title": step["title"], "format": step["format"]}
            for k, v in step.items():
                if k in ("n", "title", "format"):
                    continue
                s[k] = lettered_from_export(v) if k in bank_doc.CHOICE_KEYS else blocks_from_export(v)
            s["answer"] = answers[step["n"]]
            steps.append(s)
        doc["case_steps"] = steps
    if row.get("launch"):
        lr = row["launch"]
        doc["launch"] = {"format": lr["format"], **_section_from_export(lr),
                         "answer": answer_from_export(lr["format"], lr["answer"], lr["grading"]),
                         "reveal": _reveal_from_export(lr["reveal"])}
    return bank_doc.expand_question(doc)


def doc_to_row(doc, lesson):
    """The canonical document back to an export row; `lesson` supplies `domain` (the rest derives from ids)."""
    q = bank_doc.expand_question(doc)
    track, level, lesson_no, _ = bank_doc.parse_lesson_id(q["lesson_id"])
    _, q_no = bank_doc.parse_question_id(q["id"])
    fmt = q["format"]
    grading = grading_for(fmt, q["answer"])
    row = {
        "id": q["id"], "lesson_id": q["lesson_id"], "track": track, "domain": lesson["domain"], "level": level,
        "lesson": lesson_no, "q": q_no, "format": fmt, "input": input_for(fmt, q["choices"]), "grading": grading,
        "status": q["status"], "difficulty": q["difficulty"], "tags": list(q["tags"]), "intent": list(q["intent"]),
        "title": q["title"], "trap": q["trap"], "variant_of": q["variant_of"], "min_version": q["min_version"],
        "also": list(q["also"]), "source": q["source"], "last_verified": q["last_verified"],
        "stem": blocks_to_export(q["stem"]),
        "body": {k: blocks_to_export(v) for k, v in q["body"].items()},
        "choices": {k: lettered_to_export(v) for k, v in q["choices"].items()},
        "answer": answer_to_export(fmt, q["answer"], grading, q.get("case_steps")),
        "reveal": _reveal_to_export(q["reveal"]),
    }
    if fmt == "case-file":
        steps = []
        for step in q["case_steps"]:
            s = {"n": step["n"], "title": step["title"], "format": step["format"]}
            for k, v in step.items():
                if k in ("n", "title", "format", "answer"):
                    continue
                s[k] = lettered_to_export(v) if k in bank_doc.CHOICE_KEYS else blocks_to_export(v)
            steps.append(s)
        row["case_steps"] = steps
    row["launch"] = None
    if q.get("launch"):
        l = q["launch"]
        lg = grading_for(l["format"], l["answer"])
        row["launch"] = {"format": l["format"], "input": input_for(l["format"], l["choices"]), "grading": lg,
                         "stem": blocks_to_export(l["stem"]),
                         "body": {k: blocks_to_export(v) for k, v in l["body"].items()},
                         "choices": {k: lettered_to_export(v) for k, v in l["choices"].items()},
                         "answer": answer_to_export(l["format"], l["answer"], lg),
                         "reveal": _reveal_to_export(l["reveal"])}
    return row


# ---------------------------------------------------------------- TRACKS.md

def _sections(text):
    parts = re.split(r"^## ([a-z0-9-]+)\s*$", text, flags=re.M)
    for i in range(1, len(parts), 2):
        if parts[i] != "blueprint" and not parts[i].startswith("blueprint"):
            yield parts[i], parts[i + 1]


def tracks_from_md(text):
    """One track per `## <slug>` section: domain weights, version pin, held flag."""
    tracks = []
    for slug, body in _sections(text):
        prose = body.split("\n| Lesson id")[0]
        weights = {k: int(v) for k, v in WEIGHT.findall(prose)}
        m = VERSION_PIN.search(prose)
        pin = " ".join(m.group(1).split()) if m else None
        tracks.append({"slug": slug, "held": slug in HELD, "version_pin": pin, "domain_weights": weights})
    return tracks


def lessons_from_md(text):
    """Every lesson table row of TRACKS.md: id, title, level, domain, target_q, status (first word)."""
    lessons = []
    for slug, body in _sections(text):
        for line in body.splitlines():
            m = TABLE_ROW.match(line)
            if m:
                lessons.append({"id": m.group(1), "track": slug, "domain": m.group(4), "level": m.group(3),
                                "title": m.group(2).strip(), "target_q": int(m.group(5)), "status": m.group(6)})
    return lessons


def merge_lessons(md_lessons, files):
    """TRACKS.md rows plus lesson files: the file wins on status, title, schema and pin; a status
    disagreement is returned as (id, file status, TRACKS status), never raised."""
    lessons, mismatches = [], []
    for row in md_lessons:
        lesson = {"id": row["id"], "track": row["track"], "domain": row["domain"], "level": row["level"],
                  "title": row["title"], "status": row["status"], "target_q": row["target_q"],
                  "schema_version": 1, "version_pin": None}
        f = files.get(row["id"])
        if f:
            if f["status"] != row["status"]:
                mismatches.append((row["id"], f["status"], row["status"]))
            lesson.update({"status": f["status"], "title": f.get("title") or row["title"],
                           "schema_version": f.get("schema_version", 1), "version_pin": f.get("version_pin")})
        lessons.append(lesson)
    return lessons, mismatches


# ---------------------------------------------------------------- the tagged tree

def frozen_tree():
    """Extract content/ and exports/ at the tag into a temp dir; returns its Path."""
    out = Path(tempfile.mkdtemp(prefix="bank-freeze-"))
    archive = subprocess.run(["git", "-C", str(ROOT), "archive", TAG, "content", "exports"],
                             capture_output=True, check=True).stdout
    with tarfile.open(fileobj=BytesIO(archive)) as tar:
        tar.extractall(out, filter="data")
    return out


def import_entries(tree=None, log=lambda *a: None):
    """Change set entries for the whole bank at the tag: tracks, then lessons, then questions."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import validate_content as vc
    import export_questions as eq
    tree = tree or frozen_tree()
    text = (tree / "content" / "TRACKS.md").read_text()
    tracks = tracks_from_md(text)
    md_lessons = lessons_from_md(text)
    files, questions = {}, []
    for path in sorted((tree / "content").glob("*/*.md")):
        if not re.match(r".+-(L\d|BR)-\d\d-", path.name):
            continue
        fm = vc.parse_frontmatter(path.read_text())
        lesson_id = fm.get("lesson", path.stem)
        schema = int(fm.get("schema") or 1)
        files[lesson_id] = {"status": fm.get("status"), "title": fm.get("title"), "schema_version": schema,
                            "version_pin": fm.get("version-pin")}
        for q in vc.parse_questions(path.read_text(), lesson_id):
            questions.append(row_to_doc(eq.question_row(fm, lesson_id, q), schema))
    lessons, mismatches = merge_lessons(md_lessons, files)
    for lesson_id, file_status, md_status in mismatches:
        log(f"status mismatch {lesson_id}: file {file_status}, TRACKS.md {md_status} (file wins)")
    entries = [{"op": "track", "id": t["slug"], "base": "new", "track": t} for t in tracks]
    entries += [{"op": "lesson", "id": l["id"], "base": "new", "lesson": l} for l in lessons]
    entries += [{"op": "put", "id": q["id"], "base": "new", "question": q} for q in questions]
    return entries


def frozen_export(name):
    return json.loads(subprocess.run(["git", "-C", str(ROOT), "show", f"{TAG}:exports/{name}"],
                                     capture_output=True, text=True, check=True).stdout)
