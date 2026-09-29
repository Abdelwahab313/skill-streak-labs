#!/usr/bin/env python3
"""Validate SkillStreak lesson files against content/SCHEMA.md and AUTHORING.md.

Usage: validate_content.py [paths...]   (default: every lesson under content/)
Exit code 1 when any lesson has an error. Warnings never fail the run.
"""
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"

CORE = ["Stem", "Answer", "Why"]
FORMATS = {
    "mcq": ["Options", "Why not"],
    "predict-output": ["Code"],
    "fill-blank": ["Code"],
    "debug-snippet": ["Code", "Options", "Why not"],
    "order-steps": ["Steps"],
    "cloze-config": ["Config"],
    "what-breaks": ["Scenario", "Options", "Why not"],
    "command-recall": [],
    "predict-run": ["Code", "Verified-output"],
    "tap-line": ["Code", "Bug"],
    "parsons": ["Lines", "Decoys"],
    "compiler-says": ["Code", "Output"],
    "read-the-output": ["Output", "Options", "Why not"],
    "trace-state": ["Code", "Frames"],
    "scheduler": ["Goroutines", "Goal"],
    "make-it-break": ["Code", "Goal"],
    "min-edit": ["Code", "Expected", "Verified-output"],
    "review-diff": ["Diff", "Comments", "Why not"],
    "same-or-not": ["Code A", "Code B", "Verified-output"],
    "version-shift": ["Options", "Why not"],
    "critique": ["Explanations"],
    "case-file": ["Scenario"],
}
LAUNCH_FORMATS = {"mcq", "what-breaks", "debug-snippet", "fill-blank", "cloze-config",
                  "predict-output", "order-steps", "command-recall"}
# Parent sections a `### Launch` rendition reuses unless it overrides them.
LAUNCH_INHERITS = ["Why", "Handle", "Deeper", "Probe", "Verified-output"]
HANDS_ON = {"tap-line", "parsons", "trace-state", "scheduler", "make-it-break", "min-edit"}
TOOL_OUTPUT = {"compiler-says", "read-the-output"}
META_REQUIRED = ["id", "format", "difficulty", "tags", "source", "last-verified", "status"]
INTENTS = {"learn", "refresh", "polish"}
SCENARIO_SKILLS = {"backend-engineering", "frontend-engineering", "sre"}
VERDICT = re.compile(r"(fits|wins when|breaks at)\b")
LESSON_IDS = {p.stem for p in CONTENT.glob("*/*.md")}

# level -> (max mcq, min hands-on, min trap, min tool, min review-diff,
#           exact case-file, min variant families, min distinct formats)
QUOTAS_V2 = {
    "L1": (4, 6, 2, 1, 0, 0, 4, 5),
    "L2": (4, 6, 3, 1, 1, 1, 4, 6),
    "L3": (3, 6, 3, 2, 2, 1, 4, 7),
    "L4": (3, 5, 3, 3, 2, 1, 3, 7),
    "BR": (2, 3, 3, 1, 2, 1, 0, 4),
}


def parse_frontmatter(text):
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not m:
        return {}
    fm = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith(" "):
            k, v = line.split(":", 1)
            fm[k.strip()] = v.split("#")[0].strip().strip('"')
    return fm


def parse_yaml_block(block):
    meta = {}
    for line in block.splitlines():
        if ":" not in line or line.startswith(" "):
            continue
        k, v = line.split(":", 1)
        v = v.strip()
        if v.startswith("[") and v.endswith("]"):
            v = [x.strip() for x in v[1:-1].split(",") if x.strip()]
        meta[k.strip()] = v
    return meta


def parse_questions(text, lesson_id):
    parts = re.split(rf"^## ({re.escape(lesson_id)}-q\d+[a-z0-9-]*)\s*$", text, flags=re.M)
    questions = []
    for i in range(1, len(parts), 2):
        qid, body = parts[i], parts[i + 1]
        ym = re.search(r"```yaml\n(.*?)\n```", body, re.S)
        meta = parse_yaml_block(ym.group(1)) if ym else {}
        questions.append({"id": qid, "meta": meta, "sections": split_sections(body)})
    return questions


