/**
 * The JS-side mirror of the current-period total that drives presentation
 * timing (docs/05: "Prediction controls presentation timing; persistence
 * controls truth").
 *
 * Rules (docs/07 "Optimistic reconciliation regression"):
 * - every optimistic change counts as a pending write;
 * - a resolved write may only replace the mirror once *no* writes remain
 *   pending — an earlier write's `after` predates the later taps and adopting
 *   it would walk the number backwards;
 * - when a settled batch lacks an authoritative total (an undo, a failure, a
 *   retrospective entry), the caller re-reads the DB before reconciling.
 */
export type SettleDecision = { reconcileTo: number | null; needsRead: boolean };

export class InteractionLedger {
  /**
   * `single` (in one go): the mirror is the period's best attempt, so a new
   * attempt can only raise it, and removing one needs a DB read to learn the
   * next best — negative deltas leave it unchanged until that resync.
   */
  goal: 'total' | 'single';
  private _total = 0;
  private _pending = 0;
  private needsResync = false;

  constructor(goal: 'total' | 'single' = 'total') {
    this.goal = goal;
  }

  get total(): number {
    return this._total;
  }

  get pending(): number {
    return this._pending;
  }

  /** Authoritative value from the database; ignored while writes are in flight. */
  load(total: number): boolean {
    if (this._pending > 0) return false;
    this._total = total;
    this.needsResync = false;
    return true;
  }

  /** An optimistic change begins. Returns the totals around it. */
  begin(delta: number): { before: number; after: number } {
    const before = this._total;
    this._total = this.goal === 'single' ? Math.max(before, delta) : before + delta;
    this._pending += 1;
    return { before, after: this._total };
  }

  /**
   * A write resolved. `authoritativeTotal` is the DB's current-period total
   * right after this write, or null when the result doesn't carry one.
   */
  settle(authoritativeTotal: number | null): SettleDecision {
    this._pending = Math.max(0, this._pending - 1);
    if (authoritativeTotal == null) this.needsResync = true;
    if (this._pending > 0) return { reconcileTo: null, needsRead: false };
    if (this.needsResync) {
      this.needsResync = false;
      return { reconcileTo: null, needsRead: true };
    }
    this._total = authoritativeTotal!;
    return { reconcileTo: this._total, needsRead: false };
  }

  /** A write failed: its optimistic delta must not survive. */
  fail(): SettleDecision {
    return this.settle(null);
  }
}
