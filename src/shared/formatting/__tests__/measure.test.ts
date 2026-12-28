import { entryParts, entryText } from '../measure';

describe('entryParts', () => {
  it('sets an amount Counter’s unit apart', () => {
    const c = {
      mode: 'amount' as const,
      measure: 'count' as const,
      unit: 'balls',
      goal: 'total' as const,
    };
    expect(entryParts(c, 33)).toEqual({ amount: '+33', unit: 'balls' });
    expect(entryParts({ ...c, goal: 'single' }, 12)).toEqual({ amount: '12', unit: 'balls' });
  });

  it('keeps taps, timers and done as one piece', () => {
    expect(entryParts({ mode: 'tap', unit: 'reps' }, 1)).toEqual({ amount: '+1', unit: '' });
    expect(entryParts({ mode: 'amount', measure: 'time', unit: 'min' }, 90)).toEqual({
      amount: entryText({ mode: 'amount', measure: 'time', unit: 'min' }, 90),
      unit: '',
    });
    expect(entryParts({ mode: 'amount', unit: '' }, 4)).toEqual({ amount: '+4', unit: '' });
  });
});
