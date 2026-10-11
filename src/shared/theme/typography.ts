import type { TextStyle } from 'react-native';

import { color } from './colors';

/** iOS system typeface; semantic roles from docs/04. */
export const type = {
  largeTitle: { fontSize: 34, fontWeight: '800', letterSpacing: 0.2, color: color.textPrimary },
  question: { fontSize: 28, fontWeight: '800', lineHeight: 34, color: color.textPrimary },
  pageTitle: { fontSize: 22, fontWeight: '800', color: color.textPrimary },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: color.textPrimary },
  counterTitle: { fontSize: 17, fontWeight: '700', color: color.textPrimary },
  body: { fontSize: 17, fontWeight: '400', lineHeight: 23, color: color.textPrimary },
  bodyStrong: { fontSize: 17, fontWeight: '600', color: color.textPrimary },
  button: { fontSize: 17, fontWeight: '700' },
  secondary: { fontSize: 15, fontWeight: '500', lineHeight: 20, color: color.textSecondary },
  caption: { fontSize: 13, fontWeight: '600', color: color.textSecondary },
  /** Main Counter number: ~78/800, fixed width, tabular. */
  displayNumber: { fontSize: 78, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  tileNumber: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tabular: { fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;
