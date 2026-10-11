/** One decimal at most, trailing zeros dropped; grouping for large values. */
export function formatValue(v: number): string {
  const rounded = Math.round(v * 10) / 10;
  const isInt = Number.isInteger(rounded);
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: isInt ? 0 : 1,
    maximumFractionDigits: isInt ? 0 : 1,
  });
}

/** "+1 session", "+60 min", "+25" */
export function formatDelta(value: number, unit: string): string {
  return unit ? `+${formatValue(value)} ${unit}` : `+${formatValue(value)}`;
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatValue(n)} ${n === 1 ? one : many}`;
}
