import { readFileSync } from 'fs';
import { join } from 'path';

import type { SqlExecutor } from '../../data/database/types';
import { createLiveTimerSync } from '../liveActivity/liveTimers';
import { logger } from '../logging/logger';

const ROOT = join(__dirname, '..', '..', '..');

/** A read connection that reports these running timers. */
function readWith(rows: () => { id: string; title: string; timer_started_at: number }[]) {
  return {
    all: jest.fn(async () => rows()),
  } as unknown as SqlExecutor;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Live Activity sync (D-044)', () => {
  it('hands the running timers from the database to ActivityKit', async () => {
    const native = { sync: jest.fn(async () => 1) };
    const sync = createLiveTimerSync(native);
    await sync(
      readWith(() => [{ id: 'c1', title: 'Study', timer_started_at: 1000 }]),
      'test',
    );
    expect(native.sync).toHaveBeenCalledWith([
      { counterId: 'c1', title: 'Study', startedAt: 1000 },
    ]);
  });

  it('an empty list ends every clock', async () => {
    const native = { sync: jest.fn(async () => 0) };
    await createLiveTimerSync(native)(
      readWith(() => []),
      'stopped',
    );
    expect(native.sync).toHaveBeenCalledWith([]);
  });

  it('never runs two syncs at once; changes mid-sync are picked up by one more', async () => {
    let rows = [{ id: 'c1', title: 'Study', timer_started_at: 1000 }];
    let release!: () => void;
    let active = 0;
    let maxActive = 0;
    const seen: string[][] = [];
    const native = {
      sync: jest.fn(async (timers: { counterId: string }[]) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        seen.push(timers.map((t) => t.counterId));
        if (seen.length === 1) await new Promise<void>((r) => (release = r));
        active -= 1;
        return timers.length;
      }),
    };
    const sync = createLiveTimerSync(native);
    const read = readWith(() => rows);

    const first = sync(read, 'start');
    await flush();
    rows = [];
    void sync(read, 'stop');
    void sync(read, 'stop-again');
    release();
    await first;

    expect(maxActive).toBe(1);
    // The first sync, then exactly one more that sees the stop.
    expect(seen).toEqual([['c1'], []]);
  });

  it('logs a failure instead of throwing, and the next sync still runs', async () => {
    const spy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    const native = {
      sync: jest
        .fn<Promise<number>, [unknown]>()
        .mockRejectedValueOnce(new Error('disabled'))
        .mockResolvedValue(0),
    };
    const sync = createLiveTimerSync(native);
    await expect(
      sync(
        readWith(() => []),
        'launch',
      ),
    ).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith(
      'live_timer.sync_failed',
      { reason: 'launch' },
      expect.any(Error),
    );
    await sync(
      readWith(() => []),
      'foreground',
    );
    expect(native.sync).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it('does nothing without the native module (tests, other builds)', async () => {
    const read = readWith(() => []);
    await createLiveTimerSync(null)(read, 'launch');
    expect(read.all).not.toHaveBeenCalled();
  });

  it('the app and the widget compile the same activity type', () => {
    const app = readFileSync(
      join(ROOT, 'modules/live-timer/ios/CounterTimerAttributes.swift'),
      'utf8',
    );
    const widget = readFileSync(
      join(ROOT, 'targets/live-timer/CounterTimerAttributes.swift'),
      'utf8',
    );
    expect(app).toBe(widget);
  });
});
