/**
 * Progress colour helpers. The ramps themselves belong to each theme
 * (palettes.ts); Original's is the prototype's green→indigo OKLCH ramp, ported
 * unchanged from the prototype. The same fraction picks the same colour
 * everywhere — ring, mini rings, Dashboard tiles, chart bars, Add button and
 * the number itself.
 */

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Plain JS (not a worklet) piecewise-linear walk through a ramp. */
export function rampColorAt(ramp: readonly string[], t: number): string {
  const scaled = Math.min(1, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const a = channels(ramp[i]!);
  const b = channels(ramp[i + 1]!);
  const mix = a.map((v, k) => Math.round(v + (b[k]! - v) * f));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}
