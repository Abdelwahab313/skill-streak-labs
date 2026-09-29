"""The question document: shape, prose codec, Blocks shorthand, YAML, character rule, hash.

Plan: specs/1-mvp/010-question-bank/plan.md "Question document" and "Change set files".
The canonical form is JSON (what the bank stores in `doc`); YAML is the authoring and review
surface. Nothing here touches a database.
"""
import hashlib
import json
import re
import sys
from io import StringIO
from pathlib import Path

try:
    from ruamel.yaml import YAML
    from ruamel.yaml.comments import CommentedMap
    from ruamel.yaml.scalarstring import LiteralScalarString
except ImportError:  # pragma: no cover
    sys.exit("missing dependency; run: python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt")

ROOT = Path(__file__).resolve().parent.parent

FORMATS = [
    "mcq", "predict-output", "fill-blank", "debug-snippet", "order-steps", "cloze-config", "what-breaks",
    "command-recall", "predict-run", "tap-line", "parsons", "compiler-says", "read-the-output", "trace-state",
    "scheduler", "make-it-break", "min-edit", "review-diff", "same-or-not", "version-shift", "critique", "case-file",
]
LAUNCH_FORMATS = {"mcq", "what-breaks", "debug-snippet", "fill-blank", "cloze-config", "predict-output",
                  "order-steps", "command-recall"}
LEVELS = ["L1", "L2", "L3", "L4", "BR"]
INTENTS = ["learn", "refresh", "polish"]
QUESTION_STATUSES = ["draft", "verified", "retired"]
LESSON_STATUSES = ["planned", "drafted", "verified", "retired"]

BODY_KEYS = ["code", "config", "scenario", "output", "diff", "lines", "decoys", "frames", "goroutines", "goal",
             "expected", "code_a", "code_b", "bug"]
CHOICE_KEYS = ["options", "comments", "explanations", "steps"]
ANSWER_KEYS = ["key", "sequence", "accepted", "line", "same", "text"]
REVEAL_KEYS = ["why", "why_not", "tradeoffs", "handle", "deeper", "probe", "verified_output"]
STEP_KEYS = ["n", "title", "format", "stem"] + BODY_KEYS + CHOICE_KEYS + ["answer"] + REVEAL_KEYS
LAUNCH_KEYS = ["format", "stem", "body", "choices", "answer", "reveal"]
QUESTION_KEYS = ["id", "lesson_id", "format", "status", "title", "difficulty", "intent", "tags", "trap", "variant_of",
                 "min_version", "also", "source", "last_verified", "schema_version",
                 "stem", "body", "choices", "answer", "reveal", "case_steps", "launch"]
LESSON_KEYS = ["id", "track", "domain", "level", "title", "status", "target_q", "schema_version", "version_pin"]
TRACK_KEYS = ["slug", "held", "version_pin", "domain_weights"]
CHANGESET_KEYS = ["id", "author", "reason", "created", "entries"]
ENTRY_KEYS = ["op", "id", "base", "question", "lesson", "track"]
BOOKKEEPING = {"change_set_id", "updated_at", "sha256"}

LESSON_ID = re.compile(r"^([a-z][a-z0-9-]*?)-(L[1-4]|BR)-(\d\d)-([a-z0-9-]+)$")
QUESTION_ID = re.compile(r"^(.+)-q(\d\d)$")
CHANGESET_ID = re.compile(r"^cs-\d{8}-\d{4}-[a-z0-9-]+$")
FORBIDDEN = re.compile("[\r\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u0085  ﻿]")


class DocError(ValueError):
    """A document that cannot be represented or is malformed; the message names the path."""


# ---------------------------------------------------------------- prose codec

def encode_spans(spans):
    """Export spans ([{"t"}, {"c"}]) to one prose string; code spans as CommonMark code spans."""
    out = []
    prev_code = False
    for span in spans:
        if "t" in span:
            if "`" in span["t"]:
                raise DocError(f"text span contains a backtick: {span['t'][:60]!r}")
            out.append(span["t"])
            prev_code = False
        else:
            code = span["c"]
            if prev_code:
                raise DocError(f"two adjacent code spans cannot be encoded: {code[:60]!r}")
            runs = re.findall("`+", code)
            fence = "`" * (max((len(r) for r in runs), default=0) + 1)
            if code.startswith("`") or code.endswith("`") or (
                    code.startswith(" ") and code.endswith(" ") and code.strip()):
                code = f" {code} "
            out.append(f"{fence}{code}{fence}")
            prev_code = True
    return "".join(out)


