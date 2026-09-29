# Motion

Latency first. The numbers are in `tokens.json` `motion`; this page says
where each applies.

| Name | Value | Where |
| --- | --- | --- |
| `instant` | 0 ms | verdict line, verdict dots, option row states (idle, selected, correct, wrong, dimmed), selection changes, skin switch, every state change on the answer path |
| `transition` | 150 ms (allowed range `transitionRange` 120–180) | opacity or transform on secondary chrome: a row expanding, a notice appearing. No mobile screen uses one in 011; the value exists for 012 and later polish |
| `payoff` | 1,200 ms | the pipeline seal on the Done screen only: dots flash from 0 to `payoffDotsEnd` (40%), the seal types on from `payoffTypeStart` (50%) at `typeOnPerChar` 30 ms per character |
| `navigation` | 0 ms | every screen change is a hard cut (tmux window-switch grammar) |

## Rules

1. Nothing on the answer path animates: tap, select, Check, verdict, dots. A
   transition there is a bug.
2. Elsewhere, a transition is 120–180 ms, opacity or transform only, one
   property at a time.
3. Type-on exists only in the payoff. No other text types itself.
4. No springs, bounces, particles, confetti, glows on healthy states.
5. Navigation hard-cuts. No slide, no push, no fade between screens.
6. Reduced motion (`useReducedMotion` on mobile, `prefers-reduced-motion` on
   web) skips the payoff entirely and shows its final state; transitions
   become 0 ms.

## Removed on 2026-09-29

Two mockup behaviours broke the grammar and are gone from `mockups/` and
absent from the clients:

- the 300 ms sliding verdict sheet (`quiz.html`, `quiz-spanish.html`): the
  verdict now renders inline below the input, instantly;
- the 150 ms border and background transition on option rows when the
  verdict revealed (`.opt`): option states now change instantly.
