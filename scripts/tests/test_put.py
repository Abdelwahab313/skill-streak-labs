"""US1: an agent adds a question without touching a file (bank.py changeset new / put / get / show)."""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import helpers
import bank_db
import bank_doc

BANK = str(helpers.SCRIPTS / "bank.py")
LESSON = "go-L1-01-syntax-basics"

TRACK = {"slug": "go", "held": False, "version_pin": "Go 1.27", "domain_weights": {"language-core": 100}}
LESSONS = [
    {"id": LESSON, "track": "go", "domain": "language-core", "level": "L1", "title": "Syntax basics",
     "status": "verified", "target_q": 12, "schema_version": 1, "version_pin": "Go 1.27"},
    {"id": "go-L1-02-types-zero-values", "track": "go", "domain": "language-core", "level": "L1", "title": "Types",
     "status": "planned", "target_q": 12, "schema_version": 1, "version_pin": "Go 1.27"},
]

CODE = "\n".join(f"        \tline{i} := {i}\t" for i in range(1, 19))  # 8 spaces of YAML indent, then a tab
NEW_YAML = f"""
id: {LESSON}-q09
lesson_id: {LESSON}
format: predict-output
status: draft
difficulty: 2
tags: [zero-values]
source: https://go.dev/ref/spec#The_zero_value
last_verified: '2026-09-29'
stem: What does this print?
body:
  code:
    - type: code
      lang: go
      text: |
        package main
{CODE}
        func main() {{ println("done ") }}
choices:
  options:
    A: '`done`'
    B: a compile error
    C: nothing at all
    D: '`0`'
answer:
  key: B
reveal:
  why: Unused variables are a compile error in Go.
  why_not:
    - type: ul
      items:
        - A) assumes unused locals are allowed
        - C) assumes the program compiles and exits silently
        - D) confuses the zero value with the output
"""


def mcq(n, key, lesson=LESSON, stem="Which option is right?"):
    """A valid schema-1 mcq; option lengths equal so the key is never strictly longest."""
    letters = "ABCD"
    return {
        "id": f"{lesson}-q{n:02}", "lesson_id": lesson, "format": "mcq", "status": "verified", "difficulty": 2,
        "tags": ["syntax"], "source": "https://go.dev/ref/spec", "last_verified": "2026-09-26",
        "stem": f"{stem} ({n})",
        "choices": {"options": {l: f"option {l} text {n:02}" for l in letters}},
        "answer": {"key": key},
        "reveal": {"why": "Because the spec says so.",
                   "why_not": [{"type": "ul", "items": [f"{l}) a misconception" for l in letters if l != key]}]},
    }


def seed(url, questions):
    """Rows as a refresh from the bank would leave them: published under a change set."""
    conn = bank_db.connect_url(url)
    bank_db.insert_change_set(conn, "cs-20260929-0000-seed", "a" * 64, "test", "seed", "test")
    entries = [{"op": "track", "id": "go", "base": "new", "track": TRACK}]
    entries += [{"op": "lesson", "id": l["id"], "base": "new", "lesson": l} for l in LESSONS]
    entries += [{"op": "put", "id": q["id"], "base": "new", "question": q} for q in questions]
    bank_db.apply_entries(conn, entries, "cs-20260929-0000-seed")
    conn.commit()
    conn.close()


class PutTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.draft = helpers.create_database("put_draft")
        cls.bank = helpers.create_database("put_bank")
        # 8 balanced questions: keys A,B,C,D twice, equal option lengths
        cls.seeded = [mcq(n, "ABCD"[(n - 1) % 4]) for n in range(1, 9)]
        seed(cls.draft, cls.seeded)
        seed(cls.bank, cls.seeded)
        cls.repo = Path(tempfile.mkdtemp(prefix="bank-repo-"))
        (cls.repo / "content" / "changes").mkdir(parents=True)
        cls.env = dict(os.environ, BANK_REPO=str(cls.repo), DRAFT_URL=cls.draft, DRAFT_READ_URL=cls.draft,
                       BANK_READ_URL=cls.bank)
        cls.env.pop("BANK_PUBLISH_URL", None)

    @classmethod
    def tearDownClass(cls):
        helpers.drop_database(cls.draft)
        helpers.drop_database(cls.bank)

    def run_bank(self, *args, stdin=None, ok=True):
        r = subprocess.run([sys.executable, BANK, *args], capture_output=True, text=True, env=self.env, input=stdin)
        if ok:
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        else:
            self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout + r.stderr

    def cs_file(self, cs_id):
        return self.repo / "content" / "changes" / f"{cs_id}.yaml"

    def new_cs(self, slug):
        out = self.run_bank("changeset", "new", "--slug", slug, "--reason", "test reason").strip()
        self.assertRegex(out, rf"^cs-\d{{8}}-\d{{4}}-{slug}$")
        return out

    def draft_count(self):
        conn = bank_db.connect_url(self.draft)
        with conn.cursor() as cur:
            cur.execute("SELECT count(*) FROM content.question")
            n = cur.fetchone()[0]
        conn.close()
        return n

    def test_01_changeset_new_creates_the_file(self):
        cs_id = self.new_cs("first")
        cs = bank_doc.read_changeset(self.cs_file(cs_id))
        self.assertEqual(cs["id"], cs_id)
        self.assertEqual(cs["reason"], "test reason")
        self.assertEqual(cs["entries"], [])
        self.assertRegex(cs["created"], r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")

    def test_02_put_valid_yaml_then_get_yaml_byte_identical(self):
        cs_id = self.new_cs("valid")
        src = self.repo / "q09.yaml"
        src.write_text(NEW_YAML)
        out = self.run_bank("put", "--cs", cs_id, str(src))
        self.assertIn(f"put {LESSON}-q09 (base new)", out)
        cs = bank_doc.read_changeset(self.cs_file(cs_id))
        self.assertEqual([(e["op"], e["id"], e["base"]) for e in cs["entries"]], [("put", f"{LESSON}-q09", "new")])
        got = self.run_bank("get", f"{LESSON}-q09", "--yaml", "--draft")
        want_code = bank_doc.yaml_load(NEW_YAML)["body"]["code"][0]["text"]
        got_code = bank_doc.yaml_load(got)["body"]["code"][0]["text"]
        self.assertEqual(got_code, want_code)
        self.assertEqual(want_code.count("\n"), 20)
        self.assertIn("\t", got_code)
        as_json = json.loads(self.run_bank("get", f"{LESSON}-q09", "--draft"))
        self.assertEqual(as_json["status"], "draft")
        self.assertEqual(len(as_json["sha256"]), 64)

    def test_03_broken_rule_changes_nothing(self):
        cs_id = self.new_cs("broken")
        before_file = self.cs_file(cs_id).read_bytes()
        before_count = self.draft_count()
        q = mcq(10, "A")
        del q["reveal"]["why_not"]
        src = self.repo / "broken.json"
        src.write_text(json.dumps(q))
        out = self.run_bank("put", "--cs", cs_id, str(src), ok=False)
        self.assertIn(f"{LESSON}-q10", out)
        self.assertIn("why_not", out)
        self.assertEqual(self.cs_file(cs_id).read_bytes(), before_file)
        self.assertEqual(self.draft_count(), before_count)

    def test_04_broken_lesson_quota_names_lesson_and_quota(self):
        cs_id = self.new_cs("quota")
        before_count = self.draft_count()
        # 8 seeded keys are A,B,C,D,A,B,C,D (+ q09 keyed B from test_02): a third A is fine, so break the band instead
        # by pushing the key share: put three more A-keyed questions at once -> A 5/12 = 42% ok; use 6 -> 8/15 = 53% > 50%
        qs = [mcq(n, "A") for n in range(11, 17)]
        src = self.repo / "quota.json"
        src.write_text(json.dumps(qs))
        out = self.run_bank("put", "--cs", cs_id, str(src), ok=False)
        self.assertIn(LESSON, out)
        self.assertIn("key `A` used", out)
        self.assertEqual(self.draft_count(), before_count)
        self.assertEqual(bank_doc.read_changeset(self.cs_file(cs_id))["entries"], [])

    def test_05_second_put_replaces_entry_and_keeps_first_base(self):
        cs_id = self.new_cs("twice")
        q = mcq(20, "C", stem="First stem")
        src = self.repo / "twice.json"
        src.write_text(json.dumps(q))
        self.run_bank("put", "--cs", cs_id, str(src))
        q["stem"] = "Second stem"
        src.write_text(json.dumps(q))
        self.run_bank("put", "--cs", cs_id, str(src))
        cs = bank_doc.read_changeset(self.cs_file(cs_id))
        self.assertEqual(len(cs["entries"]), 1)
        self.assertEqual(cs["entries"][0]["base"], "new")
        self.assertEqual(cs["entries"][0]["question"]["stem"], "Second stem")
        self.assertEqual(json.loads(self.run_bank("get", f"{LESSON}-q20", "--draft"))["stem"], [{"type": "p", "text": "Second stem"}])

    def test_06_show_diff_against_the_bank(self):
        cs_id = self.new_cs("edit")
        q = dict(self.seeded[0], stem="A changed stem (1)")
        src = self.repo / "edit.json"
        src.write_text(json.dumps(q))
        out = self.run_bank("put", "--cs", cs_id, str(src))
        self.assertIn("base " + bank_doc.question_hash(self.seeded[0])[:12], out)
        shown = self.run_bank("changeset", "show", cs_id, "--diff")
        self.assertIn("1 put", shown)
        self.assertIn("-stem: Which option is right? (1)", shown)
        self.assertIn("+stem: A changed stem (1)", shown)
        plain = self.run_bank("changeset", "show", cs_id)
        self.assertNotIn("+stem", plain)

    def test_07_duplicate_new_id_in_the_same_draft_is_rejected(self):
        first = self.new_cs("dup-a")
        second = self.new_cs("dup-b")
        src = self.repo / "dup.json"
        src.write_text(json.dumps(mcq(30, "D")))
        self.run_bank("put", "--cs", first, str(src))
        out = self.run_bank("put", "--cs", second, str(src), ok=False)
        self.assertIn(f"{LESSON}-q30", out)
        self.assertIn("unpublished change set", out)
        self.assertEqual(bank_doc.read_changeset(self.cs_file(second))["entries"], [])

    def test_08_put_from_stdin_and_missing_lesson(self):
        cs_id = self.new_cs("stdin")
        q = dict(mcq(40, "B", lesson="go-L1-02-types-zero-values"), status="draft")
        self.run_bank("put", "--cs", cs_id, "-", stdin=json.dumps(q))  # a planned lesson takes drafts one at a time
        self.assertEqual(json.loads(self.run_bank("get", q["id"], "--draft"))["lesson_id"], q["lesson_id"])
        out = self.run_bank("put", "--cs", cs_id, "-", stdin=json.dumps(dict(q, status="verified")), ok=False)
        self.assertIn("is planned", out)
        out = self.run_bank("put", "--cs", cs_id, "-", stdin=json.dumps(mcq(1, "A", lesson="go-L3-09-nowhere")), ok=False)
        self.assertIn("go-L3-09-nowhere is not in the draft", out)

    def test_09_retire_and_lesson_and_track_entries(self):
        cs_id = self.new_cs("retire")
        out = self.run_bank("retire", "--cs", cs_id, f"{LESSON}-q20")
        self.assertIn("retire", out)
        self.assertEqual(json.loads(self.run_bank("get", f"{LESSON}-q20", "--draft"))["status"], "retired")
        src = self.repo / "lesson.json"
        src.write_text(json.dumps(dict(LESSONS[1], status="drafted")))
        out = self.run_bank("lesson", "--cs", cs_id, str(src), ok=False)  # 1 draft question: the band gate holds
        self.assertIn("outside the 8-15 band", out)
        src.write_text(json.dumps(dict(LESSONS[1], title="Types and zero values")))
        self.run_bank("lesson", "--cs", cs_id, str(src))
        planned = {"id": "go-L1-03-slices-arrays", "track": "go", "domain": "language-core", "level": "L1",
                   "title": "Slices", "status": "planned", "target_q": 12}
        src.write_text(json.dumps(planned))
        self.run_bank("lesson", "--cs", cs_id, str(src))
        src.write_text(json.dumps({"slug": "rust", "held": False, "version_pin": "Rust 1.98", "domain_weights": {"a": 60, "b": 40}}))
        self.run_bank("track", "--cs", cs_id, str(src))
        cs = bank_doc.read_changeset(self.cs_file(cs_id))
        self.assertEqual([e["op"] for e in cs["entries"]], ["retire", "lesson", "lesson", "track"])
        self.assertEqual(cs["entries"][1]["base"], bank_doc.lesson_hash(LESSONS[1]))
        self.assertEqual(cs["entries"][2]["base"], "new")
        src.write_text(json.dumps({"slug": "bad slug", "domain_weights": {"a": 50}}))
        out = self.run_bank("track", "--cs", cs_id, str(src), ok=False)
        self.assertIn("domain_weights", out)


if __name__ == "__main__":
    unittest.main()
