# No AI look

The interface is the product's main credibility claim ("verified by humans").
Anything that reads as generated undermines it. These tells were purged in the
2026-09-18 critique pass and the 2026-09-25 consistency pass, and 007 FR-004
bans them on the site; every screen review checks them.

Never:

1. Middle-dot meta chains of three or more segments ("A · B · C"). Use dim
   pipes (`|`) as tmux does; a two-segment pair (`7:02 · 90%`) is fine.
2. Footer watermarks, "built with" lines, "made by AI" lines.
3. Phone status bars in product screens (the `09:41` / `16:42` bar), on any
   client.
4. Three or more identical cards in a row (identical-card-kit uniformity); the
   hero number stays un-carded.
5. Synthetic uniform-zigzag chart data; charts carry plausible, irregular data.
6. Duplicate state announcements (the same fact said twice on one screen).
7. Warning colours on healthy states; amber is for timed or pending states
   only.
8. Chrome brighter than data; secondary actions stay secondary.
9. Gradient text.
10. Emoji in headers or labels.
11. Stock illustrations, mascots, 3D trophies and sticker icons.
12. Flame icons, candy green `#58cc02`, confetti, donut KPIs, red–green ramps
    (the design memory's original ban list).
13. Filled buttons, except one ink primary per screen or sheet, and the pen fill on
    the button that confirms a deletion (014 FR-020). Never a highlighter, accent or
    gradient fill. Every other button is an outline or plain text.
14. Fake ranks or fake social proof; the ghost race compares a learner with
    their own last five runs only.
15. A repeating background pattern; a canvas texture, if any, is irregular
    and at 3% or less.

Always:

- a favicon and a clean console on every web page;
- real question ids behind any sample card;
- `XP`, never `pts`, `points` or `score`, and only on the screens a spec names
  (ADR-0023).
