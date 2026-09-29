"""bank_doc: prose codec, Blocks shorthand, YAML dump, character rule, hash (plan.md "Question document")."""
import hashlib
import json
import unittest

import helpers  # noqa: F401  (puts scripts/ on sys.path)
import bank_doc


class ProseCodecTest(unittest.TestCase):
    def roundtrip(self, spans):
        text = bank_doc.encode_spans(spans)
        self.assertEqual(bank_doc.decode_prose(text), spans, text)
        return text

    def test_plain_code_span(self):
        self.assertEqual(self.roundtrip([{"t": "Run "}, {"c": "go vet"}, {"t": "."}]), "Run `go vet`.")

    def test_code_span_with_one_and_two_backticks(self):
        self.assertEqual(self.roundtrip([{"c": "a`b"}]), "``a`b``")
        self.assertEqual(self.roundtrip([{"c": "a``b"}]), "```a``b```")
        self.roundtrip([{"t": "x "}, {"c": "`"}, {"t": " y"}])

    def test_code_span_starting_or_ending_with_backtick(self):
        self.assertEqual(self.roundtrip([{"c": "`x"}]), "`` `x ``")
        self.roundtrip([{"c": "x`"}])
        self.roundtrip([{"c": "``"}])

    def test_tabs_trailing_spaces_backslashes(self):
        self.roundtrip([{"c": "a\tb"}, {"t": " then "}, {"c": "c  "}])
        self.roundtrip([{"c": "  lead"}, {"t": "\\n is not a newline "}, {"c": "\\\\"}])
        self.roundtrip([{"c": " both "}])
        self.roundtrip([{"t": "tab\tin\ttext"}])

    def test_unmatched_backtick_is_an_error(self):
        with self.assertRaises(bank_doc.DocError):
            bank_doc.decode_prose("one ` alone")
        with self.assertRaises(bank_doc.DocError):
            bank_doc.decode_prose("``open` never closes")


DOC = {
    "id": "go-L1-01-syntax-basics-q01",
    "lesson_id": "go-L1-01-syntax-basics",
    "format": "predict-output",
    "status": "draft",
    "difficulty": 2,
    "tags": ["zero-values"],
    "source": "https://go.dev/ref/spec#The_zero_value",
    "last_verified": "2026-09-29",
    "stem": "What does this print?",
    "body": {"code": [{"type": "code", "lang": "go", "text": "package main\n\nfunc main() {\n\tvar s string\t\n\tprintln(s == \"\")   \n}"}]},
    "choices": {"options": {"A": "`true`", "B": "`false`", "C": "a compile error", "D": "`nil`"}},
    "answer": {"key": "A"},
    "reveal": {
        "why": "Every type has a zero value; for `string` it is `\"\"`.",
        "why_not": [{"type": "ul", "items": ["B) confuses empty with unset", "C) it compiles", "D) strings are never `nil`"]}],
        "verified_output": [{"type": "code", "lang": None, "text": "true\n"}, "go version go1.27.1 darwin/arm64"],
    },
}


class ShorthandTest(unittest.TestCase):
    def test_expand_turns_strings_into_single_p_blocks(self):
        q = bank_doc.expand_question(DOC)
        self.assertEqual(q["stem"], [{"type": "p", "text": "What does this print?"}])
        self.assertEqual(q["choices"]["options"]["A"], [{"type": "p", "text": "`true`"}])
        self.assertEqual(q["reveal"]["verified_output"][1], {"type": "p", "text": "go version go1.27.1 darwin/arm64"})
        self.assertEqual(q["reveal"]["why_not"][0]["type"], "ul")
        self.assertIsNone(q["title"])
        self.assertEqual(q["intent"], [])
        self.assertFalse(q["trap"])

    def test_compact_uses_shorthand_exactly_for_a_single_p(self):
        q = bank_doc.expand_question(DOC)
        c = bank_doc.compact_question(q)
        self.assertEqual(c["stem"], "What does this print?")
        self.assertEqual(c["reveal"]["why"], "Every type has a zero value; for `string` it is `\"\"`.")
        self.assertIsInstance(c["reveal"]["why_not"], list)
        self.assertIsInstance(c["reveal"]["verified_output"], list)
        self.assertEqual(c["reveal"]["verified_output"][1], {"type": "p", "text": "go version go1.27.1 darwin/arm64"})
        self.assertNotIn("title", c)
        self.assertNotIn("intent", c)
        self.assertEqual(bank_doc.expand_question(c), q)

    def test_two_paragraphs_never_compact_to_a_string(self):
        q = bank_doc.expand_question(dict(DOC, stem=["one", "two"]))
        self.assertEqual(q["stem"], [{"type": "p", "text": "one"}, {"type": "p", "text": "two"}])
        self.assertEqual(bank_doc.compact_question(q)["stem"], q["stem"])


