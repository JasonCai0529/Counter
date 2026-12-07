/** "8:13 PM" in the device's locale conventions for the en-US product copy. */
export function formatClock(ms: number): string {
  const d = new Date(ms);
  const h24 = d.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(d.getMinutes()).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "Saturday, October 11" */
export function formatLongDate(ms: number): string {
  const d = new Date(ms);
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Oct 11, 8:13 PM" */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]!.slice(0, 3)} ${d.getDate()}, ${formatClock(ms)}`;
}

/** A memo in the list (like Notes): "8:13 PM", "Yesterday", "Tuesday", "Oct 11", "Oct 11, 2025". */
export function formatMemoWhen(ms: number, now: number = Date.now()): string {
  const d = new Date(ms);
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const DAY = 86_400_000;
  if (ms >= startOfToday) return formatClock(ms);
  if (ms >= startOfToday - DAY) return 'Yesterday';
  if (ms >= startOfToday - 6 * DAY) return WEEKDAYS[d.getDay()]!;
  const md = `${MONTHS[d.getMonth()]!.slice(0, 3)} ${d.getDate()}`;
  return d.getFullYear() === today.getFullYear() ? md : `${md}, ${d.getFullYear()}`;
}

/** The editor's stamp: "December 4, 2026 at 8:13 PM". */
export function formatMemoStamp(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${formatClock(ms)}`;
}
