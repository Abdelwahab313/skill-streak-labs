"""US4: anyone can ask the bank a question (bank.py list, lesson-status) against SQL as the reader login."""
import json
import os
import subprocess
import sys
import unittest
import uuid

import psycopg2

import helpers
import bank_db
import bank_doc

BANK = str(helpers.SCRIPTS / "bank.py")
LAUNCH = tuple(sorted(bank_doc.LAUNCH_FORMATS))


class ListTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url = helpers.create_database("list")
        conn = bank_db.connect_url(cls.url)
        bank_db.insert_change_set(conn, "cs-20260929-0000-import", "a" * 64, "import", "import", "test")
        bank_db.apply_entries(conn, helpers.frozen_entries(), "cs-20260929-0000-import")
        conn.commit()
        conn.close()
        cls.login = f"bank_test_list_{uuid.uuid4().hex[:6]}"
        cls.reader = helpers.create_login(cls.url, cls.login, "content_reader")
        cls.env = dict(os.environ, DRAFT_URL=cls.url, DRAFT_READ_URL=cls.reader, BANK_READ_URL=cls.reader)

    @classmethod
    def tearDownClass(cls):
        helpers.drop_login(cls.url, cls.login)
        helpers.drop_database(cls.url)

    def ids(self, *args):
        r = subprocess.run([sys.executable, BANK, "list", *args], capture_output=True, text=True, env=self.env)
        self.assertEqual(r.returncode, 0, r.stderr)
        rows = [json.loads(line) for line in r.stdout.splitlines()]
        return [q["id"] for q in rows], rows

    def sql(self, where, params=()):
        conn = psycopg2.connect(self.reader)
        with conn.cursor() as cur:
            cur.execute(f"SELECT q.id FROM content.question q JOIN content.lesson l ON l.id = q.lesson_id WHERE {where}", params)
            ids = [r[0] for r in cur.fetchall()]
        conn.close()
        return sorted(ids)

    def test_each_filter_matches_the_reader_login_sql(self):
        cases = [
            (["--track", "linux"], "l.track = %s", ("linux",)),
            (["--lesson", "go-L1-03-slices-arrays"], "q.lesson_id = %s", ("go-L1-03-slices-arrays",)),
            (["--level", "BR"], "l.level = %s", ("BR",)),
            (["--format", "case-file"], "q.format = %s", ("case-file",)),
            (["--status", "verified", "--track", "sql"], "q.status = %s AND l.track = %s", ("verified", "sql")),
            (["--tag", "goroutine-leak"], "%s = ANY(q.tags)", ("goroutine-leak",)),
            (["--launch", "yes"], "q.doc->'launch' <> 'null'::jsonb", ()),
            (["--launch", "no", "--track", "go"], "q.doc->'launch' = 'null'::jsonb AND l.track = %s", ("go",)),
        ]
        for args, where, params in cases:
            ids, _ = self.ids(*args)
            self.assertEqual(sorted(ids), self.sql(where, params), args)
            self.assertGreater(len(ids), 0, args)
        self.assertEqual(len(self.ids("--track", "linux")[0]), 596)

    def test_list_uses_the_bank_without_draft_and_orders_by_track_level_lesson_q(self):
        ids, rows = self.ids("--lesson", "go-L1-03-slices-arrays")
        self.assertEqual(len(ids), 24)
        self.assertEqual(ids, [f"go-L1-03-slices-arrays-q{n:02}" for n in range(1, 25)])
        self.assertEqual(rows[0]["lesson_id"], "go-L1-03-slices-arrays")
        self.assertIn("sha256", rows[0])

    def test_go_lessons_with_non_launch_items_lacking_a_launch_rendition(self):
        ids, rows = self.ids("--track", "go", "--launch", "missing")
        want = self.sql("l.track = %s AND q.format <> ALL(%s) AND q.doc->'launch' = 'null'::jsonb", ("go", list(LAUNCH)))
        self.assertEqual(sorted(ids), want)
        self.assertEqual(len(ids), 42)  # the freeze list's "go: 42 non-launch items without a Launch rendition"
        self.assertTrue(all(q["format"] not in LAUNCH for q in rows))

    def test_sql_lessons_planned_from_lesson_status(self):
        r = subprocess.run([sys.executable, BANK, "lesson-status", "--track", "sql"], capture_output=True, text=True, env=self.env)
        self.assertEqual(r.returncode, 0, r.stderr)
        lines = r.stdout.splitlines()
        self.assertEqual(len(lines), 28)
        planned = [l for l in lines if " planned " in l]
        self.assertEqual(len(planned), 25)
        self.assertTrue(all("live   0" in l for l in planned), planned[:2])
        self.assertTrue(any(l.startswith("sql-L1-01-nulls-three-valued") for l in planned))


if __name__ == "__main__":
    unittest.main()
