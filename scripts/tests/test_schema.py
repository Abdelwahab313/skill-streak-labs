"""FR-003 schema half: every frozen document passes its format's JSON Schema; YAML coercions are rejected."""
import json
import unittest
from pathlib import Path

import helpers
import bank_doc

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

SCHEMA_DIR = bank_doc.ROOT / "content" / "schema"


def validator(fmt):
    defs = json.loads((SCHEMA_DIR / "defs.json").read_text())
    schema = json.loads((SCHEMA_DIR / f"{fmt}.json").read_text())
    registry = Registry().with_resource(defs["$id"], Resource.from_contents(defs))
    return Draft202012Validator(schema, registry=registry)


def errors(q):
    v = validator(q["format"])
    return [(".".join(str(p) for p in e.absolute_path), e.message) for e in v.iter_errors(q)]


class SchemaFilesTest(unittest.TestCase):
    def test_twenty_three_schema_files(self):
        names = sorted(p.stem for p in SCHEMA_DIR.glob("*.json"))
        self.assertEqual(len(names), 23)
        self.assertEqual(set(names), set(bank_doc.FORMATS) | {"defs"})
        for name in names:
            Draft202012Validator.check_schema(json.loads((SCHEMA_DIR / f"{name}.json").read_text()))


class FrozenBankTest(unittest.TestCase):
    def test_every_frozen_document_validates(self):
        validators = {fmt: validator(fmt) for fmt in bank_doc.FORMATS}
        bad = []
        for entry in helpers.frozen_by_op()["put"]:
            q = entry["question"]
            errs = list(validators[q["format"]].iter_errors(q))
            if errs:
                bad.append((q["id"], [".".join(str(p) for p in e.absolute_path) + ": " + e.message[:80] for e in errs[:2]]))
        self.assertEqual(bad, [], f"{len(bad)} documents fail, first {bad[:3]}")


VALID_YAML = """
id: sql-L1-01-nulls-three-valued-q01
lesson_id: sql-L1-01-nulls-three-valued
format: fill-blank
status: draft
difficulty: 2
tags: [null-logic]
source: https://www.postgresql.org/docs/17/functions-comparison.html
last_verified: '2026-09-29'
min_version: '1.20'
stem: Fill the blank so the row with a NULL email is counted.
body:
  code:
    - type: code
      lang: sql
      text: |
        SELECT count(*) FROM users WHERE email ____ NULL;
answer:
  accepted: ['IS']
  text: '`IS`'
reveal:
  why: Comparison with NULL yields unknown; only `IS NULL` tests for it.
"""


class YamlCoercionTest(unittest.TestCase):
    def load(self, text):
        return bank_doc.expand_question(bank_doc.yaml_load(text))

    def test_valid_yaml_passes(self):
        self.assertEqual(errors(self.load(VALID_YAML)), [])

    def test_unquoted_number_in_accepted_is_rejected_with_path(self):
        errs = errors(self.load(VALID_YAML.replace("accepted: ['IS']", "accepted: [48]")))
        self.assertTrue(any(path == "answer.accepted.0" for path, _ in errs), errs)

    def test_unquoted_float_min_version_is_rejected_with_path(self):
        errs = errors(self.load(VALID_YAML.replace("min_version: '1.20'", "min_version: 1.20")))
        self.assertTrue(any(path == "min_version" for path, _ in errs), errs)

    def test_unquoted_date_is_rejected_with_path(self):
        errs = errors(self.load(VALID_YAML.replace("last_verified: '2026-09-29'", "last_verified: 2026-09-29")))
        self.assertTrue(any(path == "last_verified" for path, _ in errs), errs)

    def test_unknown_body_key_is_rejected(self):
        errs = errors(self.load(VALID_YAML.replace("  code:\n", "  snippet:\n")))
        self.assertTrue(any(path == "body" for path, _ in errs), errs)

    def test_yaml_no_stays_a_string_and_fails_a_boolean_field(self):
        errs = errors(self.load(VALID_YAML + "trap: no\n"))
        self.assertTrue(any(path == "trap" for path, _ in errs), errs)


if __name__ == "__main__":
    unittest.main()
