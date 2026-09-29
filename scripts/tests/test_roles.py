"""US1 AS4 and FR-010: the group roles of migration 00002 confine what each login can do."""
import unittest
import uuid

import psycopg2
from psycopg2 import errors

import helpers

SEED = """
INSERT INTO content.track (slug, held, version_pin, domain_weights, sha256)
VALUES ('go', false, 'Go 1.27', '{"language-core": 100}', repeat('0', 64));
INSERT INTO content.lesson (id, track, domain, level, lesson_no, title, status, target_q, schema_version, version_pin, sha256)
VALUES ('go-L1-01-syntax-basics', 'go', 'language-core', 'L1', 1, 'Syntax basics', 'verified', 12, 1, 'Go 1.27', repeat('0', 64)),
       ('go-L2-01-interfaces', 'go', 'language-core', 'L2', 1, 'Interfaces', 'verified', 12, 1, 'Go 1.27', repeat('0', 64));
INSERT INTO content.question (id, lesson_id, q_no, format, status, difficulty, intent, tags, source, last_verified, schema_version, doc, sha256)
VALUES ('go-L1-01-syntax-basics-q01', 'go-L1-01-syntax-basics', 1, 'mcq', 'verified', 2, '{}', '{zero-values}',
        'https://go.dev/ref/spec', '2026-09-26', 1, '{}', repeat('0', 64));
INSERT INTO content.cross_listing (question_id, lesson_id) VALUES ('go-L1-01-syntax-basics-q01', 'go-L2-01-interfaces');
"""


def run(url, statement, params=None):
    """Run one statement as the login of `url` in a rolled-back transaction."""
    conn = psycopg2.connect(url)
    try:
        with conn.cursor() as cur:
            cur.execute(statement, params)
            return cur.fetchone() if cur.description else cur.rowcount
    finally:
        conn.rollback()
        conn.close()


class RolesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tag = uuid.uuid4().hex[:6]
        cls.created_public = []
        admin = psycopg2.connect(helpers.test_url())
        admin.autocommit = True
        with admin.cursor() as cur:
            for role in ("anon", "authenticated"):
                cur.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role,))
                if not cur.fetchone():
                    cur.execute(f"CREATE ROLE {role} NOLOGIN")
                    cls.created_public.append(role)
        admin.close()
        cls.url = helpers.create_database("roles")
        conn = psycopg2.connect(cls.url)
        with conn, conn.cursor() as cur:
            cur.execute(SEED)
        conn.close()
        cls.reader = helpers.create_login(cls.url, f"bank_test_reader_{cls.tag}", "content_reader")
        cls.writer = helpers.create_login(cls.url, f"bank_test_writer_{cls.tag}", "content_writer")

    @classmethod
    def tearDownClass(cls):
        helpers.drop_login(cls.url, f"bank_test_reader_{cls.tag}")
        helpers.drop_login(cls.url, f"bank_test_writer_{cls.tag}")
        helpers.drop_database(cls.url)
        if cls.created_public:
            admin = psycopg2.connect(helpers.test_url())
            admin.autocommit = True
            with admin.cursor() as cur:
                for role in cls.created_public:
                    cur.execute(f"DROP ROLE {role}")
            admin.close()

    def test_reader_selects_but_never_writes(self):
        self.assertEqual(run(self.reader, "SELECT count(*) FROM content.question"), (1,))
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.reader, "UPDATE content.question SET status = status")
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.reader, "DELETE FROM content.question")
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.reader, "DELETE FROM content.cross_listing")

    def test_reader_cannot_see_learner_tables(self):
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.reader, "SELECT count(*) FROM public.review")

    def test_writer_updates_but_never_deletes_questions(self):
        self.assertEqual(run(self.writer, "UPDATE content.question SET status = 'retired'"), 1)
        self.assertEqual(run(self.writer, "INSERT INTO content.change_set (id, file_sha256, author, reason, publisher) "
                                          "VALUES ('cs-20260929-0000-x', repeat('a', 64), 'a', 'r', 'p')"), 1)
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.writer, "DELETE FROM content.question")
        with self.assertRaises(errors.InsufficientPrivilege):
            run(self.writer, "DELETE FROM content.lesson")
        self.assertEqual(run(self.writer, "DELETE FROM content.cross_listing"), 1)

    def test_api_roles_have_no_privilege_on_content(self):
        for role in ("anon", "authenticated"):
            self.assertEqual(run(self.url, "SELECT has_schema_privilege(%s, 'content', 'USAGE')", (role,)), (False,))
            self.assertEqual(run(self.url, "SELECT has_table_privilege(%s, 'content.question', 'SELECT')", (role,)), (False,))


if __name__ == "__main__":
    unittest.main()
