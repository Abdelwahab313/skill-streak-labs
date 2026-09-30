"""Reads and writes of the bank tables (api/db/migrations/00002_content.sql); nothing here validates.

Plan: specs/1-mvp/010-question-bank/plan.md "Migration" and "Publish". Writes run inside the
caller's transaction: the caller commits or rolls back. Hashes are bank_doc's, over the
canonical payload, never over the row.
"""
import os
import re
from io import StringIO
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import psycopg2
from psycopg2 import sql
from psycopg2.extras import Json, RealDictCursor

import bank_doc
from bank_doc import DocError

DRAFT_URL, DRAFT_READ_URL, BANK_READ_URL, BANK_PUBLISH_URL = "DRAFT_URL", "DRAFT_READ_URL", "BANK_READ_URL", "BANK_PUBLISH_URL"
ROOT = Path(__file__).resolve().parent.parent
MIGRATIONS = [ROOT / "api" / "db" / "migrations" / f for f in ("00001_init.sql", "00002_content.sql", "00005_web_client.sql")]
TABLES = ["change_set", "track", "lesson", "question", "cross_listing"]  # FK order; TRUNCATE takes them together

TRACK_COLS = ["slug", "held", "version_pin", "domain_weights"]
LESSON_COLS = ["id", "track", "domain", "level", "lesson_no", "title", "status", "target_q", "schema_version", "version_pin"]
QUESTION_COLS = ["id", "lesson_id", "q_no", "format", "status", "title", "difficulty", "intent", "tags", "trap", "variant_of",
                 "min_version", "source", "last_verified", "schema_version", "doc"]
DOC_KEYS = ["stem", "body", "choices", "answer", "reveal", "case_steps", "launch"]
BOOKKEEPING_COLS = ["sha256", "change_set_id", "updated_at"]
LEVEL_ORDER = "array_position(ARRAY['L1', 'L2', 'L3', 'L4', 'BR'], l.level)"
KEY_OF = {"track": ("track", "slug"), "lesson": ("lesson", "id"), "put": ("question", "id"), "retire": ("question", "id")}


def connect(var):
    url = os.environ.get(var)
    if not url:
        raise SystemExit(f"{var} is not set; see content/AUTHORING.md 'Bank logins'")
    return psycopg2.connect(url)


def connect_url(url):
    return psycopg2.connect(url)


# ---------------------------------------------------------------- reads

def _rows(conn, query, params=()):
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(query, params)
        rows = [dict(r) for r in cur.fetchall()]
    for r in rows:
        if r.get("updated_at") is not None:
            r["updated_at"] = r["updated_at"].isoformat()
        if r.get("published_at") is not None:
            r["published_at"] = r["published_at"].isoformat()
    return rows


def _tracks(conn, where="TRUE", params=()):
    return _rows(conn, f"SELECT slug, held, version_pin, domain_weights, sha256, change_set_id, updated_at "
                       f"FROM content.track WHERE {where} ORDER BY slug", params)


def _lessons(conn, where="TRUE", params=(), live_count=False):
    extra = (", (SELECT count(*) FROM content.question q WHERE q.lesson_id = l.id AND q.status <> 'retired')::int AS live_count"
             if live_count else "")
    return _rows(conn, f"SELECT l.id, l.track, l.domain, l.level, l.title, l.status, l.target_q, l.schema_version, l.version_pin, "
                       f"l.sha256, l.change_set_id, l.updated_at{extra} FROM content.lesson l WHERE {where} "
                       f"ORDER BY l.track, {LEVEL_ORDER}, l.lesson_no", params)


def _questions(conn, where="TRUE", params=()):
    rows = _rows(conn, f"""
        SELECT q.id, q.lesson_id, q.format, q.status, q.title, q.difficulty, q.intent, q.tags, q.trap, q.variant_of,
               q.min_version, q.source, q.last_verified::text AS last_verified, q.schema_version, q.doc,
               q.sha256, q.change_set_id, q.updated_at,
               coalesce((SELECT array_agg(c.lesson_id ORDER BY c.lesson_id) FROM content.cross_listing c
                         WHERE c.question_id = q.id), '{{}}') AS also
        FROM content.question q JOIN content.lesson l ON l.id = q.lesson_id
        WHERE {where} ORDER BY l.track, {LEVEL_ORDER}, l.lesson_no, q.q_no""", params)
    out = []
    for r in rows:
        doc = r.pop("doc")
        q = {k: v for k, v in r.items() if k not in BOOKKEEPING_COLS}
        q.update(doc)
        q.update({k: r[k] for k in BOOKKEEPING_COLS})
        out.append(q)
    return out


def get_track(conn, slug):
    rows = _tracks(conn, "slug = %s", (slug,))
    return rows[0] if rows else None


