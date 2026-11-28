import { moveTo, orderOf, positionsOf } from '../dashboard/reorder';

describe('reordering Counters', () => {
  const ids = ['gym', 'reading', 'study', 'water'];

  it('moves an item down, shifting the ones it passes up', () => {
    expect(orderOf(moveTo(positionsOf(ids), 'gym', 2))).toEqual([
      'reading',
      'study',
      'gym',
      'water',
    ]);
  });

  it('moves an item up, shifting the ones it passes down', () => {
    expect(orderOf(moveTo(positionsOf(ids), 'water', 0))).toEqual([
      'water',
      'gym',
      'reading',
      'study',
    ]);
  });

  it('leaves the order alone for a move onto its own slot or an unknown id', () => {
    const p = positionsOf(ids);
    expect(moveTo(p, 'study', 2)).toBe(p);
    expect(moveTo(p, 'nope', 1)).toBe(p);
  });

  it('keeps every slot filled exactly once through a series of moves', () => {
    let p = positionsOf(ids);
    p = moveTo(p, 'gym', 3);
    p = moveTo(p, 'water', 0);
    p = moveTo(p, 'study', 1);
    expect(Object.values(p).sort()).toEqual([0, 1, 2, 3]);
    expect(orderOf(p)).toEqual(['water', 'study', 'reading', 'gym']);
  });
});
