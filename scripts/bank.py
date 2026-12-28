#!/usr/bin/env python3
"""bank.py: the only way to read and change the question bank (specs/1-mvp/010-question-bank).

Runs from the repo root as `.venv/bin/python scripts/bank.py <command> …`. Connections come
from the environment (content/AUTHORING.md "Bank logins"); change sets live in
`$BANK_REPO/content/changes/` (BANK_REPO defaults to this checkout).
"""
import argparse
import datetime
import difflib
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bank_doc  # noqa: E402  (exits with the install command when a dependency is missing)
import bank_db  # noqa: E402
import bank_rules  # noqa: E402

ROOT = bank_doc.ROOT
REPO = Path(os.environ.get("BANK_REPO", ROOT)).resolve()
CHANGES = REPO / "content" / "changes"
BUNDLE = REPO / "apps" / "mobile" / "assets" / "content.json"
LOG = CHANGES / "published.log"


class Fail(SystemExit):
    def __init__(self, *lines):
        super().__init__("\n".join(lines))


# ---------------------------------------------------------------- change set files

def cs_path(cs_id):
    if not bank_doc.CHANGESET_ID.match(cs_id or ""):
        raise Fail(f"{cs_id}: not a change set id (cs-<yyyymmdd>-<hhmm>-<slug>)")
    return CHANGES / f"{cs_id}.yaml"


def read_cs(cs_id):
    path = cs_path(cs_id)
    if not path.exists():
        raise Fail(f"{path}: no such change set; create one with `bank.py changeset new`")
    return bank_doc.read_changeset(path)


def entry_for(cs, entry_id):
    return next((e for e in cs["entries"] if e["id"] == entry_id), None)


def add_entry(cs, entry):
    """One entry per id per change set; a second put keeps the first base (plan.md)."""
    old = entry_for(cs, entry["id"])
    if old:
        entry["base"] = old["base"]
        cs["entries"][cs["entries"].index(old)] = entry
    else:
        cs["entries"].append(entry)


def git_author():
    out = subprocess.run(["git", "-C", str(REPO), "config", "user.name"], capture_output=True, text=True)
    return out.stdout.strip() or os.environ.get("USER", "unknown")


def cmd_changeset_new(args):
    now = datetime.datetime.now(datetime.timezone.utc)
    cs_id = f"cs-{now:%Y%m%d-%H%M}-{args.slug}"
    path = cs_path(cs_id)
    if path.exists():
        raise Fail(f"{path} exists; wait a minute or pick another slug")
    CHANGES.mkdir(parents=True, exist_ok=True)
    bank_doc.write_changeset(path, {"id": cs_id, "author": args.author or git_author(), "reason": args.reason,
                                    "created": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "entries": []})
    print(cs_id)


def entry_yaml(entry):
    if entry is None:
        return ""
    if "question" in entry:
        return bank_doc.question_yaml(entry["question"])
    if "lesson" in entry:
        return bank_doc.yaml_dump(bank_doc.order_lesson(entry["lesson"]))
    if "track" in entry:
        return bank_doc.yaml_dump(bank_doc.order_track(entry["track"]))
    return ""


def base_entry(conn, entry):
    """The entry's base version as an entry-shaped dict read from `conn`, or None for `new`."""
    if entry["base"] == "new":
        return None
    if entry["op"] in ("put", "retire"):
        q = bank_db.get_question(conn, entry["id"])
        return {"question": q} if q else None
    if entry["op"] == "lesson":
        lesson = bank_db.get_lesson(conn, entry["id"])
        return {"lesson": bank_doc.normalize_lesson(lesson)} if lesson else None
    track = bank_db.get_track(conn, entry["id"])
    return {"track": bank_doc.normalize_track(track)} if track else None


def new_entry_view(entry, base):
    if entry["op"] == "retire":
        if not base:
            return None
        return {"question": dict(base["question"], status="retired")}
    return entry


