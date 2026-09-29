"""FR-003 rules half, FR-004: every validator rule family fails on a seeded doc and names the id and rule;
the frozen bank passes clean (validate_content.py reports 419/419 on it)."""
import time
import unittest
from collections import defaultdict

import helpers
import bank_rules

SCENARIO = "backend-engineering"


def P(text):
    return [{"type": "p", "text": text}]


def opts(a="`const`", b="`var`", c="`let`", d="`def`"):
    return {"A": P(a), "B": P(b), "C": P(c), "D": P(d)}


def mcq(**over):
    q = {
        "id": "go-L1-01-syntax-basics-q01", "lesson_id": "go-L1-01-syntax-basics", "format": "mcq",
        "status": "verified", "title": None, "difficulty": 2, "intent": [], "tags": ["syntax"], "trap": False,
        "variant_of": None, "min_version": None, "also": [], "source": "https://go.dev/ref/spec",
        "last_verified": "2026-09-29", "schema_version": 1,
        "stem": P("Which keyword declares a constant?"), "body": {},
        "choices": {"options": opts()}, "answer": {"key": "A"},
        "reveal": {"why": P("Go uses `const`."), "why_not": P("The others are not Go keywords.")},
        "case_steps": None, "launch": None,
    }
    q.update(over)
    return q


def tradeoffs(key="A", fits_text="fits: accept: one more hop", wins=2):
    verdicts = {}
    for i, letter in enumerate("ABCD"):
        if letter == key:
            verdicts[letter] = {"verdict": "fits", "text": P(fits_text)}
        elif i <= wins:
            verdicts[letter] = {"verdict": "wins when", "text": P("wins when traffic is low")}
        else:
            verdicts[letter] = {"verdict": "breaks at", "text": P("breaks at 10k rps")}
    return verdicts


def lesson(**over):
    l = {"id": "go-L1-01-syntax-basics", "track": "go", "domain": "language", "level": "L1",
         "title": "Syntax basics", "status": "verified", "target_q": 12, "schema_version": 1, "version_pin": None}
    l.update(over)
    return l


def numbered(qs):
    """Give a list of hand-made questions distinct ids in the helper lesson."""
    for i, q in enumerate(qs, 1):
        q["id"] = f"go-L1-01-syntax-basics-q{i:02d}"
    return qs


