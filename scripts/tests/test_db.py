"""T015: bank_db reads and writes the bank tables (plan.md "Migration", "Publish", "Change set files").

Every class owns a scratch database. Mutating tests run inside a transaction and roll back,
so the fixture applied in setUpClass stays what the other tests see.
"""
import time
import unittest
import uuid

import psycopg2

import helpers
import bank_doc
import bank_db

TRACK = {"slug": "demo", "held": False, "version_pin": "Demo 1", "domain_weights": {"core": 100}}
LESSONS = [
    {"id": "demo-L1-01-basics", "track": "demo", "domain": "core", "level": "L1", "title": "Basics",
     "status": "verified", "target_q": 12, "schema_version": 1, "version_pin": None},
    {"id": "demo-L1-02-more", "track": "demo", "domain": "core", "level": "L1", "title": "More",
     "status": "planned", "target_q": 12, "schema_version": 1, "version_pin": None},
]


def question(qid, lesson_id, **over):
    q = {"id": qid, "lesson_id": lesson_id, "format": "mcq", "status": "verified", "difficulty": 2,
         "tags": ["t1"], "source": "https://example.test", "last_verified": "2026-09-29",
         "stem": "Which?", "choices": {"options": {"A": "one", "B": "two"}}, "answer": {"key": "A"},
         "reveal": {"why": "Because."}}
    q.update(over)
    return q


Q1 = question("demo-L1-01-basics-q01", "demo-L1-01-basics", also=["demo-L1-02-more"])
Q2 = question("demo-L1-01-basics-q02", "demo-L1-01-basics", tags=["t2"])
FIRST = [{"op": "put", "id": Q1["id"], "base": "new", "question": Q1},
         {"op": "put", "id": Q2["id"], "base": "new", "question": Q2},
         {"op": "track", "id": "demo", "base": "new", "track": TRACK}] + \
        [{"op": "lesson", "id": l["id"], "base": "new", "lesson": l} for l in LESSONS]


def apply_first(conn):
    bank_db.apply_entries(conn, FIRST)
    conn.commit()


def import_database():
    url = helpers.create_database("bank_db")
    conn = psycopg2.connect(url)
    bank_db.apply_entries(conn, helpers.frozen_entries())
    conn.commit()
    return url, conn


def counts(conn):
    with conn.cursor() as cur:
        out = {}
        for t in bank_db.TABLES:
            cur.execute(f"SELECT count(*) FROM content.{t}")
            out[t] = cur.fetchone()[0]
        return out


class ApplyEntriesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url = helpers.create_database("bank_db")
        cls.conn = psycopg2.connect(cls.url)
        apply_first(cls.conn)

    @classmethod
    def tearDownClass(cls):
        cls.conn.close()
        helpers.drop_database(cls.url)

    def tearDown(self):
        self.conn.rollback()

    def test_question_reads_back_as_its_expanded_payload(self):
        got = bank_db.get_question(self.conn, Q1["id"])
        self.assertEqual(got["sha256"], bank_doc.question_hash(Q1))
        self.assertIsNone(got["change_set_id"])
        self.assertIsInstance(got["updated_at"], str)
        self.assertEqual({k: v for k, v in got.items() if k not in bank_doc.BOOKKEEPING}, bank_doc.expand_question(Q1))
        self.assertIsNone(bank_db.get_question(self.conn, "demo-L1-01-basics-q99"))
        self.assertEqual(bank_db.get_lesson(self.conn, "demo-L1-02-more")["sha256"], bank_doc.lesson_hash(LESSONS[1]))
        self.assertEqual(bank_db.get_track(self.conn, "demo")["sha256"], bank_doc.track_hash(TRACK))
        self.assertEqual(bank_db.get_track(self.conn, "demo")["domain_weights"], {"core": 100})
        self.assertIsNone(bank_db.get_track(self.conn, "nope"))

    def test_also_is_cross_listing_rows(self):
        with self.conn.cursor() as cur:
            cur.execute("SELECT question_id, lesson_id FROM content.cross_listing")
            self.assertEqual(cur.fetchall(), [(Q1["id"], "demo-L1-02-more")])
        self.assertEqual([q["id"] for q in bank_db.lesson_questions(self.conn, "demo-L1-01-basics")], [Q1["id"], Q2["id"]])
        self.assertEqual([l["live_count"] for l in bank_db.list_lessons(self.conn, track="demo")], [2, 0])

    def test_second_apply_retires_moves_pins_and_records_the_change_set(self):
        cs = "cs-20260929-0001-demo"
        self.assertFalse(bank_db.change_set_exists(self.conn, cs))
        bank_db.insert_change_set(self.conn, cs, "a" * 64, "owner", "why", "owner")
        self.assertTrue(bank_db.change_set_exists(self.conn, cs))
        q1 = dict(Q1, also=[])
        lesson = dict(LESSONS[1], status="drafted")
        track = dict(TRACK, version_pin="Demo 2")
        entries = [{"op": "retire", "id": Q2["id"], "base": "x"},
                   {"op": "put", "id": Q1["id"], "base": "x", "question": q1},
                   {"op": "lesson", "id": lesson["id"], "base": "x", "lesson": lesson},
                   {"op": "track", "id": "demo", "base": "x", "track": track}]
        self.assertEqual(bank_db.apply_entries(self.conn, entries, cs), ["demo-L1-01-basics", "demo-L1-02-more"])
        retired = bank_db.get_question(self.conn, Q2["id"])
        self.assertEqual(retired["status"], "retired")
        self.assertEqual(retired["sha256"], bank_doc.question_hash(dict(Q2, status="retired")))
        self.assertEqual(retired["change_set_id"], cs)
        self.assertEqual([q["id"] for q in bank_db.lesson_questions(self.conn, "demo-L1-01-basics")], [Q1["id"]])
        self.assertEqual([q["id"] for q in bank_db.lesson_questions(self.conn, "demo-L1-01-basics", live_only=False)],
                         [Q1["id"], Q2["id"]])
        with self.conn.cursor() as cur:
            cur.execute("SELECT count(*) FROM content.cross_listing")
            self.assertEqual(cur.fetchone()[0], 0)
        self.assertEqual(bank_db.get_question(self.conn, Q1["id"])["also"], [])
        self.assertEqual(bank_db.get_lesson(self.conn, lesson["id"])["status"], "drafted")
        self.assertEqual(bank_db.get_lesson(self.conn, lesson["id"])["sha256"], bank_doc.lesson_hash(lesson))
        self.assertEqual(bank_db.get_track(self.conn, "demo")["version_pin"], "Demo 2")
        self.assertEqual(bank_db.get_track(self.conn, "demo")["change_set_id"], cs)

    def test_retire_of_a_missing_id_raises(self):
        with self.assertRaises(bank_doc.DocError) as ctx:
            bank_db.apply_entries(self.conn, [{"op": "retire", "id": "demo-L1-01-basics-q77", "base": "x"}])
        self.assertEqual(str(ctx.exception), "demo-L1-01-basics-q77: not in the bank")

    def test_question_keeps_its_id_when_it_moves_lesson(self):
        before = bank_db.get_question(self.conn, Q1["id"])
        moved = dict(Q1, lesson_id="demo-L1-02-more")
        self.assertEqual(bank_db.apply_entries(self.conn, [{"op": "put", "id": Q1["id"], "base": "x", "question": moved}]),
                         ["demo-L1-02-more"])
        after = bank_db.get_question(self.conn, Q1["id"])
        self.assertEqual(after["id"], Q1["id"])
        self.assertEqual(after["lesson_id"], "demo-L1-02-more")
        self.assertNotEqual(after["sha256"], before["sha256"])
        self.assertEqual(after["sha256"], bank_doc.question_hash(moved))
        self.assertEqual(bank_db.lesson_questions(self.conn, "demo-L1-02-more")[0]["id"], Q1["id"])


class BaseCheckTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url = helpers.create_database("bank_db")
        cls.conn = psycopg2.connect(cls.url)
        apply_first(cls.conn)

    @classmethod
    def tearDownClass(cls):
        cls.conn.close()
        helpers.drop_database(cls.url)

    def tearDown(self):
        self.conn.rollback()

    def test_clean_bases_and_the_three_conflicts(self):
        q_sha = bank_db.get_question(self.conn, Q1["id"])["sha256"]
        l_sha = bank_db.get_lesson(self.conn, "demo-L1-01-basics")["sha256"]
        t_sha = bank_db.get_track(self.conn, "demo")["sha256"]
        clean = [{"op": "put", "id": Q1["id"], "base": q_sha},
                 {"op": "retire", "id": Q1["id"], "base": q_sha},
                 {"op": "lesson", "id": "demo-L1-01-basics", "base": l_sha},
                 {"op": "track", "id": "demo", "base": t_sha},
                 {"op": "put", "id": "demo-L1-01-basics-q03", "base": "new"}]
        bank_db.publish_lock(self.conn)
        self.assertEqual(bank_db.base_check(self.conn, clean), [])
        wrong = "f" * 64
        self.assertEqual(bank_db.base_check(self.conn, [
            {"op": "put", "id": Q1["id"], "base": "new"},
            {"op": "lesson", "id": "demo-L1-09-none", "base": wrong},
            {"op": "track", "id": "demo", "base": wrong},
        ]), [f"{Q1['id']}: base new but the bank already has it",
             f"demo-L1-09-none: base {wrong[:12]} but the bank has no such row",
             f"demo: base {wrong[:12]} but the bank has {t_sha[:12]}"])

    def test_change_sets_are_numbered_in_order(self):
        self.assertEqual(bank_db.published_change_sets(self.conn), [])
        self.assertEqual(bank_db.insert_change_set(self.conn, "cs-20260929-0001-a", "a" * 64, "au", "r1", "pub"), 1)
        self.assertEqual(bank_db.insert_change_set(self.conn, "cs-20260929-0002-b", "b" * 64, "au", "r2", "pub"), 2)
        self.assertTrue(bank_db.change_set_exists(self.conn, "cs-20260929-0002-b"))
        self.assertFalse(bank_db.change_set_exists(self.conn, "cs-20260929-0003-c"))
        rows = bank_db.published_change_sets(self.conn)
        self.assertEqual([(r["seq"], r["id"], r["reason"]) for r in rows], [(1, "cs-20260929-0001-a", "r1"), (2, "cs-20260929-0002-b", "r2")])
        self.assertEqual(set(rows[0]), {"seq", "id", "file_sha256", "author", "reason", "publisher", "published_at"})
        self.assertIsInstance(rows[0]["published_at"], str)


class FrozenBankTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url, cls.conn = import_database()

    @classmethod
    def tearDownClass(cls):
        cls.conn.close()
        helpers.drop_database(cls.url)

    def test_every_row_hashes_to_its_stored_sha256(self):
        t = time.monotonic()
        rows = bank_db.all_rows(self.conn)
        self.assertLess(time.monotonic() - t, 2.0)
        self.assertEqual({k: len(v) for k, v in rows.items()}, {"tracks": 17, "lessons": 471, "questions": 5238})
        bad = [q["id"] for q in rows["questions"] if bank_doc.question_hash(q) != q["sha256"]]
        self.assertEqual(bad, [], f"{len(bad)} questions differ, first {bad[:5]}")
        self.assertEqual([l["id"] for l in rows["lessons"] if bank_doc.lesson_hash(l) != l["sha256"]], [])
        self.assertEqual([t["slug"] for t in rows["tracks"] if bank_doc.track_hash(t) != t["sha256"]], [])
        hashes = bank_db.table_hashes(self.conn)
        self.assertEqual({k: len(v) for k, v in hashes.items()}, {"track": 17, "lesson": 471, "question": 5238})
        self.assertEqual(hashes["question"][rows["questions"][0]["id"]], rows["questions"][0]["sha256"])

    def test_list_questions_filters(self):
        ls = bank_db.list_questions
        self.assertEqual(len(ls(self.conn, track="linux")), 596)
        self.assertEqual(len(ls(self.conn, lesson="go-L1-03-slices-arrays")), 24)
        self.assertEqual(len(ls(self.conn, format="case-file")), 23)
        self.assertEqual(len(ls(self.conn, launch=True)), 329)
        self.assertEqual(len(ls(self.conn, launch=False)), 5238 - 329)
        self.assertEqual(len(ls(self.conn, tag="debugging")), 6)
        self.assertEqual(len(ls(self.conn, status="retired")), 0)
        with self.conn.cursor() as cur:
            cur.execute("SELECT count(*) FROM content.question q JOIN content.lesson l ON l.id = q.lesson_id WHERE l.level = 'BR'")
            br = cur.fetchone()[0]
        self.assertEqual(len(ls(self.conn, level="BR")), br)
        linux = ls(self.conn, track="linux")
        self.assertEqual(len(ls(self.conn, track="linux", format="case-file", launch=True)),
                         len([q for q in linux if q["format"] == "case-file" and q["launch"]]))
        self.assertEqual(len(ls(self.conn, track="linux", launch=False)), len([q for q in linux if not q["launch"]]))
        one = ls(self.conn, lesson="go-L1-03-slices-arrays")[0]
        self.assertEqual({k: v for k, v in bank_db.get_question(self.conn, one["id"]).items() if k != "updated_at"},
                         {k: v for k, v in one.items() if k != "updated_at"})

    def test_list_questions_order_is_track_level_lesson_question(self):
        rows = bank_db.list_questions(self.conn, track="go")
        lessons = {l["id"]: l for l in bank_db.list_lessons(self.conn, track="go")}
        keys = [(bank_doc.LEVELS.index(lessons[q["lesson_id"]]["level"]), bank_doc.parse_lesson_id(q["lesson_id"])[2],
                 bank_doc.parse_question_id(q["id"])[1]) for q in rows]
        self.assertEqual(keys, sorted(keys))
        slugs = [t["slug"] for t in bank_db.list_tracks(self.conn)]
        self.assertEqual(slugs, sorted(slugs))
        self.assertEqual(len(slugs), 17)

    def test_list_lessons_counts_live_questions(self):
        sql = bank_db.list_lessons(self.conn, track="sql")
        self.assertEqual(len(sql), 28)
        planned = [l for l in sql if l["live_count"] == 0]
        self.assertEqual(len(planned), 25)
        self.assertEqual({l["status"] for l in planned}, {"planned"})
        self.assertEqual(len(bank_db.list_lessons(self.conn)), 471)
        self.assertEqual(sum(l["live_count"] for l in bank_db.list_lessons(self.conn)), 5238)
        self.assertEqual(len(bank_db.lesson_questions(self.conn, "go-L1-03-slices-arrays")), 24)


class CopyAllTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.src_url, cls.src = import_database()
        cls.dst_url = helpers.create_database("bank_db")
        cls.dst = psycopg2.connect(cls.dst_url)

    @classmethod
    def tearDownClass(cls):
        cls.src.close()
        cls.dst.close()
        helpers.drop_database(cls.src_url)
        helpers.drop_database(cls.dst_url)

    def test_copy_is_exact_and_idempotent(self):
        bank_db.insert_change_set(self.src, "cs-20260929-0000-import", "c" * 64, "owner", "import", "owner")
        self.src.commit()
        for _ in range(2):
            bank_db.copy_all(self.src, self.dst)
            self.dst.commit()
            self.assertEqual(counts(self.dst), counts(self.src))
            self.assertEqual(bank_db.table_hashes(self.dst), bank_db.table_hashes(self.src))
        self.assertEqual(counts(self.dst)["question"], 5238)
        self.assertEqual(bank_db.published_change_sets(self.dst), bank_db.published_change_sets(self.src))
        self.assertEqual(bank_db.insert_change_set(self.dst, "cs-20260929-0001-next", "d" * 64, "owner", "next", "owner"), 2)
        self.dst.rollback()


class CreateDatabaseTest(unittest.TestCase):
    def test_create_then_drop(self):
        name = f"bank_test_cd_{uuid.uuid4().hex[:8]}"
        url = bank_db.create_database(helpers.test_url(), name)
        self.assertEqual(url, helpers.with_database(helpers.test_url(), name))
        conn = psycopg2.connect(url)
        with conn.cursor() as cur:
            cur.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'content' ORDER BY 1")
            self.assertEqual([r[0] for r in cur.fetchall()], sorted(bank_db.TABLES + ["bundle"]))
            cur.execute("SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")
            self.assertGreater(cur.fetchone()[0], 0)
        conn.close()
        bank_db.drop_database(helpers.test_url(), name)
        admin = psycopg2.connect(helpers.test_url())
        with admin.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (name,))
            self.assertIsNone(cur.fetchone())
        admin.close()


if __name__ == "__main__":
    unittest.main()
