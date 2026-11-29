import type { DashboardReadModel } from '../../data/queries/readModels';
import { plural } from '../../shared/formatting/numbers';

/** One plain sentence of semantically compatible evidence (no fake grand total). */
export function summarySentence(s: DashboardReadModel['summary']): string {
  const moved =
    s.progressedToday === 0
      ? 'Nothing recorded yet today.'
      : s.progressedToday === s.activeCount
        ? s.activeCount === 1
          ? 'Your Counter moved today.'
          : `All ${s.activeCount} Counters moved today.`
        : `${s.progressedToday} of ${s.activeCount} Counters moved today.`;
  const entries =
    s.entriesToday > 0 ? ` ${plural(s.entriesToday, 'entry', 'entries')} so far.` : '';
  const targets =
    s.targetedCount > 0 && s.targetsReached > 0
      ? s.targetedCount === 1
        ? ' Target reached.'
        : ` ${s.targetsReached} of ${s.targetedCount} targets reached.`
      : '';
  return `${moved}${entries}${targets}`;
}
