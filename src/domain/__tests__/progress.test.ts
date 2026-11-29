import { parseTarget, parseUserNumber, validateDraft, validateTitle } from '../counter/validation';
import { newId } from '../progress/ids';
import {
  isTargetCrossing,
  normalizeNote,
  parseAmount,
  progressFraction,
  validateLoggedAt,
} from '../progress/rules';

describe('target crossing (docs/07 table)', () => {
  it.each([
    [18, 19, 20, false],
    [19, 20, 20, true],
    [19, 24, 20, true],
    [20, 21, 20, false],
    [0, 5, null, false],
    [0, 1, 1, true],
    [9.5, 10, 10, true],
  ])('%p → %p with target %p = %p', (before, after, target, expected) => {
    expect(isTargetCrossing(before, after, target)).toBe(expected);
  });

  it('allows a fresh crossing after a correction moved progress below target', () => {
    expect(isTargetCrossing(19, 20, 20)).toBe(true);
    // undo → 19, then cross again
    expect(isTargetCrossing(19, 20, 20)).toBe(true);
  });

  it('targetless fraction is null, not 0', () => {
    expect(progressFraction(5, null)).toBeNull();
    expect(progressFraction(5, 10)).toBe(0.5);
  });
});

describe('validation', () => {
  it('requires a trimmed non-empty title', () => {
    expect(validateTitle('   ')).toEqual({ ok: false, error: expect.any(String) });
    expect(validateTitle('  Gym   days ')).toEqual({ ok: true, value: 'Gym days' });
  });
  it('treats an empty target as no target and rejects non-positive values', () => {
    expect(parseTarget('')).toEqual({ ok: true, value: null });
    expect(parseTarget('0')).toMatchObject({ ok: false });
    expect(parseTarget('-3')).toMatchObject({ ok: false });
    expect(parseTarget('abc')).toMatchObject({ ok: false });
    expect(parseTarget('12,5')).toEqual({ ok: true, value: 12.5 });
  });
  it('parses user numbers strictly', () => {
    expect(parseUserNumber('1e5')).toBeNull();
    expect(parseUserNumber('.')).toBeNull();
    expect(parseUserNumber('3.')).toBe(3);
  });
  it('validates whole drafts', () => {
    expect(
      validateDraft({
        title: 'Read',
        mode: 'amount',
        target: null,
        unit: ' pages ',
        period: 'lifetime',
      }),
    ).toEqual({
      ok: true,
      value: {
        title: 'Read',
        mode: 'amount',
        goal: 'total',
        measure: 'count',
        target: null,
        unit: 'pages',
        period: 'lifetime',
      },
    });
    expect(
      validateDraft({ title: 'x', mode: 'swipe', target: null, unit: '', period: 'daily' }).ok,
    ).toBe(false);
  });
  it('normalises notes: empty → null, max 160', () => {
    expect(normalizeNote('   ')).toEqual({ ok: true, value: null });
    expect(normalizeNote(' Long-pot practice ')).toEqual({ ok: true, value: 'Long-pot practice' });
    expect(normalizeNote('x'.repeat(161)).ok).toBe(false);
    expect(normalizeNote('x'.repeat(160)).ok).toBe(true);
  });
  it('requires positive finite amounts', () => {
    expect(parseAmount('60')).toEqual({ ok: true, value: 60 });
    expect(parseAmount('0')).toMatchObject({ ok: false });
    expect(parseAmount('-2')).toMatchObject({ ok: false });
    expect(parseAmount('')).toMatchObject({ ok: false });
  });
  it('rejects future and pre-creation timestamps', () => {
    const now = new Date(2026, 9, 11, 12).getTime();
    expect(validateLoggedAt(now + 60 * 60_000, now, '2026-10-01').ok).toBe(false);
    expect(validateLoggedAt(now + 60_000, now, '2026-10-01')).toEqual({ ok: true, value: now });
    expect(validateLoggedAt(new Date(2026, 8, 30, 23).getTime(), now, '2026-10-01').ok).toBe(false);
    expect(validateLoggedAt(new Date(2026, 9, 1, 0, 0).getTime(), now, '2026-10-01').ok).toBe(true);
  });
  it('generates UUID v4 ids', () => {
    const ids = new Set(Array.from({ length: 500 }, newId));
    expect(ids.size).toBe(500);
    for (const id of ids)
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
