# Contrast

WCAG 2.x ratios of every required pair, computed from `tokens.json` by
`apps/web/test/styles/contrast.test.ts` (014 FR-007), `rgba` composited over `canvas` first.
Text pairs must reach 4.5:1 and non-text edges 3:1 in both appearances. The test fails on any pair
below its bar and prints this table (measured 2026-10-29).

| Pair | Dark | Light |
| --- | --- | --- |
| `ink` on `canvas` | 15.98 | 14.32 |
| `ink` on `surface` | 14.68 | 15.99 |
| `ink` on `raised` | 13.22 | 17.17 |
| `ink` on `sunken` | 16.68 | 12.77 |
| `ink-2` on `canvas` | 9.09 | 7.28 |
| `ink-2` on `surface` | 8.35 | 8.13 |
| `ink-2` on `raised` | 7.52 | 8.73 |
| `ink-2` on `sunken` | 9.49 | 6.49 |
| `ink-3` on `canvas` | 6.84 | 5.77 |
| `ink-3` on `surface` | 6.29 | 6.44 |
| `ink-3` on `raised` | 5.66 | 6.92 |
| `ink-3` on `sunken` | 7.14 | 5.14 |
| `pen` on `canvas` | 7.37 | 5.52 |
| `pen` on `surface` | 6.77 | 6.17 |
| `pen` on `sunken` | 7.69 | 4.92 |
| `pen` on `pen-wash` | 6.04 | 5.19 |
| `on-button` on `button` | 15.98 | 15.99 |
| `on-highlighter` on `highlighter` | 14.14 | 14.05 |
| `ink` on `highlighter-wash` | 11.42 | 15.49 |
| `on-disabled` on `disabled` | **4.52** (lowest text pair) | 4.67 |
| `control-edge` on `surface` (edge) | 3.31 | 3.53 |
| `hatch` on `canvas` (edge) | 3.58 | 3.10 |
| `focus` on `surface` (edge) | 12.99 | 3.69 |

Light `on-disabled` is `#55575C`, not the delivery's `#5F6166`, which measures 4.00:1 on `disabled`.