class QuestionRulesTest(unittest.TestCase):
    def errs(self, q, **lesson_over):
        errors, _ = bank_rules.question_errors(q, lesson(**lesson_over))
        return "\n".join(errors)

    def warns(self, q, **lesson_over):
        _, warnings = bank_rules.question_errors(q, lesson(**lesson_over))
        return "\n".join(warnings)

    def test_valid_mcq_is_clean(self):
        self.assertEqual(bank_rules.question_errors(mcq(), lesson()), ([], []))

    def test_missing_meta(self):
        e = self.errs(mcq(tags=[], source=""))
        self.assertIn("go-L1-01-syntax-basics-q01: missing meta `tags`", e)
        self.assertIn("missing meta `source`", e)

    def test_unknown_format(self):
        self.assertIn("unknown format `quiz`", self.errs(mcq(format="quiz")))

    def test_missing_section(self):
        e = self.errs(mcq(reveal={"why": P("x")}))
        self.assertIn("go-L1-01-syntax-basics-q01: mcq missing `why_not`", e)
        e = self.errs(mcq(format="predict-output", choices={}, answer={"text": P("3")}, reveal={"why": P("x")}))
        self.assertIn("predict-output missing `code`", e)

    def test_scenario_track_needs_tradeoffs(self):
        e = self.errs(mcq(), track=SCENARIO)
        self.assertIn("missing `tradeoffs`", e)
        q = mcq(reveal={"why": P("x"), "tradeoffs": tradeoffs()})
        self.assertEqual(self.errs(q, track=SCENARIO), "")

    def test_tradeoffs_verdicts(self):
        base = {"why": P("x")}
        t = tradeoffs()
        del t["D"]
        self.assertIn("Tradeoffs needs A-D", self.errs(mcq(reveal={**base, "tradeoffs": t})))
        self.assertIn("Tradeoffs `fits` must be the key A", self.errs(mcq(reveal={**base, "tradeoffs": tradeoffs(key="B")})))
        self.assertIn("`fits` must name its cost after `accept:`",
                      self.errs(mcq(reveal={**base, "tradeoffs": tradeoffs(fits_text="fits: cheap")})))
        e = self.errs(mcq(reveal={**base, "tradeoffs": tradeoffs(wins=1)}), level="L3")
        self.assertIn("Tradeoffs has 1 `wins when`, needs 2", e)
        self.assertEqual(self.errs(mcq(reveal={**base, "tradeoffs": tradeoffs(wins=1)}), level="L1", track=SCENARIO), "")

    def test_case_file_steps(self):
        step = {"n": 1, "title": "Triage", "format": "mcq", "answer": P("A")}
        q = mcq(format="case-file", body={"scenario": P("It is down.")}, choices={}, answer={"text": P("Roll back")},
                reveal={"why": P("x")}, case_steps=[step, dict(step, n=2)])
        self.assertIn("case-file needs 3-5", self.errs(q))

    def test_same_or_not(self):
        q = mcq(format="same-or-not", body={"code_a": P("a"), "code_b": P("b")}, choices={},
                answer={"same": True, "text": P("They differ.")},
                reveal={"why": P("x"), "verified_output": P("ok")})
        self.assertIn("same-or-not answer must start with `same` or `different`", self.errs(q))
        q["answer"] = {"same": True, "text": P("Different: b allocates.")}
        self.assertIn("same-or-not", self.errs(q))
        q["answer"] = {"same": False, "text": P("`Different`: b allocates.")}
        self.assertEqual(self.errs(q), "")

    def test_options_count_and_key(self):
        o = opts()
        del o["D"]
        self.assertIn("expected 4 options A-D, parsed 3", self.errs(mcq(choices={"options": o})))
        self.assertIn("cannot read key letter from Answer", self.errs(mcq(answer={})))
        q = mcq(format="review-diff", body={"diff": P("-a\n+b")}, choices={"comments": o},
                answer={"key": "A", "line": 2, "text": P("2 A")}, reveal={"why": P("x"), "why_not": P("y")})
        self.assertIn("expected 4 options A-D, parsed 3", self.errs(q))

    def test_critique_explanations(self):
        q = mcq(format="critique", choices={"explanations": {"A": P("a"), "B": P("b")}}, answer={"key": "C"},
                reveal={"why": P("x")})
        self.assertIn("expected 3 explanations A-C, parsed 2", self.errs(q))
        q["choices"]["explanations"]["C"] = P("c")
        q["answer"] = {"key": "D"}
        self.assertIn("cannot read key letter", self.errs(q))

    def test_schema2_meta(self):
        e = self.errs(mcq(), schema_version=2)
        self.assertIn("missing `title`", e)
        self.assertIn("`intent` must be a non-empty subset", e)
        self.assertIn("missing `handle`", e)
        q = mcq(title="Const", intent=["learn"], body={"code": P("x := 1")},
                reveal={"why": P("x"), "why_not": P("y"), "handle": P(" ".join(["word"] * 13))})
        e = self.errs(q, schema_version=2)
        self.assertIn("code item without `verified_output`", e)
        self.assertIn("Handle over 12 words", self.warns(q, schema_version=2))

    def test_option_spread_warning(self):
        q = mcq(title="t", intent=["learn"], choices={"options": opts(a="a much longer option text here")},
                reveal={"why": P("x"), "why_not": P("y"), "handle": P("h")})
        self.assertIn("exceed ±30% spread", self.warns(q, schema_version=2))
        self.assertEqual(self.warns(q), "")

    def test_launch_rendition(self):
        launch = {"format": "mcq", "stem": P("s"), "body": {}, "choices": {"options": opts()},
                  "answer": {"key": "A"}, "reveal": {"why_not": P("n")}}
        self.assertIn("Launch on an item already in a launch format", self.errs(mcq(launch=launch)))
        tap = dict(format="tap-line", body={"code": P("c"), "bug": P("b")}, choices={},
                   answer={"line": 1, "text": P("1")}, reveal={"why": P("x")})
        self.assertIn("Launch format must be one of", self.errs(mcq(**tap, launch=dict(launch, format="critique"))))
        self.assertIn("Launch mcq missing `why_not`", self.errs(mcq(**tap, launch=dict(launch, reveal={}))))
        self.assertIn("Launch expected 4 options A-D", self.errs(mcq(**tap, launch=dict(launch, choices={"options": {"A": P("a")}}))))
        self.assertIn("Launch cannot read key letter", self.errs(mcq(**tap, launch=dict(launch, answer={}))))
        self.assertEqual(self.errs(mcq(**tap, launch=launch)), "")

    def test_bundle_side(self):
        typed = mcq(format="fill-blank", body={"code": P("x := ____")}, choices={},
                    answer={"accepted": [""], "text": P("1")}, reveal={"why": P("x")})
        self.assertIn("no accepted value", self.errs(typed))
        order = mcq(format="order-steps", choices={"steps": {"A": P("a"), "B": P("b"), "C": P("c"), "D": P("d")}},
                    answer={"sequence": "B, A, C, E"}, reveal={"why": P("x")})
        self.assertIn("is not a permutation of steps", self.errs(order))
        self.assertIn("unmatched backtick", self.errs(mcq(stem=P("Unclosed `code span"))))

    def test_answer_consistency(self):
        self.assertIn("key grading carries no answer text", self.errs(mcq(answer={"key": "A", "text": P("A")})))
        order = mcq(format="order-steps", choices={"steps": {"A": P("a"), "B": P("b"), "C": P("c"), "D": P("d")}},
                    answer={}, reveal={"why": P("x")})
        self.assertIn("order-steps needs `answer.sequence`", self.errs(order))
        tap = mcq(format="tap-line", body={"code": P("c"), "bug": P("b")}, choices={}, answer={"text": P("1")},
                  reveal={"why": P("x")})
        self.assertIn("tap-line needs `answer.line`", self.errs(tap))
        typed = mcq(format="cloze-config", body={"config": P("k: __")}, choices={}, answer={"text": P("v")},
                    reveal={"why": P("x")})
        self.assertIn("cloze-config needs `answer.accepted`", self.errs(typed))

    def test_forbidden_character(self):
        self.assertIn("forbidden character U+0000", self.errs(mcq(stem=P("bad\x00byte"))))

    def test_version_shift_needs_min_version(self):
        q = mcq(format="version-shift")
        self.assertIn("version-shift needs `min_version`", self.errs(q))
        self.assertEqual(self.errs(mcq(format="version-shift", min_version="1.22")), "")


