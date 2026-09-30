"""US5: the draft copy never loses work (bank.py refresh, rebuild --verify, check)."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

import psycopg2

import helpers
import bank_bundle
import bank_db
import bank_doc
from test_put import LESSON, LESSONS, TRACK, mcq

BANK = str(helpers.SCRIPTS / "bank.py")


def run_bank(env, *args, ok=True):
    r = subprocess.run([sys.executable, BANK, *args], capture_output=True, text=True, env=env)
    if ok:
        assert r.returncode == 0, r.stdout + r.stderr
    else:
        assert r.returncode != 0, r.stdout + r.stderr
    return r.stdout + r.stderr


class Repo:
    """A temp BANK_REPO with change set files and a published.log the tests append to."""

    def __init__(self):
        self.root = Path(tempfile.mkdtemp(prefix="bank-refresh-"))
        self.changes = self.root / "content" / "changes"
        self.changes.mkdir(parents=True)
        self.bundle = self.root / "apps" / "mobile" / "assets" / "content.json"
        self.bundle.parent.mkdir(parents=True)

    def write(self, cs_id, entries, reason="r"):
        path = self.changes / f"{cs_id}.yaml"
        bank_doc.write_changeset(path, {"id": cs_id, "author": "a", "reason": reason,
                                        "created": "2026-09-29T12:00:00Z", "entries": entries})
        return path

    def publish(self, url, cs_id, entries):
        """Apply to the bank the way publish does, and log it."""
        path = self.write(cs_id, entries)
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        conn = bank_db.connect_url(url)
        seq = bank_db.insert_change_set(conn, cs_id, sha, "a", "r", "test")
        bank_db.apply_entries(conn, entries, cs_id)
        rows = bank_db.all_rows(conn)
        bundle = bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], "v", cs_id)
        bank_db.write_bundles(conn, bank_bundle.track_bodies(bundle), cs_id)
        conn.commit()
        row = [r for r in bank_db.published_change_sets(conn) if r["id"] == cs_id][0]
        conn.close()
        with (self.changes / "published.log").open("a") as f:
            f.write(f"{seq} {cs_id} {sha} {row['published_at']}\n")


class RefreshTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = helpers.create_database("refresh_bank")
        cls.draft = helpers.create_database("refresh_draft")
        cls.repo = Repo()
        cls.seeded = [mcq(n, "ABCD"[(n - 1) % 4]) for n in range(1, 9)]
        entries = [{"op": "track", "id": "go", "base": "new", "track": TRACK}]
        entries += [{"op": "lesson", "id": l["id"], "base": "new", "lesson": l} for l in LESSONS]
        entries += [{"op": "put", "id": q["id"], "base": "new", "question": q} for q in cls.seeded]
        cls.repo.publish(cls.bank, "cs-20260929-1000-import", entries)
        cls.env = dict(os.environ, BANK_REPO=str(cls.repo.root), BANK_READ_URL=cls.bank, DRAFT_URL=cls.draft,
                       SCRATCH_ADMIN_URL=helpers.test_url())
        cls.env.pop("DRAFT_READ_URL", None)

    @classmethod
    def tearDownClass(cls):
        helpers.drop_database(cls.bank)
        helpers.drop_database(cls.draft)

    def sql(self, url, query, params=()):
        conn = psycopg2.connect(url)
        with conn.cursor() as cur:
            cur.execute(query, params)
            rows = cur.fetchall()
        conn.close()
        return rows

    def test_01_refresh_is_bank_plus_pending_sets_in_order(self):
        edited = dict(self.seeded[0], stem="Pending edit (1)")
        self.repo.write("cs-20260929-1100-pending", [
            {"op": "put", "id": f"{LESSON}-q09", "base": "new", "question": mcq(9, "A")},
            {"op": "put", "id": edited["id"], "base": bank_doc.question_hash(self.seeded[0]), "question": edited},
        ])
        again = dict(edited, stem="Pending edit, again (1)")
        self.repo.write("cs-20260929-1101-later", [
            {"op": "put", "id": again["id"], "base": bank_doc.question_hash(edited), "question": again},
        ])
        out = run_bank(self.env, "refresh")
        self.assertIn("2 pending change set(s)", out)
        got = json.loads(run_bank(self.env, "get", f"{LESSON}-q09", "--draft"))
        self.assertEqual(got["lesson_id"], LESSON)
        self.assertIsNone(got["change_set_id"])
        self.assertEqual(json.loads(run_bank(self.env, "get", f"{LESSON}-q01", "--draft"))["stem"],
                         [{"type": "p", "text": "Pending edit, again (1)"}])
        self.assertEqual(self.sql(self.draft, "SELECT change_set_id FROM content.question WHERE id = %s", (f"{LESSON}-q02",)),
                         [("cs-20260929-1000-import",)])
        self.assertEqual(self.sql(self.draft, "SELECT id FROM content.change_set"), [("cs-20260929-1000-import",)])
        # a second refresh rebuilds the same draft
        run_bank(self.env, "refresh")
        self.assertEqual(self.sql(self.draft, "SELECT count(*) FROM content.question"), [(9,)])

    def test_02_stale_base_is_reported_as_a_conflict(self):
        stale = dict(self.seeded[2], stem="Stale (3)")
        path = self.repo.write("cs-20260929-1102-stale", [
            {"op": "put", "id": stale["id"], "base": "1" * 64, "question": stale}])
        out = run_bank(self.env, "refresh", ok=False)
        self.assertIn("CONFLICT cs-20260929-1102-stale: " + f"{LESSON}-q03: base 111111111111", out)
        path.unlink()
        run_bank(self.env, "refresh")

    def test_03_rebuild_verify_after_the_import_plus_three_change_sets(self):
        self.repo.publish(self.bank, "cs-20260929-1200-two", [
            {"op": "put", "id": f"{LESSON}-q10", "base": "new", "question": mcq(10, "B")}])
        self.repo.publish(self.bank, "cs-20260929-1201-three", [
            {"op": "retire", "id": f"{LESSON}-q10", "base": bank_doc.question_hash(mcq(10, "B"))}])
        self.repo.publish(self.bank, "cs-20260929-1202-four", [
            {"op": "track", "id": "go", "base": bank_doc.track_hash(TRACK), "track": dict(TRACK, version_pin="Go 1.28")},
            {"op": "lesson", "id": LESSONS[1]["id"], "base": bank_doc.lesson_hash(LESSONS[1]),
             "lesson": dict(LESSONS[1], title="Renamed")}])
        out = run_bank(self.env, "rebuild", "--verify")
        self.assertIn("4 change sets replayed, 0 differences", out)
        conn = psycopg2.connect(self.bank)
        with conn.cursor() as cur:
            cur.execute("UPDATE content.question SET sha256 = repeat('f', 64) WHERE id = %s", (f"{LESSON}-q02",))
        conn.commit()
        out = run_bank(self.env, "rebuild", "--verify", ok=False)
        self.assertIn(f"DIFF question {LESSON}-q02", out)
        with conn.cursor() as cur:
            cur.execute("UPDATE content.question SET sha256 = %s WHERE id = %s", (bank_doc.question_hash(self.seeded[1]), f"{LESSON}-q02"))
        conn.commit()
        conn.close()
        self.assertEqual(self.sql(helpers.test_url(), "SELECT count(*) FROM pg_database WHERE datname LIKE 'bank_rebuild_%%'"), [(0,)])

    def test_04_check_reports_a_stale_bank_version_and_then_zero_problems(self):
        conn = bank_db.connect_url(self.bank)
        rows = bank_db.all_rows(conn)
        conn.close()
        stale = bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], "v", "cs-20260929-1000-import")
        self.repo.bundle.write_text(bank_bundle.bundle_text(stale))
        out = run_bank(self.env, "check", ok=False)
        self.assertIn("PROBLEM bank_version: content.json has cs-20260929-1000-import, the bank is at cs-20260929-1202-four", out)
        current = bank_bundle.build_bundle(rows["tracks"], rows["lessons"], rows["questions"], "v", "cs-20260929-1202-four")
        self.repo.bundle.write_text(bank_bundle.bundle_text(current))
        out = run_bank(self.env, "check")
        self.assertIn("0 problems; bank at cs-20260929-1202-four", out)


class FullRefreshTest(unittest.TestCase):
    """FR-009 timing: the whole bank refreshes into a draft in under 5 s (plan.md T025)."""

    @classmethod
    def setUpClass(cls):
        cls.bank = helpers.create_database("refresh_full_bank")
        cls.draft = helpers.create_database("refresh_full_draft")
        cls.repo = Repo()
        conn = bank_db.connect_url(cls.bank)
        bank_db.insert_change_set(conn, "cs-20260929-1000-import", "a" * 64, "import", "import", "test")
        bank_db.apply_entries(conn, helpers.frozen_entries(), "cs-20260929-1000-import")
        conn.commit()
        conn.close()
        (cls.repo.changes / "published.log").write_text("1 cs-20260929-1000-import " + "a" * 64 + " 2026-09-29T12:00:00+00:00\n")
        cls.env = dict(os.environ, BANK_REPO=str(cls.repo.root), BANK_READ_URL=cls.bank, DRAFT_URL=cls.draft)

    @classmethod
    def tearDownClass(cls):
        helpers.drop_database(cls.bank)
        helpers.drop_database(cls.draft)

    def test_full_refresh_under_five_seconds_and_equal(self):
        start = time.monotonic()
        out = run_bank(self.env, "refresh")
        elapsed = time.monotonic() - start
        self.assertIn("draft = bank (5238 questions) + 0 pending", out)
        self.assertLess(elapsed, 5.0, f"refresh took {elapsed:.1f}s")
        a, b = bank_db.connect_url(self.bank), bank_db.connect_url(self.draft)
        self.assertEqual(bank_db.table_hashes(a), bank_db.table_hashes(b))
        a.close()
        b.close()


if __name__ == "__main__":
    unittest.main()