def cmd_changeset_show(args):
    cs = read_cs(args.id)
    counts = {}
    for e in cs["entries"]:
        counts[e["op"]] = counts.get(e["op"], 0) + 1
    print(f"{cs['id']}  author {cs['author']}  created {cs['created']}")
    print(f"reason: {cs['reason']}")
    print("entries: " + ", ".join(f"{n} {op}" for op, n in sorted(counts.items())) if counts else "entries: none")
    conn = None
    if args.diff and any(e["base"] != "new" for e in cs["entries"]):
        if os.environ.get(bank_db.BANK_READ_URL):
            conn = bank_db.connect(bank_db.BANK_READ_URL)
        else:
            print(f"({bank_db.BANK_READ_URL} is not set: bases come from the draft, which already carries this change set)")
            conn = read_conn(True)
    for e in cs["entries"]:
        print(f"  {e['op']:6} {e['id']}  base {e['base'][:12]}")
        if args.diff:
            base = base_entry(conn, e) if e["base"] != "new" else None
            if e["base"] != "new" and base is None:
                print(f"    (base {e['base'][:12]} not in the bank)")
            new = new_entry_view(e, base)
            diff = difflib.unified_diff(entry_yaml(base).splitlines(), entry_yaml(new).splitlines(),
                                        f"{e['id']} (base)", f"{e['id']} ({cs['id']})", lineterm="")
            for line in diff:
                print("    " + line)
    if conn:
        conn.close()


# ---------------------------------------------------------------- reads

def read_conn(draft):
    if draft:
        var = bank_db.DRAFT_READ_URL if os.environ.get(bank_db.DRAFT_READ_URL) else bank_db.DRAFT_URL
        return bank_db.connect(var)
    return bank_db.connect(bank_db.BANK_READ_URL)


def cmd_get(args):
    conn = read_conn(args.draft)
    q = bank_db.get_question(conn, args.id)
    conn.close()
    if not q:
        raise Fail(f"{args.id}: not in the {'draft' if args.draft else 'bank'}")
    if args.yaml:
        sys.stdout.write(bank_doc.question_yaml(q))
    else:
        print(json.dumps(q, ensure_ascii=False, indent=2))


# ---------------------------------------------------------------- input files

def load_payloads(source):
    """One or more mappings from a JSON or YAML file (or `-` for stdin)."""
    text = sys.stdin.read() if source == "-" else Path(source).read_text()
    if source.endswith(".json") or text.lstrip().startswith(("{", "[")):
        data = json.loads(text)
    else:
        data = bank_doc.yaml_load(text)
    if isinstance(data, dict):
        data = [data]
    if not isinstance(data, list) or not all(isinstance(d, dict) for d in data):
        raise Fail(f"{source}: expected one mapping or a list of mappings")
    return data


# ---------------------------------------------------------------- put / retire / lesson / track

def report(errors, warnings):
    for w in warnings:
        print(f"warn  {w}", file=sys.stderr)
    if errors:
        raise Fail(*[f"ERROR {e}" for e in errors], f"{len(errors)} error(s); nothing changed")


def validate_questions(conn, cs, questions):
    """Every question against the draft's lesson as it would be; returns (entries, errors, warnings)."""
    entries, errors, warnings = [], [], []
    by_lesson = {}
    for q in questions:
        try:
            q = bank_doc.expand_question(q)
            bank_doc.parse_question_id(q.get("id"))
            bank_doc.check_chars(q)
        except bank_doc.DocError as e:
            errors.append(f"{q.get('id') if isinstance(q, dict) else '?'}: {e}")
            continue
        lesson = bank_db.get_lesson(conn, q["lesson_id"])
        if not lesson:
            errors.append(f"{q['id']}: lesson {q['lesson_id']} is not in the draft; add it with `bank.py lesson`")
            continue
        for target in q["also"]:
            if not bank_db.get_lesson(conn, target):
                errors.append(f"{q['id']}: also points to unknown lesson {target}")
        existing = bank_db.get_question(conn, q["id"])
        if existing and existing.get("change_set_id") is None and not entry_for(cs, q["id"]):
            errors.append(f"{q['id']}: already added to this draft by an unpublished change set other than {cs['id']}; "
                          "edit it there or refresh after it publishes")
            continue
        entries.append({"op": "put", "id": q["id"], "base": existing["sha256"] if existing else "new", "question": q})
        by_lesson.setdefault(q["lesson_id"], (lesson, []))[1].append(q)
    if errors:
        return entries, errors, warnings
    for lesson_id, (lesson, new) in by_lesson.items():
        current = {x["id"]: x for x in bank_db.lesson_questions(conn, lesson_id, live_only=False)}
        for q in new:
            current[q["id"]] = q
        e, w = bank_rules.check_lesson(lesson, list(current.values()))
        errors += e
        warnings += w
    return entries, errors, warnings