def decode_prose(text):
    """One prose string to export spans; raises DocError on an unmatched backtick run."""
    spans, pos = [], 0
    for m in re.finditer("`+", text):
        if m.start() < pos:
            continue
        n = m.end() - m.start()
        close = re.compile(f"(?<!`)`{{{n}}}(?!`)").search(text, m.end())
        if not close:
            raise DocError(f"unmatched backtick in {text[:60]!r}")
        if m.start() > pos:
            spans.append({"t": text[pos:m.start()]})
        code = text[m.end():close.start()]
        if code.startswith(" ") and code.endswith(" ") and code.strip():
            code = code[1:-1]
        spans.append({"c": code})
        pos = close.end()
    if pos < len(text):
        spans.append({"t": text[pos:]})
    return spans


# ---------------------------------------------------------------- blocks

def p(text):
    return {"type": "p", "text": text}


def blocks_from_spans(blocks):
    """Bundle/export blocks ({"p": spans}, {"code", "lang"}, {"ul"}, {"table"}) to document blocks."""
    out = []
    for b in blocks:
        if "p" in b:
            out.append(p(encode_spans(b["p"])))
        elif "code" in b:
            out.append({"type": "code", "lang": b["lang"] or None, "text": b["code"]})
        elif "ul" in b:
            out.append({"type": "ul", "items": [encode_spans(item) for item in b["ul"]]})
        elif "table" in b:
            out.append({"type": "table", "header": [encode_spans(c) for c in b["table"]["header"]],
                        "rows": [[encode_spans(c) for c in row] for row in b["table"]["rows"]]})
        else:
            raise DocError(f"unknown span block {list(b)}")
    return out


def blocks_to_spans(blocks):
    """Document blocks to the bundle contract's blocks (001 contracts/content-bundle.md "Block")."""
    out = []
    for b in blocks:
        t = b["type"]
        if t == "p":
            out.append({"p": decode_prose(b["text"])})
        elif t == "code":
            out.append({"code": b["text"], "lang": b["lang"] or ""})
        elif t == "ul":
            out.append({"ul": [decode_prose(item) for item in b["items"]]})
        elif t == "table":
            out.append({"table": {"header": [decode_prose(c) for c in b["header"]],
                                  "rows": [[decode_prose(c) for c in row] for row in b["rows"]]}})
        else:
            raise DocError(f"unknown block type {t!r}")
    return out


def expand_blocks(value, path):
    """Shorthand in: a string is one paragraph; a list may mix strings and block dicts."""
    if isinstance(value, str):
        return [p(value)]
    if not isinstance(value, list):
        raise DocError(f"{path}: expected a string or a list of blocks")
    out = []
    for i, block in enumerate(value):
        if isinstance(block, str):
            out.append(p(block))
        elif isinstance(block, dict):
            out.append(block)
        else:
            raise DocError(f"{path}[{i}]: expected a string or a block")
    return out


def compact_blocks(blocks):
    """Shorthand out: exactly one paragraph becomes a string."""
    if len(blocks) == 1 and isinstance(blocks[0], dict) and blocks[0].get("type") == "p" and set(blocks[0]) == {"type", "text"}:
        return blocks[0]["text"]
    return blocks


def _map_blocks(obj, fn, letters=False):
    if letters:
        return {k: fn(v) for k, v in obj.items()} if isinstance(obj, dict) else obj
    return fn(obj)


def _walk_section(section, fn, path):
    """Apply fn to every Blocks value of a stem/body/choices/answer/reveal group of a question or launch."""
    out = dict(section)
    if "stem" in out:
        out["stem"] = fn(out["stem"], f"{path}stem")
    if "body" in out and isinstance(out["body"], dict):
        out["body"] = {k: fn(v, f"{path}body.{k}") for k, v in out["body"].items()}
    if "choices" in out and isinstance(out["choices"], dict):
        out["choices"] = {k: ({l: fn(v, f"{path}choices.{k}.{l}") for l, v in group.items()} if isinstance(group, dict) else group)
                          for k, group in out["choices"].items()}
    if "answer" in out and isinstance(out["answer"], dict) and "text" in out["answer"]:
        out["answer"] = dict(out["answer"], text=fn(out["answer"]["text"], f"{path}answer.text"))
    if "reveal" in out and isinstance(out["reveal"], dict):
        reveal = {}
        for k, v in out["reveal"].items():
            if k == "tradeoffs" and isinstance(v, dict):
                reveal[k] = {l: (dict(item, text=fn(item["text"], f"{path}reveal.tradeoffs.{l}.text"))
                                 if isinstance(item, dict) and "text" in item else item) for l, item in v.items()}
            else:
                reveal[k] = fn(v, f"{path}reveal.{k}")
        out["reveal"] = reveal
    return out


