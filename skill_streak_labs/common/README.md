# Shared material

Everything in this folder is stack-neutral and is read through the stack folders, never
directly. Each stack folder (`../go/`, `../node/`) holds a relative symlink at the old path, so
`go/05-field-notes/07-cache-patterns/NOTES.md` still opens, still renders, and still resolves
its relative links. The file exists once, here.

What lives here and what stays in a stack folder:

| File | Where | Why |
|---|---|---|
| `PROBLEM.md` of Review Room, Incident Drills, Blueprints | here, unless the brief differs between stacks | the task is the same; only the code under review differs |
| `NOTES.md`, `README.md` of Field Notes | here | fundamentals do not depend on the language |
| Playbooks | here | interview technique |
| `ANGLE.md` | stack folder | the stack's lab, snippets, run commands and phrasing for one item |
| `README.md` answer notes of Review Room, Drills, Workbench | stack folder | they explain stack code |
| Workbench `PROBLEM.md` | stack folder | the staged specs and the API differ per stack |
| code, tests, `lab/`, references | stack folder | |

Rules when editing:

- Common text names no stack. Where a stack needs its own sentence, bullet, snippet or command,
  it goes in that stack's `ANGLE.md` next to the symlink, under the same heading it left.
- A common file may say "`ANGLE.md` in this folder" as a code span, never as a link: not every
  stack has an angle for every item.
- If two stacks genuinely need different briefs for one item, the file stays per stack. Today
  that is six Incident Drills whose evidence comes from the runtime itself (crash output,
  goroutine or handle gauges, logs): 03, 04, 05, 07, 08 and 09. Their `PROBLEM.md` is a
  regular file in each stack folder, not a symlink.
- Cross-item links in a common file (`../../03-blueprints/...`) are written for the stack
  tree, so they resolve when the file is opened through a stack symlink, not from `common/`
  itself. Check links through the stack roots.

Tooling, run from `skill_streak_labs/`:

```sh
scripts/check_links.py go node ruby          # every relative link and symlink resolves
scripts/compose.sh go                        # dist/go/: symlinks dereferenced, zip-and-send copy
```

Git stores the symlinks as symlinks. On Windows, clone with `git config core.symlinks true` or
use `scripts/compose.sh` and work from `dist/`.
