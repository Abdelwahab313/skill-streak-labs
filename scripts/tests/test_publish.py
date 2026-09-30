"""US2: the owner publishes a reviewed change set (bank.py publish), in a temp git repo on `main`."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

import psycopg2

import helpers
import bank_db
import bank_doc
from test_put import LESSON, LESSONS, TRACK, mcq, seed

BANK = str(helpers.SCRIPTS / "bank.py")


class PublishTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = helpers.create_database("publish_bank")
        cls.seeded = [mcq(n, "ABCD"[(n - 1) % 4]) for n in range(1, 9)]
        seed(cls.bank, cls.seeded)
        cls.repo = Path(tempfile.mkdtemp(prefix="bank-publish-"))
        cls.changes = cls.repo / "content" / "changes"
        cls.changes.mkdir(parents=True)
        cls.bundle = cls.repo / "apps" / "mobile" / "assets" / "content.json"
        cls.bundle.parent.mkdir(parents=True)
        cls.bundle.write_text('{"version":"0","bank_version":null,"tracks":[],"cards":[]}\n')
        cls.git("init", "-q", "-b", "main")
        cls.git("config", "user.email", "test@example.com")
        cls.git("config", "user.name", "Test User")
        cls.git("add", "-A")
        cls.git("commit", "-q", "-m", "init")
        cls.env = dict(os.environ, BANK_REPO=str(cls.repo), BANK_PUBLISH_URL=cls.bank, BANK_READ_URL=cls.bank)

    @classmethod
    def tearDownClass(cls):
        helpers.drop_database(cls.bank)

    @classmethod
    def git(cls, *args, check=True):
        return subprocess.run(["git", "-C", str(cls.repo), *args], capture_output=True, text=True, check=check)

    def run_bank(self, *args, ok=True, env=None):
        r = subprocess.run([sys.executable, BANK, *args], capture_output=True, text=True, env=env or self.env)
        if ok:
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        else:
            self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout + r.stderr

    def write_cs(self, cs_id, entries, reason="a reason", commit=True):
        path = self.changes / f"{cs_id}.yaml"
        bank_doc.write_changeset(path, {"id": cs_id, "author": "agent", "reason": reason,
                                        "created": "2026-09-29T12:00:00Z", "entries": entries})
        if commit:
            self.git("add", str(path.relative_to(self.repo)))
            self.git("commit", "-q", "-m", f"add {cs_id}")
        return path

    def sql(self, query, params=()):
        conn = psycopg2.connect(self.bank)
        with conn.cursor() as cur:
            cur.execute(query, params)
            rows = cur.fetchall()
        conn.close()
        return rows

    def commits(self):
        return int(self.git("rev-list", "--count", "HEAD").stdout.strip())

    def bundle_rows(self):
        return self.sql("SELECT track, bank_version, card_count FROM content.bundle ORDER BY track")

    def test_01_publish_applies_records_and_commits(self):
        edited = dict(self.seeded[0], stem="Edited stem (1)")
        entries = [
            {"op": "put", "id": f"{LESSON}-q09", "base": "new", "question": mcq(9, "A")},
            {"op": "put", "id": edited["id"], "base": bank_doc.question_hash(self.seeded[0]), "question": edited},
            {"op": "lesson", "id": LESSONS[1]["id"], "base": bank_doc.lesson_hash(LESSONS[1]),
             "lesson": dict(LESSONS[1], title="Types, renamed")},
        ]
        path = self.write_cs("cs-20260929-1200-first", entries, reason="Add q09 and fix q01")
        before = self.commits()
        out = self.run_bank("publish", "cs-20260929-1200-first")
        self.assertIn("published cs-20260929-1200-first", out)
        conn = bank_db.connect_url(self.bank)
        self.assertEqual(bank_db.get_question(conn, f"{LESSON}-q09")["change_set_id"], "cs-20260929-1200-first")
        self.assertEqual(bank_db.get_question(conn, f"{LESSON}-q01")["stem"], [{"type": "p", "text": "Edited stem (1)"}])
        self.assertEqual(bank_db.get_lesson(conn, LESSONS[1]["id"])["title"], "Types, renamed")
        rows = bank_db.published_change_sets(conn)
        conn.close()
        row = rows[-1]
        self.assertEqual((row["id"], row["publisher"], row["seq"]), ("cs-20260929-1200-first", "Test User", 2))
        self.assertEqual(row["file_sha256"], helpers.__dict__.get("sha", None) or __import__("hashlib").sha256(path.read_bytes()).hexdigest())
        bundle = json.loads(self.bundle.read_text())
        self.assertEqual(bundle["bank_version"], "cs-20260929-1200-first")
        self.assertEqual(len(bundle["cards"]), 9)
        self.assertRegex(bundle["version"], r"^\d{4}-\d{2}-\d{2}\.[0-9a-f]{7,}$")
        log = (self.changes / "published.log").read_text().splitlines()
        self.assertEqual(len(log), 1)
        self.assertTrue(log[0].startswith(f"2 cs-20260929-1200-first {row['file_sha256']} "))
        self.assertEqual(self.commits(), before + 1)
        self.assertEqual(self.git("log", "-1", "--format=%s").stdout.strip(), "Publish cs-20260929-1200-first: Add q09 and fix q01")
        self.assertEqual(self.git("status", "--porcelain").stdout, "")
        # 012: one content.bundle row per non-held track, written in the publish transaction.
        self.assertEqual(self.bundle_rows(), [("go", "cs-20260929-1200-first", 9)])
        body = self.sql("SELECT body, sha256, bytes FROM content.bundle")[0]
        doc = json.loads(body[0])
        self.assertEqual((doc["version"], doc["bank_version"], doc["tracks"]), ("cs-20260929-1200-first",) * 2 + (["go"],))
        self.assertEqual(doc["cards"], bundle["cards"])
        self.assertEqual((body[1], body[2]), (hashlib.sha256(body[0].encode()).hexdigest(), len(body[0].encode())))

    def test_02_stale_base_fails_and_bank_is_unchanged(self):
        stale = dict(self.seeded[1], stem="Stale edit (2)")
        self.write_cs("cs-20260929-1201-stale", [{"op": "put", "id": stale["id"], "base": "0" * 64, "question": stale}])
        before = self.commits()
        out = self.run_bank("publish", "cs-20260929-1201-stale", ok=False)
        self.assertIn(f"{LESSON}-q02", out)
        self.assertIn("base 000000000000", out)
        self.assertEqual(self.sql("SELECT sha256 FROM content.question WHERE id = %s", (stale["id"],))[0][0],
                         bank_doc.question_hash(self.seeded[1]))
        self.assertEqual(self.sql("SELECT count(*) FROM content.change_set WHERE id = %s", ("cs-20260929-1201-stale",))[0][0], 0)
        self.assertEqual(self.commits(), before)

    def test_03_base_new_on_an_existing_id_is_refused(self):
        self.write_cs("cs-20260929-1202-dup", [{"op": "put", "id": f"{LESSON}-q03", "base": "new", "question": mcq(3, "C")}])
        out = self.run_bank("publish", "cs-20260929-1202-dup", ok=False)
        self.assertIn(f"{LESSON}-q03: base new but the bank already has it", out)

    def test_04_rule_failure_rolls_back_without_a_change_set_row(self):
        broken = mcq(10, "B")
        del broken["reveal"]["why_not"]
        self.write_cs("cs-20260929-1203-broken", [{"op": "put", "id": broken["id"], "base": "new", "question": broken}])
        before = self.commits()
        out = self.run_bank("publish", "cs-20260929-1203-broken", ok=False)
        self.assertIn(f"{LESSON}-q10", out)
        self.assertIn("why_not", out)
        self.assertEqual(self.sql("SELECT count(*) FROM content.question WHERE id = %s", (broken["id"],))[0][0], 0)
        self.assertEqual(self.sql("SELECT count(*) FROM content.change_set WHERE id = %s", ("cs-20260929-1203-broken",))[0][0], 0)
        self.assertEqual(self.commits(), before)
        self.assertEqual(self.bundle_rows(), [("go", "cs-20260929-1200-first", 9)])

    def test_05_republish_reports_already_published(self):
        before = self.commits()
        out = self.run_bank("publish", "cs-20260929-1200-first")
        self.assertIn("already published", out)
        self.assertEqual(self.commits(), before)
        self.assertEqual(self.sql("SELECT count(*) FROM content.change_set")[0][0], 2)

    def test_06_guards_refuse(self):
        cs_id = "cs-20260929-1204-guard"
        self.write_cs(cs_id, [{"op": "put", "id": f"{LESSON}-q11", "base": "new", "question": mcq(11, "D")}])
        env = dict(self.env)
        env.pop("BANK_PUBLISH_URL")
        self.assertIn("BANK_PUBLISH_URL is not set", self.run_bank("publish", cs_id, ok=False, env=env))
        stray = self.repo / "stray.txt"
        stray.write_text("x")
        self.assertIn("clean tree", self.run_bank("publish", cs_id, ok=False))
        stray.unlink()
        self.git("switch", "-q", "-c", "other")
        self.assertIn("only from main", self.run_bank("publish", cs_id, ok=False))
        self.git("switch", "-q", "main")
        self.write_cs("cs-20260929-1205-uncommitted", [], commit=False)
        self.assertIn("clean tree", self.run_bank("publish", "cs-20260929-1205-uncommitted", ok=False))
        (self.changes / "cs-20260929-1205-uncommitted.yaml").unlink()
        self.assertEqual(self.sql("SELECT count(*) FROM content.question WHERE id = %s", (f"{LESSON}-q11",))[0][0], 0)

    def test_07_concurrent_publishes_serialise_on_the_advisory_lock(self):
        cs_id = "cs-20260929-1206-lock"
        self.write_cs(cs_id, [{"op": "put", "id": f"{LESSON}-q12", "base": "new", "question": mcq(12, "A")}])
        held = threading.Event()

        def hold():
            conn = psycopg2.connect(self.bank)
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_xact_lock(hashtext('content.publish'))")
                held.set()
                time.sleep(1.5)
            conn.rollback()
            conn.close()

        t = threading.Thread(target=hold)
        t.start()
        held.wait()
        start = time.monotonic()
        out = self.run_bank("publish", cs_id)
        self.assertGreaterEqual(time.monotonic() - start, 1.4)
        self.assertIn("published", out)
        t.join()

    def test_08_recommit_after_a_failed_git_commit(self):
        cs_id = "cs-20260929-1207-hook"
        self.write_cs(cs_id, [{"op": "put", "id": f"{LESSON}-q13", "base": "new", "question": mcq(13, "B")}])
        hook = self.repo / ".git" / "hooks" / "pre-commit"
        hook.write_text("#!/bin/sh\nexit 1\n")
        hook.chmod(0o755)
        out = self.run_bank("publish", cs_id, ok=False)
        self.assertIn("--recommit", out)
        self.assertEqual(self.sql("SELECT count(*) FROM content.change_set WHERE id = %s", (cs_id,))[0][0], 1)
        hook.unlink()
        self.assertNotEqual(self.git("status", "--porcelain").stdout, "")
        out = self.run_bank("publish", "--recommit", cs_id)
        self.assertIn("recommitted", out)
        self.assertEqual(self.git("status", "--porcelain").stdout, "")
        self.assertEqual(json.loads(self.bundle.read_text())["bank_version"], cs_id)
        self.assertEqual(self.git("log", "-1", "--format=%s").stdout.strip(), f"Publish {cs_id}: a reason")

    # 012 T022: check compares content.bundle with content.json; a changed row is named.
    def test_09_check_asserts_the_bundle_rows(self):
        out = self.run_bank("check")
        self.assertIn("0 problems", out)
        self.assertEqual(self.bundle_rows(), [("go", "cs-20260929-1207-hook", 11)])
        body = self.sql("SELECT body FROM content.bundle WHERE track = 'go'")[0][0]
        doc = json.loads(body)
        doc["cards"] = doc["cards"][1:]
        self.run_sql("UPDATE content.bundle SET body = %s WHERE track = 'go'", (json.dumps(doc, separators=(",", ":")),))
        out = self.run_bank("check", ok=False)
        self.assertIn("PROBLEM bundle rows", out)
        self.assertIn("cards", out)
        self.run_sql("UPDATE content.bundle SET body = %s WHERE track = 'go'", (body,))
        self.assertIn("0 problems", self.run_bank("check"))

    # 012 T022: bundle --draft writes the rows of the draft copy at draft-<epoch>; check --draft
    # compares them with a fresh build from the same rows.
    def test_10_bundle_draft_writes_rows_and_check_draft_reads_them(self):
        env = dict(self.env, DRAFT_URL=self.bank, DRAFT_READ_URL=self.bank)
        self.assertIn("--draft", self.run_bank("bundle", ok=False, env=env))
        out = self.run_bank("bundle", "--draft", env=env)
        epoch = self.sql("SELECT extract(epoch FROM greatest((SELECT max(updated_at) FROM content.question), "
                         "(SELECT max(updated_at) FROM content.lesson), (SELECT max(updated_at) FROM content.track)))::bigint")[0][0]
        self.assertEqual(self.bundle_rows(), [("go", f"draft-{epoch}", 11)])
        self.assertIn(f"1 rows at draft-{epoch}, 11 cards", out)
        doc = json.loads(self.sql("SELECT body FROM content.bundle")[0][0])
        self.assertEqual((doc["version"], doc["bank_version"]), (f"draft-{epoch}",) * 2)
        self.assertIn("0 problems", self.run_bank("check", "--draft", env=env))
        # The bank-mode check sees draft rows against a published content.json and says so.
        self.assertIn("PROBLEM bundle rows", self.run_bank("check", ok=False))
        self.run_sql("UPDATE content.bundle SET card_count = 10")
        self.assertIn("PROBLEM bundle rows", self.run_bank("check", "--draft", ok=False, env=env))

    def run_sql(self, query, params=()):
        conn = psycopg2.connect(self.bank)
        with conn, conn.cursor() as cur:
            cur.execute(query, params)
        conn.close()


if __name__ == "__main__":
    unittest.main()
