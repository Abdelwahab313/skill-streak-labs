#!/usr/bin/env python3
"""Build apps/mobile/assets/content.json from content/.

Contract: specs/1-mvp/001-daily-loop/contracts/content-bundle.md
Usage: build_content.py [content_dir]   (default: content/)
Runs validate_content.py first and exits non-zero if it fails.
"""
import os
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import validate_content as vc

ROOT = vc.ROOT
LESSON_FILE = re.compile(r".+-(L\d|BR)-\d\d-")
OPTION_FORMATS = {"mcq", "what-breaks", "debug-snippet"}
TYPED_FORMATS = {"fill-blank", "cloze-config"}
LAUNCH_FORMATS = OPTION_FORMATS | TYPED_FORMATS | {"predict-output", "order-steps", "command-recall"}
INPUTS = ["options", "order", "typed", "reveal"]
SPAN = re.compile(r"`([^`\n]+)`")
ACCEPTED_CLAUSE = re.compile(r"\(accepted:\s*((?:`[^`]*`|[^`)])*)\)")
ORDER_KEY = re.compile(r"[A-Z](?:, [A-Z])+")


class BuildError(Exception):
    pass


def normalize(s):
    return " ".join(s.split())


def input_for(fmt, sections):
    if fmt in OPTION_FORMATS or (fmt == "predict-output" and "Options" in sections):
        return "options"
    if fmt == "order-steps":
        return "order"
    if fmt in TYPED_FORMATS:
        return "typed"
    return "reveal"


def accepted_values(answer):
    first_line = answer.strip().splitlines()[0]
    m = SPAN.search(first_line)
    values = [m.group(1) if m else first_line]
    clause = ACCEPTED_CLAUSE.search(answer)
    if clause and not re.sub(r"[\s,]", "", SPAN.sub("", clause.group(1))):
        values += SPAN.findall(clause.group(1))
    return [normalize(v) for v in values]


def answer_for(qid, fmt, inp, answer):
    if inp == "options":
        key = vc.key_letter(fmt, answer)
        if not key:
            raise BuildError(f"{qid}: cannot read key letter from Answer")
        return {"key": key}
    if inp == "order":
        m = ORDER_KEY.match(answer.strip())
        if not m:
            raise BuildError(f"{qid}: cannot read step sequence from Answer")
        return {"key": m.group(0)}
    if inp == "typed":
        return {"accepted": accepted_values(answer)}
    return {}


def lesson_cards(path):
    text = path.read_text()
    fm = vc.parse_frontmatter(text)
    lesson_id = fm.get("lesson", path.stem)
    cards = []
    for q in vc.parse_questions(text, lesson_id):
        meta, sections, qid = q["meta"], q["sections"], q["id"]
        fmt = meta.get("format")
        if meta.get("status") != "verified" or fmt not in LAUNCH_FORMATS:
            continue
        inp = input_for(fmt, sections)
        cards.append({
            "id": qid,
            "track": fm["skill"],
            "format": fmt,
            "input": inp,
            "answer": answer_for(qid, fmt, inp, sections["Answer"]),
        })
    return cards


def main(argv):
    content_dir = Path(argv[0]) if argv else ROOT / "content"
    lessons = sorted(p for p in content_dir.glob("*/*.md") if LESSON_FILE.match(p.name))
    # Relative paths: the validator prints paths relative to the repo root, which fails for dirs outside it.
    check = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "validate_content.py"), *(os.path.relpath(p) for p in lessons)],
        capture_output=True, text=True)
    if check.returncode:
        sys.stdout.write(check.stdout)
        print("validate_content.py failed; bundle not built", file=sys.stderr)
        return 1
    try:
        cards = [card for p in lessons for card in lesson_cards(p)]
    except BuildError as e:
        print(f"build failed: {e}", file=sys.stderr)
        return 1
    counts = Counter(c["input"] for c in cards)
    for inp in INPUTS:
        print(f"{inp} {counts[inp]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