def _walk_steps(steps, fn):
    out = []
    for i, step in enumerate(steps):
        s = {}
        for k, v in step.items():
            if k in ("n", "title", "format"):
                s[k] = v
            elif k in CHOICE_KEYS and isinstance(v, dict):
                s[k] = {l: fn(t, f"case_steps[{i}].{k}.{l}") for l, t in v.items()}
            else:
                s[k] = fn(v, f"case_steps[{i}].{k}")
        out.append(s)
    return out


def _walk_question(q, fn):
    out = _walk_section(q, fn, "")
    if out.get("case_steps"):
        out["case_steps"] = _walk_steps(out["case_steps"], fn)
    if out.get("launch"):
        out["launch"] = _walk_section(out["launch"], fn, "launch.")
    return out


QUESTION_DEFAULTS = {"title": None, "intent": [], "tags": [], "trap": False, "variant_of": None, "min_version": None,
                     "also": [], "schema_version": 1, "body": {}, "choices": {}, "answer": {}, "reveal": {},
                     "case_steps": None, "launch": None}


def expand_question(q):
    """Input (JSON or YAML, shorthand allowed) to the canonical document: every Blocks value a list of
    block dicts, every optional field present with its default, bookkeeping fields dropped."""
    if not isinstance(q, dict):
        raise DocError("question must be a mapping")
    out = {k: v for k, v in q.items() if k not in BOOKKEEPING}
    for k, default in QUESTION_DEFAULTS.items():
        if out.get(k) is None:
            out[k] = default
    if isinstance(out["also"], list):
        out["also"] = sorted(set(out["also"]))  # the bank stores cross-listings as rows, so order is not content
    if out.get("launch"):
        launch = dict(out["launch"])
        for k in ("body", "choices", "answer", "reveal"):
            launch.setdefault(k, {})
        out["launch"] = launch
    return _walk_question(out, expand_blocks)


def compact_question(q):
    """Canonical document to the authoring form: single paragraphs as strings, defaults omitted."""
    out = _walk_question(q, lambda blocks, path: compact_blocks(blocks))
    for k, default in QUESTION_DEFAULTS.items():
        if k in out and out[k] == default and k not in ("answer", "reveal"):
            del out[k]
    return out


# ---------------------------------------------------------------- key order

def _ordered(obj, keys):
    m = CommentedMap()
    for k in keys:
        if k in obj:
            m[k] = obj[k]
    for k in obj:
        if k not in m:
            m[k] = obj[k]
    return m


def _order_blocks(blocks):
    if isinstance(blocks, str):
        return blocks
    out = []
    for b in blocks:
        if isinstance(b, dict):
            order = {"p": ["type", "text"], "ul": ["type", "items"], "code": ["type", "lang", "text"],
                     "table": ["type", "header", "rows"]}.get(b.get("type"), ["type"])
            out.append(_ordered(b, order))
        else:
            out.append(b)
    return out


def _order_section(section, keys):
    s = _ordered(section, keys)
    if "stem" in s:
        s["stem"] = _order_blocks(s["stem"])
    if isinstance(s.get("body"), dict):
        s["body"] = _ordered({k: _order_blocks(v) for k, v in s["body"].items()}, BODY_KEYS)
    if isinstance(s.get("choices"), dict):
        s["choices"] = _ordered({k: _ordered({l: _order_blocks(v) for l, v in sorted(g.items())}, sorted(g))
                                 for k, g in s["choices"].items()}, CHOICE_KEYS)
    if isinstance(s.get("answer"), dict):
        a = _ordered(s["answer"], ANSWER_KEYS)
        if "text" in a:
            a["text"] = _order_blocks(a["text"])
        s["answer"] = a
    if isinstance(s.get("reveal"), dict):
        r = _ordered(s["reveal"], REVEAL_KEYS)
        for k in list(r):
            if k == "tradeoffs" and isinstance(r[k], dict):
                r[k] = _ordered({l: _ordered(dict(item, text=_order_blocks(item["text"])), ["verdict", "text"])
                                 for l, item in sorted(r[k].items())}, sorted(r[k]))
            else:
                r[k] = _order_blocks(r[k])
        s["reveal"] = r
    return s


def order_question(q):
    s = _order_section(q, QUESTION_KEYS)
    if s.get("case_steps"):
        steps = []
        for step in s["case_steps"]:
            o = _ordered(step, STEP_KEYS)
            for k in list(o):
                if k in CHOICE_KEYS and isinstance(o[k], dict):
                    o[k] = _ordered({l: _order_blocks(v) for l, v in sorted(o[k].items())}, sorted(o[k]))
                elif k not in ("n", "title", "format"):
                    o[k] = _order_blocks(o[k])
            steps.append(o)
        s["case_steps"] = steps
    if s.get("launch"):
        s["launch"] = _order_section(s["launch"], LAUNCH_KEYS)
    return s


