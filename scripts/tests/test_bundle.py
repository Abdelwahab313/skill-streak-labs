"""T017: a bundle built from bank rows equals build_content.py's at `bank-freeze` (plan.md "Bundle")."""
import hashlib
import json
import unittest

import helpers
import bank
import bank_bundle

COMPACT = {"ensure_ascii": False, "separators": (",", ":")}
# Commit 7fd25fa edited this question in the import change set after the `bank-freeze` tag.
EDITED_AFTER_FREEZE = "nestjs-L2-01-custom-providers-q08"


def lesson_key(x):
    return x["track"], x["level"], x["lesson"]


def card(**over):
    c = {"id": "go-L1-01-x-q01", "input": "options", "options": [[], [], [], []], "answer": {"key": "A"}}
    c.update(over)
    return c


class FrozenBundleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        by = helpers.frozen_by_op()
        cls.tracks = [e["track"] for e in by["track"]]
        cls.lessons = [e["lesson"] for e in by["lesson"]]
        cls.questions = [e["question"] for e in by["put"]]
        cls.old = json.loads(helpers.git_show("bank-freeze:apps/mobile/assets/content.json"))

    def build(self, tracks=None, lessons=None, questions=None):
        return bank_bundle.build_bundle(tracks or self.tracks, lessons or self.lessons, questions or self.questions,
                                        version="test", bank_version="cs-test")

    def verified_mcq(self):
        return next(q for q in self.questions if q["status"] == "verified" and q["format"] == "mcq"
                    and q["lesson_id"].startswith("go-"))

    def test_tracks_and_cards_equal_build_content_at_the_tag(self):
        bundle = self.build()
        self.assertEqual(bundle["tracks"], self.old["tracks"])
        self.assertEqual(len(bundle["cards"]), 4417)
        self.assertEqual(len(self.old["cards"]), 4417)
        difficulty = {q["id"]: q["difficulty"] for q in self.questions}
        differing = []
        for new, old in zip(bundle["cards"], self.old["cards"]):
            self.assertEqual(new["id"], old["id"])
            self.assertEqual(new["difficulty"], difficulty[new["id"]], new["id"])
            self.assertIn(new["difficulty"], range(1, 6), new["id"])
            keys = list(new)
            self.assertEqual(keys.index("difficulty"), keys.index("input") + 1, new["id"])
            bare = {k: v for k, v in new.items() if k != "difficulty"}
            if json.dumps(bare, **COMPACT) != json.dumps(old, **COMPACT):
                differing.append(new["id"])
        self.assertEqual(differing, [EDITED_AFTER_FREEZE])

    def test_lessons_are_the_rows_of_the_lessons_with_cards_in_card_order(self):
        bundle = self.build()
        keys = [lesson_key(l) for l in bundle["lessons"]]
        self.assertEqual(keys, list(dict.fromkeys(lesson_key(c) for c in bundle["cards"])))
        self.assertLess(len(keys), len(self.lessons))
        rows = {bank_bundle.bank_doc.parse_lesson_id(l["id"])[:3]: l for l in self.lessons}
        for l in bundle["lessons"]:
            self.assertEqual(list(l), ["track", "level", "lesson", "title", "domain"])
            row = rows[lesson_key(l)]
            self.assertEqual((l["title"], l["domain"]), (row["title"], row["domain"]))

    def test_retiring_a_lessons_only_card_drops_the_lesson(self):
        q = self.verified_mcq()
        key = bank_bundle.bank_doc.parse_lesson_id(q["lesson_id"])[:3]
        only = [x for x in self.questions if x["lesson_id"] != q["lesson_id"] or x["id"] == q["id"]]
        before = self.build(questions=only)["lessons"]
        self.assertIn(key, [lesson_key(l) for l in before])
        after = self.build(questions=[dict(x, status="retired") if x["id"] == q["id"] else x for x in only])["lessons"]
        self.assertEqual(after, [l for l in before if lesson_key(l) != key])

    def test_held_tracks_come_from_the_track_rows(self):
        tracks = [dict(t, held=t["slug"] == "go" or (t["held"] and t["slug"] != "sql")) for t in self.tracks]
        bundle = self.build(tracks=tracks)
        shown = {c["track"] for c in bundle["cards"]}
        self.assertNotIn("go", shown)
        self.assertIn("sql", shown)
        self.assertEqual(bundle["tracks"], sorted(shown))
        for lesson in ("sql-L1-03", "sql-L3-04", "sql-BR-01"):
            self.assertTrue(any(c["id"].startswith(lesson) for c in bundle["cards"]), lesson)

    def test_a_retired_question_leaves_the_bundle(self):
        q = self.verified_mcq()
        questions = [dict(x, status="retired") if x["id"] == q["id"] else x for x in self.questions]
        bundle = self.build(questions=questions)
        self.assertEqual(len(bundle["cards"]), 4416)
        self.assertNotIn(q["id"], {c["id"] for c in bundle["cards"]})
        self.assertEqual(bank_bundle.expected_count(self.tracks, self.lessons, self.questions), 4417)
        self.assertEqual(bank_bundle.expected_count(self.tracks, self.lessons, questions), 4416)

    def test_output_carries_bank_version_and_text_round_trips(self):
        bundle = self.build()
        self.assertEqual(list(bundle), ["version", "bank_version", "tracks", "lessons", "cards"])
        self.assertEqual(bundle["bank_version"], "cs-test")
        text = bank_bundle.bundle_text(bundle)
        self.assertTrue(text.endswith("}\n") and not text.endswith("\n\n"))
        self.assertEqual(json.loads(text), bundle)

    def test_a_question_that_moves_lesson_keeps_its_id(self):
        q = self.verified_mcq()
        track, level, old_no, _ = bank_bundle.bank_doc.parse_lesson_id(q["lesson_id"])
        target = next(l for l in self.lessons if l["track"] == track and l["level"] == level and
                      bank_bundle.bank_doc.parse_lesson_id(l["id"])[2] != old_no)
        questions = [dict(x, lesson_id=target["id"]) if x["id"] == q["id"] else x for x in self.questions]
        moved = next(c for c in self.build(questions=questions)["cards"] if c["id"] == q["id"])
        self.assertEqual(moved["lesson"], bank_bundle.bank_doc.parse_lesson_id(target["id"])[2])
        self.assertNotEqual(moved["lesson"], old_no)
        self.assertEqual(moved["q"], bank_bundle.bank_doc.parse_question_id(q["id"])[1])