def commit_entries(conn, cs, entries):
    """Apply to the draft and record in the change set file; both or neither."""
    path = cs_path(cs["id"])
    for entry in entries:
        add_entry(cs, entry)
    try:
        bank_db.apply_entries(conn, entries, None)
        bank_doc.write_changeset(path, cs)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def cmd_put(args):
    cs = read_cs(args.cs)
    questions = load_payloads(args.file)
    conn = bank_db.connect(bank_db.DRAFT_URL)
    try:
        entries, errors, warnings = validate_questions(conn, cs, questions)
        report(errors, warnings)
    except SystemExit:
        conn.close()
        raise
    commit_entries(conn, cs, entries)
    for e in entries:
        print(f"put {e['id']} (base {e['base'][:12]}) -> {cs['id']}")


def cmd_retire(args):
    cs = read_cs(args.cs)
    conn = bank_db.connect(bank_db.DRAFT_URL)
    q = bank_db.get_question(conn, args.qid)
    if not q:
        conn.close()
        raise Fail(f"{args.qid}: not in the draft")
    lesson = bank_db.get_lesson(conn, q["lesson_id"])
    current = {x["id"]: x for x in bank_db.lesson_questions(conn, q["lesson_id"], live_only=False)}
    current[q["id"]] = dict(q, status="retired")
    errors, warnings = bank_rules.check_lesson(lesson, list(current.values()))
    try:
        report(errors, warnings)
    except SystemExit:
        conn.close()
        raise
    entry = {"op": "retire", "id": q["id"], "base": q["sha256"]}
    commit_entries(conn, cs, [entry])
    print(f"retire {q['id']} (base {q['sha256'][:12]}) -> {cs['id']}")


def lesson_errors(conn, lesson):
    errors = []
    try:
        track, level, lesson_no, _ = bank_doc.parse_lesson_id(lesson.get("id"))
    except bank_doc.DocError as e:
        return [str(e)]
    if lesson.get("track") != track or lesson.get("level") != level:
        errors.append(f"{lesson['id']}: track and level must match the id ({track}, {level})")
    if not bank_db.get_track(conn, track):
        errors.append(f"{lesson['id']}: track {track} is not in the draft; add it with `bank.py track`")
    if lesson.get("status") not in bank_doc.LESSON_STATUSES:
        errors.append(f"{lesson['id']}: status must be one of {bank_doc.LESSON_STATUSES}")
    if not isinstance(lesson.get("target_q"), int) or lesson["target_q"] < 1:
        errors.append(f"{lesson['id']}: target_q must be a positive integer")
    if lesson.get("schema_version", 1) not in (1, 2):
        errors.append(f"{lesson['id']}: schema_version must be 1 or 2")
    for k in ("domain", "title"):
        if not isinstance(lesson.get(k), str) or not lesson[k]:
            errors.append(f"{lesson['id']}: {k} must be a non-empty string")
    if lesson.get("version_pin") is not None and not isinstance(lesson["version_pin"], str):
        errors.append(f"{lesson['id']}: version_pin must be a quoted string or omitted")
    return errors


def cmd_lesson(args):
    cs = read_cs(args.cs)
    conn = bank_db.connect(bank_db.DRAFT_URL)
    entries, errors = [], []
    for raw in load_payloads(args.file):
        lesson = bank_doc.normalize_lesson(raw)
        errors += lesson_errors(conn, lesson)
        try:
            bank_doc.check_chars(lesson)
        except bank_doc.DocError as e:
            errors.append(f"{lesson.get('id')}: {e}")
        if errors:
            continue
        existing = bank_db.get_lesson(conn, lesson["id"])
        if existing and lesson["status"] != existing["status"]:
            live = bank_db.lesson_questions(conn, lesson["id"])
            e, w = bank_rules.lesson_errors(lesson, live)
            errors += e
        entries.append({"op": "lesson", "id": lesson["id"], "base": existing["sha256"] if existing else "new", "lesson": lesson})
    try:
        report(errors, [])
    except SystemExit:
        conn.close()
        raise
    commit_entries(conn, cs, entries)
    for e in entries:
        print(f"lesson {e['id']} (base {e['base'][:12]}) -> {cs['id']}")


