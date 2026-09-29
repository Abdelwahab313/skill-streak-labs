"""Validator rules over the question document (research.md section 1, ported from validate_content.py
and build_content.py with the same thresholds).

Errors and warnings are strings starting with the question or lesson id and naming the rule. Nothing
here raises for a content failure; only a document that is not a mapping raises DocError.
"""
import json
import re
from collections import Counter

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

import bank_doc
from bank_doc import DocError, FORMATS, LAUNCH_FORMATS

SCHEMA_DIR = bank_doc.ROOT / "content" / "schema"
SCENARIO_TRACKS = {"backend-engineering", "frontend-engineering", "sre"}
META_REQUIRED = ["id", "format", "difficulty", "tags", "source", "last_verified", "status"]
HANDS_ON = {"tap-line", "parsons", "trace-state", "scheduler", "make-it-break", "min-edit"}
TOOL_OUTPUT = {"compiler-says", "read-the-output"}
NO_VERIFIED_OUTPUT = {"fill-blank", "parsons", "scheduler", "tap-line", "make-it-break", "review-diff", "critique",
                      "compiler-says", "trace-state"}
# Formats whose grading is fixed by the format, so `answer.text` sits next to key/line/sequence.
FIXED_GRADING = {"order-steps", "parsons", "review-diff", "same-or-not", "tap-line", "case-file"}
VERDICTS = {"fits", "wins when", "breaks at"}

# Required sections per format beyond stem, answer and reveal.why (validate_content.FORMATS in doc keys).
SECTIONS = {
    "mcq": ["choices.options", "reveal.why_not"],
    "predict-output": ["body.code"],
    "fill-blank": ["body.code"],
    "debug-snippet": ["body.code", "choices.options", "reveal.why_not"],
    "order-steps": ["choices.steps"],
    "cloze-config": ["body.config"],
    "what-breaks": ["body.scenario", "choices.options", "reveal.why_not"],
    "command-recall": [],
    "predict-run": ["body.code", "reveal.verified_output"],
    "tap-line": ["body.code", "body.bug"],
    "parsons": ["body.lines", "body.decoys"],
    "compiler-says": ["body.code", "body.output"],
    "read-the-output": ["body.output", "choices.options", "reveal.why_not"],
    "trace-state": ["body.code", "body.frames"],
    "scheduler": ["body.goroutines", "body.goal"],
    "make-it-break": ["body.code", "body.goal"],
    "min-edit": ["body.code", "body.expected", "reveal.verified_output"],
    "review-diff": ["body.diff", "choices.comments", "reveal.why_not"],
    "same-or-not": ["body.code_a", "body.code_b", "reveal.verified_output"],
    "version-shift": ["choices.options", "reveal.why_not"],
    "critique": ["choices.explanations"],
    "case-file": ["body.scenario"],
}

# level -> (max mcq, min hands-on, min trap, min tool, min review-diff,
#           exact case-file, min variant families, min distinct formats)
QUOTAS_V2 = {
    "L1": (4, 6, 2, 1, 0, 0, 4, 5),
    "L2": (4, 6, 3, 1, 1, 1, 4, 6),
    "L3": (3, 6, 3, 2, 2, 1, 4, 7),
    "L4": (3, 5, 3, 3, 2, 1, 3, 7),
    "BR": (2, 3, 3, 1, 2, 1, 0, 4),
}


# ---------------------------------------------------------------- helpers

def _dict(x):
    return x if isinstance(x, dict) else {}


def _has(view, path):
    """`stem` / `answer` / `body.code`-style presence: the value exists and is non-empty."""
    head, _, tail = path.partition(".")
    value = view.get(head)
    return bool(_dict(value).get(tail)) if tail else bool(value)