def order_lesson(lesson):
    return _ordered(lesson, LESSON_KEYS)


def order_track(track):
    t = _ordered(track, TRACK_KEYS)
    if isinstance(t.get("domain_weights"), dict):
        t["domain_weights"] = _ordered(t["domain_weights"], list(t["domain_weights"]))
    return t


def order_entry(entry):
    e = _ordered(entry, ENTRY_KEYS)
    if "question" in e:
        e["question"] = order_question(compact_question(expand_question(e["question"])))
    if "lesson" in e:
        e["lesson"] = order_lesson(e["lesson"])
    if "track" in e:
        e["track"] = order_track(e["track"])
    return e


def order_changeset(cs):
    c = _ordered(cs, CHANGESET_KEYS)
    c["entries"] = [order_entry(e) for e in c.get("entries", [])]
    return c


# ---------------------------------------------------------------- YAML

def _literalize(obj):
    """Multi-line strings become `|` blocks; everything else is left to the resolver-aware emitter."""
    if isinstance(obj, str):
        return LiteralScalarString(obj) if "\n" in obj else obj
    if isinstance(obj, dict):
        m = CommentedMap()
        for k, v in obj.items():
            m[k] = _literalize(v)
        return m
    if isinstance(obj, list):
        return [_literalize(v) for v in obj]
    return obj


def _dumper():
    y = YAML()
    y.default_flow_style = False
    y.width = 10 ** 9
    y.allow_unicode = True
    y.indent(mapping=2, sequence=4, offset=2)
    return y


def yaml_dump(obj):
    buf = StringIO()
    _dumper().dump(_literalize(obj), buf)
    return buf.getvalue()


def yaml_load(text):
    """YAML 1.2 safe load (pure Python, so `no` stays a string and tabs in literals survive)."""
    return YAML(typ="safe", pure=True).load(text)


def question_yaml(q):
    return yaml_dump(order_question(compact_question(expand_question(q))))


def changeset_text(cs):
    return yaml_dump(order_changeset(cs))


def read_changeset(path):
    cs = yaml_load(Path(path).read_text())
    if not isinstance(cs, dict) or not CHANGESET_ID.match(str(cs.get("id", ""))):
        raise DocError(f"{path}: not a change set file")
    cs.setdefault("entries", [])
    if cs["entries"] is None:
        cs["entries"] = []
    return cs


def write_changeset(path, cs):
    Path(path).write_text(changeset_text(cs))


# ---------------------------------------------------------------- character rule

def check_chars(obj, path=""):
    """Reject characters that do not survive YAML (research.md section 4); names the JSON path."""
    if isinstance(obj, str):
        m = FORBIDDEN.search(obj)
        if m:
            raise DocError(f"{path or '$'}: forbidden character U+{ord(m.group()):04X}")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            check_chars(k, f"{path}.{k}" if path else str(k))
            check_chars(v, f"{path}.{k}" if path else str(k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            check_chars(v, f"{path}[{i}]")


# ---------------------------------------------------------------- hash

def canonical_json(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _hash(payload):
    return hashlib.sha256(canonical_json({k: v for k, v in payload.items() if k not in BOOKKEEPING}).encode()).hexdigest()


def question_hash(q):
    return _hash(expand_question(q))


def lesson_hash(lesson):
    return _hash(normalize_lesson(lesson))


def track_hash(track):
    return _hash(normalize_track(track))


# ---------------------------------------------------------------- lessons, tracks, ids

def normalize_lesson(lesson):
    out = {k: v for k, v in lesson.items() if k not in BOOKKEEPING and k not in ("lesson_no",)}
    out.setdefault("schema_version", 1)
    out.setdefault("version_pin", None)
    return out


def normalize_track(track):
    out = {k: v for k, v in track.items() if k not in BOOKKEEPING}
    out.setdefault("held", False)
    out.setdefault("version_pin", None)
    out.setdefault("domain_weights", {})
    return out


def parse_lesson_id(lesson_id):
    """(track, level, lesson_no, slug) or DocError."""
    m = LESSON_ID.match(lesson_id or "")
    if not m:
        raise DocError(f"{lesson_id}: not a lesson id (<track>-<level>-<nn>-<slug>)")
    return m.group(1), m.group(2), int(m.group(3)), m.group(4)


def parse_question_id(qid):
    """(lesson_id, q_no) or DocError."""
    m = QUESTION_ID.match(qid or "")
    if not m:
        raise DocError(f"{qid}: not a question id (<lesson id>-qNN)")
    parse_lesson_id(m.group(1))
    return m.group(1), int(m.group(2))
