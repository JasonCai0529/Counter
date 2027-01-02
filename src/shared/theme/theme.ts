import type { TextStyle } from 'react-native';

import { PALETTES } from './palettes';
import { rampColorAt } from './progress';
import { makeType } from './typography';

/** 'evergreen' is the theme shown as "Original"; the id is already stored on devices. */
export type ThemeId = 'evergreen' | 'patina' | 'blueprint' | 'fig' | 'dawn' | 'tea' | 'ink';

/** Seven stops from an empty ring to a full one. */
type Ramp = readonly [string, string, string, string, string, string, string];

/** A theme as authored in palettes.ts: its hues, before the shared rules apply. */
export type Palette = {
  id: ThemeId;
  name: string;
  /** The change its ring runs through, from empty to full, in words. */
  change: string;
  /** Progress fills: ring, bars, mini gauges. */
  ramp: Ramp;
  /** Progress as text; clears 3.5:1 on cards (4.5:1 in the newer themes). */
  textRamp: Ramp;
  /** The Add button's face, and its base (the edge that shows below it). */
  faceRamp: Ramp;
  baseRamp: Ramp;
  tones: {
    background: string;
    surface: string;
    card: string;
    field: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    scrim: string;
    mediaScrim: string;
    track: string;
    targetless: string;
    accentSoft: string;
    accentSelected: string;
    tick: string;
    gaugeEmpty: string;
    gaugeDark: string;
    gaugeLight: string;
    pageUnder: string;
    statusHit: string;
    backPanel: string;
  };
};

/**
 * Text on the Add button's face. One value for every theme: each face ramp
 * is checked against it (4.5:1), so it stays readable as the face changes.
 */
export const ON_PROGRESS = '#F4F6F7';

/** Same colour at a given opacity: '#1A5B3C', 0.08 → 'rgba(26,91,60,0.08)'. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function buildColor(p: Palette) {
  const t = p.tones;
  return {
    background: t.background,
    surface: t.surface,
    card: t.card,
    /** Hairline separators and field outlines: SURFACE at full strength. */
    border: t.surface,
    field: t.field,
    textPrimary: '#000000',
    /** Secondary copy; clears 4.5:1 on background and white. */
    textSecondary: t.textSecondary,
    /** Placeholders only — fails as body text contrast. */
    textMuted: t.textMuted,
    accent: t.accent,
    onAccent: t.background,
    onProgress: ON_PROGRESS,
    /** A quiet wash of the accent: chips and badges. */
    accentSoft: t.accentSoft,
    /** The fill behind a chosen option. */
    accentSelected: t.accentSelected,
    pressed: withAlpha(t.accent, 0.08),
    destructive: '#B3261E',
    scrim: t.scrim,
    mediaScrim: t.mediaScrim,
    /** SCRIM at 45%, behind bottom sheets. */
    sheetBackdrop: withAlpha(t.scrim, 0.45),
    /** Light copy on the ceremony scrim. */
    onScrim: t.background,
    /** Ring section marks, dark enough to read on every stop of the ramp. */
    tick: t.tick,
    /** Mini bar strip: an empty slot, a past period, the current one. */
    gaugeEmpty: t.gaugeEmpty,
    gaugeLight: t.gaugeLight,
    gaugeDark: t.gaugeDark,
    /** The sheet under the ceremony's calendar page. */
    pageUnder: t.pageUnder,
    /** "Target reached" in History. */
    statusHit: t.statusHit,
    /** The back of the Counter card while it flips for a video reward. */
    backPanel: t.backPanel,
    /** A gentle warning wash; the same in every theme so it always reads as "note this". */
    notice: '#FFF4D6',
    white: '#FFFFFF',
  } as const;
}

function buildProgress(p: Palette) {
  return {
    ramp: p.ramp,
    textRamp: p.textRamp,
    faceRamp: p.faceRamp,
    baseRamp: p.baseRamp,
    /** Even spacing — interpolateColor needs the stops inside a worklet. */
    stops: p.ramp.map((_, i) => i / (p.ramp.length - 1)),
    /** The empty arc: a shade off the card rather than a grey. */
    track: p.tones.track,
    /** Neutral fill for targetless progress (no fake percentage on the ramp). */
    targetless: p.tones.targetless,
    /** The fill colour at a fraction 0..1. Plain JS: inside a worklet use interpolateColor. */
    at: (t: number) => rampColorAt(p.ramp, t),
    /** The text colour at a fraction 0..1. */
    textAt: (t: number) => rampColorAt(p.textRamp, t),
  };
}

export type ThemeColor = ReturnType<typeof buildColor>;
export type ThemeProgress = ReturnType<typeof buildProgress>;
export type ThemeType = ReturnType<typeof makeType>;

export type Theme = {
  id: ThemeId;
  name: string;
  change: string;
  color: ThemeColor;
  progress: ThemeProgress;
  type: ThemeType;
};

function buildTheme(p: Palette): Theme {
  const color = buildColor(p);
  return {
    id: p.id,
    name: p.name,
    change: p.change,
    color,
    progress: buildProgress(p),
    type: makeType(color),
  };
}

export const THEMES: readonly Theme[] = PALETTES.map(buildTheme);
export const DEFAULT_THEME_ID: ThemeId = 'evergreen';

export function isThemeId(v: unknown): v is ThemeId {
  return THEMES.some((t) => t.id === v);
}

/** Themes the app no longer has (D-053), and the closest one it has now. */
const RETIRED: Record<string, ThemeId> = {
  ocean: 'blueprint',
  dusk: 'fig',
  blossom: 'dawn',
  ember: 'tea',
  graphite: 'ink',
};

/** The theme for a stored value, which may be from an older version or unreadable. */
export function storedThemeId(v: unknown): ThemeId {
  if (isThemeId(v)) return v;
  return (typeof v === 'string' && Object.hasOwn(RETIRED, v) && RETIRED[v]) || DEFAULT_THEME_ID;
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}

/** Keeps `TextStyle` checking on the type roles without widening them. */
export type TypeRoles = Record<string, TextStyle>;
