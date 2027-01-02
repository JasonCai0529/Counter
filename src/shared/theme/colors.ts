/**
 * Colour lives in the theme (theme.ts, palettes.ts): components read it with
 * useTheme() or createStyles(), never as raw hex values.
 */

/** The ceremony dim bottoms out at 95% of SCRIM (tuned in the prototype). */
export const SCRIM_MAX = 0.95;

/** Celebration confetti and tap particles: the same in every theme. */
export const CONFETTI = ['#FFC93C', '#FF6B6B', '#5CC8FF', '#8DEE99', '#D89AFF', '#2C19D6'] as const;