class YamlTest(unittest.TestCase):
    def test_multiline_strings_are_literal_blocks_and_dump_is_stable(self):
        q = bank_doc.expand_question(DOC)
        text = bank_doc.question_yaml(q)
        self.assertIn("text: |\n", text)
        self.assertNotIn('\\t', text)
        self.assertNotIn('\\n', text)
        again = bank_doc.question_yaml(bank_doc.expand_question(bank_doc.yaml_load(text)))
        self.assertEqual(text, again)

    def test_yaml_round_trip_is_identical(self):
        q = bank_doc.expand_question(DOC)
        self.assertEqual(bank_doc.expand_question(bank_doc.yaml_load(bank_doc.question_yaml(q))), q)

    def test_yaml_1_2_scalars(self):
        loaded = bank_doc.yaml_load("a: no\nb: 1.20\nc: '1.20'\nd: 2026-09-29\n")
        self.assertEqual(loaded["a"], "no")
        self.assertEqual(loaded["b"], 1.2)
        self.assertEqual(loaded["c"], "1.20")
        self.assertNotIsInstance(loaded["d"], str)

    def test_changeset_file_key_order(self):
        cs = {"entries": [{"question": bank_doc.expand_question(DOC), "base": "new", "op": "put", "id": DOC["id"]}],
              "created": "2026-09-29T14:32:00Z", "reason": "r", "author": "a", "id": "cs-20260929-1432-x"}
        text = bank_doc.changeset_text(cs)
        self.assertTrue(text.startswith("id: cs-20260929-1432-x\nauthor: a\nreason: r\ncreated: '2026-09-29T14:32:00Z'\nentries:\n"))
        self.assertRegex(text, r"entries:\n  - op: put\n    id: go-L1-01-syntax-basics-q01\n    base: new\n    question:\n      id: ")
        self.assertEqual(bank_doc.changeset_text(bank_doc.yaml_load(text)), text)


class CharacterRuleTest(unittest.TestCase):
    def test_rejects_forbidden_characters_with_path(self):
        for bad in ["\r", "\x07", "\x7f", "\u0085", " ", " ", "﻿"]:
            q = dict(DOC, reveal=dict(DOC["reveal"], why=f"bad{bad}char"))
            with self.assertRaises(bank_doc.DocError) as ctx:
                bank_doc.check_chars(bank_doc.expand_question(q))
            self.assertIn("reveal.why[0].text", str(ctx.exception))
        bank_doc.check_chars(bank_doc.expand_question(DOC))  # tab and newline pass


class HashTest(unittest.TestCase):
    def test_hash_is_sha256_of_sorted_compact_json_without_bookkeeping(self):
        q = bank_doc.expand_question(DOC)
        q["change_set_id"] = "cs-x"
        q["updated_at"] = "2026-09-29T00:00:00Z"
        q["sha256"] = "0" * 64
        payload = {k: v for k, v in q.items() if k not in ("change_set_id", "updated_at", "sha256")}
        want = hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
        self.assertEqual(bank_doc.question_hash(q), want)
        self.assertEqual(len(want), 64)
        self.assertNotEqual(bank_doc.question_hash(dict(q, status="verified")), want)


if __name__ == "__main__":
    unittest.main()
