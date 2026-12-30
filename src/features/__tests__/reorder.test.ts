import { moveId, moveTo, orderOf, positionsOf, slotAt } from '../dashboard/reorder';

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

describe('dragging a Dashboard tile', () => {
  const ids = ['gym', 'reading', 'study', 'water'];
  // A hero across the top, then two columns of tiles with 12-point gaps.
  const frames = [
    { x: 0, y: 0, width: 370, height: 140 },
    { x: 0, y: 152, width: 179, height: 160 },
    { x: 191, y: 152, width: 179, height: 160 },
    { x: 0, y: 324, width: 179, height: 160 },
  ];

  it('finds the slot under the finger', () => {
    expect(slotAt(frames, 300, 60)).toBe(0);
    expect(slotAt(frames, 40, 200)).toBe(1);
    expect(slotAt(frames, 250, 300)).toBe(2);
    expect(slotAt(frames, 100, 400)).toBe(3);
  });

  it('reports no slot in the gaps or the empty half of the last row', () => {
    expect(slotAt(frames, 185, 200)).toBe(-1);
    expect(slotAt(frames, 100, 146)).toBe(-1);
    expect(slotAt(frames, 300, 400)).toBe(-1);
  });

  it('moves an id to a new index, shifting the ones between', () => {
    expect(moveId(ids, 'water', 0)).toEqual(['water', 'gym', 'reading', 'study']);
    expect(moveId(ids, 'gym', 2)).toEqual(['reading', 'study', 'gym', 'water']);
    expect(moveId(ids, 'gym', 0)).toEqual(ids);
    expect(moveId(ids, 'reading', 99)).toEqual(['gym', 'study', 'water', 'reading']);
  });
});