def get_lesson(conn, lesson_id):
    rows = _lessons(conn, "l.id = %s", (lesson_id,))
    return rows[0] if rows else None


def get_question(conn, qid):
    rows = _questions(conn, "q.id = %s", (qid,))
    return rows[0] if rows else None


def list_questions(conn, track=None, lesson=None, level=None, format=None, status=None, tag=None, launch=None):
    where, params = [], []
    for clause, value in (("l.track = %s", track), ("q.lesson_id = %s", lesson), ("l.level = %s", level),
                          ("q.format = %s", format), ("q.status = %s", status), ("%s = ANY(q.tags)", tag)):
        if value is not None:
            where.append(clause)
            params.append(value)
    if launch is not None:
        where.append(f"coalesce(q.doc->'launch', 'null'::jsonb) {'<>' if launch else '='} 'null'::jsonb")
    return _questions(conn, " AND ".join(where) or "TRUE", params)


def lesson_questions(conn, lesson_id, live_only=True):
    return _questions(conn, "q.lesson_id = %s" + (" AND q.status <> 'retired'" if live_only else ""), (lesson_id,))


def list_lessons(conn, track=None):
    return _lessons(conn, "l.track = %s" if track else "TRUE", (track,) if track else (), live_count=True)


def list_tracks(conn):
    return _tracks(conn)


def all_rows(conn):
    return {"tracks": _tracks(conn), "lessons": _lessons(conn), "questions": _questions(conn)}


def read_bundles(conn):
    return _rows(conn, "SELECT track, bank_version, body, sha256, bytes, card_count FROM content.bundle ORDER BY track")


def draft_version(conn):
    """`draft-<epoch seconds of the newest updated_at over question, lesson, track>` (012 data-model.md)."""
    with conn.cursor() as cur:
        cur.execute("SELECT extract(epoch FROM greatest((SELECT max(updated_at) FROM content.question), "
                    "(SELECT max(updated_at) FROM content.lesson), (SELECT max(updated_at) FROM content.track)))::bigint")
        epoch = cur.fetchone()[0]
    if epoch is None:
        raise DocError("the draft is empty; run `bank.py refresh` first")
    return f"draft-{epoch}"


def table_hashes(conn):
    out = {}
    for table, key in (("track", "slug"), ("lesson", "id"), ("question", "id")):
        with conn.cursor() as cur:
            cur.execute(f"SELECT {key}, sha256 FROM content.{table}")
            out[table] = dict(cur.fetchall())
    return out


# ---------------------------------------------------------------- writes

def _upsert(cur, table, key, cols, values, change_set_id):
    cols = cols + BOOKKEEPING_COLS
    sets = ", ".join(f"{c} = EXCLUDED.{c}" for c in cols if c != key)
    cur.execute(f"INSERT INTO content.{table} ({', '.join(cols)}) VALUES ({', '.join(['%s'] * (len(cols) - 1))}, now()) "
                f"ON CONFLICT ({key}) DO UPDATE SET {sets}", values + [change_set_id])


def apply_entries(conn, entries, change_set_id=None):
    order = {"track": 0, "lesson": 1}
    touched = set()
    with conn.cursor() as cur:
        for e in sorted(entries, key=lambda e: order.get(e["op"], 2)):
            op = e["op"]
            if op == "track":
                t = bank_doc.normalize_track(e["track"])
                _upsert(cur, "track", "slug", TRACK_COLS,
                        [t["slug"], t["held"], t["version_pin"], Json(t["domain_weights"]), bank_doc.track_hash(t)], change_set_id)
            elif op == "lesson":
                l = bank_doc.normalize_lesson(e["lesson"])
                row = dict(l, lesson_no=bank_doc.parse_lesson_id(l["id"])[2])
                _upsert(cur, "lesson", "id", LESSON_COLS, [row[c] for c in LESSON_COLS] + [bank_doc.lesson_hash(l)], change_set_id)
                touched.add(l["id"])
            elif op == "put":
                q = bank_doc.expand_question(e["question"])
                row = dict(q, q_no=bank_doc.parse_question_id(q["id"])[1], doc=Json({k: q[k] for k in DOC_KEYS}))
                _upsert(cur, "question", "id", QUESTION_COLS, [row[c] for c in QUESTION_COLS] + [bank_doc.question_hash(q)], change_set_id)
                cur.execute("DELETE FROM content.cross_listing WHERE question_id = %s", (q["id"],))
                for lesson_id in q["also"]:
                    cur.execute("INSERT INTO content.cross_listing (question_id, lesson_id) VALUES (%s, %s)", (q["id"], lesson_id))
                touched.add(q["lesson_id"])
            elif op == "retire":
                q = get_question(conn, e["id"])
                if q is None:
                    raise DocError(f"{e['id']}: not in the bank")
                q["status"] = "retired"
                cur.execute("UPDATE content.question SET status = 'retired', sha256 = %s, change_set_id = %s, updated_at = now() "
                            "WHERE id = %s", (bank_doc.question_hash(q), change_set_id, e["id"]))
                touched.add(q["lesson_id"])
            else:
                raise DocError(f"{e.get('id')}: unknown op {op!r}")
    return sorted(touched)


