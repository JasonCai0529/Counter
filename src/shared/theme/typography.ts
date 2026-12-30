import type { TextStyle } from 'react-native';

/**
 * Two typefaces, embedded in the app at build time (app.json, expo-font):
 * Bricolage Grotesque gives titles and numbers their character; Plus Jakarta
 * Sans keeps reading text friendly and clear. Each family carries 400–800, so
 * fontWeight still picks the face. Both have tabular figures.
 */
export const FONT = {
  text: 'Plus Jakarta Sans',
  display: 'Bricolage Grotesque',
} as const;

/** Semantic roles from docs/04, coloured by the theme. */
export function makeType(color: { textPrimary: string; textSecondary: string }) {
  return {
    largeTitle: {
      fontFamily: FONT.display,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: 0.2,
      color: color.textPrimary,
    },
    question: {
      fontFamily: FONT.display,
      fontSize: 28,
      fontWeight: '800',
      lineHeight: 34,
      color: color.textPrimary,
    },
    pageTitle: {
      fontFamily: FONT.display,
      fontSize: 22,
      fontWeight: '800',
      color: color.textPrimary,
    },
    sectionTitle: {
      fontFamily: FONT.display,
      fontSize: 20,
      fontWeight: '700',
      color: color.textPrimary,
    },
    counterTitle: {
      fontFamily: FONT.display,
      fontSize: 17,
      fontWeight: '700',
      color: color.textPrimary,
    },
    body: { fontSize: 17, fontWeight: '400', lineHeight: 23, color: color.textPrimary },
    bodyStrong: { fontSize: 17, fontWeight: '600', color: color.textPrimary },
    button: { fontSize: 17, fontWeight: '700' },
    secondary: { fontSize: 15, fontWeight: '500', lineHeight: 20, color: color.textSecondary },
    caption: { fontSize: 13, fontWeight: '600', color: color.textSecondary },
    /** Main Counter number: ~78/800, fixed width, tabular. */
    displayNumber: {
      fontFamily: FONT.display,
      fontSize: 78,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    statNumber: {
      fontFamily: FONT.display,
      fontSize: 28,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      color: color.textPrimary,
    },
    tileNumber: {
      fontFamily: FONT.display,
      fontSize: 30,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    tabular: { fontVariant: ['tabular-nums'] },
  } satisfies Record<string, TextStyle>;
}
