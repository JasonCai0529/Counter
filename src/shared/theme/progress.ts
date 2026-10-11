/**
 * Progress color ramps (protected; ported unchanged from the prototype).
 *
 * Generated in OKLCH along one hue path (152° green → 268° indigo) at a fixed
 * lightness band: midpoints keep their chroma and the path avoids the yellow
 * corridor where dark tones turn olive. The same fraction picks the same
 * color everywhere — ring, mini rings, Dashboard tiles, chart bars, Add button
 * and the number itself.
 */
export const RAMP = ['#459B61', '#089C7C', '#0B9893', '#0394A6', '#008FBB', '#2985D3', '#5A79D9'];

/** Same hue path at the darkest lightness that still clears 3.5:1 on CARD. */
export const TEXT_RAMP = [
  '#299453',
  '#0A9375',
  '#08928D',
  '#0390A2',
  '#098CB8',
  '#0686DF',
  '#597CEB',
];

/** Add-button tones: lightness dropped in OKLCH, hue and chroma held. */
export const FACE_RAMP = [
  '#227C44',
  '#047A61',
  '#057773',
  '#007482',
  '#076F92',
  '#0467AD',
  '#3F5BB8',
];
export const BASE_RAMP = [
  '#045D2D',
  '#015A47',
  '#025854',
  '#05555F',
  '#03516B',
  '#004A80',
  '#263D97',
];

/** Even spacing, precomputed — interpolateColor needs this inside a worklet. */
export const RAMP_STOPS = TEXT_RAMP.map((_, i) => i / (TEXT_RAMP.length - 1));

/** The empty arc: a shade off the card rather than a grey. */
export const PROGRESS_TRACK = '#DCE4DA';

/** Neutral fill for targetless progress (no fake percentage on the ramp). */
export const TARGETLESS_FILL = '#5E7A6B';

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function walk(ramp: readonly string[], t: number): string {
  const scaled = Math.min(1, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const a = channels(ramp[i]!);
  const b = channels(ramp[i + 1]!);
  const mix = a.map((v, k) => Math.round(v + (b[k]! - v) * f));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

/** Plain JS (not a worklet) piecewise-linear walk through RAMP. */
export function rampAt(t: number): string {
  return walk(RAMP, t);
}

export function textRampAt(t: number): string {
  return walk(TEXT_RAMP, t);
}