def cmd_track(args):
    cs = read_cs(args.cs)
    conn = bank_db.connect(bank_db.DRAFT_URL)
    entries, errors = [], []
    for raw in load_payloads(args.file):
        track = bank_doc.normalize_track(raw)
        slug = track.get("slug")
        if not isinstance(slug, str) or not bank_doc.LESSON_ID.match(f"{slug}-L1-01-x"):
            errors.append(f"{slug}: not a track slug")
        if not isinstance(track["held"], bool):
            errors.append(f"{slug}: held must be true or false")
        weights = track["domain_weights"]
        if not isinstance(weights, dict) or not weights or any(not isinstance(v, int) for v in weights.values()) or sum(weights.values()) != 100:
            errors.append(f"{slug}: domain_weights must be a mapping of domain to integer percent summing to 100")
        if errors:
            continue
        existing = bank_db.get_track(conn, slug)
        entries.append({"op": "track", "id": slug, "base": existing["sha256"] if existing else "new", "track": track})
    try:
        report(errors, [])
    except SystemExit:
        conn.close()
        raise
    commit_entries(conn, cs, entries)
    for e in entries:
        print(f"track {e['id']} (base {e['base'][:12]}) -> {cs['id']}")


# ---------------------------------------------------------------- list / lesson-status

def cmd_list(args):
    conn = read_conn(args.draft)
    launch = {None: None, "yes": True, "no": False, "missing": False}[args.launch]
    rows = bank_db.list_questions(conn, track=args.track, lesson=args.lesson, level=args.level, format=args.format,
                                  status=args.status, tag=args.tag, launch=launch)
    conn.close()
    if args.launch == "missing":
        rows = [q for q in rows if q["format"] not in bank_doc.LAUNCH_FORMATS]
    for q in rows:
        print(bank_doc.canonical_json(q))


def cmd_lesson_status(args):
    conn = read_conn(args.draft)
    rows = bank_db.list_lessons(conn, track=args.track)
    conn.close()
    for l in rows:
        print(f"{l['id']:60} {l['status']:9} target {l['target_q']:3} live {l['live_count']:3} schema {l['schema_version']}")


# ---------------------------------------------------------------- blind (cold re-key)

HIDDEN_REVEAL = {"why", "why_not", "tradeoffs", "handle", "deeper", "probe", "verified_output"}


def blind_question(q, rng, maps):
    """The question without anything that gives its answer away; order steps shuffled and relabelled."""
    b = bank_doc.compact_question(q)
    b.pop("answer", None)
    b.pop("reveal", None)
    b.pop("variant_of", None)
    for hint in ("trap", "tags", "source"):
        b.pop(hint, None)
    if b.get("launch"):
        b["launch"] = {k: v for k, v in b["launch"].items() if k not in ("answer", "reveal")}
    if b.get("case_steps"):
        b["case_steps"] = [{k: v for k, v in s.items() if k not in ("answer", "why", "why_not")} for s in b["case_steps"]]
    steps = b.get("choices", {}).get("steps")
    if steps:
        old = list(steps)
        rng.shuffle(old)
        new = [chr(ord("A") + i) for i in range(len(old))]
        maps.append(", ".join(f"{n}={o}" for n, o in zip(new, old)))
        b["choices"]["steps"] = {n: steps[o] for n, o in zip(new, old)}
    return b


def answer_line(q):
    a = q["answer"]
    for k in ("key", "sequence", "line", "same"):
        if k in a:
            return f"{a[k]}" + (f", line {a['line']}" if k == "same" and "line" in a else "")
    if "accepted" in a:
        return a["accepted"][0]
    text = a.get("text") or []
    return text[0]["text"] if text and text[0]["type"] == "p" else json.dumps(text, ensure_ascii=False)


def cmd_blind(args):
    import random
    conn = read_conn(args.draft)
    questions = bank_db.lesson_questions(conn, args.lesson)
    conn.close()
    if not questions:
        raise Fail(f"{args.lesson}: no live questions")
    if args.keys:
        for q in questions:
            print(f"{q['id']} | {answer_line(q)}")
        return
    if not args.out:
        raise Fail("blind needs <out.yaml> (or --keys)")
    rng = random.Random(7)
    maps = []
    blinded = [bank_doc.order_question(blind_question(q, rng, maps)) for q in questions]
    text = bank_doc.yaml_dump(blinded)
    leaked = any(word in text for word in ("fits —", "wins when", "breaks at", "verified_output"))
    Path(args.out).write_text(text)
    if maps:
        Path(args.out + ".steps").write_text("\n".join(maps) + "\n")
    print(f"{len(blinded)} questions -> {args.out}, {len(maps)} order-steps relabelled, leak={leaked}")
    if leaked:
        raise Fail("blind output leaks a verdict")


# ---------------------------------------------------------------- publish

