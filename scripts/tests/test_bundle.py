"""T017: a bundle built from bank rows equals build_content.py's at `bank-freeze` (plan.md "Bundle")."""
import json
import unittest

import helpers
import bank_bundle

COMPACT = {"ensure_ascii": False, "separators": (",", ":")}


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
        for new, old in zip(bundle["cards"], self.old["cards"]):
            if new != old:
                key = next((k for k in old if new.get(k) != old.get(k)), None) or next(k for k in new if k not in old)
                self.fail(f"{old['id']} (built {new['id']}): first differing key {key!r}:\n"
                          f"  new {json.dumps(new.get(key), **COMPACT)[:300]}\n  old {json.dumps(old.get(key), **COMPACT)[:300]}")
            if list(new) != list(old):
                self.fail(f"{old['id']}: key order {list(new)} != {list(old)}")
        self.assertEqual(json.dumps(bundle["cards"], **COMPACT), json.dumps(self.old["cards"], **COMPACT))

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
        self.assertEqual(list(bundle), ["version", "bank_version", "tracks", "cards"])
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

    def test_each_body_is_a_track_bundle_at_bank_version(self):
        import hashlib
        for slug, body, sha256, nbytes, card_count in self.rows:
            doc = json.loads(body)
            self.assertEqual(list(doc), ["version", "bank_version", "tracks", "cards"])
            self.assertEqual((doc["version"], doc["bank_version"], doc["tracks"]), ("cs-test", "cs-test", [slug]))
            self.assertTrue(all(c["track"] == slug for c in doc["cards"]))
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
