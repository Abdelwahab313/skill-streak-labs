#!/usr/bin/env python3
"""Check relative markdown links under one or more roots. Follows symlinks.

Usage: scripts/check_links.py go node ruby common
Exit 1 when any link target is missing or any symlink dangles.
"""
import os
import re
import sys

LINK = re.compile(r"\]\(([^)\s#]+)(?:#[^)]*)?\)")


def main(roots):
    broken = 0
    files = 0
    for root in roots:
        for dirpath, dirnames, filenames in os.walk(root, followlinks=True):
            dirnames[:] = [d for d in dirnames if d != "node_modules"]
            for name in filenames:
                path = os.path.join(dirpath, name)
                if os.path.islink(path) and not os.path.exists(path):
                    print(f"DANGLING SYMLINK {path} -> {os.readlink(path)}")
                    broken += 1
                    continue
                if not name.endswith(".md"):
                    continue
                files += 1
                with open(path, encoding="utf-8") as fh:
                    text = fh.read()
                for target in LINK.findall(text):
                    if "://" in target or target.startswith("mailto:"):
                        continue
                    resolved = os.path.normpath(os.path.join(dirpath, target))
                    if not os.path.exists(resolved):
                        print(f"BROKEN {path}: {target}")
                        broken += 1
    print(f"{files} markdown files, {broken} broken")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or ["."]))