def git(*args, check=True):
    return subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True, check=check)


def file_sha256(path):
    import hashlib
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def bundle_version():
    sha = git("rev-parse", "--short", "HEAD").stdout.strip()
    return f"{datetime.date.today().isoformat()}.{sha}"


def build_from(conn, bank_version):
    import bank_bundle
    rows = bank_db.all_rows(conn)
    return bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], bundle_version(), bank_version)


def write_bundle_and_log(bundle, row):
    import bank_bundle
    BUNDLE.parent.mkdir(parents=True, exist_ok=True)
    BUNDLE.write_text(bank_bundle.bundle_text(bundle))
    line = f"{row['seq']} {row['id']} {row['file_sha256']} {row['published_at']}\n"
    existing = LOG.read_text() if LOG.exists() else ""
    if f" {row['id']} " not in existing:
        LOG.write_text(existing + line)


def git_publish_commit(cs):
    rel = lambda p: str(p.relative_to(REPO))
    git("add", rel(BUNDLE), rel(LOG), rel(cs_path(cs["id"])))
    r = git("commit", "-q", "-m", f"Publish {cs['id']}: {cs['reason']}", check=False)
    if r.returncode:
        print(r.stdout + r.stderr, file=sys.stderr)
        raise Fail(f"the bank has {cs['id']} but git commit failed; fix the cause and run `bank.py publish --recommit {cs['id']}`")


def publish_guards(cs_id, recommit=False):
    if not os.environ.get(bank_db.BANK_PUBLISH_URL):
        raise Fail(f"{bank_db.BANK_PUBLISH_URL} is not set; publish runs in the owner's shell only")
    if git("rev-parse", "--abbrev-ref", "HEAD").stdout.strip() != "main":
        raise Fail("publish runs only from main")
    dirty = git("status", "--porcelain").stdout.splitlines()
    if recommit:  # the two files the failed commit left behind may be dirty, nothing else
        allowed = {str(BUNDLE.relative_to(REPO)), str(LOG.relative_to(REPO))}
        dirty = [line for line in dirty if line[3:] not in allowed]
    if dirty:
        raise Fail("publish needs a clean tree:", *dirty)
    path = cs_path(cs_id)
    if not path.exists():
        raise Fail(f"{path}: no such change set")
    if git("ls-files", "--error-unmatch", str(path.relative_to(REPO)), check=False).returncode:
        raise Fail(f"{path.relative_to(REPO)} is not committed")


def cmd_publish(args):
    import bank_bundle
    publish_guards(args.id, args.recommit)
    cs = read_cs(args.id)
    sha = file_sha256(cs_path(args.id))
    conn = bank_db.connect(bank_db.BANK_PUBLISH_URL)
    try:
        bank_db.publish_lock(conn)
        if bank_db.change_set_exists(conn, cs["id"]):
            row = next(r for r in bank_db.published_change_sets(conn) if r["id"] == cs["id"])
            if not args.recommit:
                conn.rollback()
                print(f"{cs['id']} is already published (seq {row['seq']}, {row['published_at']}); nothing changed")
                return
            if row["file_sha256"] != sha:
                raise Fail(f"{cs['id']}: the committed file differs from the published one ({row['file_sha256'][:12]})")
            bundle = build_from(conn, cs["id"])
            conn.rollback()
            write_bundle_and_log(bundle, row)
            git_publish_commit(cs)
            print(f"recommitted {cs['id']}")
            return
        if args.recommit:
            raise Fail(f"{cs['id']} is not published; run publish without --recommit")
        conflicts = bank_db.base_check(conn, cs["entries"])
        if conflicts:
            raise Fail(*[f"ERROR {c}" for c in conflicts], "base mismatch; the bank is unchanged")
        bank_db.insert_change_set(conn, cs["id"], sha, cs["author"], cs["reason"], git_author())
        touched = bank_db.apply_entries(conn, cs["entries"], cs["id"])
        errors, warnings = [], []
        for lesson_id in touched:
            lesson = bank_db.get_lesson(conn, lesson_id)
            e, w = bank_rules.check_lesson(lesson, bank_db.lesson_questions(conn, lesson_id, live_only=False))
            errors += e
            warnings += w
        rows = bank_db.all_rows(conn)
        errors += bank_rules.bank_errors(rows["lessons"], rows["questions"])
        for w in warnings:
            print(f"warn  {w}", file=sys.stderr)
        if errors:
            raise Fail(*[f"ERROR {e}" for e in errors], f"{len(errors)} error(s); the bank is unchanged")
        try:
            bundle = bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], bundle_version(), cs["id"])
        except bank_bundle.BundleError as e:
            raise Fail(f"ERROR bundle: {e}", "the bank is unchanged")
        bank_db.write_bundles(conn, bank_bundle.track_bodies(bundle), cs["id"])
        conn.commit()
        row = next(r for r in bank_db.published_change_sets(conn) if r["id"] == cs["id"])
    except SystemExit:
        conn.rollback()
        conn.close()
        raise
    conn.close()
    write_bundle_and_log(bundle, row)
    git_publish_commit(cs)
    print(f"published {cs['id']} (seq {row['seq']}): {len(cs['entries'])} entries, {len(bundle['cards'])} cards")