def write_bundles(conn, rows, bank_version):
    """content.bundle := `rows` (bank_bundle.track_bodies) at `bank_version`, whole-table rewrite
    in the caller's transaction so a reader never sees two versions (012 data-model.md)."""
    with conn.cursor() as cur:
        cur.execute("DELETE FROM content.bundle")
        for slug, body, sha256, nbytes, card_count in rows:
            cur.execute("INSERT INTO content.bundle (track, bank_version, body, sha256, bytes, card_count) VALUES (%s, %s, %s, %s, %s, %s)",
                        (slug, bank_version, body, sha256, nbytes, card_count))


def base_check(conn, entries):
    conflicts = []
    with conn.cursor() as cur:
        for e in entries:
            table, key = KEY_OF[e["op"]]
            cur.execute(f"SELECT sha256 FROM content.{table} WHERE {key} = %s FOR UPDATE", (e["id"],))
            row = cur.fetchone()
            base = e["base"]
            if base == "new":
                if row:
                    conflicts.append(f"{e['id']}: base new but the bank already has it")
            elif not row:
                conflicts.append(f"{e['id']}: base {base[:12]} but the bank has no such row")
            elif row[0] != base:
                conflicts.append(f"{e['id']}: base {base[:12]} but the bank has {row[0][:12]}")
    return conflicts


def publish_lock(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(hashtext('content.publish'))")


def change_set_exists(conn, cs_id):
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM content.change_set WHERE id = %s", (cs_id,))
        return cur.fetchone() is not None


def insert_change_set(conn, cs_id, file_sha256, author, reason, publisher):
    with conn.cursor() as cur:
        cur.execute("INSERT INTO content.change_set (id, file_sha256, author, reason, publisher) VALUES (%s, %s, %s, %s, %s) "
                    "RETURNING seq", (cs_id, file_sha256, author, reason, publisher))
        return cur.fetchone()[0]


def published_change_sets(conn):
    return _rows(conn, "SELECT seq, id, file_sha256, author, reason, publisher, published_at FROM content.change_set ORDER BY seq")


def copy_all(src, dst):
    """dst := src for the five tables; the caller commits dst. content.bundle references track, so
    it is emptied with them and not copied: the draft's rows come from `bank.py bundle --draft`."""
    with dst.cursor() as cur:
        cur.execute("SET CONSTRAINTS ALL DEFERRED")
        cur.execute("TRUNCATE " + ", ".join(f"content.{t}" for t in TABLES + ["bundle"]))
    for t in TABLES:
        buf = StringIO()
        with src.cursor() as cur:
            cur.copy_expert(f"COPY (SELECT * FROM content.{t}) TO STDOUT", buf)
        buf.seek(0)
        with dst.cursor() as cur:
            cur.copy_expert(f"COPY content.{t} FROM STDIN", buf)
    with dst.cursor() as cur:  # the copied seq values must not be handed out again
        cur.execute("SELECT setval(pg_get_serial_sequence('content.change_set', 'seq'), coalesce(max(seq), 1), max(seq) IS NOT NULL) "
                    "FROM content.change_set")


# ---------------------------------------------------------------- scratch databases

def migration_up():
    parts = []
    for path in MIGRATIONS:
        m = re.search(r"-- \+goose Up\n(.*?)-- \+goose Down", path.read_text(), re.S)
        if not m:
            raise RuntimeError(f"{path}: no goose Up section")
        parts.append(m.group(1))
    return "\n".join(parts)


def _admin(admin_url, statement, name):
    admin = psycopg2.connect(admin_url)
    admin.autocommit = True
    with admin.cursor() as cur:
        cur.execute(sql.SQL(statement).format(sql.Identifier(name)))
    admin.close()


def create_database(admin_url, name):
    """A fresh database with migrations 00001 and 00002 applied; returns its URL."""
    _admin(admin_url, "CREATE DATABASE {}", name)
    url = urlunsplit(urlsplit(admin_url)._replace(path="/" + name))
    conn = psycopg2.connect(url)
    with conn, conn.cursor() as cur:
        cur.execute(migration_up())
    conn.close()
    return url


def drop_database(admin_url, name):
    _admin(admin_url, "DROP DATABASE IF EXISTS {} WITH (FORCE)", name)
