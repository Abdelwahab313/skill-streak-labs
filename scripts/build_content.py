#!/usr/bin/env python3
"""Build apps/mobile/assets/content.json from content/.

Contract: specs/1-mvp/001-daily-loop/contracts/content-bundle.md
Usage: build_content.py [content_dir]   (default: content/)
Runs validate_content.py first and exits non-zero if it fails.
"""
import datetime
import json
import os
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import validate_content as vc

ROOT = vc.ROOT
OUT = ROOT / "apps" / "mobile" / "assets" / "content.json"
LESSON_FILE = re.compile(r".+-(L\d|BR)-\d\d-")
OPTION_FORMATS = {"mcq", "what-breaks", "debug-snippet"}
TYPED_FORMATS = {"fill-blank", "cloze-config"}
LAUNCH_FORMATS = vc.LAUNCH_FORMATS
INPUTS = ["options", "order", "typed", "reveal"]
LEVELS = ["L1", "L2", "L3", "L4", "BR"]
SPAN = re.compile(r"`([^`\n]+)`")
ACCEPTED_CLAUSE = re.compile(r"\(accepted:\s*((?:`[^`]*`|[^`)])*)\)")
ORDER_KEY = re.compile(r"[A-Z](?:, [A-Z])+")

FENCE = re.compile(r"^```(\S*)\s*$")
BULLET = re.compile(r"^- (.*)$")
UNMAPPED_START = re.compile(r"^(#|>|\||\* |\+ |\d+[.)] |<)")
CODE_SPAN = re.compile(r"(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)")
LINK = re.compile(r"\[([^\]]+)\]\([^)]+\)")
BOLD = re.compile(r"\*\*(.+?)\*\*")
# `*` may emphasize inside a word (non-preempt*ing*); `COUNT(*)` and `log* n` stay literal.
ITALIC_STAR = re.compile(r"(?<!\*)\*(?=[^\s*)])(.+?)(?<=[^\s*(])\*(?!\*)")
# `_` never touches runs of underscores, so `____` blanks and `__hash__` stay literal.
ITALIC_UNDERSCORE = re.compile(r"(?<![\w_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w_])")
ITEM = r"^- ({letters})\) (.*?)(?=^- (?:{letters})\) |\Z)"


class BuildError(Exception):
    pass


def normalize(s):
    return " ".join(s.split())


def spans(qid, text):
    """Inline markdown to spans: code spans kept verbatim, emphasis and links flattened to text."""
    codes = []

    def stash(m):
        code = m.group(2)
        if len(code) > 2 and code.startswith(" ") and code.endswith(" "):
            code = code[1:-1]
        codes.append(code)
        return f"\0{len(codes) - 1}\0"

    text = CODE_SPAN.sub(stash, text)
    if "`" in text:
        raise BuildError(f"{qid}: unmatched backtick in {text[:60]!r}")
    for rx in (LINK, BOLD, ITALIC_STAR, ITALIC_UNDERSCORE):
        text = rx.sub(r"\1", text)
    out = []
    for i, part in enumerate(text.split("\0")):
        if i % 2:
            out.append({"c": codes[int(part)]})
        elif part:
            out.append({"t": part})
    return out


def joined(lines):
    return " ".join(line.strip() for line in lines)


def blocks(qid, text):
    lines = text.strip("\n").splitlines()
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
        elif m := FENCE.match(line):
            end = next((j for j in range(i + 1, len(lines)) if lines[j].rstrip() == "```"), None)
            if end is None:
                raise BuildError(f"{qid}: unclosed code fence")
            out.append({"code": "\n".join(lines[i + 1:end]), "lang": m.group(1)})
            i = end + 1
        elif BULLET.match(line):
            items = []
            while i < len(lines) and (BULLET.match(lines[i]) or lines[i].startswith("  ")):
                if lines[i].lstrip().startswith("```"):
                    raise BuildError(f"{qid}: code fence inside a list item")
                if m := BULLET.match(lines[i]):
                    items.append([m.group(1)])
                else:
                    items[-1].append(lines[i])
                i += 1
            out.append({"ul": [spans(qid, joined(item)) for item in items]})
        elif UNMAPPED_START.match(line):
            raise BuildError(f"{qid}: unmapped markdown {line[:40]!r}")
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not FENCE.match(lines[i]) and not BULLET.match(lines[i]):
                para.append(lines[i])
                i += 1
            out.append({"p": spans(qid, joined(para))})
    return out


def items(qid, text, letters):
    """`- A) …` items as {letter: [Block]}, one paragraph each."""
    found = {}
    for m in re.finditer(ITEM.format(letters=letters), text, re.S | re.M):
        if "```" in m.group(2):
            raise BuildError(f"{qid}: code fence inside item {m.group(1)}")
        found[m.group(1)] = [{"p": spans(qid, joined(m.group(2).strip().splitlines()))}]
    return found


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


