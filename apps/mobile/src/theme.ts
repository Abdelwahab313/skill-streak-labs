export const colors = {
  canvas: '#040506',
  surface: '#0D0E12',
  hairline: '#1F2128',
  text: '#E6E7EB',
  textMuted: '#8A8F98',
  accent: '#3DD68C',
  error: '#FF6363',
  amber: '#F5A623',
} as const;

export const fonts = {
  sans: 'Inter_400Regular',
  sansSemiBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_400Regular',
  monoSemiBold: 'JetBrainsMono_600SemiBold',
} as const;

export const ring = {
  borderWidth: 1,
  borderColor: colors.hairline,
} as const;

// Motion grammar: state changes instant, other transitions 120–180 ms, payoff ≤ 1.2 s.
export const durations = {
  instant: 0,
  transition: 150,
  payoff: 1200,
} as const;
