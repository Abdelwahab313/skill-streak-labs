"""apps/mobile/assets/content.json from the bank's rows (plan.md "Bundle"); replaces build_content.py.

Contract: specs/1-mvp/001-daily-loop/contracts/content-bundle.md. `tracks`, `lessons` and
`questions` are lists of row dicts (change set payloads or `bank_db.all_rows`; bookkeeping keys
are ignored). A track's `held` flag keeps it out of the bundle.
"""
import hashlib
import json
from collections import Counter

import bank_doc

LEVELS = bank_doc.LEVELS
LAUNCH_FORMATS = bank_doc.LAUNCH_FORMATS
OPTION_FORMATS = {"mcq", "what-breaks", "debug-snippet"}
TYPED_FORMATS = {"fill-blank", "cloze-config"}
# Parent reveal keys a launch rendition reuses unless it overrides them (validate_content LAUNCH_INHERITS).
INHERITED = ["why", "handle", "deeper", "probe", "verified_output"]
blocks = bank_doc.blocks_to_spans


class BundleError(Exception):
    pass


def input_for(fmt, choices):
    if fmt in OPTION_FORMATS or (fmt == "predict-output" and "options" in choices):
        return "options"
    if fmt == "order-steps":
        return "order"
    if fmt in TYPED_FORMATS:
        return "typed"
    return "reveal"


def bundle_view(q):
    """What the launch app shows for a question: itself, its launch rendition over it, or None."""
    if q["format"] in LAUNCH_FORMATS:
        return q
    launch = q.get("launch")
    if not launch:
        return None
    reveal = {k: q["reveal"][k] for k in INHERITED if k in q["reveal"]}
    reveal.update(launch.get("reveal", {}))
    return dict(q, format=launch["format"], stem=launch["stem"], body=launch.get("body", {}),
                choices=launch.get("choices", {}), answer=launch.get("answer", {}), reveal=reveal, launch=None)


def card_for(view, lesson):
    try:
        return _card(view, lesson)
    except KeyError as e:
        raise BundleError(f"{view.get('id')}: missing {e}") from None


def _card(view, lesson):
    qid, fmt, answer, reveal = view["id"], view["format"], view["answer"], view["reveal"]
    track, level, lesson_no, _ = bank_doc.parse_lesson_id(view["lesson_id"])
    inp = input_for(fmt, view["choices"])
    card = {
        "id": qid,
        "track": track,
        "level": level,
        "lesson": lesson_no,
        "q": bank_doc.parse_question_id(qid)[1],
        "format": fmt,
        "input": inp,
        "difficulty": view["difficulty"],
    }
    if view["intent"]:
        card["intent"] = view["intent"]
    if lesson["schema_version"] == 2:
        card["title"] = view["title"]
    card["stem"] = blocks(view["stem"])
    body = view["body"]
    code = body.get("code") or body.get("config") or body.get("scenario")
    if code:
        card["code"] = blocks(code)
    if inp == "options":
        opts = view["choices"]["options"]
        card["options"] = [blocks(opts[k]) for k in "ABCD" if k in opts]
        card["answer"] = {"key": answer["key"]}
    elif inp == "order":
        card["answer"] = {"key": answer["sequence"]}
        steps = view["choices"]["steps"]
        if sorted(answer["sequence"].split(", ")) != sorted(steps):
            raise BundleError(f"{qid}: key {answer['sequence']} is not a permutation of steps {sorted(steps)}")
        card["steps"] = [blocks(steps[k]) for k in sorted(steps)]
    elif inp == "typed":
        card["answer"] = {"accepted": list(answer["accepted"])}
    else:
        card["answer"] = {}
    if inp in ("typed", "reveal"):
        card["answer"]["reveal"] = blocks(answer["text"])
    card["why"] = blocks(reveal["why"])
    for field, name in (("whyNot", "why_not"), ("handle", "handle")):
        if name in reveal:
            card[field] = blocks(reveal[name])
    if "tradeoffs" in reveal:
        verdicts = reveal["tradeoffs"]
        if sorted(verdicts) != list("ABCD"):
            raise BundleError(f"{qid}: tradeoffs needs one item per option A-D")
        card["tradeoffs"] = [{"verdict": verdicts[k]["verdict"], "text": blocks(verdicts[k]["text"])} for k in "ABCD"]
    if view["also"]:
        card["also"] = view["also"]
    for kind in ("deeper", "probe"):
        if kind in reveal:
            card["deeper"] = blocks(reveal[kind])
            card["deeperKind"] = kind
    return card


