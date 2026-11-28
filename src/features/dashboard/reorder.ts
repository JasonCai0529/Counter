/** Slot of each id in a reorderable list. */
export type Positions = Record<string, number>;

export function positionsOf(ids: readonly string[]): Positions {
  const out: Positions = {};
  ids.forEach((id, i) => (out[id] = i));
  return out;
}

/**
 * Move one id to slot `to`; the ids between shift by one to make room.
 * Runs on the UI thread while dragging, so it is a worklet.
 */
export function moveTo(positions: Positions, id: string, to: number): Positions {
  'worklet';
  const from = positions[id];
  if (from === undefined || from === to) return positions;
  const next: Positions = {};
  for (const key in positions) {
    const p = positions[key]!;
    if (key === id) next[key] = to;
    else if (from < to && p > from && p <= to) next[key] = p - 1;
    else if (from > to && p >= to && p < from) next[key] = p + 1;
    else next[key] = p;
  }
  return next;
}

export function orderOf(positions: Positions): string[] {
  return Object.keys(positions).sort((a, b) => positions[a]! - positions[b]!);
}
