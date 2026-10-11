/** Spacing scale (docs/04): 4 8 12 16 20 24 32 40 48 64. */
export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  x3: 40,
  x4: 48,
  x5: 64,
} as const;

export const radius = {
  field: 10,
  control: 14,
  card: 22,
  sheet: 24,
  pill: 999,
} as const;

export const SCREEN_PADDING = space.lg;
/** iOS minimum touch target. */
export const HIT = 44;
