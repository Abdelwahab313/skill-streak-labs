# Contrast

**Rule**: every readable text colour reaches at least **4.5:1** (WCAG 2 AA)
against every surface it can sit on: the canvas `#040506` and the surface
`#0D0E12` (and `surface2` `#13151B` where used). `tokens.json`
`contrast.readable` lists the colours allowed for readable text;
`packages/app/test/tokens.test.ts` fails when any of them drops below 4.5 on
the canvas or the surface (spec 011 SC-005).

## Measured ratios

Computed 2026-09-29 with the WCAG relative-luminance formula (Node); 007's
research found `#5C616B` at about 3.2:1 independently.

| Token | Hex | On canvas | On surface | On surface2 | Readable text? |
| --- | --- | --- | --- | --- | --- |
| text | `#E6E7EB` | 16.51 | 15.61 | 14.77 | yes |
| textMuted | `#8A8F98` | 6.28 | 5.94 | 5.62 | yes |
| textDim | `#5C616B` | 3.28 | 3.10 | 2.93 | **no** |
| accent | `#3DD68C` | 10.87 | 10.28 | 9.73 | yes |
| error | `#FF6363` | 7.01 | 6.63 | 6.27 | yes |
| amber | `#F5A623` | 10.06 | 9.52 | 9.00 | yes |
| hairline | `#1F2128` | 1.27 | 1.20 | 1.14 | never (a line) |
| onAccent | `#04150C` | on accent: 10.02 | | | only on an accent fill, which no button uses |

## The `textDim` exception

`textDim` (`--text-3` in the mockups) is kept for three uses only, listed in
`tokens.json` `contrast.textDimAllowedFor`:

- borders and dividers where a hairline is too faint;
- hairline glyphs that carry no information a learner needs to read
  (`·` rank placeholders, `›`/`‹` chevrons next to a readable label);
- disabled glyphs whose label is elsewhere.

The mockups use it for captions and meta text; the clients must not. The
mobile app uses `textMuted` for every secondary text
(`apps/mobile/src/**`, 2026-09-29).

## Colour on colour

- Verdict pass is `accent`, fail is `error`, on the canvas or the surface.
- The primary button is an `accent` ring with an `accent` label on the canvas
  (10.87:1). No button is filled, so `onAccent` is unused in 011.
- Selected option rows use `accentTint` (10% accent) as a fill under `text`
  labels; the tint changes the ratio of `text` by less than 0.5 and stays far
  above 4.5.
