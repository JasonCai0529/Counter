import { isBlankMemo, memoPreview, memoTitle, UNTITLED_MEMO } from '../memos/memo';

describe('memos (D-042)', () => {
  it('takes the first line with text as the title, like Notes', () => {
    expect(memoTitle('Groceries\nMilk\nEggs')).toBe('Groceries');
    expect(memoTitle('\n\n  Ideas  \nmore')).toBe('Ideas');
    expect(memoTitle('   \n ')).toBe(UNTITLED_MEMO);
  });

  it('previews the rest on one line', () => {
    expect(memoPreview('Groceries\nMilk\n\n Eggs ')).toBe('Milk Eggs');
    expect(memoPreview('Only a title')).toBe('');
  });

  it('treats whitespace as nothing written', () => {
    expect(isBlankMemo(' \n\t')).toBe(true);
    expect(isBlankMemo('a')).toBe(false);
  });
});