def _shown(q, by_track, by_lesson):
    """Verified and in a lesson of a track that is not held."""
    if q["status"] != "verified":
        return False
    lesson = by_lesson.get(q["lesson_id"])
    if lesson is None:
        raise BundleError(f"{q['id']}: unknown lesson {q['lesson_id']}")
    track = by_track.get(lesson["track"])
    if track is None:
        raise BundleError(f"{lesson['id']}: unknown track {lesson['track']}")
    return not track["held"]


def cards(tracks, lessons, questions):
    by_track = {t["slug"]: t for t in tracks}
    by_lesson = {l["id"]: l for l in lessons}
    out = [card_for(view, by_lesson[q["lesson_id"]]) for q in questions
           if _shown(q, by_track, by_lesson) and (view := bundle_view(q))]
    out.sort(key=lambda c: (c["track"], LEVELS.index(c["level"]), c["lesson"], c["q"]))
    return out


def lesson_entries(lessons, cards):
    """One entry per lesson with at least one card in `cards`, in card order."""
    shown = {(c["track"], c["level"], c["lesson"]) for c in cards}
    out = []
    for row in lessons:
        track, level, lesson_no, _ = bank_doc.parse_lesson_id(row["id"])
        if (track, level, lesson_no) in shown:
            out.append({"track": track, "level": level, "lesson": lesson_no, "title": row["title"], "domain": row["domain"]})
    out.sort(key=lambda l: (l["track"], LEVELS.index(l["level"]), l["lesson"]))
    return out


def expected_count(tracks, lessons, questions):
    """Verified questions of non-held tracks in a launch format or with a launch rendition, counted
    from the ids and formats alone rather than through card_for."""
    held = {t["slug"] for t in tracks if t["held"]}
    return sum(q["status"] == "verified" and bank_doc.parse_lesson_id(q["lesson_id"])[0] not in held
               and (q["format"] in LAUNCH_FORMATS or bool(q.get("launch"))) for q in questions)


def check_invariants(cards, expected):
    problems = []
    if len(cards) != expected:
        problems.append(f"{len(cards)} cards but {expected} verified questions with a launch view")
    dupes = [i for i, n in Counter(c["id"] for c in cards).items() if n > 1]
    if dupes:
        problems.append(f"duplicate ids {dupes[:5]}")
    for c in cards:
        a = c["answer"]
        if c["input"] == "options" and (len(c["options"]) != 4 or a["key"] not in "ABCD"):
            problems.append(f"{c['id']}: needs 4 options and a key in A-D")
        if c["input"] == "order" and sorted(a["key"].split(", ")) != [chr(65 + i) for i in range(len(c["steps"]))]:
            problems.append(f"{c['id']}: key {a['key']} is not a permutation of the steps")
        if c["input"] == "typed" and not (a["accepted"] and all(a["accepted"])):
            problems.append(f"{c['id']}: no accepted value")
    return problems


def build_bundle(tracks, lessons, questions, version, bank_version):
    """The content bundle, or BundleError naming every failed invariant."""
    all_cards = cards(tracks, lessons, questions)
    problems = check_invariants(all_cards, expected_count(tracks, lessons, questions))
    if problems:
        raise BundleError("\n  ".join(["bundle invariants failed:", *problems]))
    return {"version": version, "bank_version": bank_version,
            "tracks": sorted({c["track"] for c in all_cards}),
            "lessons": lesson_entries(lessons, all_cards), "cards": all_cards}


def compact(doc):
    return json.dumps(doc, ensure_ascii=False, separators=(",", ":"))


def bundle_text(bundle):
    return compact(bundle) + "\n"


def track_bodies(bundle):
    """One (slug, body, sha256, bytes, card_count) per track of `bundle`, in slug order: the
    track bundle document (012 contracts/content-api.md "Track bundle") with `version` =
    `bank_version`, without a trailing newline, so bytes and sha256 describe the served text."""
    by_track = {}
    for c in bundle["cards"]:
        by_track.setdefault(c["track"], []).append(c)
    out = []
    for slug in bundle["tracks"]:
        cards = by_track.get(slug, [])
        lessons = [l for l in bundle["lessons"] if l["track"] == slug]
        body = compact({"version": bundle["bank_version"], "bank_version": bundle["bank_version"], "tracks": [slug],
                        "lessons": lessons, "cards": cards})
        raw = body.encode("utf-8")
        out.append((slug, body, hashlib.sha256(raw).hexdigest(), len(raw), len(cards)))
    return out
