# Motion

The numbers live in `tokens.json` `motion`. Each token becomes `--motion-<name>`,
`--motion-<name>-delay` and `--motion-<name>-ease` in `tokens.css`. Under
`prefers-reduced-motion: reduce`, `--motion-<name>` becomes the reduced value below, and each
component swaps its keyframes for an opacity-only twin or for none.

| Token | Duration | Delay | Easing | Where | Reduced motion |
| --- | --- | --- | --- | --- | --- |
| `press` | 90 ms | 0 | out | buttons, options and steps scale to 0.98 while held | none (no scale) |
| `select` | 120 ms | 0 | out | selected edge and filled badge on an option, track, goal or step | none (colour changes at once) |
| `verdict` | 220 ms | 0 | out | verdict panel rises 16 px and fades in | 120 ms fade |
| `mark` | 360 ms | 60 ms | out | highlighter swipe behind Right and the answer badge, scaleX 0 to 1 from the left | none (shown at once) |
| `squiggle` | 280 ms | 0 | out | red-pen underline under Not quite draws left to right | none (shown at once) |
| `expand` | 240 ms | 0 | in-out | Full explanation and Why not open and close | none (instant) |
| `advance-out` | 160 ms | 0 | in | the answered card leaves, x 0 to −24 px, opacity 1 to 0 | 120 ms fade |
| `advance-in` | 220 ms | 0 | out | the next card enters, x 24 to 0 px, opacity 0 to 1; a progress segment fills | 120 ms fade |
| `place` | 200 ms | 0 | out | an order step travels from the pool to its slot | none (instant) |
| `unplace` | 160 ms | 0 | in | Undo sends a step back to the pool | none (instant) |
| `sheet-in` | 280 ms | 0 | out | dialogs and sheets: y 100% to 0 on a phone; scale 0.98 to 1 with a fade on the web | 120 ms fade |
| `sheet-out` | 200 ms | 0 | in | dialogs and sheets leaving | 120 ms fade |
| `seal` | 480 ms | 120 ms | out | Done: today's cell fills (scale 0.6 to 1) and the streak number gets its highlighter swipe; not played when today was already done | none (final state) |
| `tick` | 320 ms | 600 ms | out | the tick inside today's cell draws (stroke-dashoffset 1 to 0) | none (static) |
| `refuse` | 240 ms | 0 | in-out | a fourth track is tapped: the row nudges 4 px twice | none (message only) |
| `refuse-msg` | 160 ms | 0 | out | the cap message fades in | 120 ms fade |
| `spinner` | 900 ms, looping | 0 | linear | busy buttons | none (static ring plus the busy label) |

Easings: `out` cubic-bezier(0.16, 1, 0.3, 1); `in` cubic-bezier(0.5, 0, 0.75, 0); `in-out`
cubic-bezier(0.65, 0, 0.35, 1); `linear`.

## Rules

1. Nothing in the daily loop waits for motion: Next card is tappable during `advance-in`.
2. No count-ups, confetti, parallax or idle loops.
3. Under `prefers-reduced-motion`, every transform is removed; only fades of 120 ms or less remain.
4. A motion not in this table is a bug; add the token first.
