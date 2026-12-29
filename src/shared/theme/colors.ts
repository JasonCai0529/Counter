/**
 * Semantic color tokens (docs/04). The interface is neutral; progress carries
 * color. Components use these names, never raw hex values.
 */
const palette = {
  ground: '#F4F6F7',
  surface: '#DBDEDF',
  ink: '#1A5B3C',
  text: '#000000',
  subtle: '#66716B',
  muted: '#939899',
  scrim: '#082015',
  mediaScrim: '#080B09',
  card: '#F3F7F2',
  destructive: '#B3261E',
  white: '#FFFFFF',
} as const;

export const color = {
  background: palette.ground,
  surface: palette.surface,
  card: palette.card,
  /** Hairline separators and field outlines: SURFACE at full strength. */
  border: palette.surface,
  textPrimary: palette.text,
  /** Secondary copy; clears 4.5:1 on background. */
  textSecondary: palette.subtle,
  /** Placeholders only — fails as body text contrast. */
  textMuted: palette.muted,
  accent: palette.ink,
  onAccent: palette.ground,
  destructive: palette.destructive,
  scrim: palette.scrim,
  mediaScrim: palette.mediaScrim,
  /** SCRIM at 45%, behind bottom sheets. */
  sheetBackdrop: 'rgba(8,32,21,0.45)',
  /** Light copy on the ceremony scrim. */
  onScrim: palette.ground,
  field: '#E9ECED',
  pressed: 'rgba(26,91,60,0.08)',
  white: palette.white,
} as const;

/** The ceremony dim bottoms out at 95% of SCRIM (tuned in the prototype). */
export const SCRIM_MAX = 0.95;
