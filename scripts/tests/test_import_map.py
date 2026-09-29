"""US3: the markdown bank maps to documents and back with nothing lost (plan.md "Import")."""
import json
import unittest
from collections import Counter

import helpers
import bank_import

ROWS = None
LESSONS = None


def rows():
    global ROWS, LESSONS
    if ROWS is None:
        ROWS = json.loads(helpers.git_show("bank-freeze:exports/questions.json"))
        LESSONS = {l["id"]: l for l in json.loads(helpers.git_show("bank-freeze:exports/lessons.json"))}
    return ROWS


class RowDocRoundTripTest(unittest.TestCase):
    def test_every_frozen_row_survives_row_to_doc_and_back(self):
        bad = []
        for row in rows():
            lesson = LESSONS[row["lesson_id"]]
            doc = bank_import.row_to_doc(row, lesson["schema"])
            back = bank_import.doc_to_row(doc, lesson)
            if back != row:
                bad.append(row["id"])
        self.assertEqual(len(rows()), 5238)
        self.assertEqual(bad, [], f"{len(bad)} rows differ, first {bad[:5]}")

    def test_losses_of_the_example_converter_are_covered(self):
        n = Counter()
        for row in rows():
            doc = bank_import.row_to_doc(row, 1)
            if row["reveal"].get("tradeoffs"):
                n["tradeoffs"] += 1
                self.assertEqual(sorted(doc["reveal"]["tradeoffs"]), list("ABCD"), row["id"])
                self.assertIn("verdict", doc["reveal"]["tradeoffs"]["A"])
            if row["grading"] in ("typed", "self", "sequence", "line", "diff-line", "same-or-not", "lines-in-order", "per-step"):
                n["text"] += 1
                self.assertIn("text", doc["answer"], row["id"])
            if row["grading"] == "key":
                self.assertNotIn("text", doc["answer"], row["id"])
            if row["format"] == "case-file":
                n["case"] += 1
                self.assertEqual([s["n"] for s in doc["case_steps"]], [s["n"] for s in row["answer"]["steps"]])
                self.assertTrue(all("answer" in s for s in doc["case_steps"]), row["id"])
            if row["reveal"].get("why_not"):
                n["why_not"] += 1
                self.assertIsInstance(doc["reveal"]["why_not"], list)
            if row["reveal"].get("verified_output"):
                n["verified_output"] += 1
                self.assertIsInstance(doc["reveal"]["verified_output"], list)
            if row["launch"]:
                n["launch"] += 1
                self.assertEqual(set(doc["launch"]), {"format", "stem", "body", "choices", "answer", "reveal"})
        self.assertEqual(n["tradeoffs"], 399)
        self.assertEqual(n["case"], 23)
        self.assertEqual(n["launch"], 329)
        self.assertGreaterEqual(n["verified_output"], 499)
        self.assertGreater(n["text"], 1500)

    def test_docs_hash_and_dump_as_yaml(self):
        import bank_doc
        for row in rows()[:200]:
            doc = bank_import.row_to_doc(row, 1)
            bank_doc.check_chars(doc)
            self.assertEqual(len(bank_doc.question_hash(doc)), 64)
            back = bank_doc.expand_question(bank_doc.yaml_load(bank_doc.question_yaml(doc)))
            self.assertEqual(back, doc, row["id"])


class TracksMdTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = helpers.git_show("bank-freeze:content/TRACKS.md")
        cls.tracks = bank_import.tracks_from_md(cls.text)
        cls.lessons = bank_import.lessons_from_md(cls.text)

    def test_seventeen_tracks_with_weights_and_pins(self):
        self.assertEqual(len(self.tracks), 17)
        self.assertEqual({t["slug"] for t in self.tracks}, {l["track"] for l in json.loads(helpers.git_show("bank-freeze:exports/lessons.json"))})
        for t in self.tracks:
            self.assertEqual(sum(t["domain_weights"].values()), 100, t["slug"])
        by = {t["slug"]: t for t in self.tracks}
        self.assertEqual(by["go"]["version_pin"], "Go 1.27")
        self.assertEqual(by["linux"]["version_pin"], "Linux kernel 6.x")
        self.assertIsNone(by["algorithms"]["version_pin"])
        self.assertEqual({t["slug"] for t in self.tracks if t["held"]},
                         {"backend-engineering", "frontend-engineering", "sre", "sql", "appsec"})

    def test_471_lessons_each_in_a_domain_of_its_track(self):
        self.assertEqual(len(self.lessons), 471)
        by = {t["slug"]: t for t in self.tracks}
        for l in self.lessons:
            self.assertIn(l["domain"], by[l["track"]]["domain_weights"], l["id"])
            self.assertIn(l["status"], ("planned", "drafted", "verified"), l["id"])
            self.assertGreater(l["target_q"], 0)
        self.assertEqual(Counter(l["status"] for l in self.lessons)["planned"], 52)

    def test_status_mismatch_is_returned_not_raised(self):
        md = [{"id": "sql-L1-03-arithmetic-types", "track": "sql", "domain": "engine-dialects", "level": "L1",
               "title": "Division", "target_q": 12, "status": "planned"}]
        files = {"sql-L1-03-arithmetic-types": {"status": "verified", "title": "Division, rounding and numeric types",
                                                "schema_version": 1, "version_pin": "PostgreSQL 17"}}
        lessons, mismatches = bank_import.merge_lessons(md, files)
        self.assertEqual(lessons[0]["status"], "verified")
        self.assertEqual(lessons[0]["target_q"], 12)
        self.assertEqual(mismatches, [("sql-L1-03-arithmetic-types", "verified", "planned")])


if __name__ == "__main__":
    unittest.main()