class TrackBodiesTest(unittest.TestCase):
    """012 T022: the per-track bodies publish writes to content.bundle (contracts/content-api.md)."""

    @classmethod
    def setUpClass(cls):
        by = helpers.frozen_by_op()
        cls.bundle = bank_bundle.build_bundle([e["track"] for e in by["track"]], [e["lesson"] for e in by["lesson"]],
                                              [e["question"] for e in by["put"]], version="2026-09-30.abc1234", bank_version="cs-test")
        cls.rows = bank_bundle.track_bodies(cls.bundle)

    def test_one_row_per_track_in_slug_order_and_concat_equals_cards(self):
        self.assertEqual([r[0] for r in self.rows], self.bundle["tracks"])
        self.assertEqual(len(self.rows), 12)
        cards = [c for r in self.rows for c in json.loads(r[1])["cards"]]
        self.assertEqual(cards, self.bundle["cards"])
        self.assertEqual(sum(r[4] for r in self.rows), 4417)

    def test_lessons_concat_equals_the_full_bundles(self):
        self.assertEqual([l for r in self.rows for l in json.loads(r[1])["lessons"]], self.bundle["lessons"])

    def problems(self, bodies, reference):
        rows = [{"track": slug, "bank_version": "cs-test", "body": body, "sha256": hashlib.sha256(body.encode()).hexdigest(),
                 "bytes": len(body.encode()), "card_count": len(json.loads(body)["cards"])} for slug, body in bodies]
        return bank.bundle_problems(rows, reference, "cs-test")

    def test_bundle_problems_names_a_body_that_lost_a_lesson(self):
        bodies = [(r[0], r[1]) for r in self.rows]
        self.assertEqual(self.problems(bodies, self.bundle), [])
        slug, body = bodies[3]
        doc = json.loads(body)
        doc["lessons"].pop()
        bodies[3] = (slug, bank_bundle.compact(doc))
        problems = self.problems(bodies, self.bundle)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("lessons", problems[0])
        self.assertIn(slug, problems[0])

    def test_bundle_problems_accepts_rows_and_reference_without_lessons(self):
        bodies = []
        for slug, body, *_ in self.rows:
            doc = json.loads(body)
            del doc["lessons"]
            bodies.append((slug, bank_bundle.compact(doc)))
        self.assertEqual(self.problems(bodies, {k: v for k, v in self.bundle.items() if k != "lessons"}), [])

    def test_each_body_is_a_track_bundle_at_bank_version(self):
        for slug, body, sha256, nbytes, card_count in self.rows:
            doc = json.loads(body)
            self.assertEqual(list(doc), ["version", "bank_version", "tracks", "lessons", "cards"])
            self.assertEqual((doc["version"], doc["bank_version"], doc["tracks"]), ("cs-test", "cs-test", [slug]))
            self.assertTrue(all(c["track"] == slug for c in doc["cards"]))
            self.assertEqual({lesson_key(l) for l in doc["lessons"]}, {lesson_key(c) for c in doc["cards"]})
            self.assertEqual(card_count, len(doc["cards"]))
            self.assertFalse(body.endswith("\n"))
            self.assertEqual(body, json.dumps(doc, **COMPACT))
            self.assertEqual(sha256, hashlib.sha256(body.encode("utf-8")).hexdigest())
            self.assertEqual(nbytes, len(body.encode("utf-8")))
            self.assertGreater(nbytes, len(body))  # non-ASCII content: bytes, not characters


class InvariantsTest(unittest.TestCase):
    def test_clean_cards_pass(self):
        cards = [card(), card(id="go-L1-01-x-q02", input="order", steps=[[], [], []], answer={"key": "C, A, B"}),
                 card(id="go-L1-01-x-q03", input="typed", options=None, answer={"accepted": ["x"]})]
        self.assertEqual(bank_bundle.check_invariants(cards, 3), [])
        self.assertEqual(len(bank_bundle.check_invariants(cards, 4)), 1)

    def test_bad_cards_are_named(self):
        bad = [card(options=[[], [], []]), card(id="go-L1-01-x-q02", answer={"key": "E"}),
               card(id="go-L1-01-x-q03", input="typed", answer={"accepted": []}),
               card(id="go-L1-01-x-q04", input="typed", answer={"accepted": [""]}),
               card(id="go-L1-01-x-q05", input="order", steps=[[], [], []], answer={"key": "A, B, D"}),
               card(id="go-L1-01-x-q05")]
        problems = bank_bundle.check_invariants(bad, 6)
        self.assertEqual(len(problems), 6, problems)
        for i in range(1, 6):
            self.assertTrue(any(f"q0{i}" in p for p in problems), i)


if __name__ == "__main__":
    unittest.main()