# ---------------------------------------------------------------- refresh / check / rebuild

def log_ids():
    if not LOG.exists():
        return []
    return [line.split()[1] for line in LOG.read_text().splitlines() if line.strip()]


def pending_change_sets(published):
    files = sorted(CHANGES.glob("cs-*.yaml")) if CHANGES.exists() else []
    return [bank_doc.read_changeset(p) for p in files if p.stem not in published]


def cmd_refresh(args):
    bank = bank_db.connect(bank_db.BANK_READ_URL)
    draft = bank_db.connect(bank_db.DRAFT_URL)
    bank_db.copy_all(bank, draft)
    draft.commit()
    bank.close()
    published = {r["id"] for r in bank_db.published_change_sets(draft)} | set(log_ids())
    conflicts, applied = [], 0
    for cs in pending_change_sets(published):
        conflicts += [f"{cs['id']}: {c}" for c in bank_db.base_check(draft, cs["entries"])]
        try:
            bank_db.apply_entries(draft, cs["entries"], None)
        except Exception as e:
            conflicts.append(f"{cs['id']}: cannot apply: {e}")
            draft.rollback()
            continue
        draft.commit()
        applied += 1
    counts = bank_db.table_hashes(draft)
    draft.close()
    print(f"draft = bank ({len(counts['question'])} questions) + {applied} pending change set(s)")
    if conflicts:
        raise Fail(*[f"CONFLICT {c}" for c in conflicts], "publish would refuse these; rebase the change set on the bank")


def cmd_bundle(args):
    """content.bundle rows on the draft copy (012 contracts/content-api.md "bank.py"); production
    rows are written by publish alone."""
    import bank_bundle
    if not args.draft:
        raise Fail("bundle supports --draft only (production rows are written by `bank.py publish`)")
    conn = bank_db.connect(bank_db.DRAFT_URL)
    try:
        version = bank_db.draft_version(conn)
        try:
            bundle = build_from(conn, version)
        except bank_bundle.BundleError as e:
            raise Fail(f"ERROR bundle: {e}", "the draft rows are unchanged")
        rows = bank_bundle.track_bodies(bundle)
        bank_db.write_bundles(conn, rows, version)
        conn.commit()
    except SystemExit:
        conn.rollback()
        raise
    finally:
        conn.close()
    for slug, _, sha256, nbytes, card_count in rows:
        print(f"{slug:24} {card_count:5} cards {nbytes:9} bytes {sha256[:12]}")
    print(f"{len(rows)} rows at {version}, {len(bundle['cards'])} cards")


def bundle_problems(rows, reference, version):
    """content.bundle rows against `reference` (content.json, or a fresh build on the draft)."""
    import hashlib
    if not rows:
        return ["bundle rows: none; publish (or `bank.py bundle --draft` on the draft) writes them"]
    versions = sorted({r["bank_version"] for r in rows})
    if versions != [version]:
        return [f"bundle rows: bank_version {versions}, want [{version}]"]
    problems = []
    if [r["track"] for r in rows] != reference["tracks"]:
        problems.append(f"bundle rows: tracks {[r['track'] for r in rows]} != {reference['tracks']}")
    cards, lessons, differing = [], [], []
    for r in rows:
        raw = r["body"].encode("utf-8")
        doc = json.loads(r["body"])
        if (hashlib.sha256(raw).hexdigest(), len(raw), len(doc["cards"])) != (r["sha256"], r["bytes"], r["card_count"]):
            problems.append(f"bundle rows: {r['track']}: sha256, bytes or card_count do not describe the body")
        if (doc.get("version"), doc.get("bank_version"), doc.get("tracks")) != (version, version, [r["track"]]):
            problems.append(f"bundle rows: {r['track']}: body envelope is not the track bundle at {version}")
        cards += doc["cards"]
        lessons += doc.get("lessons", [])
        if doc.get("lessons", []) != [l for l in reference.get("lessons", []) if l["track"] == r["track"]]:
            differing.append(r["track"])
    if lessons != reference.get("lessons", []):
        problems.append(f"bundle rows: concatenated lessons ({len(lessons)}) differ from the reference "
                        f"({len(reference.get('lessons', []))}) in tracks {differing}")
    if cards != reference["cards"]:
        problems.append(f"bundle rows: concatenated cards ({len(cards)}) differ from the reference ({len(reference['cards'])})")
    return problems


