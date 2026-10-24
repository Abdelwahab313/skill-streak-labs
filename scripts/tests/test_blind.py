"""bank.py blind: an answer-free copy of a lesson for a cold re-key (replaces rekey_strip.py)."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import helpers
import bank_db
import bank_doc
from test_put import LESSON, mcq, seed

BANK = str(helpers.SCRIPTS / "bank.py")
HIDDEN = {"answer", "reveal", "why", "why_not", "verified_output", "tradeoffs", "probe", "handle", "deeper", "variant_of", "trap", "tags", "source"}


def order_steps(n):
    return {
        "id": f"{LESSON}-q{n:02}", "lesson_id": LESSON, "format": "order-steps", "status": "verified", "difficulty": 2,
        "tags": ["procedure"], "trap": True, "source": "https://go.dev/doc", "last_verified": "2026-09-26",
        "stem": "Put the steps in order.",
        "choices": {"steps": {"A": "first", "B": "second", "C": "third", "D": "fourth"}},
        "answer": {"sequence": "A, B, C, D", "text": "A, B, C, D"},
        "reveal": {"why": "That is the order."},
    }


def keys(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield k
            yield from keys(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from keys(v)


class BlindTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.url = helpers.create_database("blind")
        cls.questions = [mcq(n, "ABCD"[(n - 1) % 4]) for n in range(1, 9)] + [order_steps(9)]
        seed(cls.url, cls.questions)
        cls.env = dict(os.environ, DRAFT_URL=cls.url, DRAFT_READ_URL=cls.url)
        cls.tmp = Path(tempfile.mkdtemp(prefix="bank-blind-"))

    @classmethod
    def tearDownClass(cls):
        helpers.drop_database(cls.url)

    def run_bank(self, *args):
        r = subprocess.run([sys.executable, BANK, *args], capture_output=True, text=True, env=self.env)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout

    def test_blind_copy_hides_answers_and_relabels_steps(self):
        out = self.tmp / "blind.yaml"
        msg = self.run_bank("blind", "--draft", LESSON, str(out))
        self.assertIn("9 questions", msg)
        self.assertIn("1 order-steps relabelled", msg)
        self.assertIn("leak=False", msg)
        blinded = bank_doc.yaml_load(out.read_text())
        self.assertEqual(len(blinded), 9)
        self.assertEqual(set(keys(blinded)) & HIDDEN, set())
        steps = [q for q in blinded if q["format"] == "order-steps"][0]["choices"]["steps"]
        self.assertEqual(sorted(steps), list("ABCD"))
        mapping = dict(pair.split("=") for pair in (out.parent / "blind.yaml.steps").read_text().strip().split(", "))
        original = order_steps(9)["choices"]["steps"]
        self.assertEqual({mapping[new]: text for new, text in steps.items()}, original)
        self.assertNotEqual(list(steps.values()), list(original.values()))

    def test_keys_prints_one_answer_per_question(self):
        lines = self.run_bank("blind", "--keys", "--draft", LESSON).splitlines()
        self.assertEqual(len(lines), 9)
        self.assertIn(f"{LESSON}-q01 | A", lines)
        self.assertIn(f"{LESSON}-q09 | A, B, C, D", lines)


if __name__ == "__main__":
    unittest.main()
