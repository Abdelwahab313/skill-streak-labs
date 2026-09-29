#!/usr/bin/env python3
"""Prepare a lesson for a cold re-key, or print its answer keys.

Usage: rekey_strip.py <lesson.md> <out.md>   answer-free copy for a blind reader;
                                             order-steps are relabelled, mapping in <out.md>.steps
       rekey_strip.py --keys <lesson.md>     one `<id> | <answer>` line per question
"""
import random
import re
import sys

STEP_MAPS: list[str] = []
REVEAL = {"Answer", "Why", "Tradeoffs", "Why not", "Verified-output", "Probe", "Handle", "Deeper"}


def questions(text):
    return re.split(r"^## ", text, flags=re.M)[1:]


def keys(path):
    for q in questions(open(path).read()):
        answer = re.search(r"### Answer\n\s*(.*?)\n\s*\n", q, re.S).group(1).splitlines()[0]
        print(f"{q.split()[0]} | {answer.strip().strip('`')}")


def shuffle_steps(block, rng):
    if not block.startswith("### Steps"):
        return block
    items = re.findall(r"^- [A-Z]\) .*?(?=^- [A-Z]\) |\Z)", block, re.S | re.M)
    head = block[:block.index(items[0])]
    rng.shuffle(items)
    # Relabel after shuffling: kept letters would let a reader sort them back into the authored order.
    labels = [chr(ord("A") + n) for n in range(len(items))]
    STEP_MAPS.append(", ".join(f"{new}={i[2]}" for new, i in zip(labels, items)))
    return head + "".join(f"- {new}) {i[5:].rstrip()}\n" for new, i in zip(labels, items)) + "\n"


def strip(src, dst):
    text = re.sub(r"\A---\n.*?\n---\n", "", open(src).read(), flags=re.S)
    # Only the metadata fence right after the question heading: config fences are yaml too.
    text = re.sub(r"(^## \S+\s*\n)\s*```yaml\n.*?\n```\n", r"\1", text, flags=re.S | re.M)
    rng = random.Random(7)
    blocks = [b for b in re.split(r"(?=^##+ )", text, flags=re.M)
              if not ((m := re.match(r"### (.+?)\s*\n", b)) and m.group(1).strip() in REVEAL)]
    out = "".join(shuffle_steps(b, rng) for b in blocks)
    open(dst, "w").write(out)
    if STEP_MAPS:
        # new label = authored label, one line per order-steps item in file order.
        open(dst + ".steps", "w").write("\n".join(STEP_MAPS) + "\n")
    leaked = bool(re.search(r"fits —|wins when|breaks at|^id: ", out, re.M))
    print(f"{len(questions(out))} questions, sections {sorted(set(re.findall(r'^### (.+)', out, re.M)))}, leak={leaked}")
    return 1 if leaked else 0


if __name__ == "__main__":
    if sys.argv[1:2] == ["--keys"]:
        keys(sys.argv[2])
    else:
        sys.exit(strip(sys.argv[1], sys.argv[2]))
