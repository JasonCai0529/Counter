/**
 * A memo (D-042): free text, nothing else. Like Notes, its first line is its
 * title and the rest its preview; a memo with nothing written isn't kept.
 */
export type Memo = {
  id: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

/** Generous for writing things down, bounded so one row stays small. */
export const MEMO_MAX = 20_000;

export const UNTITLED_MEMO = 'New memo';

/** Nothing but whitespace: leaving it empty means it isn't kept. */
export function isBlankMemo(body: string): boolean {
  return body.trim().length === 0;
}

/** The first line with text, as the memo's title. */
export function memoTitle(body: string): string {
  const line = body.split('\n').find((l) => l.trim().length > 0);
  return line ? line.trim() : UNTITLED_MEMO;
}

/** Everything after the title, on one line, for the list. */
export function memoPreview(body: string): string {
  const lines = body.split('\n');
  const first = lines.findIndex((l) => l.trim().length > 0);
  if (first < 0) return '';
  return lines
    .slice(first + 1)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');
}
