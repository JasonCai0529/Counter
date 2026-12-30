import { themeById } from '../../shared/theme';

/** The intro draws the app icon, which keeps its original colours in every theme. */
const ICON = themeById('evergreen').progress;

/**
 * The app icon's dial ("Twelve Marks" without the centre plus), in its own
 * 100-unit box: each mark runs from (50, 17) to (50, y2), turned `angle`
 * degrees clockwise about the centre. Same geometry as assets/icon.png.
 */
export type IconMark = { angle: number; y2: number; width: number; color: string };

export const ICON_MARKS: readonly IconMark[] = [
  { angle: 0, y2: 31, width: 6.5, color: ICON.track },
  { angle: 30, y2: 27.5, width: 5.5, color: ICON.track },
  ...ICON.ramp.map((color, i) => ({
    angle: 150 + i * 30,
    y2: i % 3 === 1 ? 31 : 27.5,
    width: i % 3 === 1 ? 6.5 : 5.5,
    color,
  })),
];

/** Points the dial measures on screen: the launch screen's logo size. */
export const DIAL_SIZE = 120;

/**
 * "Spring into place" (D-049): clockwise from the top, each mark springs out
 * from the centre into its slot with a small overshoot. Marks are listed in
 * that order, so a mark's index is its place in the sequence.
 */
export const INTRO = {
  /** Before the first mark moves: the launch screen hands over. */
  leadMs: 100,
  /** Between one mark starting and the next. */
  staggerMs: 55,
  /** One mark's spring. */
  springMs: 460,
  /** How far towards the centre a mark starts, in icon units. */
  travel: 14,
  /** The scale a mark grows from. */
  fromScale: 0.2,
  /** Hold on the finished icon before fading (it fades no earlier than this). */
  holdMs: 150,
  fadeMs: 250,
  /** Reduce Motion: the finished icon, shown this long, then the fade. */
  stillMs: 400,
} as const;

export function markDelay(index: number): number {
  return INTRO.leadMs + index * INTRO.staggerMs;
}

/** When the last mark has landed. */
export function buildEndMs(count = ICON_MARKS.length): number {
  return markDelay(count - 1) + INTRO.springMs;
}
