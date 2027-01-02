import { act, renderHook } from '@testing-library/react-native';

import { createStyles } from '../createStyles';
import { PALETTES } from '../palettes';
import { ON_PROGRESS, storedThemeId, THEMES, themeById, withAlpha } from '../theme';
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
const HEX = /^#[0-9A-F]{6}$/i;

describe('themes', () => {
  it('offers seven themes with unique ids, starting with the original', () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      'evergreen',
      'patina',
      'blueprint',
      'fig',
      'dawn',
      'tea',
      'ink',
    ]);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(THEMES.length);
    THEMES.forEach((t) => expect(t.change.length).toBeGreaterThan(0));
  });

  it('keeps Original exactly as the app looked before themes', () => {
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
      [color.background, color.card, color.white].forEach((bg) =>
        expect(contrast(color.destructive, bg)).toBeGreaterThanOrEqual(4.5),
      );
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
    it('the ring deepens or brightens steadily as it fills, never back and forth', () => {
      const l = progress.ramp.map(luminance);
      const steps = l.slice(1).map((v, i) => v - l[i]!);
      const way = Math.sign(l[6]! - l[0]!);
      steps.forEach((d) => expect(d * way).toBeGreaterThan(-0.025));
    });
  });

  // Original keeps the prototype's softer values; the coloured grounds need more.
  it.each(THEMES.filter((t) => t.id !== 'evergreen').map((t) => [t.name, t] as const))(
    '%s keeps progress and placeholders readable on its ground',
    (_, { color, progress }) => {
      progress.textRamp.forEach((c) =>
        [color.background, color.card, color.white].forEach((bg) =>
          expect(contrast(c, bg)).toBeGreaterThanOrEqual(4.5),
        ),
      );
      progress.ramp.forEach((c) => expect(contrast(c, color.background)).toBeGreaterThanOrEqual(3));
      expect(contrast(color.textMuted, color.field)).toBeGreaterThanOrEqual(3);
    },
  );

  it('gives every theme a ground and a change of its own', () => {
    const distance = (a: string, b: string) => {
      const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const [p, q] = [rgb(a), rgb(b)];
      return Math.hypot(...p.map((v, i) => v - q[i]!));
    };
    THEMES.forEach((a, i) =>
      THEMES.slice(i + 1).forEach((b) => {
        expect(distance(a.color.background, b.color.background)).toBeGreaterThan(15);
        expect(
          distance(a.progress.ramp[0], b.progress.ramp[0]) +
            distance(a.progress.ramp[6], b.progress.ramp[6]),
        ).toBeGreaterThan(80);
      }),
    );
    // And the colour visibly changes from an empty ring to a full one.
    THEMES.forEach((t) =>
      expect(distance(t.progress.ramp[0], t.progress.ramp[6])).toBeGreaterThan(70),
    );
  });
});

describe('a stored theme', () => {
  it('is kept when the app still has it', () => {
    THEMES.forEach((t) => expect(storedThemeId(t.id)).toBe(t.id));
  });
  it('moves to the closest theme when it was retired', () => {
    expect(['ocean', 'dusk', 'blossom', 'ember', 'graphite'].map(storedThemeId)).toEqual([
      'blueprint',
      'fig',
      'dawn',
      'tea',
      'ink',
    ]);
  });
  it('falls back to Original when it is missing or unreadable', () => {
    [null, undefined, '', 'neon', 'toString', 7].forEach((v) =>
      expect(storedThemeId(v)).toBe('evergreen'),
    );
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

  it('starts on Original and switches every reader at once', async () => {
    const { result } = await renderHook(() => useTheme());
    expect(result.current.id).toBe('evergreen');
    await act(async () => setTheme('tea'));
    expect(result.current.id).toBe('tea');
    expect(getTheme().id).toBe('tea');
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
    await act(async () => setTheme('patina'));
    expect(result.current.box.backgroundColor).toBe(themeById('patina').color.accent);
    await act(async () => setTheme('evergreen'));
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