def card_for(fm, lesson_id, q):
    meta, sec, qid = q["meta"], q["sections"], q["id"]
    fmt = meta["format"]
    inp = input_for(fmt, sec)
    card = {
        "id": qid,
        "track": fm["skill"],
        "level": fm["level"],
        "lesson": int(re.search(r"-(?:L\d|BR)-(\d\d)-", lesson_id).group(1)),
        "q": int(re.search(r"-q(\d+)", qid).group(1)),
        "format": fmt,
        "input": inp,
    }
    if meta.get("intent"):
        card["intent"] = meta["intent"]
    if fm.get("schema") == "2":
        card["title"] = meta["title"].strip('"')
    card["stem"] = blocks(qid, sec["Stem"])
    code = sec.get("Code") or sec.get("Config") or sec.get("Scenario")
    if code:
        card["code"] = blocks(qid, code)
    if inp == "options":
        opts = items(qid, sec["Options"], "[A-D]")
        card["options"] = [opts[k] for k in "ABCD" if k in opts]
    card["answer"] = answer_for(qid, fmt, inp, sec["Answer"])
    if inp == "order":
        steps = items(qid, sec["Steps"], "[A-Z]")
        if sorted(card["answer"]["key"].split(", ")) != sorted(steps):
            raise BuildError(f"{qid}: key {card['answer']['key']} is not a permutation of steps {list(steps)}")
        card["steps"] = list(steps.values())
    if inp in ("typed", "reveal"):
        card["answer"]["reveal"] = blocks(qid, sec["Answer"])
    card["why"] = blocks(qid, sec["Why"])
    for field, name in (("whyNot", "Why not"), ("handle", "Handle")):
        if name in sec:
            card[field] = blocks(qid, sec[name])
    if "Tradeoffs" in sec:
        verdicts = items(qid, sec["Tradeoffs"], "[A-D]")
        if sorted(verdicts) != list("ABCD"):
            raise BuildError(f"{qid}: Tradeoffs needs one item per option A-D")
        card["tradeoffs"] = [
            {"verdict": vc.VERDICT.match(sec_line).group(1), "text": verdicts[k]}
            for k, sec_line in sorted(vc.option_lines(sec["Tradeoffs"]).items())]
    if meta.get("also"):
        card["also"] = meta["also"]
    for kind, name in (("deeper", "Deeper"), ("probe", "Probe")):
        if name in sec:
            card["deeper"] = blocks(qid, sec[name])
            card["deeperKind"] = kind
    return card


def lesson_cards(path):
    text = path.read_text()
    fm = vc.parse_frontmatter(text)
    lesson_id = fm.get("lesson", path.stem)
    return [card_for(fm, lesson_id, view) for q in vc.parse_questions(text, lesson_id)
            if q["meta"].get("status") == "verified" and (view := vc.bundle_view(q))]


def expected_count(lessons):
    """Verified questions in a launch format or with a `### Launch` rendition, counted from the raw
    yaml blocks and headings rather than the parsed questions."""
    n = 0
    for p in lessons:
        for block, body in re.findall(r"^```yaml\n(.*?)\n```(.*?)(?=^## |\Z)", p.read_text(), re.S | re.M):
            fmt = re.search(r"^format:\s*(\S+)", block, re.M)
            status = re.search(r"^status:\s*(\S+)", block, re.M)
            shown = fmt and (fmt.group(1) in LAUNCH_FORMATS or re.search(r"^### Launch\s*$", body, re.M))
            n += bool(shown and status and status.group(1) == "verified")
    return n


def check_invariants(cards, expected):
    problems = []
    if len(cards) != expected:
        problems.append(f"{len(cards)} cards but {expected} verified questions with a launch view")
    dupes = [i for i, n in Counter(c["id"] for c in cards).items() if n > 1]
    if dupes:
        problems.append(f"duplicate ids {dupes[:5]}")
    for c in cards:
        a = c["answer"]
        if c["input"] == "options" and (len(c["options"]) != 4 or a["key"] not in "ABCD"):
            problems.append(f"{c['id']}: needs 4 options and a key in A-D")
        if c["input"] == "typed" and not (a["accepted"] and all(a["accepted"])):
            problems.append(f"{c['id']}: no accepted value")
    return problems


def main(argv):
    check_only = argv[:1] == ["--check"]
    if check_only:
        # Convert the given lessons, held tracks included, without writing the bundle.
        lessons = [Path(p).resolve() for p in argv[1:]]
    else:
        content_dir = Path(argv[0]) if argv else ROOT / "content"
        # Scenario tracks, sql and appsec stay out of the launch bundle until the MVP checkpoint (ADR-0003, ADR-0009).
        held = {"backend-engineering", "frontend-engineering", "sre", "sql", "appsec"}
        # Retired tracks (ADR-0003 retire-on-rot) leave the bundle; the app then ignores them.
        retired: set[str] = set()
        lessons = sorted(p for p in content_dir.glob("*/*.md")
                         if LESSON_FILE.match(p.name) and p.parent.name not in held | retired)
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
    problems = check_invariants(cards, expected_count(lessons))
    if problems:
        print("build failed:", *problems, sep="\n  ", file=sys.stderr)
        return 1
    if check_only:
        print(f"{len(cards)} cards convert")
        return 0
    cards.sort(key=lambda c: (c["track"], LEVELS.index(c["level"]), c["lesson"], c["q"]))
    sha = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"],
                         capture_output=True, text=True, check=True).stdout.strip()
    bundle = {
        "version": f"{datetime.date.today().isoformat()}.{sha}",
        "tracks": sorted({c["track"] for c in cards}),
        "cards": cards,
    }
    OUT.write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(cards)} cards")
    print(f"{OUT.stat().st_size} bytes {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
