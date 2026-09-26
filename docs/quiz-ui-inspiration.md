# Quiz-app UI inspiration audit — 2026-09-21

Sources reviewed via live Playwright session (screenshots pulled at full res, not thumbnails):

1. [Kuizu — Educational quiz app](https://dribbble.com/shots/24892796-Kuizu-Educational-quizz-app) (Orenji Studio) — quiz screen, home, leaderboard
2. [Math Quiz App for Kids](https://dribbble.com/shots/24412567-Math-Quiz-App-Gamified-Learning-for-Kids) (Genovefa Chatzimenoikou)
3. [Knowlers — Knowledge Quiz App](https://dribbble.com/shots/26067146-Knowledge-Quiz-App) (Genovefa Chatzimenoikou) — 2 boards
4. [AstroMing](https://www.behance.net/gallery/247588237/AstroMing-Quiz-Mobile-App-UI-Design-Prototype) (Behance, Elvina Guliyeva)
5. [Brainwave — tactile game-show UI](https://dribbble.com/shots/27655784-Brainwave-Quiz-App-UI)
6. [B/W minimal quiz](https://dribbble.com/shots/9777333-Quiz-App)
7. [Dark-mode quiz UI](https://dribbble.com/shots/27094044-Quiz-App-UI-Design)
8. [Gamified Quiz App UI](https://dribbble.com/shots/27031720-Gamified-Quiz-App-UI-Learn-Compete-Win-Daily)
9. [Dark streak exploration](https://dribbble.com/shots/26565883-Quiz-App-UI-Exploration) (Chembrath Sandeep)

Full search grid scanned at https://dribbble.com/search/quiz-app (top ~40 shots). Verdict: the genre defaults to candy gamification (3D trophies, flames, confetti, emoji mascots). The niche openings are exactly where SkillStreak already sits — dark, single-accent, tactile, honest copy. Below: what each source does well, then what to fold into Terminal Prestige.

---

## Per-source: what is genuinely good

### Kuizu (dark charcoal + chalkboard)
- **Subject-matter background texture.** Faint hand-drawn formulas on the canvas give atmosphere with zero layout cost. Our analogue: faint terminal output / dimmed `dmesg`-style scroll behind the dashboard, at ~3% opacity.
- **Question card as physical object** (notebook paper with punch holes). Physical metaphor makes the card feel authored, not generated. We already have this — the terminal window card. Validates the device.
- **Both verdicts visible after answer**: chosen-wrong stays red while correct turns green. No ambiguity about what the right answer was.
- **Escape hatch under the card**: "Confused? Check The Formula Here". Low-pressure doc link at moment of confusion. Our analogue: `man <topic>` link under the question card.
- **Finished-quiz rows carry two metrics** (questions done + avg time/question), not one vanity number.
- Leaderboard: **current-user row tinted in a long list** (rank 23 highlighted) + up/down movement arrows. The "you are here" moment matters more than the podium.
- Not for us: emoji headers, 3D sticker icons, candy-green CTA, flame streak, 09:41 bar — all on our banned list.

### Math Quiz Kids (light lavender)
- One steal: **"Last 5 Success" chip per category** — rolling recent accuracy, far better retention signal than lifetime %. History list shows per-attempt % rings with real dates.
- Everything else is off-audience (pastel, kid mascots).

### Knowlers (dark navy-green + one green accent) — closest to our territory
- **Monochrome dark canvas + exactly one saturated accent** carries the whole app. Proof our no-fourth-hue stance holds for a full quiz product.
- **Quiz as scheduled event** with start time, countdown ring, participant count. Maps directly onto our ops vocabulary — scheduled quizzes read as cron jobs / maintenance windows.
- **Persistent bottom rank ticker during the quiz** (avatar, rank, live "1↑" delta, score). Best competitive device in the whole survey — and it's literally a statusline. Terminal-native translation: tmux-style statusbar pinned under the question card.
- Selected answer = accent outline + dim tint fill; unselected options dim to ~40%. Chrome never brighter than data.
- Leaderboard "me" row in full accent fill — we'd soften to ring + tint per our rules.

### AstroMing (deep purple, Behance)
- **Total single-hue commitment.** Every surface, card, and illustration lives in one hue family; reads premium and coherent. Independently confirms our single-hue heatmap ramp principle — extend it to surface tinting.
- Day-row streak chips on home (7 small day cells) — compact, glanceable; our pod-status week row already beats it semantically.

### Brainwave (cream, thick outlines, hard shadows)
- **Tactile "game-show" component language**: 1px+ dark outlines, chunky rounded cards, letter-prefixed answers (A/B/C/D), oversized score numeral. Zero gradients, zero glow — the most un-AI-looking shot in the survey.
- Per-category **best-score on the list row** and a **locked state with padlock chip**.
- Light theme, but the *outline-first tactility* ports to dark: our 1px rings are the same idea — commit harder to them.

### B/W minimal
- Quiz UI with **zero color** — inverted split (white question panel / black answer panel), lowercase letter indices. Proves color is only needed for verdicts. Editorial restraint = credibility.

### Dark-mode 27094044
- **Answer sheet as a panel overlapping the colored question header** — clear figure/ground split between "prompt" and "your move". Decent structure; execution generic (confetti — banned).

### Dark streak exploration (Sandeep)
- **Completion stat trio** as three equal tiles: time / accuracy / coins. Clean summary grammar. Terminal translation: render as `time`-style output (`real 7m02s · 80% · +80xp`) inside the exit-code footer.
- **Honest streak copy**: "Streaks return to zero if you miss a day." Straight-talk copy is on-brand; our uptime framing already does this.
- **LED-dot segment progress** at top of quiz — discrete dots, lit as you advance. The most terminal-friendly progress device in the survey (reads as a status LED row).
- "Reattempt — to increase accuracy" as secondary action: retry framed as optimization, not failure.

---

## What to fold into Terminal Prestige (recommendations)

Base tokens stay as decided 2026-09-18 — nothing in this survey argues against them; Knowlers and AstroMing independently validate dark + single accent:

| Token | Value | Status |
|---|---|---|
| canvas | `#040506` | keep |
| surface | `#0D0E12` | keep |
| hairline | `#1F2128` | keep |
| text / muted | `#E6E7EB` / `#8A8F98` | keep |
| accent | `#3DD68C` | keep — Knowlers proves one green accent carries a whole quiz app |
| error | `#FF6363` | keep |
| amber | `#F5A623` | keep — reserve for *timed/pending* states (countdowns, scheduled quizzes), never warnings-on-healthy |
| fonts | Inter + JetBrains Mono | keep |
| heatmap ramp | `#0C2417 → #58E5A6`, 5 steps | keep |

**Additions (new tokens):**

| Token | Value | Rationale |
|---|---|---|
| `answer-selected-bg` | `rgba(61,214,140,0.08)` | Knowlers/Kuizu selected-state: tint fill + existing 1px accent ring; no solid fills |
| `answer-wrong-bg` | `rgba(255,99,99,0.08)` | same grammar, error side; both verdicts visible post-answer (Kuizu) |
| `option-dimmed` | text at 40% (`#8A8F98` → ~`#565A63`) | unchosen options recede after answer (Knowlers) |
| `statusline-bg` | `#0A0B0E` (darker than surface) | persistent bottom ticker, mono font — rank/score/streak during quiz (Knowlers, as tmux statusline) |
| `led-on` / `led-off` | `#3DD68C` / `#1F2128` | LED-dot question progress (Sandeep); current dot gets accent ring, no pulse animation |
| `canvas-texture` | accent-family glyphs at ≤3% opacity | Kuizu chalkboard idea, terminal-flavored; must be irregular, never a repeating pattern (AI tell) |

**Interaction/device steals (ranked):**
1. **Statusline rank ticker** during quiz — rank, live delta, score, streak uptime. Signature-device potential equal to the exit-code footer.
2. **LED-dot progress row** replacing any progress bar in the quiz header.
3. **Completion stat trio as `time` output** in the exit-code footer: `✔ exit 0 · real 7m02s · 80% · +80xp`.
4. **"Last 5" rolling accuracy chip** per track on performance-screen track rows (there is no product home screen in the mockup set; index.html is the mockup gallery).
5. **`man <topic>` escape-hatch link** under the question card.
6. **Scheduled quizzes as cron entries** (`@daily 07:00 · aws-cloud L3`) with amber countdown — Knowlers event framing in our vocabulary.
7. **Leaderboard: me-row = accent ring + tint** (not solid fill), movement deltas as `▲`/`▼` in green/red.
8. **Retry copy**: "reattempt — improve accuracy", never "try again!".

**Do not import** (present in nearly every surveyed shot, all on our banned list): flame streak icons, confetti completions, 3D trophy/sticker icons, emoji in headers, 09:41 status bars, candy-green CTAs, middle-dot meta chains, mascots.

Single-sourced caveat: all observations are from one viewing of each shot's static boards; no interaction/motion was inspectable.

---

## Decisions (grill session, 2026-09-21) — settled, implemented in mockups

1. **Terminal is a skin, not the identity.** Base components are theme-neutral mechanics (verdict dots, verdict line, week row, stat trio); vocabulary/glyphs come from a per-theme copy map (`COPY` object in quiz.html) + CSS custom properties. Terminal Prestige is the default global skin; quiz-spanish.html doubles as the neutral-skin proof. No per-track auto-theming.
2. **Ghost-race statusline, not fake ranks.** Quiz header merged into one strip: verdict dots left, mono session stats right (`67% +4 vs avg` — session accuracy + delta vs last-5 baseline). Streak chip removed from quiz screen. Real-rank mode slots in later.
3. **LED dots are a verdict map** (green/red per answered question, ring on current), not just position. Container keeps ARIA progressbar. Reused verbatim as the completion summary row and as the last-5 cells on performance track rows (`.l5`).
4. **Motion grammar: latency-first hybrid.** State changes instant, never animated on the answer-reveal critical path; 120–180ms opacity/transform elsewhere; type-on reserved for payoff moments. `prefers-reduced-motion` skips all sequences (JS-checked too).
5. **The payoff = pipeline seal**, quiz completion only, ~1.2s: header dots flash L→R (30ms stagger) → perimeter accent light-sweep on summary card (conic-gradient border mask, 550ms) → `✔ exit 0` types on (30ms/char) → stat trio counts up (600ms cubic ease-out): `real 7:02 · 90% first-attempt · +45 pts` ("pts", not "xp" — xp is gamification vocabulary and breaks the terminal persona). Streak-tick animation plays only when streak actually extends — mocked 2026-09-25: uptime counter increment (`14d` → `15d`) in the run-summary card, chained 750ms after the count-up (never concurrent with the seal), 180ms accent flash on the value; reduced-motion shows the final `15d` in accent with no flash; reattempt completions do not re-tick.
6. **Retry copy**: "↻ reattempt — improve accuracy" ghost button on summary card.
7. **Keyboard answering** (desktop): `1–4` select with 120ms keycap glow, `Enter` check/continue, `Esc` focuses exit. Keycaps hidden on touch via `@media (hover:none)`.
8. **Jargon guardrail = plain-value pairing**: week-row pod cells are tap-to-caption (`data-cap`, e.g. "Wed — freeze: planned skip, streak preserved"); the caption slot is where neutral-skin labels would live.
9. **Form factor stays as-is**: quiz/performance/goal mobile-framed, dashboard desktop; keyboard answering is the desktop enhancement.
10. **Still deferred**: full cron-scheduled quizzes, real leaderboard (and its me-row treatment).

## Consistency pass (2026-09-25) — applied across the suite

- **Session length is 12 everywhere.** quiz.html/quiz-spanish.html `TOTAL=12` now matches home ("12 cards due"), settings ("Session length: 12 cards"), and the `6/12` interrupted run.
- **Meta chains use pipes, not middle dots.** `·` chains (3+ segments) were on the ban list yet shipped on home/landing; now `~4 min | 7 kubernetes | 3 spanish | 2 first aid` (dim `.sep` pipes, tmux idiom). Two-segment pairs (`7:02 · 90%`) stay.
- **Statusbar is mono on all mobile screens** (goal.html and quiz-spanish.html were sans); session-stats strip is mono in both quizzes.
- **Verdict copy is skinned**: terminal sheet titles `pass`/`fail` (was "Correct"/"Not quite" — "Not quite" is Duolingo-soft); neutral skin (quiz-spanish) says Correct/Incorrect. Wrong answers also render a `- chosen` / `+ correct` diff inside the terminal.
- **`pts`, not `xp`** in the terminal skin (summary trio, settings preview). Plain skin keeps "points".
- **CTA grammar unified**: 52px/15px everywhere (home was 48px), sentence case labels, glossy `inset 0 1px 0 rgba(255,255,255,.25)` highlight removed (contradicted the flat 1px-ring rule).
- **Serif is a sanctioned exception**: Source Serif 4 on language-track sentence content only, never UI chrome (documented at the `--serif` token in quiz-spanish.html).
- **"Track" is the term** (was mixed skill/track): performance card header, goal step label, onboarding AWS card now "14 domains · 6 levels".
- **Manager dashboard speaks neutral**: streak column renders active/lapsed/due today (terminal skin is a user-side preference; "evicted" is undecodable for the EM persona). Compliance KPI names the 2 lapsed engineers.
- **Shipped from the deferred list**: `$ man kubectl-logs` escape hatch under the quiz question card; `@daily 07:30` cron grammar for the settings schedule row; live 1/2-key demo on the landing hero; ics-feed row for the review forecast; per-question exit times now vary (were hardcoded 0.31s/0.29s).
- **Demo-data honesty**: home date fixed to `fri, sep 25` (sep 21 was a Monday), the canonical thu run is `7:02 · 90%` on both home and the quiz summary, settings preview uses a different run (`5:44 · 83%`), landing ghost-race delta varied to `+6`.

Implementation: quiz.html (full: header strip, verdict dots, keyboard, copy map, completion payoff), quiz-spanish.html (header strip, verdict dots, keyboard), performance.html (last-5 cells, week-row captions). All verified in-browser 2026-09-21, zero console errors, reduced-motion paths intact.

**Motion pass (2026-09-25):** the three unshipped payoff pieces are now in the mockups — streak tick (quiz.html run summary, see decision #5), accuracy-chart crosshair readout (performance.html: pointer-snapped mono `date · value%` pill, zero animation by construction, `touch-action:pan-y` keeps vertical scroll), and run-detail expand-in-place (home.html recent-run rows: 160ms `grid-template-rows` unfold, one open at a time, `aria-expanded` buttons). Trend-foot start date corrected `aug 19` → `aug 27` (30 daily points ending fri sep 25). All verified in-browser at 390×844, reduced-motion paths included, zero console errors.

**Full mockup set (2026-09-22):** expanded to 10 navigable screens — landing.html (desktop join hook: CSS-rebuilt quiz card in hero, three-device row, teams heatmap band), onboarding.html (8-card track picker, max 4), home.html (today card + uptime week row + track rows with last-5 + recent runs with exit codes, incl. `✘ exit 130 · interrupted`), skill.html (track detail: topic bars, needs-review flags, expanded lesson list), settings.html (Terminal/Plain segmented toggle with live vocabulary-swap preview — the skin-decoupling proof). Cross-navigation wired: landing→onboarding→goal, home↔skill/quiz/performance/settings, quiz ✕→home. All 10 verified in-browser, zero console/page errors.