def split_sections(body, prefix="### "):
    """Headings outside code fences; tool output inside a fence may contain `### ` lines."""
    sections, name, buf, fence = {}, None, [], False
    for line in body.splitlines(keepends=True):
        if line.startswith("```"):
            fence = not fence
        if not fence and line.startswith(prefix):
            if name is not None:
                sections[name] = "".join(buf).strip()
            name, buf = line[len(prefix):].strip(), []
        elif name is not None:
            buf.append(line)
    if name is not None:
        sections[name] = "".join(buf).strip()
    return sections


def launch_view(q):
    """A non-launch item's `### Launch` rendition, as a question in its launch format with the same id."""
    subs = split_sections(q["sections"]["Launch"], "#### ")
    fmt = subs.pop("Format", "").strip("` \n")
    sec = {s: q["sections"][s] for s in LAUNCH_INHERITS if s in q["sections"]} | subs
    return {"id": q["id"], "meta": {**q["meta"], "format": fmt}, "sections": sec}


def bundle_view(q):
    """What the launch app shows for a question: itself, its Launch rendition, or nothing."""
    if q["meta"].get("format") in LAUNCH_FORMATS:
        return q
    return launch_view(q) if "Launch" in q["sections"] else None


def check_launch(q):
    qid, view = q["id"], launch_view(q)
    fmt, sec = view["meta"]["format"], view["sections"]
    if q["meta"].get("format") in LAUNCH_FORMATS:
        return [f"{qid}: `### Launch` on an item already in a launch format"]
    if fmt not in LAUNCH_FORMATS:
        return [f"{qid}: Launch `#### Format` must be one of {sorted(LAUNCH_FORMATS)}, got `{fmt}`"]
    errors = [f"{qid}: Launch {fmt} missing `#### {s}`"
              for s in CORE + FORMATS[fmt] + (["Why not"] if "Options" in sec else []) if s not in sec]
    if "Options" in sec:
        if len(option_lines(sec["Options"])) != 4:
            errors.append(f"{qid}: Launch expected 4 options A-D")
        elif not key_letter(fmt, sec.get("Answer", "")):
            errors.append(f"{qid}: Launch cannot read key letter from `#### Answer`")
    return errors


def option_lines(section_text):
    opts = {}
    for m in re.finditer(r"^- ([A-D])\) (.*?)(?=^- [A-D]\)|\Z)", section_text, re.S | re.M):
        opts[m.group(1)] = " ".join(m.group(2).split())
    return opts


def key_letter(fmt, answer):
    answer = answer.strip().strip("`")
    if fmt == "review-diff":
        m = re.search(r"\b([A-D])\b\s*$", answer.splitlines()[0]) if answer else None
        return m.group(1) if m else None
    return answer[0] if answer[:1] in "ABCD" and (len(answer) == 1 or not answer[1].isalnum()) else None


def key_balance_errors(keys, longest, option_items, v2):
    if not option_items:
        return []
    errors = []
    max_share = 0.40 if v2 else 0.50
    max_long = 0.35 if v2 else 0.40
    top, n = keys.most_common(1)[0]
    if n / option_items > max_share:
        errors.append(f"key `{top}` used {n}/{option_items} ({n/option_items:.0%}) > {max_share:.0%}")
    if longest / option_items > max_long:
        errors.append(f"key strictly longest in {longest}/{option_items} ({longest/option_items:.0%}) > {max_long:.0%}")
    return errors