def _flat(blocks):
    """Every string of a Blocks value joined and whitespace-normalised (what option_lines measured)."""
    parts = []
    for b in blocks if isinstance(blocks, list) else []:
        b = _dict(b)
        if b.get("type") in ("p", "code"):
            parts.append(str(b.get("text", "")))
        elif b.get("type") == "ul":
            parts += [str(i) for i in b.get("items") or []]
        elif b.get("type") == "table":
            parts += [str(c) for c in b.get("header") or []] + [str(c) for r in b.get("rows") or [] for c in r]
    return " ".join(" ".join(parts).split())


def _options(view):
    """The lettered items key balance is measured on: options, or comments for review-diff."""
    choices = _dict(view.get("choices"))
    return choices.get("comments") if view.get("format") == "review-diff" else choices.get("options")


def _lettered(items, letters):
    return isinstance(items, dict) and sorted(items) == list(letters)


def _key(view):
    return _dict(view.get("answer")).get("key")


def _lens(options):
    return {l: len(_flat(o)) for l, o in options.items()}


def _spread(lens):
    return min(lens.values()) < 0.7 * max(lens.values())


def _prose_errors(obj, qid, path="$"):
    """Every prose string (p text, ul items, table cells) decodes; code block text is not prose."""
    errors = []
    if isinstance(obj, dict):
        t = obj.get("type")
        if t in ("p", "ul", "table"):
            texts = [obj.get("text")] if t == "p" else obj.get("items") or [] if t == "ul" else \
                list(obj.get("header") or []) + [c for r in obj.get("rows") or [] for c in r]
            for s in texts:
                try:
                    if isinstance(s, str):
                        bank_doc.decode_prose(s)
                except DocError as e:
                    errors.append(f"{qid}: {path}: {e}")
            return errors
        for k, v in obj.items():
            errors += _prose_errors(v, qid, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            errors += _prose_errors(v, qid, f"{path}[{i}]")
    return errors


def _sequence_errors(qid, view, prefix=""):
    seq = _dict(view.get("answer")).get("sequence")
    steps = _dict(_dict(view.get("choices")).get("steps"))
    if isinstance(seq, str) and sorted(seq.split(", ")) != sorted(steps):
        return [f"{qid}: {prefix}sequence {seq} is not a permutation of steps {sorted(steps)}"]
    return []


def _launch_errors(qid, fmt, launch):
    if fmt in LAUNCH_FORMATS:
        return [f"{qid}: Launch on an item already in a launch format"]
    lf = launch.get("format")
    if lf not in LAUNCH_FORMATS:
        return [f"{qid}: Launch format must be one of {sorted(LAUNCH_FORMATS)}, got `{lf}`"]
    options = _dict(launch.get("choices")).get("options")
    required = ["stem", "answer"] + SECTIONS[lf] + (["reveal.why_not"] if options is not None else [])
    errors = [f"{qid}: Launch {lf} missing `{path.rpartition('.')[2]}`" for path in dict.fromkeys(required)
              if not _has(launch, path)]
    if options is not None:
        if not _lettered(options, "ABCD"):
            errors.append(f"{qid}: Launch expected 4 options A-D")
        elif _key(launch) not in options:
            errors.append(f"{qid}: Launch cannot read key letter from Answer")
    return errors + _sequence_errors(qid, launch, "Launch ")


def _bundle_view(q):
    """What the launch app shows: the question itself, its launch rendition, or nothing."""
    return q if q.get("format") in LAUNCH_FORMATS else _dict(q.get("launch")) or None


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


def _balance(live, view_fn, v2):
    keys, longest, option_items = Counter(), 0, 0
    for q in live:
        view = view_fn(q)
        options = _options(view) if view else None
        k = _key(view) if view else None
        if not _lettered(options, "ABCD") or k not in options:
            continue
        option_items += 1
        keys[k] += 1
        lens = _lens(options)
        longest += lens[k] > max(v for l, v in lens.items() if l != k)
    return key_balance_errors(keys, longest, option_items, v2)


# ---------------------------------------------------------------- schema

_VALIDATORS = {}


def _validator(fmt):
    if fmt not in _VALIDATORS:
        defs = json.loads((SCHEMA_DIR / "defs.json").read_text())
        schema = json.loads((SCHEMA_DIR / f"{fmt}.json").read_text())
        registry = Registry().with_resource(defs["$id"], Resource.from_contents(defs))
        _VALIDATORS[fmt] = Draft202012Validator(schema, registry=registry)
    return _VALIDATORS[fmt]


def _json_path(parts):
    out = ""
    for p in parts:
        out += f"[{p}]" if isinstance(p, int) else f".{p}" if out else str(p)
    return out or "$"


def schema_errors(q):
    """The format's JSON Schema (content/schema/<format>.json plus defs.json), one line per violation."""
    if not isinstance(q, dict):
        raise DocError("question must be a mapping")
    qid, fmt = q.get("id") or "?", q.get("format")
    if fmt not in FORMATS:
        return [f"{qid}: unknown format `{fmt}`"]
    payload = {k: v for k, v in q.items() if k not in bank_doc.BOOKKEEPING}  # rows read back carry sha256 etc.
    found = sorted(_validator(fmt).iter_errors(payload), key=lambda e: _json_path(e.absolute_path))
    return [f"{qid}: {_json_path(e.absolute_path)}: {e.message}" for e in found]


# ---------------------------------------------------------------- per question

def question_errors(q, lesson):
    """(errors, warnings) of the per-question rules; `lesson` supplies track, level and schema_version."""
    if not isinstance(q, dict):
        raise DocError("question must be a mapping")
    errors, warnings = [], []
    qid, fmt = q.get("id") or "?", q.get("format")
    v2 = lesson.get("schema_version") == 2
    level = lesson.get("level")
    body, choices, answer, reveal = (_dict(q.get(k)) for k in ("body", "choices", "answer", "reveal"))
    for f in META_REQUIRED:
        if not q.get(f):
            errors.append(f"{qid}: missing meta `{f}`")
    try:
        bank_doc.check_chars(q)
    except DocError as e:
        errors.append(f"{qid}: {e}")
    errors += _prose_errors(q, qid)
    if fmt not in FORMATS:
        errors.append(f"{qid}: unknown format `{fmt}`")
        return errors, warnings

    scenario = lesson.get("track") in SCENARIO_TRACKS and fmt in {"mcq", "what-breaks"}
    for path in ["stem", "answer", "reveal.why"] + SECTIONS[fmt]:
        if scenario and path == "reveal.why_not":
            path = "reveal.tradeoffs"
        if not _has(q, path):
            errors.append(f"{qid}: {fmt} missing `{path.rpartition('.')[2]}`")

    tradeoffs = reveal.get("tradeoffs")
    if tradeoffs is not None:
        k = _key(q)
        verdicts = {l: _dict(item).get("verdict") for l, item in _dict(tradeoffs).items()}
        wins = sum(v == "wins when" for v in verdicts.values())
        need = 2 if level in {"L3", "L4", "BR"} else 1
        if sorted(verdicts) != list("ABCD") or not all(v in VERDICTS for v in verdicts.values()):
            errors.append(f"{qid}: Tradeoffs needs A-D, each starting `fits`, `wins when` or `breaks at`")
        elif [l for l, v in verdicts.items() if v == "fits"] != [k]:
            errors.append(f"{qid}: Tradeoffs `fits` must be the key {k} and only the key")
        elif "accept:" not in _flat(tradeoffs[k].get("text")):
            errors.append(f"{qid}: Tradeoffs `fits` must name its cost after `accept:`")
        elif wins < need:
            errors.append(f"{qid}: Tradeoffs has {wins} `wins when`, needs {need}")

    if fmt == "case-file" and not 3 <= len(q.get("case_steps") or []) <= 5:
        errors.append(f"{qid}: case-file needs 3-5 case_steps")
    if fmt == "same-or-not":
        first = _flat((answer.get("text") or [])[:1]).strip("` ")
        m = re.match(r"(same|different)", first, re.I)
        if not m:
            errors.append(f"{qid}: same-or-not answer must start with `same` or `different`")
        elif answer.get("same") != (m.group(1).lower() == "same"):
            errors.append(f"{qid}: same-or-not `answer.same` disagrees with the answer text")

    options = _options(q)
    if options is not None:
        if not _lettered(options, "ABCD"):
            errors.append(f"{qid}: expected 4 options A-D, parsed {len(_dict(options))}")
        elif _key(q) not in options:
            errors.append(f"{qid}: cannot read key letter from Answer")
        elif v2 and _spread(_lens(options)):
            warnings.append(f"{qid}: option lengths {sorted(_lens(options).values())} exceed ±30% spread")
    if fmt == "critique":
        explanations = choices.get("explanations")
        if not _lettered(explanations, "ABC"):
            errors.append(f"{qid}: expected 3 explanations A-C, parsed {len(_dict(explanations))}")
        elif _key(q) not in explanations:
            errors.append(f"{qid}: cannot read key letter from Answer")

    if v2:
        if not q.get("title"):
            errors.append(f"{qid}: missing `title`")
        intent = q.get("intent") or []
        if not intent or not set(intent) <= set(bank_doc.INTENTS):
            errors.append(f"{qid}: `intent` must be a non-empty subset of {sorted(bank_doc.INTENTS)}")
        if not reveal.get("handle"):
            errors.append(f"{qid}: missing `handle`")
        elif len(_flat(reveal["handle"]).split()) > 12:
            warnings.append(f"{qid}: Handle over 12 words")
        if (body.get("code") or body.get("code_a")) and fmt not in NO_VERIFIED_OUTPUT and not reveal.get("verified_output"):
            errors.append(f"{qid}: code item without `verified_output`")

    launch = _dict(q.get("launch"))
    if launch:
        errors += _launch_errors(qid, fmt, launch)
        lo = _dict(launch.get("choices")).get("options")
        if v2 and _lettered(lo, "ABCD") and _key(launch) in lo and _spread(_lens(lo)):
            warnings.append(f"{qid}: Launch option lengths {sorted(_lens(lo).values())} exceed ±30% spread")

    if "accepted" in answer and not (answer["accepted"] and all(isinstance(a, str) and a for a in answer["accepted"])):
        errors.append(f"{qid}: no accepted value")
    errors += _sequence_errors(qid, q)
    if "key" in answer and "text" in answer and fmt not in FIXED_GRADING:
        errors.append(f"{qid}: key grading carries no answer text")
    if fmt == "order-steps" and "sequence" not in answer:
        errors.append(f"{qid}: order-steps needs `answer.sequence`")
    if fmt == "tap-line" and "line" not in answer:
        errors.append(f"{qid}: tap-line needs `answer.line`")
    if fmt == "review-diff" and not ("line" in answer and "key" in answer):
        errors.append(f"{qid}: review-diff needs `answer.line` and `answer.key`")
    if fmt in ("fill-blank", "cloze-config") and not answer.get("accepted"):
        errors.append(f"{qid}: {fmt} needs `answer.accepted`")
    if fmt == "version-shift" and not q.get("min_version"):
        errors.append(f"{qid}: version-shift needs `min_version`")
    if lesson.get("status") == "planned" and q.get("status") == "verified":
        errors.append(f"{qid}: lesson {lesson.get('id')} is planned; questions stay `draft` until the lesson is `drafted`")
    return errors, warnings


# ---------------------------------------------------------------- per lesson

def lesson_errors(lesson, questions):
    """(errors, warnings) of the lesson quotas over `questions`, the whole lesson; retired ones are ignored."""
    lid = lesson.get("id") or "?"
    v2 = lesson.get("schema_version") == 2
    level = lesson.get("level")
    live = [q for q in questions if isinstance(q, dict) and q.get("status") != "retired"]
    if lesson.get("status") == "planned":
        return [], []  # authoring in progress; the quotas apply when `bank.py lesson` flips it to drafted
    errors = []
    lo, hi = (16, 24) if v2 else (8, 15)
    if not lo <= len(live) <= hi:
        errors.append(f"{lid}: {len(live)} questions outside the {lo}-{hi} band for schema {2 if v2 else 1}")

    errors += [f"{lid}: {e}" for e in _balance(live, lambda q: q, v2)]
    if any(q.get("launch") for q in live):
        errors += [f"{lid}: bundle view: {e}" for e in _balance(live, _bundle_view, v2)]

    if v2:
        ids = {q.get("id") for q in live}
        for q in live:
            if q.get("variant_of") and q["variant_of"] not in ids:
                errors.append(f"{q.get('id')}: variant-of points to unknown id {q['variant_of']}")

    if lesson.get("track") in SCENARIO_TRACKS:
        fmts = Counter(q.get("format") for q in live)
        opt = fmts["mcq"] + fmts["what-breaks"]
        evidence = fmts["debug-snippet"] + fmts["cloze-config"] + fmts["predict-output"]
        if opt * 3 > len(live) * 2:
            errors.append(f"{lid}: option items {opt}/{len(live)} > two thirds")
        if evidence < 2:
            errors.append(f"{lid}: evidence items {evidence} < 2")
        if fmts["order-steps"] < 1:
            errors.append(f"{lid}: no order-steps item")

    if v2 and level in QUOTAS_V2:
        mx_mcq, mn_hands, mn_trap, mn_tool, mn_rd, ex_case, mn_var, mn_fmt = QUOTAS_V2[level]
        base = [q for q in live if not q.get("variant_of")]
        fmts = Counter(q.get("format") for q in base)
        hands = sum(fmts[f] for f in HANDS_ON) + sum(
            1 for q in base if q.get("format") == "predict-run" and "options" not in _dict(q.get("choices")))
        traps = sum(1 for q in live if q.get("trap") is True)
        families = {q["variant_of"] for q in live if q.get("variant_of")}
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
        errors += [f"{lid}: {msg}" for ok, msg in checks if not ok]
        for intent in bank_doc.INTENTS:
            n = sum(1 for q in live if intent in (q.get("intent") or []))
            if n < 4:
                errors.append(f"{lid}: intent `{intent}` on {n} items < 4")
    return errors, []


def check_lesson(lesson, questions):
    """What `put` and `publish` run: schema and question rules per live question, then the lesson quotas."""
    errors, warnings = [], []
    for q in questions:
        if not isinstance(q, dict):
            raise DocError("question must be a mapping")
        if q.get("status") == "retired":
            continue
        e, w = question_errors(q, lesson)
        errors += schema_errors(q) + e
        warnings += w
    e, w = lesson_errors(lesson, questions)
    return errors + e, warnings + w


# ---------------------------------------------------------------- bank-wide

def bank_errors(lessons, questions):
    """Cross-document rules: unique ids, `also` and `variant_of` targets exist, every lesson and track exists."""
    errors = []
    lesson_ids = {l.get("id") for l in lessons}
    tracks = {l.get("track") for l in lessons}
    ids = Counter(q.get("id") for q in questions)
    reported = set()
    for q in questions:
        qid = q.get("id")
        if ids[qid] > 1 and qid not in reported:
            reported.add(qid)
            errors.append(f"{qid}: duplicate question id ({ids[qid]} documents)")
        for target in q.get("also") or []:
            if target not in lesson_ids:
                errors.append(f"{qid}: also points to unknown lesson {target}")
        if q.get("variant_of") and q["variant_of"] not in ids:
            errors.append(f"{qid}: variant_of points to unknown id {q['variant_of']}")
        lid = q.get("lesson_id")
        if lid not in lesson_ids:
            errors.append(f"{qid}: lesson {lid} does not exist")
        try:
            track = bank_doc.parse_lesson_id(lid)[0]
        except DocError:
            track = None
        if track not in tracks:
            errors.append(f"{qid}: track {track} does not exist")
    return errors
