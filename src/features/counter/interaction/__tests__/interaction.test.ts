import { COUNT_MS, crossingTime, DIM_MS, DWELL, planCeremony } from '../ceremonyTimeline';
import { InteractionLedger } from '../interactionLedger';

describe('InteractionLedger (optimistic reconciliation)', () => {
  it('never steps backward when an earlier write resolves first', () => {
    const l = new InteractionLedger();
    l.load(5);
    l.begin(1); // A → 6
    l.begin(1); // B → 7
    const a = l.settle(6); // A's DB view predates B
    expect(a).toEqual({ reconcileTo: null, needsRead: false });
    expect(l.total).toBe(7);
    const b = l.settle(7);
    expect(b).toEqual({ reconcileTo: 7, needsRead: false });
  });

  it('adopts the authoritative total once the queue drains', () => {
    const l = new InteractionLedger();
    l.load(0);
    for (let i = 0; i < 15; i++) l.begin(1);
    for (let i = 0; i < 14; i++) expect(l.settle(i + 1).reconcileTo).toBeNull();
    expect(l.settle(15)).toEqual({ reconcileTo: 15, needsRead: false });
  });

  it('requests a DB read after a failure instead of trusting the mirror', () => {
    const l = new InteractionLedger();
    l.load(3);
    l.begin(1);
    l.begin(1);
    expect(l.fail()).toEqual({ reconcileTo: null, needsRead: false });
    expect(l.settle(4)).toEqual({ reconcileTo: null, needsRead: true });
    expect(l.load(4)).toBe(true);
    expect(l.total).toBe(4);
  });

  it('ignores DB loads while writes are pending', () => {
    const l = new InteractionLedger();
    l.load(1);
    l.begin(1);
    expect(l.load(1)).toBe(false);
    expect(l.total).toBe(2);
  });

  it('treats undo as a pending negative change that resyncs', () => {
    const l = new InteractionLedger();
    l.load(10);
    l.begin(-1);
    expect(l.total).toBe(9);
    expect(l.settle(null)).toEqual({ reconcileTo: null, needsRead: true });
  });
});

describe('ceremony timeline', () => {
  it('lands the target moment on the frame the count passes the target', () => {
    expect(crossingTime(10, 10)).toBeCloseTo(DIM_MS + COUNT_MS);
    // Passing well beyond the target crosses earlier in the count-up.
    expect(crossingTime(20, 10)).toBeLessThan(DIM_MS + COUNT_MS);
    expect(crossingTime(20, 10)).toBeGreaterThan(DIM_MS);
  });

  it('orders phases: target moment → page → tear → message → dismiss', () => {
    const plan = planCeremony(10, 10, null, false);
    expect(plan.steps.map((s) => s.kind)).toEqual(['targetMoment', 'page', 'tear', 'message', 'dismiss']);
    const at = plan.steps.map((s) => s.at);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // The page follows the crossing, never precedes it.
    expect(plan.steps[1]!.at).toBeGreaterThan(plan.crossAt);
    expect(plan.steps[4]!.at).toBeGreaterThanOrEqual(DIM_MS + COUNT_MS + DWELL);
  });

  it('hands over to a video reward: mount → flip → play → leap, with a backstop', () => {
    const plan = planCeremony(10, 10, { kind: 'video', durationMs: 5000 }, false);
    expect(plan.steps.map((s) => s.kind)).toEqual(['targetMoment', 'page', 'tear', 'message', 'mountVideo', 'flip', 'playVideo', 'leap', 'dismiss']);
  });

  it('keeps target meaning under Reduce Motion', () => {
    const plan = planCeremony(10, 10, { kind: 'audio', durationMs: 3000 }, true);
    expect(plan.steps.map((s) => s.kind)).toEqual(['targetMoment', 'page', 'tear', 'message', 'showAudio']);
    expect(plan.steps.slice(0, 4).every((s) => s.at === 0)).toBe(true);
    expect(plan.steps[0]!.at).toBe(0);
  });
});