def cmd_check(args):
    import bank_bundle
    problems = []
    if args.draft:  # the draft has no publish: its rows are checked against a fresh build
        conn = read_conn(True)
        last = bank_db.draft_version(conn)
        committed = None
    else:
        conn = bank_db.connect(bank_db.BANK_READ_URL)
        published = bank_db.published_change_sets(conn)
        last = published[-1]["id"] if published else None
        committed = json.loads(BUNDLE.read_text()) if BUNDLE.exists() else None
        if committed is None:
            problems.append(f"{BUNDLE}: missing")
        elif committed.get("bank_version") != last:
            problems.append(f"bank_version: content.json has {committed.get('bank_version')}, the bank is at {last}")
    rows = bank_db.all_rows(conn)
    bundles = bank_db.read_bundles(conn)
    conn.close()
    by_lesson = {}
    for q in rows["questions"]:
        by_lesson.setdefault(q["lesson_id"], []).append(q)
    for lesson in rows["lessons"]:
        errors, _ = bank_rules.check_lesson(lesson, by_lesson.get(lesson["id"], []))
        problems += errors
    problems += bank_rules.bank_errors(rows["lessons"], rows["questions"])
    try:
        bundle = bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], "check", last)
        if committed and len(bundle["cards"]) != len(committed.get("cards", [])):
            problems.append(f"cards: the bank gives {len(bundle['cards'])}, content.json has {len(committed['cards'])}")
        problems += bundle_problems(bundles, committed or bundle, last)
    except bank_bundle.BundleError as e:
        problems.append(f"bundle: {e}")
    for p in problems:
        print(f"PROBLEM {p}")
    print(f"{len(problems)} problems; {'draft' if args.draft else 'bank'} at {last}, {len(rows['questions'])} questions")
    if problems:
        raise Fail()


def cmd_rebuild(args):
    if not args.verify:
        raise Fail("rebuild supports --verify only (replay published.log into a scratch database and compare)")
    admin = os.environ.get("SCRATCH_ADMIN_URL")
    if not admin:
        raise Fail("SCRATCH_ADMIN_URL is not set (a role that can CREATE DATABASE on a local cluster)")
    bank = bank_db.connect(bank_db.BANK_READ_URL)
    name = f"bank_rebuild_{os.getpid()}"
    url = bank_db.create_database(admin, name)
    problems, replayed = [], 0
    try:
        scratch = bank_db.connect_url(url)
        for line in (LOG.read_text().splitlines() if LOG.exists() else []):
            if not line.strip():
                continue
            seq, cs_id, sha, _ = line.split()[:4]
            path = cs_path(cs_id)
            if not path.exists():
                problems.append(f"{cs_id}: file missing")
                continue
            if file_sha256(path) != sha:
                problems.append(f"{cs_id}: file sha256 {file_sha256(path)[:12]} differs from the log's {sha[:12]}")
            cs = bank_doc.read_changeset(path)
            bank_db.insert_change_set(scratch, cs_id, sha, cs["author"], cs["reason"], "rebuild")
            bank_db.apply_entries(scratch, cs["entries"], cs_id)
            scratch.commit()
            replayed += 1
        mine, theirs = bank_db.table_hashes(scratch), bank_db.table_hashes(bank)
        scratch.close()
        for table in ("track", "lesson", "question"):
            for key in sorted(set(mine[table]) | set(theirs[table])):
                if mine[table].get(key) != theirs[table].get(key):
                    problems.append(f"{table} {key}: replay {str(mine[table].get(key))[:12]} vs bank {str(theirs[table].get(key))[:12]}")
    finally:
        bank.close()
        bank_db.drop_database(admin, name)
    for p in problems[:50]:
        print(f"DIFF {p}")
    print(f"rebuild --verify: {replayed} change sets replayed, {len(problems)} differences")
    if problems:
        raise Fail()