class SchemaErrorsTest(unittest.TestCase):
    def test_paths_and_unknown_format(self):
        errs = bank_rules.schema_errors(mcq(answer={"key": "E"}))
        self.assertTrue(any(e.startswith("go-L1-01-syntax-basics-q01: answer.key: ") for e in errs), errs)
        errs = bank_rules.schema_errors(mcq(format="quiz"))
        self.assertEqual(len(errs), 1)
        self.assertIn("unknown format", errs[0])
        self.assertEqual(bank_rules.schema_errors(mcq()), [])


class LessonRulesTest(unittest.TestCase):
    def errs(self, qs, **lesson_over):
        errors, _ = bank_rules.lesson_errors(lesson(**lesson_over), qs)
        return "\n".join(errors)

    def test_live_count_band(self):
        self.assertEqual(self.errs([], status="planned"), "")
        self.assertIn("0 questions outside the 8-15 band", self.errs([], status="drafted"))
        e = self.errs(numbered([mcq() for _ in range(7)]) + [mcq(id="go-L1-01-syntax-basics-q99", status="retired")])
        self.assertIn("go-L1-01-syntax-basics: 7 questions outside the 8-15 band for schema 1", e)
        self.assertIn("outside the 16-24 band for schema 2", self.errs(numbered([mcq() for _ in range(8)]), schema_version=2))

    def test_key_balance_and_longest(self):
        e = self.errs(numbered([mcq() for _ in range(8)]))
        self.assertIn("go-L1-01-syntax-basics: key `A` used 8/8 (100%) > 50%", e)
        self.assertIn("key strictly longest in 8/8 (100%) > 40%", e)
        spread = numbered([mcq(answer={"key": k}, choices={"options": opts(a="`aa`", b="`bb`", c="`cc`", d="`dd`")})
                           for k in "ABCDABCD"])
        self.assertEqual(self.errs(spread), "")

    def test_bundle_view_balance(self):
        launch = {"format": "mcq", "stem": P("s"), "body": {}, "choices": {"options": opts()},
                  "answer": {"key": "A"}, "reveal": {"why_not": P("n")}}
        qs = numbered([mcq(format="tap-line", body={"code": P("c"), "bug": P("b")}, choices={},
                           answer={"line": 1, "text": P("1")}, reveal={"why": P("x")}, launch=launch) for _ in range(8)])
        e = self.errs(qs)
        self.assertIn("go-L1-01-syntax-basics: bundle view: key `A` used 8/8 (100%) > 50%", e)
        self.assertIn("bundle view: key strictly longest", e)

    def test_variant_of(self):
        qs = numbered([mcq() for _ in range(2)])
        qs[1]["variant_of"] = "go-L1-01-syntax-basics-q77"
        self.assertIn("go-L1-01-syntax-basics-q02: variant-of points to unknown id go-L1-01-syntax-basics-q77",
                      self.errs(qs, schema_version=2))

    def test_scenario_quotas(self):
        e = self.errs(numbered([mcq() for _ in range(8)]), track=SCENARIO)
        self.assertIn("go-L1-01-syntax-basics: option items 8/8 > two thirds", e)
        self.assertIn("evidence items 0 < 2", e)
        self.assertIn("no order-steps item", e)

    def test_schema2_level_quotas(self):
        e = self.errs(numbered([mcq() for _ in range(16)]), schema_version=2, level="L2")
        for fragment in ("plain mcq 16 > 4", "hands-on 0 < 6", "traps 0 < 3", "tool-output items < 1",
                         "review-diff 0 < 1", "case-file 0 != 1", "variant families 0 < 4", "distinct formats 1 < 6",
                         "intent `learn` on 0 items < 4", "intent `polish` on 0 items < 4"):
            self.assertIn(fragment, e)


