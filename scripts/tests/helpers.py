"""Shared by the bank tests: scratch databases on TEST_DATABASE_URL and the frozen bank.

Every database test class creates its own database, applies the content migration's Up
section and drops the database when done. Without TEST_DATABASE_URL these tests fail,
they do not skip (plan.md "Testing").
"""
import glob
import os
import re
import subprocess
import sys
import uuid
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import psycopg2

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / "scripts"
# 00001 for the learner tables the role test must not see; 00002 is the bank.
MIGRATIONS = [ROOT / "api" / "db" / "migrations" / f for f in ("00001_init.sql", "00002_content.sql")]
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))


def test_url():
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        raise RuntimeError("TEST_DATABASE_URL is not set; expected postgres://postgres:dev@localhost:5432/postgres")
    return url


def with_database(url, name):
    parts = urlsplit(url)
    return urlunsplit(parts._replace(path="/" + name))


def migration_up():
    """The Up sections of the migrations a bank database needs, in order."""
    parts = []
    for path in MIGRATIONS:
        m = re.search(r"-- \+goose Up\n(.*?)-- \+goose Down", path.read_text(), re.S)
        if not m:
            raise RuntimeError(f"{path}: no goose Up section")
        parts.append(m.group(1))
    return "\n".join(parts)


def create_database(prefix="bank_test"):
    """A fresh database with the content schema applied; returns its URL."""
    name = f"{prefix}_{uuid.uuid4().hex[:8]}"
    admin = psycopg2.connect(test_url())
    admin.autocommit = True
    with admin.cursor() as cur:
        cur.execute(f'CREATE DATABASE "{name}"')
    admin.close()
    url = with_database(test_url(), name)
    conn = psycopg2.connect(url)
    with conn, conn.cursor() as cur:
        cur.execute(migration_up())
    conn.close()
    return url


def drop_database(url):
    name = urlsplit(url).path.lstrip("/")
    admin = psycopg2.connect(test_url())
    admin.autocommit = True
    with admin.cursor() as cur:
        cur.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
    admin.close()


def create_login(url, name, group, password="pw"):
    """A login role in `group` (cluster-wide); returns a URL connecting as it."""
    conn = psycopg2.connect(url)
    conn.autocommit = True
    with conn.cursor() as cur:
        cur.execute(f'DROP ROLE IF EXISTS "{name}"')
        cur.execute(f"CREATE ROLE \"{name}\" LOGIN PASSWORD %s IN ROLE {group}", (password,))
    conn.close()
    parts = urlsplit(url)
    host = parts.hostname + (f":{parts.port}" if parts.port else "")
    return urlunsplit(parts._replace(netloc=f"{name}:{password}@{host}"))


def drop_login(url, name):
    conn = psycopg2.connect(url)
    conn.autocommit = True
    with conn.cursor() as cur:
        cur.execute(f'DROP OWNED BY "{name}"')
        cur.execute(f'DROP ROLE IF EXISTS "{name}"')
    conn.close()


_FROZEN = None


def frozen_entries():
    """Every track, lesson and question of the bank at `bank-freeze`, as change set entries
    (`op`, `id`, `base`, payload), tracks first, then lessons, then questions."""
    global _FROZEN
    if _FROZEN is None:
        files = sorted(glob.glob(str(ROOT / "content" / "changes" / "cs-*-import.yaml")))
        if files:
            import bank_doc
            _FROZEN = bank_doc.read_changeset(Path(files[-1]))["entries"]
            for e in _FROZEN:  # the file holds the shorthand form; tests want the canonical document
                if e["op"] == "put":
                    e["question"] = bank_doc.expand_question(e["question"])
        else:
            import bank_import
            _FROZEN = bank_import.import_entries()
    return _FROZEN


def frozen_by_op():
    groups = {"track": [], "lesson": [], "put": []}
    for e in frozen_entries():
        groups[e["op"]].append(e)
    return groups


def git_show(ref_path):
    return subprocess.run(["git", "-C", str(ROOT), "show", ref_path], capture_output=True, text=True, check=True).stdout