# ---------------------------------------------------------------- main

def main(argv=None):
    ap = argparse.ArgumentParser(prog="bank.py", description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="command", required=True)

    cs = sub.add_parser("changeset", help="create or inspect a change set file").add_subparsers(dest="sub", required=True)
    p = cs.add_parser("new", help="create content/changes/<id>.yaml and print the id")
    p.add_argument("--slug", required=True, help="kebab-case suffix of the id")
    p.add_argument("--reason", required=True, help="one sentence, shown in the publish commit")
    p.add_argument("--author", help="default: git user.name")
    p.set_defaults(fn=cmd_changeset_new)
    p = cs.add_parser("show", help="entries of a change set")
    p.add_argument("id")
    p.add_argument("--diff", action="store_true", help="unified diff of each entry against its base in the bank")
    p.set_defaults(fn=cmd_changeset_show)

    p = sub.add_parser("get", help="one question as JSON (or YAML)")
    p.add_argument("id")
    p.add_argument("--yaml", action="store_true")
    p.add_argument("--draft", action="store_true", help="read the draft copy instead of the bank")
    p.set_defaults(fn=cmd_get)

    p = sub.add_parser("put", help="validate questions (JSON or YAML) and record them in a change set")
    p.add_argument("--cs", required=True, help="change set id")
    p.add_argument("file", help="file with one question or a list; `-` for stdin")
    p.set_defaults(fn=cmd_put)
    p = sub.add_parser("retire", help="retire a question (it stays in the bank)")
    p.add_argument("--cs", required=True)
    p.add_argument("qid")
    p.set_defaults(fn=cmd_retire)
    p = sub.add_parser("lesson", help="add or change a lesson row")
    p.add_argument("--cs", required=True)
    p.add_argument("file")
    p.set_defaults(fn=cmd_lesson)
    p = sub.add_parser("track", help="add or change a track row")
    p.add_argument("--cs", required=True)
    p.add_argument("file")
    p.set_defaults(fn=cmd_track)

    p = sub.add_parser("list", help="matching questions as JSON lines")
    for opt in ("track", "lesson", "level", "format", "status", "tag"):
        p.add_argument(f"--{opt}")
    p.add_argument("--launch", choices=["yes", "no", "missing"], help="has a launch rendition; `missing` = non-launch format without one")
    p.add_argument("--draft", action="store_true")
    p.set_defaults(fn=cmd_list)
    p = sub.add_parser("lesson-status", help="every lesson with status, target and live count")
    p.add_argument("--track")
    p.add_argument("--draft", action="store_true")
    p.set_defaults(fn=cmd_lesson_status)
    p = sub.add_parser("blind", help="answer-free copy of a lesson for a cold re-key")
    p.add_argument("lesson")
    p.add_argument("out", nargs="?", help="output YAML; order-steps mapping goes to <out>.steps")
    p.add_argument("--keys", action="store_true", help="print `<id> | <answer>` instead")
    p.add_argument("--draft", action="store_true")
    p.set_defaults(fn=cmd_blind)

    p = sub.add_parser("publish", help="owner only: apply a merged change set to the bank")
    p.add_argument("id")
    p.add_argument("--recommit", action="store_true", help="rewrite and commit content.json and published.log for an already published set")
    p.set_defaults(fn=cmd_publish)
    p = sub.add_parser("refresh", help="draft := bank + unpublished change sets")
    p.set_defaults(fn=cmd_refresh)
    p = sub.add_parser("bundle", help="write the per-track content.bundle rows of the draft copy")
    p.add_argument("--draft", action="store_true", help="the only mode: production rows come from publish")
    p.set_defaults(fn=cmd_bundle)
    p = sub.add_parser("check", help="bank vs content.json and content.bundle, every row against schema and rules")
    p.add_argument("--draft", action="store_true", help="check the draft copy's bundle rows against a fresh build")
    p.set_defaults(fn=cmd_check)
    p = sub.add_parser("rebuild", help="replay published.log into a scratch database")
    p.add_argument("--verify", action="store_true", help="compare the replay with the bank per (id, sha256)")
    p.set_defaults(fn=cmd_rebuild)

    args = ap.parse_args(argv)
    try:
        args.fn(args)
    except bank_doc.DocError as e:
        raise Fail(f"ERROR {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
