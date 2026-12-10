import { addFromListLabel, repeatListLabel } from '../tasks/TaskVisuals';

describe('repeat labels (D-046)', () => {
  it('read as a sentence for yesterday and name older days by date', () => {
    expect(repeatListLabel('2026-12-08', '2026-12-09')).toBe('Repeat yesterday’s list');
    expect(addFromListLabel('2026-12-08', '2026-12-09')).toBe('Add from yesterday’s list');
    expect(repeatListLabel('2026-12-05', '2026-12-09')).toMatch(
      /^Repeat the list from \w{3}, Dec 5$/,
    );
    expect(addFromListLabel('2026-12-05', '2026-12-09')).toMatch(/^Add from \w{3}, Dec 5$/);
  });
});
