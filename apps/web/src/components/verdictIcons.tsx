// Line icons for options, verdicts and the explanation footer. Decoration only: each sits next to words
// that say the same thing, so all are aria-hidden. Stroke follows currentColor; size comes from CSS.
const LINE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const TickIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const CrossIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}>
    <path d="M7 7l10 10M17 7L7 17" />
  </svg>
);

export const AgainIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}>
    <path d="M18.5 12a6.5 6.5 0 1 1-2-4.7" />
    <path d="M17 3.5v4h-4" />
  </svg>
);

export const InfoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE} strokeWidth={1.8}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8v.01" />
  </svg>
);

export const FlagIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE} strokeWidth={1.8}>
    <path d="M6 21V4M6 4h10l-2 4 2 4H6" />
  </svg>
);