class BankRulesTest(unittest.TestCase):
    def test_bank_wide(self):
        lessons = [lesson()]
        qs = [mcq(), mcq(also=["go-L1-02-nope"], variant_of="go-L1-01-syntax-basics-q55"),
              mcq(id="rust-L1-01-x-q01", lesson_id="rust-L1-01-x")]
        e = "\n".join(bank_rules.bank_errors(lessons, qs))
        self.assertIn("go-L1-01-syntax-basics-q01: duplicate question id", e)
        self.assertIn("also points to unknown lesson go-L1-02-nope", e)
        self.assertIn("variant_of points to unknown id go-L1-01-syntax-basics-q55", e)
        self.assertIn("rust-L1-01-x-q01: lesson rust-L1-01-x does not exist", e)
        self.assertEqual(bank_rules.bank_errors(lessons, [mcq()]), [])


class FrozenBankTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        groups = helpers.frozen_by_op()
        cls.lessons = [e["lesson"] for e in groups["lesson"]]
        cls.questions = [e["question"] for e in groups["put"]]

    def test_clean_run(self):
        self.assertEqual((len(self.lessons), len(self.questions)), (471, 5238))
        by_lesson = defaultdict(list)
        for q in self.questions:
            by_lesson[q["lesson_id"]].append(q)
        started = time.monotonic()
        errors, warnings = [], []
        for l in self.lessons:
            e, w = bank_rules.check_lesson(l, by_lesson.get(l["id"], []))
            errors += e
            warnings += w
        elapsed = time.monotonic() - started
        print(f"frozen bank: {len(errors)} errors, {len(warnings)} warnings, {elapsed:.1f}s")
        self.assertEqual(errors, [], f"{len(errors)} errors, first {errors[:10]}")
        self.assertLess(elapsed, 60)
        self.assertEqual(bank_rules.bank_errors(self.lessons, self.questions), [])


if __name__ == "__main__":
    unittest.main()
