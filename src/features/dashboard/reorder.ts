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

/** Where a Dashboard tile sits in the grid, relative to the grid. */
export type Frame = { x: number; y: number; width: number; height: number };

/**
 * The slot under a point in the grid, or -1 between slots (the gaps), where
 * a drag keeps its current slot. Runs on the UI thread while dragging.
 */
export function slotAt(frames: readonly Frame[], x: number, y: number): number {
  'worklet';
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]!;
    if (x >= f.x && x <= f.x + f.width && y >= f.y && y <= f.y + f.height) return i;
  }
  return -1;
}

/** `ids` with `id` moved to index `to`; the ones between shift by one. */
export function moveId(ids: readonly string[], id: string, to: number): string[] {
  'worklet';
  const rest = ids.filter((x) => x !== id);
  const at = Math.max(0, Math.min(to, rest.length));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