def check_lesson(path):
    errors, warnings = [], []
    text = path.read_text()
    fm = parse_frontmatter(text)
    lesson_id = fm.get("lesson", path.stem)
    level = fm.get("level", "")
    v2 = fm.get("schema") == "2"
    questions = parse_questions(text, lesson_id)
    live = [q for q in questions if q["meta"].get("status") != "retired"]

    if not questions:
        return [f"no questions parsed"], warnings
    if fm.get("question-count") and int(fm["question-count"]) != len(live):
        errors.append(f"question-count {fm['question-count']} but {len(live)} non-retired questions")
    lo, hi = (16, 24) if v2 else (8, 15)
    if not lo <= len(live) <= hi:
        errors.append(f"{len(live)} questions outside the {lo}-{hi} band for schema {2 if v2 else 1}")

    keys, longest, option_items = Counter(), 0, 0
    for q in live:
        meta, sec, qid = q["meta"], q["sections"], q["id"]
        fmt = meta.get("format", "")
        for f in META_REQUIRED:
            if not meta.get(f):
                errors.append(f"{qid}: missing meta `{f}`")
        if fmt not in FORMATS:
            errors.append(f"{qid}: unknown format `{fmt}`")
            continue
        scenario = fm.get("skill") in SCENARIO_SKILLS and fmt in {"mcq", "what-breaks"}
        for s in CORE + FORMATS[fmt]:
            if s == "Why not" and scenario:
                s = "Tradeoffs"
            if s not in sec:
                errors.append(f"{qid}: {fmt} missing `### {s}`")
        if "Tradeoffs" in sec:
            verdicts = {l: VERDICT.match(t) for l, t in option_lines(sec["Tradeoffs"]).items()}
            k = key_letter(fmt, sec.get("Answer", ""))
            wins = sum(1 for m in verdicts.values() if m and m.group(1) == "wins when")
            if len(verdicts) != 4 or not all(verdicts.values()):
                errors.append(f"{qid}: Tradeoffs needs A-D, each starting `fits`, `wins when` or `breaks at`")
            elif [l for l, m in verdicts.items() if m.group(1) == "fits"] != [k]:
                errors.append(f"{qid}: Tradeoffs `fits` must be the key {k} and only the key")
            elif "accept:" not in option_lines(sec["Tradeoffs"])[k]:
                errors.append(f"{qid}: Tradeoffs `fits` must name its cost after `accept:`")
            elif wins < (2 if level in {"L3", "L4", "BR"} else 1):
                errors.append(f"{qid}: Tradeoffs has {wins} `wins when`, needs {2 if level in {'L3', 'L4', 'BR'} else 1}")
        for target in meta.get("also") or []:
            if target not in LESSON_IDS:
                errors.append(f"{qid}: also points to unknown lesson {target}")
        if fmt == "case-file" and len([s for s in sec if s.startswith("Step ")]) < 3:
            errors.append(f"{qid}: case-file needs 3-5 `### Step n` sections")
        if fmt == "same-or-not" and not re.match(r"(same|different)", sec.get("Answer", "").strip("` \n"), re.I):
            errors.append(f"{qid}: same-or-not answer must start with `same` or `different`")

        opts_src = sec.get("Options") or (sec.get("Comments") if fmt == "review-diff" else None)
        if opts_src:
            opts = option_lines(opts_src)
            k = key_letter(fmt, sec.get("Answer", ""))
            if len(opts) != 4:
                errors.append(f"{qid}: expected 4 options A-D, parsed {len(opts)}")
            elif k:
                option_items += 1
                keys[k] += 1
                lens = {l: len(o) for l, o in opts.items()}
                if lens[k] > max(v for l, v in lens.items() if l != k):
                    longest += 1
                if v2 and min(lens.values()) < 0.7 * max(lens.values()):
                    warnings.append(f"{qid}: option lengths {sorted(lens.values())} exceed ±30% spread")
            else:
                errors.append(f"{qid}: cannot read key letter from Answer")

        if v2:
            if not meta.get("title"):
                errors.append(f"{qid}: missing `title`")
            intent = meta.get("intent") or []
            if not intent or not set(intent) <= INTENTS:
                errors.append(f"{qid}: `intent` must be a non-empty subset of {sorted(INTENTS)}")
            if "Handle" not in sec:
                errors.append(f"{qid}: missing `### Handle`")
            elif len(sec["Handle"].split()) > 12:
                warnings.append(f"{qid}: Handle over 12 words")
            if ("Code" in sec or "Code A" in sec) and fmt not in {"fill-blank", "parsons", "scheduler", "tap-line", "make-it-break", "review-diff", "critique", "compiler-says", "trace-state"} and "Verified-output" not in sec:
                errors.append(f"{qid}: code item without `### Verified-output`")
            if meta.get("variant-of") and meta["variant-of"] not in {x["id"] for x in live}:
                errors.append(f"{qid}: variant-of points to unknown id {meta['variant-of']}")

    errors += key_balance_errors(keys, longest, option_items, v2)

    if any("Launch" in q["sections"] for q in live):
        # Key balance as the launch app shows it: native launch items plus Launch renditions.
        keys, longest, option_items = Counter(), 0, 0
        for q in live:
            if "Launch" in q["sections"]:
                errors += check_launch(q)
            view = bundle_view(q)
            opts = option_lines(view["sections"].get("Options", "")) if view else {}
            k = key_letter(view["meta"]["format"], view["sections"].get("Answer", "")) if view else None
            if len(opts) != 4 or not k:
                continue
            option_items += 1
            keys[k] += 1
            lens = {l: len(o) for l, o in opts.items()}
            longest += lens[k] > max(v for l, v in lens.items() if l != k)
            if v2 and view is not q and min(lens.values()) < 0.7 * max(lens.values()):
                warnings.append(f"{q['id']}: Launch option lengths {sorted(lens.values())} exceed ±30% spread")
        errors += [f"bundle view: {e}" for e in key_balance_errors(keys, longest, option_items, v2)]

    if fm.get("skill") in SCENARIO_SKILLS:
        fmts = Counter(q["meta"].get("format") for q in live)
        opt = fmts["mcq"] + fmts["what-breaks"]
        evidence = fmts["debug-snippet"] + fmts["cloze-config"] + fmts["predict-output"]
        if opt * 3 > len(live) * 2:
            errors.append(f"option items {opt}/{len(live)} > two thirds")
        if evidence < 2:
            errors.append(f"evidence items {evidence} < 2")
        if fmts["order-steps"] < 1:
            errors.append("no order-steps item")

    if v2 and level in QUOTAS_V2:
        mx_mcq, mn_hands, mn_trap, mn_tool, mn_rd, ex_case, mn_var, mn_fmt = QUOTAS_V2[level]
        base = [q for q in live if not q["meta"].get("variant-of")]
        fmts = Counter(q["meta"].get("format") for q in base)
        hands = sum(fmts[f] for f in HANDS_ON) + sum(
            1 for q in base if q["meta"].get("format") == "predict-run" and "Options" not in q["sections"])
        traps = sum(1 for q in live if str(q["meta"].get("trap")).lower() == "true")
        families = {q["meta"]["variant-of"] for q in live if q["meta"].get("variant-of")}
        checks = [
            (fmts["mcq"] <= mx_mcq, f"plain mcq {fmts['mcq']} > {mx_mcq}"),
            (hands >= mn_hands, f"hands-on {hands} < {mn_hands}"),
            (traps >= mn_trap, f"traps {traps} < {mn_trap}"),
            (sum(fmts[f] for f in TOOL_OUTPUT) >= mn_tool, f"tool-output items < {mn_tool}"),
            (fmts["review-diff"] >= mn_rd, f"review-diff {fmts['review-diff']} < {mn_rd}"),
            (fmts["case-file"] == ex_case if ex_case else True, f"case-file {fmts['case-file']} != {ex_case}"),
            (len(families) >= mn_var, f"variant families {len(families)} < {mn_var}"),
            (len(fmts) >= mn_fmt, f"distinct formats {len(fmts)} < {mn_fmt}"),
        ]
        errors += [msg for ok, msg in checks if not ok]
        for intent in sorted(INTENTS):
            n = sum(1 for q in live if intent in (q["meta"].get("intent") or []))
            if n < 4:
                errors.append(f"intent `{intent}` on {n} items < 4")
    return errors, warnings


def main(argv):
    paths = [Path(p) for p in argv] or sorted(
        p for p in CONTENT.glob("*/*.md") if re.match(r".+-(L\d|BR)-\d\d-", p.name))
    failed = 0
    for p in paths:
        errors, warnings = check_lesson(p)
        if errors or warnings:
            print(f"{p.relative_to(ROOT) if p.is_absolute() else p}")
            for e in errors:
                print(f"  ERROR {e}")
            for w in warnings:
                print(f"  warn  {w}")
        failed += bool(errors)
    print(f"\n{len(paths) - failed}/{len(paths)} lessons pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
