import { act, renderHook } from '@testing-library/react-native';

import { createStyles } from '../createStyles';
import { PALETTES } from '../palettes';
import { ON_PROGRESS, THEMES, themeById, withAlpha } from '../theme';
import { getTheme, setTheme, useTheme } from '../themeStore';

/** WCAG relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
/** Hue angle in degrees, from RGB: enough to tell themes apart. */
function hue(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const HEX = /^#[0-9A-F]{6}$/i;

describe('themes', () => {
  it('offers six themes with unique ids, starting with the original Evergreen', () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      'evergreen',
      'ocean',
      'dusk',
      'blossom',
      'ember',
      'graphite',
    ]);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(THEMES.length);
    THEMES.forEach((t) => expect(t.mood.length).toBeGreaterThan(0));
  });

  it('keeps Evergreen exactly as the app looked before themes', () => {
    const e = themeById('evergreen');
    expect(e.progress.ramp).toEqual([
      '#459B61',
      '#089C7C',
      '#0B9893',
      '#0394A6',
      '#008FBB',
      '#2985D3',
      '#5A79D9',
    ]);
    expect(e.color.background).toBe('#F4F6F7');
    expect(e.color.accent).toBe('#1A5B3C');
    expect(e.color.card).toBe('#F3F7F2');
    expect(e.progress.track).toBe('#DCE4DA');
    expect(e.color.sheetBackdrop).toBe('rgba(8,32,21,0.45)');
  });

  it.each(PALETTES.map((p) => [p.name, p] as const))(
    '%s has every colour as a valid hex',
    (_, p) => {
      [...p.ramp, ...p.textRamp, ...p.faceRamp, ...p.baseRamp, ...Object.values(p.tones)].forEach(
        (c) => expect(c).toMatch(HEX),
      );
      [p.ramp, p.textRamp, p.faceRamp, p.baseRamp].forEach((r) => expect(r).toHaveLength(7));
    },
  );

  describe.each(THEMES.map((t) => [t.name, t] as const))('%s stays readable', (_, t) => {
    const { color, progress } = t;
    it('body and secondary text', () => {
      expect(contrast(color.textPrimary, color.background)).toBeGreaterThanOrEqual(7);
      [color.background, color.card, color.white].forEach((bg) =>
        expect(contrast(color.textSecondary, bg)).toBeGreaterThanOrEqual(4.5),
      );
    });
    it('accent text, buttons and chips', () => {
      [color.background, color.card, color.white, color.accentSoft, color.accentSelected].forEach(
        (bg) => expect(contrast(color.accent, bg)).toBeGreaterThanOrEqual(4.5),
      );
      expect(contrast(color.onAccent, color.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color.statusHit, color.white)).toBeGreaterThanOrEqual(4.5);
    });
    it('progress as text, on cards and white', () => {
      progress.textRamp.forEach((c) => {
        expect(contrast(c, color.card)).toBeGreaterThanOrEqual(3.5);
        expect(contrast(c, color.white)).toBeGreaterThanOrEqual(3.5);
      });
    });
    it('the Add button label on every face colour', () => {
      progress.faceRamp.forEach((c) =>
        expect(contrast(ON_PROGRESS, c)).toBeGreaterThanOrEqual(4.5),
      );
    });
    it('the ring against the screen, and the ceremony copy on its scrim', () => {
      progress.ramp.forEach((c) => expect(contrast(c, color.white)).toBeGreaterThanOrEqual(3));
      expect(contrast(progress.targetless, color.white)).toBeGreaterThanOrEqual(3);
      expect(contrast(color.onScrim, color.scrim)).toBeGreaterThanOrEqual(7);
    });
    it('the ring fills from light-and-early to deep-and-late in one direction', () => {
      // Each ramp keeps Evergreen's lightness band: no stop jumps out.
      const l = progress.ramp.map(luminance);
      expect(Math.max(...l) - Math.min(...l)).toBeLessThan(0.12);
    });
  });

  it('gives each colourful theme its own character, so no two look alike', () => {
    // Graphite is the neutral one. The others differ in their accent and in
    // where their ring starts (the colour of early progress).
    const colourful = THEMES.filter((t) => t.id !== 'graphite');
    const apart = (hues: number[]) => {
      for (let i = 0; i < hues.length; i++) {
        for (let j = i + 1; j < hues.length; j++) {
          const d = Math.abs(hues[i]! - hues[j]!);
          expect(Math.min(d, 360 - d)).toBeGreaterThan(30);
        }
      }
    };
    apart(colourful.map((t) => hue(t.color.accent)));
    apart(colourful.map((t) => hue(t.progress.ramp[0])));
  });
});

describe('withAlpha', () => {
  it('turns a hex into rgba', () => {
    expect(withAlpha('#1A5B3C', 0.08)).toBe('rgba(26,91,60,0.08)');
  });
});

describe('theme store', () => {
  afterEach(async () => {
    await act(async () => setTheme('evergreen'));
  });

  it('starts on Evergreen and switches every reader at once', async () => {
    const { result } = await renderHook(() => useTheme());
    expect(result.current.id).toBe('evergreen');
    await act(async () => setTheme('ember'));
    expect(result.current.id).toBe('ember');
    expect(getTheme().id).toBe('ember');
  });

  it('builds a component’s styles once per theme', async () => {
    const factory = jest.fn(({ color }: { color: { accent: string } }) => ({
      box: { backgroundColor: color.accent },
    }));
    const useStyles = createStyles(factory);
    const { result, rerender } = await renderHook(() => useStyles());
    await rerender({});
    expect(factory).toHaveBeenCalledTimes(1);
    expect(result.current.box.backgroundColor).toBe('#1A5B3C');
    await act(async () => setTheme('ocean'));
    expect(result.current.box.backgroundColor).toBe(themeById('ocean').color.accent);
    await act(async () => setTheme('evergreen'));
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
